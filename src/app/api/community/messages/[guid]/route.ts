import { NextRequest, NextResponse } from 'next/server';
import {
  buildForumSiteMeta,
  deleteCastoForumMessage,
  updateCastoForumMessage,
} from '@/lib/community/castoline-forum-client';
import {
  FORUM_NO_STORE_HEADERS,
  forumTransportErrorResponse,
  requireForumSession,
  validateForumGuidOrResponse,
} from '@/lib/community/forum-bff-helpers';

/**
 * QuizNurse BFF endpoint: Edit or delete a CastoLine forum message.
 * PUT -> PUT /api/castoline/users/forum/messages/{guid}
 * DELETE -> DELETE /api/castoline/users/forum/messages/{guid}
 * Editing/deleting existing content does not consume additional participation allowance.
 */
export async function PUT(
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

  const content = typeof body.content === 'string' ? body.content.trim() : '';
  const title = typeof body.title === 'string' ? body.title.trim() : undefined;
  if (!content) {
    return NextResponse.json(
      {
        success: false,
        statusCategory: 'VALIDATION_ERROR',
        errorCode: 'VALIDATION_ERROR',
        message: 'Updated message content is required.',
      },
      { status: 400, headers: FORUM_NO_STORE_HEADERS }
    );
  }

  const payload: Record<string, unknown> = { content };
  if (title !== undefined) payload.title = title;

  const siteMeta = buildForumSiteMeta(request, '/api/community/messages');
  const res = await updateCastoForumMessage(guid, payload, auth.session, siteMeta);
  if (!res.ok) return forumTransportErrorResponse(res);

  return NextResponse.json(
    {
      success: true,
      statusCategory: 'OK',
      message: res.data?.message || 'Message updated.',
      data: res.data,
      freeAllowance: auth.perms.freeAllowance ?? null,
    },
    { status: 200, headers: FORUM_NO_STORE_HEADERS }
  );
}

export async function DELETE(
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

  const siteMeta = buildForumSiteMeta(request, '/api/community/messages');
  const res = await deleteCastoForumMessage(guid, auth.session, siteMeta);
  if (!res.ok) return forumTransportErrorResponse(res);

  return NextResponse.json(
    {
      success: true,
      statusCategory: 'OK',
      message: res.data?.message || 'Message deleted.',
      data: res.data,
      freeAllowance: auth.perms.freeAllowance ?? null,
    },
    { status: 200, headers: FORUM_NO_STORE_HEADERS }
  );
}
