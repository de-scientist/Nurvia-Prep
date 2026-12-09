import { NextRequest, NextResponse } from 'next/server';
import {
  extractSiteMetadataFromRequestHeaders,
  lexmaCastoRequest,
} from '@/lib/lexmacasto/client';
import { validateSameOriginRequest } from '@/lib/lexmacasto/session';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, private',
  Pragma: 'no-cache',
};

export async function POST(request: NextRequest) {
  const csrf = validateSameOriginRequest(request);
  if (!csrf.ok) {
    return NextResponse.json(
      { success: false, message: csrf.reason, errorCode: 'CSRF_REJECTED' },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  let body: { token?: unknown; newPassword?: unknown } | null = null;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, message: 'Invalid JSON request body.', errorCode: 'BAD_REQUEST' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return NextResponse.json(
      { success: false, message: 'Invalid request payload.', errorCode: 'BAD_REQUEST' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const token = typeof body.token === 'string' ? body.token.trim() : '';
  const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';

  if (!token) {
    return NextResponse.json(
      {
        success: false,
        message: 'A valid password reset token is required.',
        errorCode: 'VALIDATION_ERROR',
      },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  if (!newPassword || newPassword.length < 12) {
    return NextResponse.json(
      {
        success: false,
        message: 'Use at least 12 characters for your new password.',
        errorCode: 'VALIDATION_ERROR',
      },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const siteMeta = extractSiteMetadataFromRequestHeaders(
    request.headers,
    '/api/auth/reset-password'
  );

  const result = await lexmaCastoRequest('/api/castoline/auth/reset-password', {
    method: 'POST',
    body: {
      token,
      newPassword,
    },
    siteMeta,
  });

  if (!result.ok) {
    return NextResponse.json(
      {
        success: false,
        message:
          result.message ||
          'This password reset token has expired or is invalid. Please request a new link.',
        errorCode: result.errorCode || 'RESET_FAILED',
      },
      { status: result.status, headers: NO_STORE_HEADERS }
    );
  }

  return NextResponse.json(
    {
      success: true,
      message: result.message || 'Your password has been successfully updated. You may now sign in.',
    },
    { status: 200, headers: NO_STORE_HEADERS }
  );
}
