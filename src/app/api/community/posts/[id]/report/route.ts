import { NextRequest, NextResponse } from 'next/server';
import { communityStore } from '@/lib/community/community-store';
import {
  executeCommunityMutationWithAllowance,
  resolveForumPathway,
  resolveServerForumPermissions,
} from '@/lib/community/forum-permissions';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' };

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const reason = body?.reason || 'Flagged for moderation';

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
        const ok = communityStore.reportPost(id, reason);
        if (!ok) {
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
          message:
            'Thank you. The post has been flagged for moderation review to preserve clinical integrity and safety.',
          interactionKey: `report:${id}`,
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
        message: 'Unable to flag post.',
        errorCode: 'INTERNAL_ERROR',
      },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
