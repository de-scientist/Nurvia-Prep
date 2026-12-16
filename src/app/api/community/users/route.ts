import { NextRequest, NextResponse } from 'next/server';
import {
  buildForumSiteMeta,
  fetchCastoForumUsers,
} from '@/lib/community/castoline-forum-client';
import {
  FORUM_NO_STORE_HEADERS,
  forumTransportErrorResponse,
  requireForumSession,
} from '@/lib/community/forum-bff-helpers';

/**
 * QuizNurse BFF endpoint: List CastoLine forum users.
 * Proxies GET /api/castoline/users/forum/users.
 */
export async function GET(request: NextRequest) {
  const auth = await requireForumSession(request);
  if (!auth.ok) return auth.response;

  const siteMeta = buildForumSiteMeta(request, '/api/community/users');
  const res = await fetchCastoForumUsers(auth.session, siteMeta);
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
