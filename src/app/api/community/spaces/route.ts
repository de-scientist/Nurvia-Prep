import { NextRequest, NextResponse } from 'next/server';
import {
  buildForumSiteMeta,
  createCastoForumSpace,
  fetchCastoForumSpaces,
} from '@/lib/community/castoline-forum-client';
import {
  FORUM_NO_STORE_HEADERS,
  forumTransportErrorResponse,
  requireForumModerator,
  requireForumSession,
} from '@/lib/community/forum-bff-helpers';

/**
 * QuizNurse BFF endpoint: List or create CastoLine forum spaces.
 * GET -> GET /api/castoline/users/forum/spaces
 * POST -> POST /api/castoline/users/forum/spaces (moderator/superadmin only)
 */
export async function GET(request: NextRequest) {
  const auth = await requireForumSession(request);
  if (!auth.ok) return auth.response;

  const siteMeta = buildForumSiteMeta(request, '/api/community/spaces');
  const res = await fetchCastoForumSpaces(auth.session, siteMeta);
  if (!res.ok) return forumTransportErrorResponse(res);

  return NextResponse.json(
    {
      success: true,
      statusCategory: 'OK',
      data: res.data ?? [],
      gaps: res.gaps ?? [],
      ...(res.pagination ? { pagination: res.pagination } : {}),
    },
    { status: 200, headers: FORUM_NO_STORE_HEADERS }
  );
}

export async function POST(request: NextRequest) {
  const auth = await requireForumSession(request, {
    requireSameOrigin: true,
    requireEmailVerified: true,
  });
  if (!auth.ok) return auth.response;

  const modErr = requireForumModerator(auth.perms);
  if (modErr) return modErr;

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

  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (!name) {
    return NextResponse.json(
      {
        success: false,
        statusCategory: 'VALIDATION_ERROR',
        errorCode: 'VALIDATION_ERROR',
        message: 'Space name is required.',
      },
      { status: 400, headers: FORUM_NO_STORE_HEADERS }
    );
  }

  const payload: Record<string, unknown> = { name };
  if (typeof body.description === 'string' && body.description.trim()) {
    payload.description = body.description.trim();
  }
  if (typeof body.visibility === 'string' && body.visibility.trim()) {
    payload.visibility = body.visibility.trim();
  }
  if (typeof body.slug === 'string' && body.slug.trim()) {
    payload.slug = body.slug.trim();
  }

  const siteMeta = buildForumSiteMeta(request, '/api/community/spaces');
  const res = await createCastoForumSpace(payload, auth.session, siteMeta);
  if (!res.ok) return forumTransportErrorResponse(res);

  return NextResponse.json(
    {
      success: true,
      statusCategory: 'OK',
      message: 'Community space created.',
      data: res.data,
    },
    { status: res.httpStatus || 201, headers: FORUM_NO_STORE_HEADERS }
  );
}
