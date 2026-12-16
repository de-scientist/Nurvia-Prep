import { NextRequest, NextResponse } from 'next/server';
import {
  buildForumSiteMeta,
  pinCastoForumMessage,
} from '@/lib/community/castoline-forum-client';
import {
  FORUM_NO_STORE_HEADERS,
  forumTransportErrorResponse,
  requireForumModerator,
  requireForumSession,
  validateForumGuidOrResponse,
} from '@/lib/community/forum-bff-helpers';

/**
 * QuizNurse BFF endpoint: Pin or unpin a CastoLine message.
 * Proxies POST /api/castoline/users/forum/messages/{guid}/pin.
 * Moderator/superadmin gated; never exposed to ordinary learners or charged to allowance.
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

  const modErr = requireForumModerator(auth.perms);
  if (modErr) return modErr;

  const { guid } = await context.params;
  const guidErr = validateForumGuidOrResponse(guid, 'CastoLine message GUID');
  if (guidErr) return guidErr;

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const payload =
    typeof body.pinned === 'boolean' ? { pinned: body.pinned } : undefined;

  const siteMeta = buildForumSiteMeta(request, '/api/community/messages');
  const res = await pinCastoForumMessage(guid, auth.session, siteMeta, payload);
  if (!res.ok) return forumTransportErrorResponse(res);

  return NextResponse.json(
    {
      success: true,
      statusCategory: 'OK',
      message: res.data?.message || 'Message pin state updated.',
      data: res.data,
    },
    { status: 200, headers: FORUM_NO_STORE_HEADERS }
  );
}
