/**
 * Google OAuth / OpenID Connect security helpers for QuizNurse.
 *
 * Provides:
 * - Strict upstream provider redirect URL allowlisting (prevents open redirect on OAuth initiation)
 * - Defense-in-depth OIDC ID token claim validation (iss, aud, exp, nonce, email_verified)
 * - Safe, structured error classification for all 15 Google Authentication UX states
 *   (never exposes raw OAuth error codes or internal stack traces to learners)
 * - OAuth transaction cookie helpers for initiation-to-callback continuity
 */

export const GOOGLE_OAUTH_TX_COOKIE = 'nurvia_oauth_tx';
export const GOOGLE_OAUTH_TX_MAX_AGE_SECONDS = 600; // 10 minutes

export const ALLOWED_GOOGLE_OAUTH_HOSTS = new Set([
  'accounts.google.com',
  'oauth2.googleapis.com',
]);

export const VALID_GOOGLE_ISSUERS = new Set([
  'https://accounts.google.com',
  'accounts.google.com',
]);

export type GoogleAuthErrorCode =
  | 'CANCELLED'
  | 'STATE_OR_EXPIRED'
  | 'ACCOUNT_LINKING_REQUIRED'
  | 'ALREADY_LINKED_ELSEWHERE'
  | 'EMAIL_UNVERIFIED'
  | 'PROVIDER_CONFIG_ERROR'
  | 'NETWORK_ERROR'
  | 'SESSION_ERROR'
  | 'CALLBACK_ERROR';

export interface ClassifiedGoogleAuthError {
  code: GoogleAuthErrorCode;
  title: string;
  message: string;
  recoveryAction: 'retry' | 'sign_in_email' | 'verify_email' | 'recover_account';
}

export interface GoogleOAuthTransaction {
  state: string;
  context: 'login' | 'register';
  returnTo: string;
  issuedAt: number;
}

/**
 * Validates that an upstream `Location` URL returned during Google OAuth initiation
 * points strictly to an allowlisted Google OAuth endpoint over HTTPS, or to the
 * application's own `/auth/social/complete` callback on the canonical origin.
 */
export function isAllowedGoogleProviderRedirectUrl(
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

  // Reject embedded credentials in redirect URLs
  if (parsed.username || parsed.password) return false;

  // 1. Official Google OAuth / OIDC authorization endpoints (HTTPS only)
  if (
    parsed.protocol === 'https:' &&
    ALLOWED_GOOGLE_OAUTH_HOSTS.has(parsed.hostname.toLowerCase())
  ) {
    const nestedRedirectUri = parsed.searchParams.get('redirect_uri');
    if (nestedRedirectUri) {
      try {
        const callbackUrl = new URL(nestedRedirectUri);
        const cbHost = callbackUrl.hostname.toLowerCase();
        // Never allow PrepFord callback leakage
        if (cbHost === 'prepford.com' || cbHost.endsWith('.prepford.com')) {
          return false;
        }
        // In non-localhost canonical environments (e.g. production), reject localhost/HTTP callbacks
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

  // 2. Application's own canonical social completion callback (e.g. backend error redirect)
  if (canonicalOrigin) {
    try {
      const canonical = new URL(canonicalOrigin);
      if (
        parsed.origin === canonical.origin &&
        parsed.pathname === '/auth/social/complete'
      ) {
        return true;
      }
    } catch {
      // Ignore malformed canonicalOrigin
    }
  }

  return false;
}

/**
 * Encodes an OAuth initiation transaction into a compact JSON string for an HttpOnly cookie.
 */
export function serializeOAuthTransaction(tx: GoogleOAuthTransaction): string {
  return JSON.stringify({
    s: tx.state,
    c: tx.context,
    r: tx.returnTo,
    t: tx.issuedAt,
  });
}

/**
 * Parses and validates an OAuth initiation transaction cookie payload.
 * Returns null if malformed or expired.
 */
export function parseOAuthTransaction(
  raw: string | null | undefined,
  nowMs = Date.now()
): GoogleOAuthTransaction | null {
  if (!raw || typeof raw !== 'string') return null;
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const state = typeof parsed.s === 'string' ? parsed.s.trim() : '';
    const context = parsed.c === 'register' ? 'register' : parsed.c === 'login' ? 'login' : null;
    const returnTo = typeof parsed.r === 'string' ? parsed.r.trim() : '';
    const issuedAt = typeof parsed.t === 'number' && Number.isFinite(parsed.t) ? parsed.t : 0;

    if (!state || !context || !returnTo || !issuedAt) return null;
    if (nowMs - issuedAt > GOOGLE_OAUTH_TX_MAX_AGE_SECONDS * 1000) return null;
    if (issuedAt - nowMs > 60_000) return null; // Reject far-future timestamps

    return { state, context, returnTo, issuedAt };
  } catch {
    return null;
  }
}

export interface GoogleIdTokenClaims {
  iss?: string;
  aud?: string | string[];
  sub?: string;
  email?: string;
  email_verified?: boolean | string;
  exp?: number;
  iat?: number;
  nonce?: string;
  name?: string;
  picture?: string;
}

export interface IdTokenValidationOptions {
  expectedAudience?: string;
  expectedNonce?: string;
  nowSeconds?: number;
  clockSkewSeconds?: number;
}

export interface IdTokenValidationResult {
  valid: boolean;
  errorCode?:
    | 'INVALID_TOKEN_FORMAT'
    | 'INVALID_ISSUER'
    | 'INVALID_AUDIENCE'
    | 'TOKEN_EXPIRED'
    | 'MISSING_SUBJECT'
    | 'INVALID_NONCE';
  message?: string;
  emailVerified?: boolean;
}

/**
 * Decodes the JWT payload segment for pre-flight structural/claim checks.
 * NOTE: Cryptographic signature verification against Google JWKS MUST still be
 * performed authoritatively by the backend before establishing a session.
 */
export function decodeJwtPayloadForPreflight(jwt: string): GoogleIdTokenClaims | null {
  if (!jwt || typeof jwt !== 'string') return null;
  const parts = jwt.trim().split('.');
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) {
    return null;
  }
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const json =
      typeof Buffer !== 'undefined'
        ? Buffer.from(padded, 'base64').toString('utf8')
        : atob(padded);
    const parsed = JSON.parse(json) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }
    return parsed as GoogleIdTokenClaims;
  } catch {
    return null;
  }
}

