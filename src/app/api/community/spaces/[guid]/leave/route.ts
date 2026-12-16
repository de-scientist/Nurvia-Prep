import { NextRequest, NextResponse } from 'next/server';
import {
  buildForumSiteMeta,
  leaveCastoForumSpace,
} from '@/lib/community/castoline-forum-client';
import {
  FORUM_NO_STORE_HEADERS,
  forumTransportErrorResponse,
  requireForumSession,
  validateForumGuidOrResponse,
} from '@/lib/community/forum-bff-helpers';

/**
 * QuizNurse BFF endpoint: Leave a CastoLine space.
 * Proxies POST /api/castoline/users/forum/spaces/{guid}/leave.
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
  const guidErr = validateForumGuidOrResponse(guid, 'CastoLine space GUID');
  if (guidErr) return guidErr;

  const siteMeta = buildForumSiteMeta(request, '/api/community/spaces');
  const res = await leaveCastoForumSpace(guid, auth.session, siteMeta);
  if (!res.ok) return forumTransportErrorResponse(res);

  return NextResponse.json(
    {
      success: true,
      statusCategory: 'OK',
      message: res.data?.message || 'Left community space.',
      data: res.data,
      freeAllowance: auth.perms.freeAllowance ?? null,
    },
    { status: 200, headers: FORUM_NO_STORE_HEADERS }
  );
}
