import { NextRequest, NextResponse } from 'next/server';
import {
  buildForumSiteMeta,
  reactCastoForumMessage,
} from '@/lib/community/castoline-forum-client';
import {
  extractIdempotencyKey,
  FORUM_NO_STORE_HEADERS,
  requireForumSession,
  resolveCastoSpaceTargetPathway,
  validateForumGuidOrResponse,
} from '@/lib/community/forum-bff-helpers';
import { executeCommunityMutationWithAllowance } from '@/lib/community/forum-permissions';

/**
 * QuizNurse BFF endpoint: React to a CastoLine forum message.
 * Proxies POST /api/castoline/users/forum/messages/{guid}/reactions.
 * Enforces RN/LPN pathway isolation and shared 10-interaction allowance.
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
  const reaction =
    typeof body.reaction === 'string' && body.reaction.trim()
      ? body.reaction.trim()
      : typeof body.type === 'string' && body.type.trim()
        ? body.type.trim()
        : 'like';
  const spaceGuid = typeof body.spaceGuid === 'string' ? body.spaceGuid.trim() : undefined;

  const siteMeta = buildForumSiteMeta(request, '/api/community/messages');
  const targetPathway = await resolveCastoSpaceTargetPathway({
    spaceGuid,
    session: auth.session,
    siteMeta,
    fallbackSpaceName: typeof body.spaceName === 'string' ? body.spaceName : undefined,
    fallbackPathway: typeof body.pathway === 'string' ? body.pathway : undefined,
  });
  const idempotencyKey = extractIdempotencyKey(request, body);

  const outcome = await executeCommunityMutationWithAllowance({
    perms: auth.perms,
    targetPathway,
    idempotencyKey,
    mutate: async () => {
      const res = await reactCastoForumMessage(
        guid,
        { reaction, type: reaction },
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
      return {
        ok: true,
        status: res.httpStatus || 200,
        message: res.data?.message || 'Reaction recorded.',
        interactionKey: `casto_react:${guid}:${reaction}`,
        data: res.data,
      };
    },
  });

  return NextResponse.json(outcome.body, {
    status: outcome.status,
    headers: FORUM_NO_STORE_HEADERS,
  });
}