/**
 * Validates OIDC claims on a Google ID token (issuer, audience, expiry, subject, nonce).
 * Explicitly evaluates `email_verified` without assuming it is true.
 */
export function validateGoogleIdTokenClaims(
  claims: GoogleIdTokenClaims | null | undefined,
  options: IdTokenValidationOptions = {}
): IdTokenValidationResult {
  if (!claims || typeof claims !== 'object') {
    return {
      valid: false,
      errorCode: 'INVALID_TOKEN_FORMAT',
      message: 'Google authentication token is malformed.',
    };
  }

  if (!claims.iss || !VALID_GOOGLE_ISSUERS.has(claims.iss)) {
    return {
      valid: false,
      errorCode: 'INVALID_ISSUER',
      message: 'Google authentication token issuer is not trusted.',
    };
  }

  if (options.expectedAudience) {
    const audList = Array.isArray(claims.aud) ? claims.aud : claims.aud ? [claims.aud] : [];
    if (!audList.includes(options.expectedAudience)) {
      return {
        valid: false,
        errorCode: 'INVALID_AUDIENCE',
        message: 'Google authentication token audience does not match this application.',
      };
    }
  }

  const nowSec = options.nowSeconds ?? Math.floor(Date.now() / 1000);
  const skew = options.clockSkewSeconds ?? 60;
  if (typeof claims.exp !== 'number' || !Number.isFinite(claims.exp) || claims.exp + skew <= nowSec) {
    return {
      valid: false,
      errorCode: 'TOKEN_EXPIRED',
      message: 'Your Google sign-in token has expired. Please try again.',
    };
  }

  if (!claims.sub || typeof claims.sub !== 'string' || !claims.sub.trim()) {
    return {
      valid: false,
      errorCode: 'MISSING_SUBJECT',
      message: 'Google authentication token is missing a valid account subject.',
    };
  }

  if (options.expectedNonce && claims.nonce !== options.expectedNonce) {
    return {
      valid: false,
      errorCode: 'INVALID_NONCE',
      message: 'Google authentication nonce validation failed. Please try again.',
    };
  }

  const emailVerified = claims.email_verified === true;
  return {
    valid: true,
    emailVerified,
  };
}

