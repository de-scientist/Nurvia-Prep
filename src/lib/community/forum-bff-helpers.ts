import { NextRequest, NextResponse } from 'next/server';
import { validateSameOriginRequest } from '@/lib/lexmacasto/session';
import type { CastoSessionCredentials } from '@/lib/lexmacasto/headers';
import {
  resolveForumPathway,
  resolveServerForumPermissions,
  type ForumPathway,
  type ForumPermissions,
} from './forum-permissions';
import { isValidCastoGuid } from './castoline-forum-contracts';
import {
  fetchCastoForumSpace,
  type CastoForumTransportResponse,
} from './castoline-forum-client';
import type { OptionalSiteMetadata } from '@/lib/lexmacasto/headers';

export const FORUM_NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, private',
  Pragma: 'no-cache',
};

export type ForumAuthSuccess = {
  ok: true;
  perms: ForumPermissions;
  session: CastoSessionCredentials;
};

export type ForumAuthFailure = {
  ok: false;
  response: NextResponse;
};

export async function requireForumSession(
  request: NextRequest,
  options?: { requireSameOrigin?: boolean; requireEmailVerified?: boolean }
): Promise<ForumAuthSuccess | ForumAuthFailure> {
  if (options?.requireSameOrigin) {
    const csrf = validateSameOriginRequest(request);
    if (!csrf.ok) {
      return {
        ok: false,
        response: NextResponse.json(
          {
            success: false,
            statusCategory: 'AUTHORIZATION_REQUIRED',
            errorCode: 'FORBIDDEN',
            message: csrf.reason,
          },
          { status: 403, headers: FORUM_NO_STORE_HEADERS }
        ),
      };
    }
  }

  const perms = await resolveServerForumPermissions(request);
  if (!perms.authenticated || !perms.learner?.session) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          success: false,
          statusCategory: 'AUTHENTICATION_REQUIRED',
          errorCode: 'UNAUTHORIZED',
          message: 'Please sign in to access CastoLine community features.',
        },
        { status: 401, headers: FORUM_NO_STORE_HEADERS }
      ),
    };
  }

  if (options?.requireEmailVerified && !perms.emailVerified) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          success: false,
          statusCategory: 'AUTHORIZATION_REQUIRED',
          errorCode: 'UNVERIFIED_EMAIL',
          message: 'Please verify your email address before participating in the community.',
        },
        { status: 403, headers: FORUM_NO_STORE_HEADERS }
      ),
    };
  }

  return {
    ok: true,
    perms,
    session: perms.learner.session,
  };
}

export function requireForumModerator(perms: ForumPermissions): NextResponse | null {
  if (perms.isSuperadmin) {
    return null;
  }
  return NextResponse.json(
    {
      success: false,
      statusCategory: 'AUTHORIZATION_REQUIRED',
      errorCode: 'FORBIDDEN',
      message: 'Moderator or administrator permissions are required for this forum action.',
    },
    { status: 403, headers: FORUM_NO_STORE_HEADERS }
  );
}

export function validateForumGuidOrResponse(
  guid: string | undefined,
  label = 'CastoLine GUID'
): NextResponse | null {
  if (isValidCastoGuid(guid)) {
    return null;
  }
  return NextResponse.json(
    {
      success: false,
      statusCategory: 'VALIDATION_ERROR',
      errorCode: 'VALIDATION_ERROR',
      message: `A valid ${label} is required.`,
    },
    { status: 400, headers: FORUM_NO_STORE_HEADERS }
  );
}

export function forumTransportErrorResponse<T>(
  res: CastoForumTransportResponse<T>
): NextResponse {
  return NextResponse.json(
    {
      success: false,
      statusCategory: res.statusCategory,
      errorCode: res.errorCode,
      message: res.message,
      ...(res.gaps ? { gaps: res.gaps } : {}),
    },
    { status: res.httpStatus, headers: FORUM_NO_STORE_HEADERS }
  );
}

/**
 * Authoritatively resolves the target pathway for a CastoLine space when
 * enforcing RN/LPN isolation. Never trusts client-supplied pathway alone if
 * the space's own metadata identifies RN or LPN.
 */
export async function resolveCastoSpaceTargetPathway(params: {
  spaceGuid?: string;
  session: CastoSessionCredentials;
  siteMeta?: OptionalSiteMetadata;
  fallbackSpaceName?: string;
  fallbackPathway?: string | null;
}): Promise<ForumPathway> {
  if (params.spaceGuid && isValidCastoGuid(params.spaceGuid)) {
    const spaceRes = await fetchCastoForumSpace(
      params.spaceGuid,
      params.session,
      params.siteMeta
    );
    if (spaceRes.ok && spaceRes.data) {
      const fromSpace = resolveForumPathway({
        channelId: spaceRes.data.slug,
        cohortLabel: spaceRes.data.name,
      });
      if (fromSpace !== 'GENERAL') {
        return fromSpace;
      }
    }
  }

  return resolveForumPathway({
    cohortLabel: params.fallbackSpaceName,
    pathway: params.fallbackPathway,
  });
}

export function extractIdempotencyKey(
  request: NextRequest,
  body?: Record<string, unknown> | null
): string | undefined {
  const headerKey = request.headers.get('idempotency-key')?.trim();
  if (headerKey) return headerKey;
  if (body && typeof body.clientRequestId === 'string' && body.clientRequestId.trim()) {
    return body.clientRequestId.trim();
  }
  return undefined;
}
