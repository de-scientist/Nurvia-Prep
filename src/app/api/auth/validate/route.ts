import { NextRequest, NextResponse } from 'next/server';
import { LEXMACASTO_AUTH_ENDPOINTS } from '@/lib/lexmacasto/contracts';
import { extractSiteMetadataFromRequestHeaders, lexmaCastoRequest } from '@/lib/lexmacasto/client';
import { getServerCastoSession } from '@/lib/lexmacasto/session';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' };
const GUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SAFE_CONTEXT_PATTERN = /^[a-z0-9_-]{1,64}$/i;

export async function GET(request: NextRequest) {
  const token = (request.nextUrl.searchParams.get('token') || '').trim();
  const context = (request.nextUrl.searchParams.get('context') || '').trim();
  const userGuidId = (request.nextUrl.searchParams.get('userGuidId') || '').trim();
  const email = (request.nextUrl.searchParams.get('email') || '').trim();

  if (!token || !context) {
    return NextResponse.json(
      { success: false, message: 'Both token and context query parameters are required.', errorCode: 'VALIDATION_ERROR' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  if (!SAFE_CONTEXT_PATTERN.test(context)) {
    return NextResponse.json(
      { success: false, message: 'Invalid verification context.', errorCode: 'VALIDATION_ERROR' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  if (userGuidId && !GUID_PATTERN.test(userGuidId)) {
    return NextResponse.json(
      { success: false, message: 'Invalid user identifier format.', errorCode: 'VALIDATION_ERROR' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const params = new URLSearchParams({
    token: token.slice(0, 512),
    context: context.slice(0, 128),
  });
  if (userGuidId) {
    params.set('userGuidId', userGuidId.slice(0, 128));
  }
  if (email) {
    params.set('email', email.slice(0, 256));
  }

  const session = await getServerCastoSession();
  const siteMeta = extractSiteMetadataFromRequestHeaders(request.headers, '/api/auth/validate');

  const result = await lexmaCastoRequest(`${LEXMACASTO_AUTH_ENDPOINTS.SUPPORT_VALIDATE}?${params.toString()}`, {
    method: 'GET',
    session,
    siteMeta,
  });

  if (!result.ok) {
    return NextResponse.json(
      {
        success: false,
        message: result.message,
        errorCode: result.errorCode,
        errors: result.errors,
      },
      { status: result.status, headers: NO_STORE_HEADERS }
    );
  }

  return NextResponse.json(result.data ?? { success: true, message: result.message }, {
    headers: NO_STORE_HEADERS,
  });
}
