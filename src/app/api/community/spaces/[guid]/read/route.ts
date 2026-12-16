import { NextRequest, NextResponse } from 'next/server';
import {
  buildForumSiteMeta,
  markCastoForumSpaceRead,
} from '@/lib/community/castoline-forum-client';
import { isValidCastoGuid } from '@/lib/community/castoline-forum-contracts';
import {
  FORUM_NO_STORE_HEADERS,
  forumTransportErrorResponse,
  requireForumSession,
  validateForumGuidOrResponse,
} from '@/lib/community/forum-bff-helpers';

/**
 * QuizNurse BFF endpoint: Mark a CastoLine space as read.
 * Proxies POST /api/castoline/users/forum/spaces/{guid}/read.
 * Never consumes the 10-interaction participation allowance.
 */
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ guid: string }> }
) {
  const auth = await requireForumSession(request, { requireSameOrigin: true });
  if (!auth.ok) return auth.response;

  const { guid } = await context.params;
  const guidErr = validateForumGuidOrResponse(guid, 'CastoLine space GUID');
  if (guidErr) return guidErr;

  let payload: Record<string, unknown> | undefined;
  const rawBody = await request.json().catch(() => null);
  if (rawBody && typeof rawBody === 'object' && !Array.isArray(rawBody)) {
    const lastRead = (rawBody as Record<string, unknown>).lastReadMessageGuid;
    if (typeof lastRead === 'string' && lastRead.trim()) {
      if (!isValidCastoGuid(lastRead)) {
        return NextResponse.json(
          {
            success: false,
            statusCategory: 'VALIDATION_ERROR',
            errorCode: 'VALIDATION_ERROR',
            message: 'lastReadMessageGuid must be a valid GUID.',
          },
          { status: 400, headers: FORUM_NO_STORE_HEADERS }
        );
      }
      payload = { lastReadMessageGuid: lastRead.trim() };
    }
  }

  const siteMeta = buildForumSiteMeta(request, '/api/community/spaces');
  const res = await markCastoForumSpaceRead(guid, auth.session, siteMeta, payload);
  if (!res.ok) return forumTransportErrorResponse(res);

  return NextResponse.json(
    {
      success: true,
      statusCategory: 'OK',
      message: res.data?.message || 'Space marked as read.',
      data: res.data,
    },
    { status: 200, headers: FORUM_NO_STORE_HEADERS }
  );
}
