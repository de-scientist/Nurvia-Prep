/**
 * Hardened server-side OAuth initiation helper for non-Google social providers
 * (Apple, Facebook, GitHub, LinkedIn, Microsoft).
 *
 * Reuses QuizNurse's centralized configuration, site-header, challenge, and
 * destination-sanitization infrastructure without touching Google OAuth/OneTap.
 */

import { NextRequest, NextResponse } from 'next/server';
import {
  BackendConfigurationError,
  CANONICAL_PRODUCTION_ORIGIN,
  resolveApplicationIdentity,
  resolveBackendBaseUrl,
  resolveCanonicalOrigin,
} from '@/lib/api-config.mjs';
import { extractSiteMetadataFromRequestHeaders } from '@/lib/lexmacasto/client';
import { buildSiteHeaders, sanitizeHeaderValue } from '@/lib/lexmacasto/headers';
import { getTemporaryChallenge } from '@/lib/auth/temporaryChallenge';
import { sanitizeInternalDestination } from '@/lib/subscriptions/destination-sanitizer';

export type ConsolidatedSocialProvider =
  | 'apple'
  | 'facebook'
  | 'github'
  | 'linkedin'
  | 'microsoft';

interface SocialProviderSpec {
  label: string;
  allowedHosts: ReadonlySet<string>;
}

export const SOCIAL_PROVIDER_SPECS: Readonly<Record<ConsolidatedSocialProvider, SocialProviderSpec>> = {
  apple: {
    label: 'Apple',
    allowedHosts: new Set(['appleid.apple.com']),
  },
  facebook: {
    label: 'Facebook',
    allowedHosts: new Set(['www.facebook.com', 'facebook.com', 'm.facebook.com']),
  },
  github: {
    label: 'GitHub',
    allowedHosts: new Set(['github.com']),
  },
  linkedin: {
    label: 'LinkedIn',
    allowedHosts: new Set(['www.linkedin.com', 'linkedin.com']),
  },
  microsoft: {
    label: 'Microsoft',
    allowedHosts: new Set(['login.microsoftonline.com', 'login.live.com']),
  },
};

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, private',
  Pragma: 'no-cache',
};

const INITIATION_TIMEOUT_MS = 15_000;

/**
 * Validates that an upstream `Location` URL returned during social OAuth initiation
 * points strictly to an allowlisted HTTPS authorization host for the given provider,
 * or to the application's own `/auth/social/complete` callback on the canonical origin.
 */
export function isAllowedSocialProviderRedirectUrl(
  provider: ConsolidatedSocialProvider,
  rawUrl: string | null | undefined,
  canonicalOrigin?: string
): boolean {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed || /[\r\n\0\x01-\x1F\x7F]/.test(trimmed)) return false;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }

  if (parsed.username || parsed.password) return false;

  const spec = SOCIAL_PROVIDER_SPECS[provider];
  if (parsed.protocol === 'https:' && spec.allowedHosts.has(parsed.hostname.toLowerCase())) {
    const nestedRedirectUri = parsed.searchParams.get('redirect_uri');
    if (nestedRedirectUri) {
      try {
        const callbackUrl = new URL(nestedRedirectUri);
        const cbHost = callbackUrl.hostname.toLowerCase();
        if (cbHost === 'prepford.com' || cbHost.endsWith('.prepford.com')) {
          return false;
        }
        const isLocalCanonical =
          canonicalOrigin &&
          (canonicalOrigin.includes('localhost') || canonicalOrigin.includes('127.0.0.1'));
        if (!isLocalCanonical) {
          if (cbHost === 'localhost' || cbHost === '127.0.0.1' || callbackUrl.protocol !== 'https:') {
            return false;
          }
        }
      } catch {
        return false;
      }
    }
    return true;
  }

  if (canonicalOrigin) {
    try {
      const canonical = new URL(canonicalOrigin);
      if (parsed.origin === canonical.origin && parsed.pathname === '/auth/social/complete') {
        return true;
      }
    } catch {
      // Ignore malformed canonicalOrigin
    }
  }

  return false;
}

