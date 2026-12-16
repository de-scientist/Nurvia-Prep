import { NextRequest, NextResponse } from 'next/server';
import {
  buildForumSiteMeta,
  joinCastoForumSpace,
} from '@/lib/community/castoline-forum-client';
import {
  FORUM_NO_STORE_HEADERS,
  forumTransportErrorResponse,
  requireForumSession,
  resolveCastoSpaceTargetPathway,
  validateForumGuidOrResponse,
} from '@/lib/community/forum-bff-helpers';
import { checkForumParticipationPermission } from '@/lib/community/forum-permissions';

/**
 * QuizNurse BFF endpoint: Join a CastoLine space.
 * Proxies POST /api/castoline/users/forum/spaces/{guid}/join.
 * Enforces RN/LPN pathway isolation without consuming the 10-post allowance.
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
  const targetPathway = await resolveCastoSpaceTargetPathway({
    spaceGuid: guid,
    session: auth.session,
    siteMeta,
  });

  // Subscribers must hold the matching pathway entitlement; free learners can join within general rules
  if (auth.perms.entitledPathways.length > 0) {
    const decision = checkForumParticipationPermission(auth.perms, targetPathway);
    if (!decision.allowed) {
      return NextResponse.json(
        {
          success: false,
          statusCategory: 'AUTHORIZATION_REQUIRED',
          errorCode: decision.errorCode,
          message: decision.message,
        },
        { status: decision.status, headers: FORUM_NO_STORE_HEADERS }
      );
    }
  }

  const res = await joinCastoForumSpace(guid, auth.session, siteMeta);
  if (!res.ok) return forumTransportErrorResponse(res);

  return NextResponse.json(
    {
      success: true,
      statusCategory: 'OK',
      message: res.data?.message || 'Joined community space.',
      data: res.data,
      freeAllowance: auth.perms.freeAllowance ?? null,
    },
    { status: 200, headers: FORUM_NO_STORE_HEADERS }
  );
}
