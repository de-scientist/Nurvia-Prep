import { NextRequest, NextResponse } from 'next/server';
import { resolveServerForumPermissions } from '@/lib/community/forum-permissions';
import {
  buildForumSiteMeta,
  fetchCastoForumSpaceMessages,
} from '@/lib/community/castoline-forum-client';
import { isValidCastoGuid } from '@/lib/community/castoline-forum-contracts';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, private',
  Pragma: 'no-cache',
};

/**
 * QuizNurse BFF endpoint for Phase O3: Read CastoLine space messages.
 * Preserves error distinctions (401/403/404/429/502/503) and never
 * converts backend failures into an empty message feed.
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
        message: 'Authentication is required to view CastoLine space messages.',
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
  const res = await fetchCastoForumSpaceMessages(guid, perms.learner.session, siteMeta);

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
