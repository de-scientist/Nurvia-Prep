import { NextRequest, NextResponse } from 'next/server';
import { communityStore } from '@/lib/community/community-store';
import {
  checkForumModerationPermission,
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

    const decision = checkForumModerationPermission(perms, targetPathway);
    if (!decision.allowed) {
      return NextResponse.json(
        {
          success: false,
          message: decision.message,
          errorCode: decision.errorCode,
          freeAllowance: perms.freeAllowance ?? null,
        },
        { status: decision.status, headers: NO_STORE_HEADERS }
      );
    }

    const ok = communityStore.reportPost(id, reason);
    if (!ok) {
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
        message:
          'Thank you. The post has been flagged for moderation review to preserve clinical integrity and safety.',
        freeAllowance: perms.freeAllowance ?? null,
      },
      { status: 200, headers: NO_STORE_HEADERS }
    );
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
