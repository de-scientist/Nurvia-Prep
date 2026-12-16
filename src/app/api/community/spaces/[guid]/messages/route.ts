import { NextRequest, NextResponse } from 'next/server';
import { resolveServerForumPermissions } from '@/lib/community/forum-permissions';
import {
  buildForumSiteMeta,
  createCastoForumMessage,
  fetchCastoForumSpaceMessages,
} from '@/lib/community/castoline-forum-client';
import { isValidCastoGuid } from '@/lib/community/castoline-forum-contracts';
import {
  extractIdempotencyKey,
  FORUM_NO_STORE_HEADERS,
  requireForumSession,
  resolveCastoSpaceTargetPathway,
  validateForumGuidOrResponse,
} from '@/lib/community/forum-bff-helpers';
import { executeCommunityMutationWithAllowance } from '@/lib/community/forum-permissions';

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

/**
 * QuizNurse BFF endpoint: Post a message or reply in a CastoLine space.
 * Proxies POST /api/castoline/users/forum/spaces/{guid}/messages.
 * Enforces same-origin, auth, RN/LPN pathway isolation, and shared 10-interaction allowance.
 */
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ guid: string }> }
) {
  const auth = await requireForumSession(request, {
    requireSameOrigin: true,
    requireEmailVerified: true,
  });
  if (!auth.ok) return auth.response;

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

  const content = typeof body.content === 'string' ? body.content.trim() : '';
  const title = typeof body.title === 'string' ? body.title.trim() : undefined;
  const parentMessageGuid =
    typeof body.parentMessageGuid === 'string' ? body.parentMessageGuid.trim() : undefined;

  if (!content) {
    return NextResponse.json(
      {
        success: false,
        statusCategory: 'VALIDATION_ERROR',
        errorCode: 'VALIDATION_ERROR',
        message: 'Message content is required.',
      },
      { status: 400, headers: FORUM_NO_STORE_HEADERS }
    );
  }

  if (parentMessageGuid && !isValidCastoGuid(parentMessageGuid)) {
    return NextResponse.json(
      {
        success: false,
        statusCategory: 'VALIDATION_ERROR',
        errorCode: 'VALIDATION_ERROR',
        message: 'parentMessageGuid must be a valid GUID.',
      },
      { status: 400, headers: FORUM_NO_STORE_HEADERS }
    );
  }

  const siteMeta = buildForumSiteMeta(request, '/api/community/spaces');
  const targetPathway = await resolveCastoSpaceTargetPathway({
    spaceGuid: guid,
    session: auth.session,
    siteMeta,
    fallbackSpaceName: typeof body.spaceName === 'string' ? body.spaceName : undefined,
    fallbackPathway: typeof body.pathway === 'string' ? body.pathway : undefined,
  });
  const idempotencyKey = extractIdempotencyKey(request, body);

  const payload: Record<string, unknown> = { content };
  if (title) payload.title = title;
  if (parentMessageGuid) payload.parentMessageGuid = parentMessageGuid;

  const outcome = await executeCommunityMutationWithAllowance({
    perms: auth.perms,
    targetPathway,
    idempotencyKey,
    mutate: async () => {
      const res = await createCastoForumMessage(
        guid,
        payload,
        auth.session,
        siteMeta,
        idempotencyKey
      );
      if (!res.ok) {
        return {
          ok: false,
          status: res.httpStatus,
          errorCode: res.errorCode,
          message: res.message,
        };
      }
      const createdKey =
        res.data?.guid ||
        idempotencyKey ||
        `${guid}:${Date.now()}:${content.slice(0, 24)}`;
      return {
        ok: true,
        status: res.httpStatus || 201,
        message: res.data?.message || 'Message posted to CastoLine space.',
        interactionKey: `casto_msg:${createdKey}`,
        data: res.data,
      };
    },
  });

  return NextResponse.json(outcome.body, {
    status: outcome.status,
    headers: FORUM_NO_STORE_HEADERS,
  });
}
