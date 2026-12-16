import { NextRequest, NextResponse } from 'next/server';
import {
  buildForumSiteMeta,
  flagCastoForumMessage,
} from '@/lib/community/castoline-forum-client';
import {
  FORUM_NO_STORE_HEADERS,
  forumTransportErrorResponse,
  requireForumSession,
  resolveCastoSpaceTargetPathway,
  validateForumGuidOrResponse,
} from '@/lib/community/forum-bff-helpers';
import { checkForumModerationPermission } from '@/lib/community/forum-permissions';

/**
 * QuizNurse BFF endpoint: Flag/report a CastoLine message for moderation.
 * Proxies POST /api/castoline/users/forum/messages/{guid}/flag.
 * Uses checkForumModerationPermission and NEVER consumes participation allowance.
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
  const reason =
    typeof body.reason === 'string' && body.reason.trim()
      ? body.reason.trim()
      : 'Flagged for moderation review';
  const spaceGuid = typeof body.spaceGuid === 'string' ? body.spaceGuid.trim() : undefined;

  const siteMeta = buildForumSiteMeta(request, '/api/community/messages');
  const targetPathway = await resolveCastoSpaceTargetPathway({
    spaceGuid,
    session: auth.session,
    siteMeta,
    fallbackSpaceName: typeof body.spaceName === 'string' ? body.spaceName : undefined,
    fallbackPathway: typeof body.pathway === 'string' ? body.pathway : undefined,
  });

  const decision = checkForumModerationPermission(auth.perms, targetPathway);
  if (!decision.allowed) {
    return NextResponse.json(
      {
        success: false,
        statusCategory: 'AUTHORIZATION_REQUIRED',
        errorCode: decision.errorCode,
        message: decision.message,
        freeAllowance: auth.perms.freeAllowance ?? null,
      },
      { status: decision.status, headers: FORUM_NO_STORE_HEADERS }
    );
  }

  const res = await flagCastoForumMessage(guid, { reason }, auth.session, siteMeta);
  if (!res.ok) return forumTransportErrorResponse(res);

  return NextResponse.json(
    {
      success: true,
      statusCategory: 'OK',
      message:
        res.data?.message ||
        'Thank you. The message has been flagged for moderation review.',
      data: res.data,
      freeAllowance: auth.perms.freeAllowance ?? null,
    },
    { status: 200, headers: FORUM_NO_STORE_HEADERS }
  );
}
