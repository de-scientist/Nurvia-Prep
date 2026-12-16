import { NextRequest, NextResponse } from 'next/server';
import { resolveServerForumPermissions } from '@/lib/community/forum-permissions';
import {
  buildForumSiteMeta,
  deleteCastoForumSpace,
  fetchCastoForumSpace,
  updateCastoForumSpace,
} from '@/lib/community/castoline-forum-client';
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
 * QuizNurse BFF endpoint for Phase O3: Read individual CastoLine space details.
 * Preserves error distinctions (401/403/404/429/502/503).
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
        message: 'Authentication is required to view CastoLine space details.',
      },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  const { guid } = await context.params;
  const guidErr = validateForumGuidOrResponse(guid, 'CastoLine space GUID');
  if (guidErr) return guidErr;

  const siteMeta = buildForumSiteMeta(request, '/api/community/spaces');
  const res = await fetchCastoForumSpace(guid, perms.learner.session, siteMeta);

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
      data: res.data,
      gaps: res.gaps ?? [],
    },
    { status: 200, headers: NO_STORE_HEADERS }
  );
}

export async function PUT(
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

  const payload: Record<string, unknown> = {};
  if (typeof body.name === 'string' && body.name.trim()) payload.name = body.name.trim();
  if (typeof body.description === 'string') payload.description = body.description.trim();
  if (typeof body.visibility === 'string' && body.visibility.trim()) {
    payload.visibility = body.visibility.trim();
  }
  if (Object.keys(payload).length === 0) {
    return NextResponse.json(
      {
        success: false,
        statusCategory: 'VALIDATION_ERROR',
        errorCode: 'VALIDATION_ERROR',
        message: 'At least one space field (name, description, or visibility) is required.',
      },
      { status: 400, headers: FORUM_NO_STORE_HEADERS }
    );
  }

  const siteMeta = buildForumSiteMeta(request, '/api/community/spaces');
  const res = await updateCastoForumSpace(guid, payload, auth.session, siteMeta);
  if (!res.ok) return forumTransportErrorResponse(res);

  return NextResponse.json(
    {
      success: true,
      statusCategory: 'OK',
      message: 'Community space updated.',
      data: res.data,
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

  const modErr = requireForumModerator(auth.perms);
  if (modErr) return modErr;

  const { guid } = await context.params;
  const guidErr = validateForumGuidOrResponse(guid, 'CastoLine space GUID');
  if (guidErr) return guidErr;

  const siteMeta = buildForumSiteMeta(request, '/api/community/spaces');
  const res = await deleteCastoForumSpace(guid, auth.session, siteMeta);
  if (!res.ok) return forumTransportErrorResponse(res);

  return NextResponse.json(
    {
      success: true,
      statusCategory: 'OK',
      message: res.data?.message || 'Community space deleted.',
      data: res.data,
    },
    { status: 200, headers: FORUM_NO_STORE_HEADERS }
  );
}
