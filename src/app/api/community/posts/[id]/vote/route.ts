import { NextRequest, NextResponse } from 'next/server';
import { communityStore } from '@/lib/community/community-store';
import {
  checkForumParticipationPermission,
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
    const decision = checkForumParticipationPermission(perms, targetPathway);
    if (!decision.allowed) {
      return NextResponse.json(
        {
          success: false,
          message: decision.message,
          errorCode: decision.errorCode,
        },
        { status: decision.status, headers: NO_STORE_HEADERS }
      );
    }

    const result = communityStore.toggleVote(id, direction);
    if (!result) {
      return NextResponse.json(
        {
          success: false,
          message: 'Post not found.',
          errorCode: 'NOT_FOUND',
        },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: 'Vote recorded.',
        data: result,
      },
      { status: 200, headers: NO_STORE_HEADERS }
    );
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
