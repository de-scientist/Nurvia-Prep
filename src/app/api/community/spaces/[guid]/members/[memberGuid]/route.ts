import { NextRequest, NextResponse } from 'next/server';
import {
  buildForumSiteMeta,
  updateCastoForumMember,
} from '@/lib/community/castoline-forum-client';
import {
  FORUM_NO_STORE_HEADERS,
  forumTransportErrorResponse,
  requireForumModerator,
  requireForumSession,
  validateForumGuidOrResponse,
} from '@/lib/community/forum-bff-helpers';

/**
 * QuizNurse BFF endpoint: Update a CastoLine space member.
 * Proxies PUT /api/castoline/users/forum/spaces/{guid}/members/{memberGuid}.
 * Moderator/superadmin gated.
 */
export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ guid: string; memberGuid: string }> }
) {
  const auth = await requireForumSession(request, {
    requireSameOrigin: true,
    requireEmailVerified: true,
  });
  if (!auth.ok) return auth.response;

  const modErr = requireForumModerator(auth.perms);
  if (modErr) return modErr;

  const { guid, memberGuid } = await context.params;
  const guidErr = validateForumGuidOrResponse(guid, 'CastoLine space GUID');
  if (guidErr) return guidErr;
  const memberErr = validateForumGuidOrResponse(memberGuid, 'CastoLine member GUID');
  if (memberErr) return memberErr;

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

  const payload: Record<string, unknown> = {};
  if (typeof body.role === 'string' && body.role.trim()) payload.role = body.role.trim();
  if (typeof body.status === 'string' && body.status.trim()) payload.status = body.status.trim();
  if (Object.keys(payload).length === 0) {
    return NextResponse.json(
      {
        success: false,
        statusCategory: 'VALIDATION_ERROR',
        errorCode: 'VALIDATION_ERROR',
        message: 'At least one member field (role or status) is required.',
      },
      { status: 400, headers: FORUM_NO_STORE_HEADERS }
    );
  }

  const siteMeta = buildForumSiteMeta(request, '/api/community/spaces');
  const res = await updateCastoForumMember(guid, memberGuid, payload, auth.session, siteMeta);
  if (!res.ok) return forumTransportErrorResponse(res);

  return NextResponse.json(
    {
      success: true,
      statusCategory: 'OK',
      message: res.data?.message || 'Space member updated.',
      data: res.data,
    },
    { status: 200, headers: FORUM_NO_STORE_HEADERS }
  );
}
