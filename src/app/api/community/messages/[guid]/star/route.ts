import { NextRequest, NextResponse } from 'next/server';
import {
  buildForumSiteMeta,
  starCastoForumMessage,
} from '@/lib/community/castoline-forum-client';
import {
  FORUM_NO_STORE_HEADERS,
  forumTransportErrorResponse,
  requireForumSession,
  validateForumGuidOrResponse,
} from '@/lib/community/forum-bff-helpers';

/**
 * QuizNurse BFF endpoint: Star/bookmark a CastoLine forum message.
 * Proxies POST /api/castoline/users/forum/messages/{guid}/star.
 * Personal bookmarking does not consume the 10-interaction participation allowance.
 */
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ guid: string }> }
) {
  const auth = await requireForumSession(request, {
    requireSameOrigin: true,
    requireEmailVerified: true,
  });
  if (!auth.ok) return auth.response;

  const { guid } = await context.params;
  const guidErr = validateForumGuidOrResponse(guid, 'CastoLine message GUID');
  if (guidErr) return guidErr;

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const payload =
    typeof body.starred === 'boolean' ? { starred: body.starred } : undefined;

  const siteMeta = buildForumSiteMeta(request, '/api/community/messages');
  const res = await starCastoForumMessage(guid, auth.session, siteMeta, payload);
  if (!res.ok) return forumTransportErrorResponse(res);

  return NextResponse.json(
    {
      success: true,
      statusCategory: 'OK',
      message: res.data?.message || 'Message star updated.',
      data: res.data,
      freeAllowance: auth.perms.freeAllowance ?? null,
    },
    { status: 200, headers: FORUM_NO_STORE_HEADERS }
  );
}
