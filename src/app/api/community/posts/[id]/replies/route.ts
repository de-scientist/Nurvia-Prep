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

    const authorName =
      perms.learner?.userId
        ? `Nurse_${perms.learner.userId.slice(0, 6)}`
        : 'Nurse_Peer';
    const idempotencyKey =
      request.headers.get('idempotency-key') ||
      (typeof body.clientRequestId === 'string' ? body.clientRequestId : undefined);

    const reply = communityStore.addReply(id, authorName, body.content, idempotencyKey);
    if (!reply) {
      return NextResponse.json(
        {
          success: false,
          message: 'Community post not found.',
          errorCode: 'NOT_FOUND',
        },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: 'Reply submitted successfully.',
        data: reply,
      },
      { status: 201, headers: NO_STORE_HEADERS }
    );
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
