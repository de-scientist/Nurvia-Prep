import { NextRequest, NextResponse } from 'next/server';
import {
  buildCurrentUserEndpointPath,
  type LexmaCastoAuthUserRaw,
} from '@/lib/lexmacasto/contracts';
import {
  extractSiteMetadataFromRequestHeaders,
  lexmaCastoRequest,
  sanitizeAuthUser,
} from '@/lib/lexmacasto/client';
import { STAFF_ROLES } from '@/lib/lexmacasto/proxy-allowlist';
import { getServerCastoSession } from '@/lib/lexmacasto/session';
import { isHttpsBackendUrl, resolveBackendBaseUrl } from '@/lib/api-config.mjs';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, private',
  Pragma: 'no-cache',
};

export async function GET(request: NextRequest) {
  const session = await getServerCastoSession();
  if (!session) {
    return NextResponse.json(
      {
        success: false,
        errorCode: 'UNAUTHORIZED',
        message: 'Authentication is required.',
      },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  const siteMeta = extractSiteMetadataFromRequestHeaders(
    request.headers,
    '/api/system/backends'
  );
  const currentUserRes = await lexmaCastoRequest<
    LexmaCastoAuthUserRaw | { data?: LexmaCastoAuthUserRaw }
  >(buildCurrentUserEndpointPath(), {
    method: 'GET',
    session,
    siteMeta,
  });

  if (!currentUserRes.ok || !currentUserRes.data) {
    return NextResponse.json(
      {
        success: false,
        errorCode: 'UNAUTHORIZED',
        message: 'Authentication is required.',
      },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  const rawUser =
    'data' in currentUserRes.data &&
    currentUserRes.data.data &&
    typeof currentUserRes.data.data === 'object'
      ? currentUserRes.data.data
      : (currentUserRes.data as LexmaCastoAuthUserRaw);
  const user = sanitizeAuthUser(rawUser);

  if (!user || !STAFF_ROLES.has(user.role.toLowerCase())) {
    return NextResponse.json(
      {
        success: false,
        errorCode: 'FORBIDDEN',
        message: 'Staff privileges are required.',
      },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  let isHttps = false;
  let dotnetConfigured = false;
  try {
    const resolved = resolveBackendBaseUrl(process.env, { requireHttps: false });
    dotnetConfigured = Boolean(resolved);
    isHttps = isHttpsBackendUrl(resolved);
  } catch {
    dotnetConfigured = false;
    isHttps = false;
  }

  return NextResponse.json(
    {
      success: true,
      active: process.env.SKEW_LINE_ACTIVE_BACKEND ?? 'dotnet',
      configured: {
        dotnet: dotnetConfigured,
        fastapi: Boolean(process.env.SKEW_LINE_FASTAPI_BASE_URL?.trim()),
        laravel: Boolean(process.env.SKEW_LINE_LARAVEL_BASE_URL?.trim()),
      },
      isHttps,
    },
    { status: 200, headers: NO_STORE_HEADERS }
  );
}