function buildSafeFailureTarget(
  req: NextRequest,
  canonicalOrigin: string,
  safeRedirectPath: string
): URL {
  const referer = req.headers.get('referer');
  let target: URL;
  try {
    target = referer ? new URL(referer) : new URL('/sign-in', canonicalOrigin);
    if (target.origin !== canonicalOrigin && target.origin !== req.nextUrl.origin) {
      target = new URL('/sign-in', canonicalOrigin);
    }
    if (
      target.pathname !== '/sign-in' &&
      target.pathname !== '/sign-up' &&
      target.pathname !== '/auth/login' &&
      target.pathname !== '/auth/register'
    ) {
      target = new URL('/sign-in', canonicalOrigin);
    }
  } catch {
    target = new URL('/sign-in', canonicalOrigin);
  }

  if (safeRedirectPath && safeRedirectPath !== '/learner' && !target.searchParams.has('returnTo')) {
    target.searchParams.set('returnTo', safeRedirectPath);
  }
  return target;
}

/**
 * Handles GET `/api/auth/social/{provider}` initiation through the hardened
 * QuizNurse server-side CastoLine configuration and site-header pipeline.
 */
export async function handleSocialAuthInitiation(
  req: NextRequest,
  provider: ConsolidatedSocialProvider
): Promise<NextResponse> {
  const spec = SOCIAL_PROVIDER_SPECS[provider];
  const searchParams = req.nextUrl.searchParams;
  const rawRedirectPath = searchParams.get('redirectPath') || searchParams.get('returnTo') || '';
  const safeRedirectPath = sanitizeInternalDestination(rawRedirectPath) || '/learner';
  const context = searchParams.get('context') === 'register' ? 'register' : 'login';
  const isProduction = process.env.NODE_ENV === 'production';

  let canonicalOrigin = CANONICAL_PRODUCTION_ORIGIN;
  try {
    canonicalOrigin = resolveCanonicalOrigin(process.env);
  } catch {
    canonicalOrigin = isProduction ? CANONICAL_PRODUCTION_ORIGIN : req.nextUrl.origin;
  }

  let providerUrl: string | null = null;

  try {
    const backendBaseUrl = resolveBackendBaseUrl(process.env);
    const identity = resolveApplicationIdentity(process.env);

    const forwardedParams = new URLSearchParams({
      context,
      role: 'Learner',
      dashboardName: 'web',
      challenge: getTemporaryChallenge(context === 'register' ? 'register' : 'standard_login'),
      redirectPath: safeRedirectPath,
    });
    const fingerprint = sanitizeHeaderValue(searchParams.get('fingerprint'), 128);
    const ipAddress = sanitizeHeaderValue(searchParams.get('ipAddress'), 64);
    if (fingerprint) forwardedParams.set('fingerprint', fingerprint);
    if (ipAddress) forwardedParams.set('ipAddress', ipAddress);

    const routePath = `/api/auth/social/${provider}`;
    const backendUrl = `${backendBaseUrl}/api/castoline/auth/social/${provider}?${forwardedParams.toString()}`;
    const siteMeta = extractSiteMetadataFromRequestHeaders(req.headers, routePath);
    const siteHeaders = buildSiteHeaders(identity, siteMeta);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(new Error('Social auth initiation timed out')), INITIATION_TIMEOUT_MS);

    let backendResponse: Response;
    try {
      backendResponse = await fetch(backendUrl, {
        redirect: 'manual',
        headers: {
          ...siteHeaders,
          'x-site-domain': canonicalOrigin,
        },
        signal: controller.signal,
        cache: 'no-store',
      });
    } finally {
      clearTimeout(timer);
    }

    const candidateLocation = backendResponse.headers.get('location');
    if (candidateLocation && isAllowedSocialProviderRedirectUrl(provider, candidateLocation, canonicalOrigin)) {
      providerUrl = candidateLocation;
    } else if (candidateLocation) {
      console.error(`Social route (${spec.label}) rejected unallowlisted upstream redirect target.`);
    } else {
      console.error(`Social route (${spec.label}): backend did not return a Location header`, {
        status: backendResponse.status,
      });
    }
  } catch (err) {
    if (err instanceof BackendConfigurationError) {
      console.error(`Social route (${spec.label}) configuration error:`, err.code);
    } else {
      console.error(`Social route (${spec.label}) upstream connection failed.`);
    }
  }

  if (!providerUrl) {
    const target = buildSafeFailureTarget(req, canonicalOrigin, safeRedirectPath);
    const response = NextResponse.redirect(target, { status: 302, headers: NO_STORE_HEADERS });
    response.cookies.set('socialError', `Failed Sign In with ${spec.label} - Kindly Continue with Email.`, {
      maxAge: 45,
      path: '/',
      sameSite: 'lax',
      secure: isProduction,
    });
    return response;
  }

  return NextResponse.redirect(providerUrl, { status: 302, headers: NO_STORE_HEADERS });
}
