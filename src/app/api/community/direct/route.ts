import { NextRequest, NextResponse } from 'next/server';
import {
  buildForumSiteMeta,
  openCastoForumDirect,
} from '@/lib/community/castoline-forum-client';
import {
  extractIdempotencyKey,
  FORUM_NO_STORE_HEADERS,
  requireForumSession,
  validateForumGuidOrResponse,
} from '@/lib/community/forum-bff-helpers';
import { executeCommunityMutationWithAllowance } from '@/lib/community/forum-permissions';

/**
 * QuizNurse BFF endpoint: Open or create a CastoLine direct forum space.
 * Proxies POST /api/castoline/users/forum/direct.
 */
export async function POST(request: NextRequest) {
  const auth = await requireForumSession(request, {
    requireSameOrigin: true,
    requireEmailVerified: true,
  });
  if (!auth.ok) return auth.response;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      {
        success: false,
        statusCategory: 'VALIDATION_ERROR',
        errorCode: 'VALIDATION_ERROR',
        message: 'Invalid JSON request body.',
      },
      { status: 400, headers: FORUM_NO_STORE_HEADERS }
    );
  }

  const targetUserGuid =
    typeof body.targetUserGuid === 'string'
      ? body.targetUserGuid.trim()
      : typeof body.userGuid === 'string'
        ? body.userGuid.trim()
        : '';

  const guidErr = validateForumGuidOrResponse(targetUserGuid, 'target user GUID');
  if (guidErr) return guidErr;

  const siteMeta = buildForumSiteMeta(request, '/api/community/direct');
  const idempotencyKey = extractIdempotencyKey(request, body);

  const outcome = await executeCommunityMutationWithAllowance({
    perms: auth.perms,
    targetPathway: 'GENERAL',
    idempotencyKey,
    mutate: async () => {
      const res = await openCastoForumDirect(
        { targetUserGuid, userGuid: targetUserGuid },
        auth.session,
        siteMeta,
        idempotencyKey
      );
      if (!res.ok) {
        return {
          ok: false,
          status: res.httpStatus,
          errorCode: res.errorCode,
          message: res.message,
        };
      }
      const returnedGuid =
        res.data && 'guid' in res.data && typeof res.data.guid === 'string'
          ? res.data.guid
          : targetUserGuid;
      return {
        ok: true,
        status: res.httpStatus || 200,
        message: 'Direct forum space opened.',
        interactionKey: `casto_direct:${returnedGuid}`,
        data: res.data,
      };
    },
  });

  return NextResponse.json(outcome.body, {
    status: outcome.status,
    headers: FORUM_NO_STORE_HEADERS,
  });
}
