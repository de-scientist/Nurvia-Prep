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

    if (!body || !body.content?.trim()) {
      return NextResponse.json(
        {
          success: false,
          message: 'Reply content cannot be empty.',
          errorCode: 'VALIDATION_ERROR',
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const existingPost = communityStore.getPostById(id);
    if (!existingPost) {
      return NextResponse.json(
        {
          success: false,
          message: 'Community post not found.',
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
    const idempotencyKey =
      request.headers.get('idempotency-key') ||
      (typeof body.clientRequestId === 'string' ? body.clientRequestId : undefined);

    const outcome = await executeCommunityMutationWithAllowance({
      perms,
      targetPathway,
      idempotencyKey,
      mutate: async () => {
        const authorName =
          perms.learner?.userId
            ? `Nurse_${perms.learner.userId.slice(0, 6)}`
            : 'Nurse_Peer';
        const reply = communityStore.addReply(id, authorName, body.content, idempotencyKey);
        if (!reply) {
          return {
            ok: false,
            status: 404,
            errorCode: 'NOT_FOUND',
            message: 'Community post not found.',
          };
        }
        return {
          ok: true,
          status: 201,
          message: 'Reply submitted successfully.',
          interactionKey: `reply:${reply.id}`,
          data: reply,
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
        message: 'Unable to submit reply.',
        errorCode: 'INTERNAL_ERROR',
      },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
