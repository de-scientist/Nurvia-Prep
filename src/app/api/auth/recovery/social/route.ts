import { NextRequest, NextResponse } from 'next/server';
import { LEXMACASTO_EXTRA_ENDPOINTS } from '@/lib/lexmacasto/contracts';
import {
  extractSiteMetadataFromRequestHeaders,
  lexmaCastoRequest,
} from '@/lib/lexmacasto/client';
import {
  getServerCastoSession,
  validateSameOriginRequest,
} from '@/lib/lexmacasto/session';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, private',
  Pragma: 'no-cache',
};

// Type definitions for incoming social account recovery request
export type SocialRecoveryRequest =
  | {
    step: 'request';
    email: string;
    context: 'social';
  }
  | {
    step: 'verify';
    email: string;
    code: string;
    context: 'social';
  }
  | {
    step: 'reset';
    email: string;
    code: string;
    context: 'social';
    loginMethod: 'password' | 'pin' | 'both';
    password?: string;
    passwordConfirmation?: string;
    pin?: string;
    pinConfirmation?: string;
  };

// Expected backend response type
export interface RecoveryResponse {
  redirect_url?: string;
  error?: string;
  message?: string;
}

export async function POST(req: NextRequest) {
  const csrf = validateSameOriginRequest(req);
  if (!csrf.ok) {
    return NextResponse.json(
      { success: false, error: csrf.reason, message: csrf.reason, errorCode: 'CSRF_REJECTED' },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  let body: SocialRecoveryRequest;
  try {
    body = (await req.json()) as SocialRecoveryRequest;
  } catch {
    return NextResponse.json(
      { success: false, error: 'Invalid JSON request body.', message: 'Invalid JSON request body.' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  if (!body || typeof body !== 'object' || Array.isArray(body) || typeof body.email !== 'string' || !body.email.trim()) {
    return NextResponse.json(
      { success: false, error: 'Email address is required.', message: 'Email address is required.' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const session = await getServerCastoSession();
  const siteMeta = extractSiteMetadataFromRequestHeaders(req.headers, '/api/auth/recovery/social');

  const result = await lexmaCastoRequest<Record<string, unknown>>(
    LEXMACASTO_EXTRA_ENDPOINTS.RECOVERY_SOCIAL,
    {
      method: 'POST',
      body,
      session,
      siteMeta,
    }
  );

  if (!result.ok) {
    return NextResponse.json(
      {
        success: false,
        error: result.message || 'Social recovery request failed.',
        message: result.message || 'Social recovery request failed.',
        errorCode: result.errorCode,
        errors: result.errors,
      },
      { status: result.status, headers: NO_STORE_HEADERS }
    );
  }

  const responsePayload =
    result.data && typeof result.data === 'object' ? result.data : { message: result.message };

  return NextResponse.json(responsePayload, {
    status: result.status,
    headers: NO_STORE_HEADERS,
  });
}