/**
 * Transforms any raw Google OAuth / backend error string into a safe, learner-friendly
 * explanation without leaking internal OAuth error codes, tokens, or stack traces.
 */
export function classifyGoogleAuthError(rawError?: string | null): ClassifiedGoogleAuthError {
  const lower = (rawError || '').trim().toLowerCase();

  if (!lower) {
    return {
      code: 'CALLBACK_ERROR',
      title: 'Google sign-in could not be completed',
      message:
        'Google sign-in was cancelled or could not be completed. Your selected examination has been preserved.',
      recoveryAction: 'retry',
    };
  }

  if (
    lower.includes('access_denied') ||
    lower.includes('cancel') ||
    lower.includes('popup_closed') ||
    lower.includes('user_denied')
  ) {
    return {
      code: 'CANCELLED',
      title: 'Google sign-in cancelled',
      message:
        'Google sign-in was cancelled. You can try again or continue with your email and password.',
      recoveryAction: 'retry',
    };
  }

  if (
    lower.includes('already_linked') ||
    lower.includes('linked_to_another') ||
    lower.includes('provider_in_use') ||
    lower.includes('identity_collision') ||
    lower.includes('another account')
  ) {
    return {
      code: 'ALREADY_LINKED_ELSEWHERE',
      title: 'Google account already linked',
      message:
        'This Google account is already linked to another QuizNurse learner profile. Please sign in to that account or recover access.',
      recoveryAction: 'recover_account',
    };
  }

  if (
    lower.includes('link') ||
    lower.includes('conflict') ||
    lower.includes('already exists') ||
    lower.includes('email_exists') ||
    lower.includes('different provider') ||
    lower.includes('password_account')
  ) {
    return {
      code: 'ACCOUNT_LINKING_REQUIRED',
      title: 'Existing email account found',
      message:
        'An account with this email already exists using email and password. Please sign in with your password first to securely link Google.',
      recoveryAction: 'sign_in_email',
    };
  }

  if (
    lower.includes('unverified') ||
    lower.includes('email_not_verified') ||
    lower.includes('verification_required')
  ) {
    return {
      code: 'EMAIL_UNVERIFIED',
      title: 'Email verification required',
      message:
        'Your Google account email is not verified yet. Please verify your email address before accessing protected examinations.',
      recoveryAction: 'verify_email',
    };
  }

  if (
    lower.includes('state') ||
    lower.includes('nonce') ||
    lower.includes('expired') ||
    lower.includes('invalid_grant')
  ) {
    return {
      code: 'STATE_OR_EXPIRED',
      title: 'Sign-in session expired',
      message:
        'Your Google sign-in session expired or could not be verified. Please start Google sign-in again.',
      recoveryAction: 'retry',
    };
  }

  if (
    lower.includes('configuration') ||
    lower.includes('invalid_client') ||
    lower.includes('redirect_uri_mismatch') ||
    lower.includes('unauthorized_client') ||
    lower.includes('insecure_production_origin') ||
    lower.includes('provider_unavailable')
  ) {
    return {
      code: 'PROVIDER_CONFIG_ERROR',
      title: 'Google sign-in temporarily unavailable',
      message:
        'Google sign-in is temporarily unavailable right now. Please continue with your email and password.',
      recoveryAction: 'sign_in_email',
    };
  }

  if (
    lower.includes('network') ||
    lower.includes('timeout') ||
    lower.includes('econnrefused') ||
    lower.includes('fetch') ||
    lower.includes('unreachable')
  ) {
    return {
      code: 'NETWORK_ERROR',
      title: 'Connection interrupted',
      message:
        'We encountered a network interruption while connecting to Google sign-in. Please check your connection and try again.',
      recoveryAction: 'retry',
    };
  }

  if (
    lower.includes('session') ||
    lower.includes('unauthorized') ||
    lower.includes('invalid_token') ||
    lower.includes('rejected')
  ) {
    return {
      code: 'SESSION_ERROR',
      title: 'Session could not be verified',
      message:
        'Your Google sign-in could not be verified by the security service. Please try again or sign in with email.',
      recoveryAction: 'retry',
    };
  }

  return {
    code: 'CALLBACK_ERROR',
    title: 'Google sign-in failed',
    message:
      'We could not complete Google sign-in. Please try again or continue with your email and password.',
    recoveryAction: 'retry',
  };
}
