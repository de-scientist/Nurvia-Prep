import { NextRequest, NextResponse } from 'next/server';
import { communityStore } from '@/lib/community/community-store';
import {
  executeCommunityMutationWithAllowance,
  resolveForumPathway,
  resolveServerForumPermissions,
} from '@/lib/community/forum-permissions';
import { validateSameOriginRequest } from '@/lib/lexmacasto/session';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' };

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const csrf = validateSameOriginRequest(request);
  if (!csrf.ok) {
    return NextResponse.json(
      { success: false, message: csrf.reason, errorCode: 'FORBIDDEN' },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  try {
    const { id } = await context.params;
    const body = await request.json();
    const direction = body?.direction === 'down' ? 'down' : 'up';

    const existingPost = communityStore.getPostById(id);
    if (!existingPost) {
      return NextResponse.json(
        {
          success: false,
          message: 'Post not found.',
          errorCode: 'NOT_FOUND',
        },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }

    const perms = await resolveServerForumPermissions(request);
    const targetPathway = resolveForumPathway({
      channelId: existingPost.channelId,
      cohortLabel: existingPost.cohortLabel,
    });
    const idempotencyKey = request.headers.get('idempotency-key') || undefined;

    const outcome = await executeCommunityMutationWithAllowance({
      perms,
      targetPathway,
      idempotencyKey,
      mutate: async () => {
        const result = communityStore.toggleVote(id, direction);
        if (!result) {
          return {
            ok: false,
            status: 404,
            errorCode: 'NOT_FOUND',
            message: 'Post not found.',
          };
        }
        return {
          ok: true,
          status: 200,
          message: 'Vote recorded.',
          interactionKey: `vote:${id}`,
          data: result,
        };
      },
    });

    return NextResponse.json(outcome.body, {
      status: outcome.status,
      headers: NO_STORE_HEADERS,
    });
  } catch {
    return NextResponse.json(
      {
        success: false,
        message: 'Unable to record vote.',
        errorCode: 'INTERNAL_ERROR',
      },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
