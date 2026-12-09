import { NextRequest, NextResponse } from 'next/server';
import {
  extractSiteMetadataFromRequestHeaders,
  lexmaCastoRequest,
} from '@/lib/lexmacasto/client';
import {
  getServerCastoSession,
  validateSameOriginRequest,
} from '@/lib/lexmacasto/session';
import type { CastoSessionCredentials } from '@/lib/lexmacasto/headers';

export interface DynamicSystemUserResponse<T = unknown> {
  message?: string;
  error?: string;
  data?: T;
}

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, private',
  Pragma: 'no-cache',
};

const TARGET_NAME = 'user';
const BASE_ROUTE = `/api/castoline/system/${TARGET_NAME}`;

async function resolveSession(req: NextRequest): Promise<CastoSessionCredentials | null> {
  const cookieSession = await getServerCastoSession();
  const headerLine = req.headers.get('x-casto-line')?.trim();
  const headerBadge = req.headers.get('x-casto-badge')?.trim();

  if (headerLine && headerBadge) {
    return { castoLine: headerLine, castoBadge: headerBadge };
  }
  if (cookieSession) {
    return {
      castoLine: headerLine || cookieSession.castoLine,
      castoBadge: headerBadge || cookieSession.castoBadge,
    };
  }
  return null;
}

async function forwardToBackend(
  req: NextRequest,
  method: 'POST' | 'PUT' | 'DELETE' | 'GET',
  backendPath: string
): Promise<NextResponse> {
  if (method !== 'GET') {
    const csrf = validateSameOriginRequest(req);
    if (!csrf.ok) {
      return NextResponse.json(
        { error: csrf.reason, message: csrf.reason, errorCode: 'CSRF_REJECTED' },
        { status: 403, headers: NO_STORE_HEADERS }
      );
    }
  }

  let body: unknown = undefined;
  if (method !== 'GET') {
    body = await req.json().catch(() => ({}));
  }

  const queryParams = method === 'GET' ? new URL(req.url).searchParams.toString() : '';
  const targetPath = `${backendPath}${queryParams ? `?${queryParams}` : ''}`;
  const session = await resolveSession(req);
  const siteMeta = extractSiteMetadataFromRequestHeaders(req.headers, '/api/users/user');

  const result = await lexmaCastoRequest<DynamicSystemUserResponse>(targetPath, {
    method,
    body,
    session,
    siteMeta,
  });

  if (!result.ok) {
    return NextResponse.json(
      {
        error: result.message,
        message: result.message,
        errorCode: result.errorCode,
        errors: result.errors,
      },
      { status: result.status, headers: NO_STORE_HEADERS }
    );
  }

  const responseBody: DynamicSystemUserResponse =
    result.data && typeof result.data === 'object'
      ? result.data
      : { message: result.message };

  return NextResponse.json(responseBody, {
    status: result.status,
    headers: NO_STORE_HEADERS,
  });
}

export async function POST(req: NextRequest) {
  return forwardToBackend(req, 'POST', `${BASE_ROUTE}/store`);
}

export async function PUT(req: NextRequest) {
  return forwardToBackend(req, 'PUT', `${BASE_ROUTE}/update`);
}

export async function DELETE(req: NextRequest) {
  return forwardToBackend(req, 'DELETE', `${BASE_ROUTE}/delete`);
}

export async function GET(req: NextRequest) {
  const fetchtype = new URL(req.url).searchParams.get('fetchtype');

  if (fetchtype === 'current') {
    const session = await resolveSession(req);
    if (!session) {
      return NextResponse.json(
        { error: 'Authentication is required.', data: null },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }

    return forwardToBackend(req, 'GET', `${BASE_ROUTE}/list/current`);
  }

  if (fetchtype === 'absolute') {
    return forwardToBackend(req, 'GET', `${BASE_ROUTE}/list/absolute`);
  }

  if (fetchtype === 'distinct') {
    return forwardToBackend(req, 'GET', `${BASE_ROUTE}/list/distinct`);
  }

  if (fetchtype === 'relative') {
    return forwardToBackend(req, 'GET', `${BASE_ROUTE}/list/relative`);
  }

  return NextResponse.json(
    { error: 'Invalid Fetchtype' },
    { status: 400, headers: NO_STORE_HEADERS }
  );
}
