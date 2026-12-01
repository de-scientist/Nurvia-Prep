import { NextRequest, NextResponse } from 'next/server';
import {
  buildCurrentUserEndpointPath,
  type LexmaCastoAuthUserRaw,
} from '@/lib/lexmacasto/contracts';
import {
  extractRawUserFromPayload,
  extractSiteMetadataFromRequestHeaders,
  lexmaCastoRequest,
  sanitizeAuthUser,
} from '@/lib/lexmacasto/client';
import { clearServerCastoSession, getServerCastoSession } from '@/lib/lexmacasto/session';
import { invalidateLearnerIdentityCache } from '@/lib/attempts/auth-helper';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' };

export async function GET(request: NextRequest) {
  const session = await getServerCastoSession();
  if (!session) {
    return NextResponse.json(
      { success: false, message: 'Not authenticated.', errorCode: 'UNAUTHORIZED' },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  const siteMeta = extractSiteMetadataFromRequestHeaders(request.headers, '/api/auth/me');
  const result = await lexmaCastoRequest<{
    user?: LexmaCastoAuthUserRaw;
    items?: LexmaCastoAuthUserRaw[];
    data?: LexmaCastoAuthUserRaw | { user?: LexmaCastoAuthUserRaw; items?: LexmaCastoAuthUserRaw[] };
  } & LexmaCastoAuthUserRaw>(buildCurrentUserEndpointPath(), {
    method: 'GET',
    session,
    siteMeta,
  });

  if (!result.ok || !result.data) {
    const response = NextResponse.json(
      {
        success: false,
        message: result.message,
        errorCode: result.errorCode,
      },
      { status: result.status, headers: NO_STORE_HEADERS }
    );
    // Only clear HttpOnly session cookies when the backend authoritatively rejects
    // the session (401). Transient 5xx/network outages must not destroy a valid session.
    if (result.status === 401) {
      clearServerCastoSession(response);
      invalidateLearnerIdentityCache(session);
    }
    return response;
  }

  const rawUser = extractRawUserFromPayload(result.data);
  const sanitizedUser = sanitizeAuthUser(rawUser);

  if (!sanitizedUser) {
    const response = NextResponse.json(
      {
        success: false,
        message: 'Unable to verify authenticated user profile.',
        errorCode: 'UNAUTHORIZED',
      },
      { status: 401, headers: NO_STORE_HEADERS }
    );
    clearServerCastoSession(response);
    invalidateLearnerIdentityCache(session);
    return response;
  }

  if (sanitizedUser.emailVerified === true) {
    invalidateLearnerIdentityCache(session);
  }

  const verificationStatus =
    sanitizedUser.emailVerified === true
      ? 'verified'
      : sanitizedUser.emailVerified === false
        ? 'unverified'
        : 'unknown';

  return NextResponse.json(
    {
      success: true,
      message: 'OK',
      data: sanitizedUser,
      verificationStatus,
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
