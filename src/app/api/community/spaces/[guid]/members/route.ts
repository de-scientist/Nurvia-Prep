import { NextRequest, NextResponse } from 'next/server';
import { resolveServerForumPermissions } from '@/lib/community/forum-permissions';
import {
  buildForumSiteMeta,
  createCastoForumMember,
  fetchCastoForumSpaceMembers,
} from '@/lib/community/castoline-forum-client';
import { isValidCastoGuid } from '@/lib/community/castoline-forum-contracts';
import {
  FORUM_NO_STORE_HEADERS,
  forumTransportErrorResponse,
  requireForumModerator,
  requireForumSession,
  validateForumGuidOrResponse,
} from '@/lib/community/forum-bff-helpers';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, private',
  Pragma: 'no-cache',
};

/**
 * QuizNurse BFF endpoint for Phase O3: Read CastoLine space members.
 * Preserves error distinctions (401/403/404/429/502/503) and never
 * converts backend failures into an empty member list.
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ guid: string }> }
) {
  const perms = await resolveServerForumPermissions(request);
  if (!perms.authenticated || !perms.learner?.session) {
    return NextResponse.json(
      {
        success: false,
        statusCategory: 'AUTHENTICATION_REQUIRED',
        errorCode: 'UNAUTHORIZED',
        message: 'Authentication is required to view CastoLine space members.',
      },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  const { guid } = await context.params;
  if (!isValidCastoGuid(guid)) {
    return NextResponse.json(
      {
        success: false,
        statusCategory: 'VALIDATION_ERROR',
        errorCode: 'VALIDATION_ERROR',
        message: 'A valid CastoLine space GUID is required.',
      },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const siteMeta = buildForumSiteMeta(request, '/api/community/spaces');
  const res = await fetchCastoForumSpaceMembers(guid, perms.learner.session, siteMeta);

  if (!res.ok) {
    return NextResponse.json(
      {
        success: false,
        statusCategory: res.statusCategory,
        errorCode: res.errorCode,
        message: res.message,
      },
      { status: res.httpStatus, headers: NO_STORE_HEADERS }
    );
  }

  return NextResponse.json(
    {
      success: true,
      statusCategory: 'OK',
      data: res.data ?? [],
      gaps: res.gaps ?? [],
      ...(res.pagination ? { pagination: res.pagination } : {}),
    },
    { status: 200, headers: NO_STORE_HEADERS }
  );
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ guid: string }> }
) {
  const auth = await requireForumSession(request, {
    requireSameOrigin: true,
    requireEmailVerified: true,
  });
  if (!auth.ok) return auth.response;

  const modErr = requireForumModerator(auth.perms);
  if (modErr) return modErr;

  const { guid } = await context.params;
  const guidErr = validateForumGuidOrResponse(guid, 'CastoLine space GUID');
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

  const userGuid = typeof body.userGuid === 'string' ? body.userGuid.trim() : '';
  const userErr = validateForumGuidOrResponse(userGuid, 'user GUID');
  if (userErr) return userErr;

  const payload: Record<string, unknown> = { userGuid };
  if (typeof body.role === 'string' && body.role.trim()) {
    payload.role = body.role.trim();
  }

  const siteMeta = buildForumSiteMeta(request, '/api/community/spaces');
  const res = await createCastoForumMember(guid, payload, auth.session, siteMeta);
  if (!res.ok) return forumTransportErrorResponse(res);

  return NextResponse.json(
    {
      success: true,
      statusCategory: 'OK',
      message: res.data?.message || 'Member added to space.',
      data: res.data,
    },
    { status: res.httpStatus || 201, headers: FORUM_NO_STORE_HEADERS }
  );
}
