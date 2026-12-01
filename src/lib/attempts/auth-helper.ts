import { NextRequest } from 'next/server';
import { getServerCastoSession } from '@/lib/lexmacasto/session';
import type { CastoSessionCredentials } from '@/lib/lexmacasto/headers';
import {
  extractRawUserFromPayload,
  extractSiteMetadataFromRequestHeaders,
  lexmaCastoRequest,
  sanitizeAuthUser,
} from '@/lib/lexmacasto/client';
import { buildCurrentUserEndpointPath, type LexmaCastoAuthUserRaw } from '@/lib/lexmacasto/contracts';

export const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, private',
  Pragma: 'no-cache',
};

interface CachedIdentity {
  baseUserId: string;
  guidId?: string;
  email?: string;
  role?: string;
  emailVerified?: boolean;
  expiresAt: number;
}

const IDENTITY_TTL_MS = 60_000;
const globalIdentityCache = globalThis as typeof globalThis & {
  __nurviaLearnerIdentityCache?: Map<string, CachedIdentity>;
};

function getIdentityCache(): Map<string, CachedIdentity> {
  if (!globalIdentityCache.__nurviaLearnerIdentityCache) {
    globalIdentityCache.__nurviaLearnerIdentityCache = new Map();
  }
  return globalIdentityCache.__nurviaLearnerIdentityCache;
}

function buildIdentityCacheKey(session: CastoSessionCredentials): string {
  return `${session.castoBadge}:${session.castoLine.slice(-16)}`;
}

/**
 * Invalidates the short-lived server-side learner identity cache for a session
 * (e.g., immediately after email verification succeeds or session expires).
 */
export function invalidateLearnerIdentityCache(session?: CastoSessionCredentials | null): void {
  if (!session) return;
  getIdentityCache().delete(buildIdentityCacheKey(session));
}

/**
 * Resolves the authoritative authenticated learner identity for exam attempts.
 * Prefers the backend user's canonical `guidId` / `id` (with short 60s TTL cache for
 * positively verified accounts only — unverified/indeterminate accounts always recheck
 * so verification updates take effect immediately).
 */
export async function resolveAttemptLearner(
  request: NextRequest
): Promise<{
  userId: string;
  guidId?: string;
  email?: string;
  role?: string;
  emailVerified?: boolean;
  session: CastoSessionCredentials;
} | null> {
  const session = await getServerCastoSession();
  if (!session) {
    return null;
  }

  const cacheKey = buildIdentityCacheKey(session);
  const cache = getIdentityCache();
  const cached = cache.get(cacheKey);
  let resolved: CachedIdentity | undefined =
    cached && cached.expiresAt > Date.now() && cached.emailVerified === true
      ? cached
      : undefined;

  if (!resolved) {
    let baseUserId = session.castoBadge;
    let guidId: string | undefined;
    let email: string | undefined;
    let role: string | undefined;
    let emailVerified: boolean | undefined;

    try {
      const siteMeta = extractSiteMetadataFromRequestHeaders(
        request.headers,
        request.nextUrl.pathname || '/api/attempts'
      );
      const userRes = await lexmaCastoRequest<Record<string, unknown>>(
        buildCurrentUserEndpointPath(),
        {
          method: 'GET',
          session,
          siteMeta,
        }
      );

      if (userRes.ok && userRes.data) {
        const extracted = extractRawUserFromPayload(userRes.data);
        const u = (extracted ?? userRes.data.data ?? userRes.data) as Record<string, unknown>;
        const sanitized = sanitizeAuthUser(extracted ?? (u as LexmaCastoAuthUserRaw));
        if (sanitized) {
          emailVerified = sanitized.emailVerified;
          guidId = sanitized.guidId;
          email = sanitized.email || undefined;
          role = sanitized.role || undefined;
          if (sanitized.guidId) {
            baseUserId = sanitized.guidId;
          } else if (sanitized.id) {
            baseUserId = sanitized.id;
          }
        } else {
          const rawGuid = u.guidId ?? u.userGuidId;
          const rawId = u.id;
          if (typeof rawGuid === 'string' && rawGuid.trim()) {
            guidId = rawGuid.trim();
            baseUserId = guidId;
          } else if (rawId !== undefined && rawId !== null && String(rawId).trim()) {
            baseUserId = String(rawId).trim();
          }
          if (typeof u.email === 'string') {
            email = u.email;
          }
          if (typeof u.role === 'string') {
            role = u.role;
          } else if (Array.isArray(u.roles) && u.roles.length > 0) {
            const firstRole = u.roles[0] as Record<string, unknown> | string;
            role =
              typeof firstRole === 'string'
                ? firstRole
                : typeof firstRole?.name === 'string'
                  ? firstRole.name
                  : undefined;
          }
        }
      }
    } catch {
      // Fallback to session.castoBadge when backend profile check transiently fails
    }

    resolved = {
      baseUserId,
      guidId,
      email,
      role,
      emailVerified,
      expiresAt: Date.now() + IDENTITY_TTL_MS,
    };
    if (emailVerified === true) {
      cache.set(cacheKey, resolved);
    } else {
      cache.delete(cacheKey);
    }
  }

  // Preserve test-partition isolation header for integration & security test suites
  const partition = request.headers.get('x-nurvia-test-partition');
  const userId = partition ? `${resolved.baseUserId}:${partition}` : resolved.baseUserId;

  return {
    userId,
    guidId: resolved.guidId,
    email: resolved.email,
    role: resolved.role,
    emailVerified: resolved.emailVerified,
    session,
  };
}
