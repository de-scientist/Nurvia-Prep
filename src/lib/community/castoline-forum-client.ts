/**
 * QUIZNURSE — Phase O Server-Side CastoLine Forum Client
 *
 * Reuses `lexmaCastoRequest` and `CastoSessionCredentials` from `@/lib/lexmacasto`.
 * Never creates a competing HTTP client, never duplicates header construction,
 * and never exposes CastoLine credentials to browser bundles.
 */

import type { NextRequest } from 'next/server';
import {
  extractSiteMetadataFromRequestHeaders,
  lexmaCastoRequest,
  type LexmaCastoResult,
  type NormalizedBackendErrorCode,
} from '@/lib/lexmacasto/client';
import type { CastoSessionCredentials, OptionalSiteMetadata } from '@/lib/lexmacasto/headers';
import {
  buildCastoForumPath,
  getCastoForumRouteContract,
  type CastoForumRouteId,
} from './castoline-forum-contracts';
import {
  adaptCastoForumMe,
  adaptCastoForumMembers,
  adaptCastoForumMessages,
  adaptCastoForumSpace,
  adaptCastoForumSpaces,
  adaptCastoForumUsers,
  adaptCastoForumWriteAck,
  type AdapterResult,
  type CastoForumMemberSummary,
  type CastoForumPaginationMeta,
  type CastoForumSpaceSummary,
  type CastoForumUserContext,
  type CastoForumWriteAck,
} from './castoline-forum-adapter';
import type { CommunityPostDetailDto } from '@/lib/api-types';

export type NormalizedForumTransportStatus =
  | 'OK'
  | 'AUTHENTICATION_REQUIRED'
  | 'AUTHORIZATION_REQUIRED'
  | 'NOT_FOUND'
  | 'VALIDATION_ERROR'
  | 'RATE_LIMITED'
  | 'BACKEND_UNAVAILABLE'
  | 'UNSUPPORTED'
  | 'UNEXPECTED_RESPONSE';

export interface CastoForumTransportResponse<T> {
  ok: boolean;
  httpStatus: number;
  statusCategory: NormalizedForumTransportStatus;
  errorCode: NormalizedBackendErrorCode | 'CONTRACT_INCOMPLETE' | 'UNSUPPORTED';
  message: string;
  data?: T;
  gaps?: string[];
  pagination?: CastoForumPaginationMeta;
}

export function normalizeCastoForumBackendFailure(
  res: LexmaCastoResult<unknown>
): CastoForumTransportResponse<never> {
  const code = res.errorCode ?? 'BACKEND_ERROR';
  if (res.status === 401 || code === 'UNAUTHORIZED' || code === 'SESSION_EXPIRED' || code === 'INVALID_CREDENTIALS') {
    return {
      ok: false,
      httpStatus: 401,
      statusCategory: 'AUTHENTICATION_REQUIRED',
      errorCode: code,
      message: res.message || 'Authentication is required to access CastoLine forum.',
    };
  }
  if (res.status === 403 || code === 'FORBIDDEN') {
    return {
      ok: false,
      httpStatus: 403,
      statusCategory: 'AUTHORIZATION_REQUIRED',
      errorCode: code,
      message: res.message || 'You do not have permission to access this forum resource.',
    };
  }
  if (res.status === 404 || code === 'NOT_FOUND') {
    return {
      ok: false,
      httpStatus: 404,
      statusCategory: 'NOT_FOUND',
      errorCode: code,
      message: res.message || 'Forum resource not found.',
    };
  }
  if (res.status === 400 || res.status === 422 || code === 'VALIDATION_ERROR') {
    return {
      ok: false,
      httpStatus: 400,
      statusCategory: 'VALIDATION_ERROR',
      errorCode: code,
      message: res.message || 'Invalid forum request.',
    };
  }
  if (res.status === 429 || code === 'RATE_LIMITED') {
    return {
      ok: false,
      httpStatus: 429,
      statusCategory: 'RATE_LIMITED',
      errorCode: code,
      message: res.message || 'Too many forum requests. Please try again shortly.',
    };
  }
  if (code === 'UNEXPECTED_RESPONSE') {
    return {
      ok: false,
      httpStatus: 502,
      statusCategory: 'UNEXPECTED_RESPONSE',
      errorCode: code,
      message: res.message || 'Unexpected response format from CastoLine forum.',
    };
  }
  return {
    ok: false,
    httpStatus: res.status >= 500 ? res.status : 503,
    statusCategory: 'BACKEND_UNAVAILABLE',
    errorCode: code,
    message: res.message || 'CastoLine forum service is currently unavailable.',
  };
}

function wrapAdaptedResult<T>(
  adapted: AdapterResult<T>,
  httpStatus = 200
): CastoForumTransportResponse<T> {
  if (!adapted.ok) {
    return {
      ok: false,
      httpStatus: 502,
      statusCategory: adapted.errorCode === 'CONTRACT_INCOMPLETE' ? 'UNSUPPORTED' : 'UNEXPECTED_RESPONSE',
      errorCode: adapted.errorCode,
      message: adapted.message,
    };
  }
  return {
    ok: true,
    httpStatus,
    statusCategory: 'OK',
    errorCode: 'BACKEND_ERROR', // unused when ok === true, kept typed cleanly
    message: 'OK',
    data: adapted.data,
    gaps: adapted.gaps,
    ...(adapted.pagination ? { pagination: adapted.pagination } : {}),
  };
}

async function executeReadRoute<T>(options: {
  routeId: CastoForumRouteId;
  params?: { guid?: string; memberGuid?: string };
  session: CastoSessionCredentials | null;
  siteMeta?: OptionalSiteMetadata;
  adapt: (raw: unknown) => AdapterResult<T>;
}): Promise<CastoForumTransportResponse<T>> {
  if (!options.session) {
    return {
      ok: false,
      httpStatus: 401,
      statusCategory: 'AUTHENTICATION_REQUIRED',
      errorCode: 'UNAUTHORIZED',
      message: 'An authenticated QuizNurse session is required.',
    };
  }

  const contract = getCastoForumRouteContract(options.routeId);
  if (contract.operationKind !== 'read') {
    return {
      ok: false,
      httpStatus: 501,
      statusCategory: 'UNSUPPORTED',
      errorCode: 'UNSUPPORTED',
      message: `${contract.action} is not a read operation.`,
    };
  }

  let backendPath: string;
  try {
    backendPath = buildCastoForumPath(options.routeId, options.params);
  } catch (err) {
    return {
      ok: false,
      httpStatus: 400,
      statusCategory: 'VALIDATION_ERROR',
      errorCode: 'VALIDATION_ERROR',
      message: err instanceof Error ? err.message : 'Invalid forum route parameters.',
    };
  }

  const res = await lexmaCastoRequest<unknown>(backendPath, {
    method: 'GET',
    session: options.session,
    siteMeta: options.siteMeta,
  });

  if (!res.ok) {
    return normalizeCastoForumBackendFailure(res);
  }

  return wrapAdaptedResult(options.adapt(res.data), res.status);
}

export function buildForumSiteMeta(request: NextRequest, fallbackPath = '/api/community'): OptionalSiteMetadata {
  return extractSiteMetadataFromRequestHeaders(
    request.headers,
    request.nextUrl.pathname || fallbackPath
  );
}

export async function fetchCastoForumMe(
  session: CastoSessionCredentials | null,
  siteMeta?: OptionalSiteMetadata
): Promise<CastoForumTransportResponse<CastoForumUserContext>> {
  return executeReadRoute({
    routeId: 'readForumMe',
    session,
    siteMeta,
    adapt: adaptCastoForumMe,
  });
}

export async function fetchCastoForumSpaces(
  session: CastoSessionCredentials | null,
  siteMeta?: OptionalSiteMetadata
): Promise<CastoForumTransportResponse<CastoForumSpaceSummary[]>> {
  return executeReadRoute({
    routeId: 'readForumSpaces',
    session,
    siteMeta,
    adapt: adaptCastoForumSpaces,
  });
}

export async function fetchCastoForumSpace(
  guid: string,
  session: CastoSessionCredentials | null,
  siteMeta?: OptionalSiteMetadata
): Promise<CastoForumTransportResponse<CastoForumSpaceSummary>> {
  return executeReadRoute({
    routeId: 'readForumSpace',
    params: { guid },
    session,
    siteMeta,
    adapt: adaptCastoForumSpace,
  });
}

export async function fetchCastoForumSpaceMembers(
  guid: string,
  session: CastoSessionCredentials | null,
  siteMeta?: OptionalSiteMetadata
): Promise<CastoForumTransportResponse<CastoForumMemberSummary[]>> {
  return executeReadRoute({
    routeId: 'readForumMembers',
    params: { guid },
    session,
    siteMeta,
    adapt: adaptCastoForumMembers,
  });
}

export async function fetchCastoForumSpaceMessages(
  guid: string,
  session: CastoSessionCredentials | null,
  siteMeta?: OptionalSiteMetadata,
  spaceName?: string
): Promise<CastoForumTransportResponse<CommunityPostDetailDto[]>> {
  return executeReadRoute({
    routeId: 'readForumMessages',
    params: { guid },
    session,
    siteMeta,
    adapt: (raw) => adaptCastoForumMessages(raw, { spaceGuid: guid, spaceName }),
  });
}

export async function fetchCastoForumUsers(
  session: CastoSessionCredentials | null,
  siteMeta?: OptionalSiteMetadata
): Promise<CastoForumTransportResponse<CastoForumUserContext[]>> {
  return executeReadRoute({
    routeId: 'readForumUsers',
    session,
    siteMeta,
    adapt: adaptCastoForumUsers,
  });
}

async function executeWriteRoute<T = CastoForumWriteAck>(options: {
  routeId: CastoForumRouteId;
  params?: { guid?: string; memberGuid?: string };
  body?: unknown;
  headers?: Record<string, string>;
  session: CastoSessionCredentials | null;
  siteMeta?: OptionalSiteMetadata;
  adapt?: (raw: unknown) => AdapterResult<T>;
}): Promise<CastoForumTransportResponse<T>> {
  if (!options.session) {
    return {
      ok: false,
      httpStatus: 401,
      statusCategory: 'AUTHENTICATION_REQUIRED',
      errorCode: 'UNAUTHORIZED',
      message: 'An authenticated QuizNurse session is required.',
    };
  }

  const contract = getCastoForumRouteContract(options.routeId);
  if (contract.operationKind !== 'write') {
    return {
      ok: false,
      httpStatus: 501,
      statusCategory: 'UNSUPPORTED',
      errorCode: 'UNSUPPORTED',
      message: `${contract.action} is not a write operation.`,
    };
  }

  let backendPath: string;
  try {
    backendPath = buildCastoForumPath(options.routeId, options.params);
  } catch (err) {
    return {
      ok: false,
      httpStatus: 400,
      statusCategory: 'VALIDATION_ERROR',
      errorCode: 'VALIDATION_ERROR',
      message: err instanceof Error ? err.message : 'Invalid forum route parameters.',
    };
  }

  const res = await lexmaCastoRequest<unknown>(backendPath, {
    method: contract.method,
    body: options.body,
    headers: options.headers,
    session: options.session,
    siteMeta: options.siteMeta,
  });

  if (!res.ok) {
    return normalizeCastoForumBackendFailure(res);
  }

  const adaptFn =
    options.adapt ??
    ((raw: unknown) => adaptCastoForumWriteAck(raw) as unknown as AdapterResult<T>);
  return wrapAdaptedResult(adaptFn(res.data), res.status);
}

export async function openCastoForumDirect(
  body: Record<string, unknown>,
  session: CastoSessionCredentials | null,
  siteMeta?: OptionalSiteMetadata,
  idempotencyKey?: string
): Promise<CastoForumTransportResponse<CastoForumSpaceSummary | CastoForumWriteAck>> {
  return executeWriteRoute<CastoForumSpaceSummary | CastoForumWriteAck>({
    routeId: 'openForumDirect',
    body,
    headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
    session,
    siteMeta,
    adapt: (raw) => {
      const space = adaptCastoForumSpace(raw);
      if (space.ok) return space;
      return adaptCastoForumWriteAck(raw);
    },
  });
}

export async function createCastoForumSpace(
  body: Record<string, unknown>,
  session: CastoSessionCredentials | null,
  siteMeta?: OptionalSiteMetadata
): Promise<CastoForumTransportResponse<CastoForumSpaceSummary | CastoForumWriteAck>> {
  return executeWriteRoute<CastoForumSpaceSummary | CastoForumWriteAck>({
    routeId: 'createForumSpace',
    body,
    session,
    siteMeta,
    adapt: (raw) => {
      const space = adaptCastoForumSpace(raw);
      if (space.ok) return space;
      return adaptCastoForumWriteAck(raw);
    },
  });
}

export async function updateCastoForumSpace(
  guid: string,
  body: Record<string, unknown>,
  session: CastoSessionCredentials | null,
  siteMeta?: OptionalSiteMetadata
): Promise<CastoForumTransportResponse<CastoForumSpaceSummary | CastoForumWriteAck>> {
  return executeWriteRoute<CastoForumSpaceSummary | CastoForumWriteAck>({
    routeId: 'updateForumSpace',
    params: { guid },
    body,
    session,
    siteMeta,
    adapt: (raw) => {
      const space = adaptCastoForumSpace(raw);
      if (space.ok) return space;
      return adaptCastoForumWriteAck(raw);
    },
  });
}

export async function deleteCastoForumSpace(
  guid: string,
  session: CastoSessionCredentials | null,
  siteMeta?: OptionalSiteMetadata
): Promise<CastoForumTransportResponse<CastoForumWriteAck>> {
  return executeWriteRoute({
    routeId: 'deleteForumSpace',
    params: { guid },
    session,
    siteMeta,
  });
}

export async function joinCastoForumSpace(
  guid: string,
  session: CastoSessionCredentials | null,
  siteMeta?: OptionalSiteMetadata,
  body?: Record<string, unknown>
): Promise<CastoForumTransportResponse<CastoForumWriteAck>> {
  return executeWriteRoute({
    routeId: 'joinForumSpace',
    params: { guid },
    body,
    session,
    siteMeta,
  });
}

export async function leaveCastoForumSpace(
  guid: string,
  session: CastoSessionCredentials | null,
  siteMeta?: OptionalSiteMetadata,
  body?: Record<string, unknown>
): Promise<CastoForumTransportResponse<CastoForumWriteAck>> {
  return executeWriteRoute({
    routeId: 'leaveForumSpace',
    params: { guid },
    body,
    session,
    siteMeta,
  });
}

export async function createCastoForumMember(
  guid: string,
  body: Record<string, unknown>,
  session: CastoSessionCredentials | null,
  siteMeta?: OptionalSiteMetadata
): Promise<CastoForumTransportResponse<CastoForumWriteAck>> {
  return executeWriteRoute({
    routeId: 'createForumMember',
    params: { guid },
    body,
    session,
    siteMeta,
  });
}

export async function updateCastoForumMember(
  guid: string,
  memberGuid: string,
  body: Record<string, unknown>,
  session: CastoSessionCredentials | null,
  siteMeta?: OptionalSiteMetadata
): Promise<CastoForumTransportResponse<CastoForumWriteAck>> {
  return executeWriteRoute({
    routeId: 'updateForumMember',
    params: { guid, memberGuid },
    body,
    session,
    siteMeta,
  });
}

export async function createCastoForumMessage(
  guid: string,
  body: Record<string, unknown>,
  session: CastoSessionCredentials | null,
  siteMeta?: OptionalSiteMetadata,
  idempotencyKey?: string
): Promise<CastoForumTransportResponse<CastoForumWriteAck>> {
  return executeWriteRoute({
    routeId: 'createForumMessage',
    params: { guid },
    body,
    headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
    session,
    siteMeta,
  });
}

export async function markCastoForumSpaceRead(
  guid: string,
  session: CastoSessionCredentials | null,
  siteMeta?: OptionalSiteMetadata,
  body?: Record<string, unknown>
): Promise<CastoForumTransportResponse<CastoForumWriteAck>> {
  return executeWriteRoute({
    routeId: 'markForumSpaceRead',
    params: { guid },
    body,
    session,
    siteMeta,
  });
}

export async function updateCastoForumMessage(
  guid: string,
  body: Record<string, unknown>,
  session: CastoSessionCredentials | null,
  siteMeta?: OptionalSiteMetadata
): Promise<CastoForumTransportResponse<CastoForumWriteAck>> {
  return executeWriteRoute({
    routeId: 'updateForumMessage',
    params: { guid },
    body,
    session,
    siteMeta,
  });
}

export async function deleteCastoForumMessage(
  guid: string,
  session: CastoSessionCredentials | null,
  siteMeta?: OptionalSiteMetadata
): Promise<CastoForumTransportResponse<CastoForumWriteAck>> {
  return executeWriteRoute({
    routeId: 'deleteForumMessage',
    params: { guid },
    session,
    siteMeta,
  });
}

export async function flagCastoForumMessage(
  guid: string,
  body: Record<string, unknown>,
  session: CastoSessionCredentials | null,
  siteMeta?: OptionalSiteMetadata
): Promise<CastoForumTransportResponse<CastoForumWriteAck>> {
  return executeWriteRoute({
    routeId: 'flagForumMessage',
    params: { guid },
    body,
    session,
    siteMeta,
  });
}

export async function pinCastoForumMessage(
  guid: string,
  session: CastoSessionCredentials | null,
  siteMeta?: OptionalSiteMetadata,
  body?: Record<string, unknown>
): Promise<CastoForumTransportResponse<CastoForumWriteAck>> {
  return executeWriteRoute({
    routeId: 'pinForumMessage',
    params: { guid },
    body,
    session,
    siteMeta,
  });
}

export async function reactCastoForumMessage(
  guid: string,
  body: Record<string, unknown>,
  session: CastoSessionCredentials | null,
  siteMeta?: OptionalSiteMetadata,
  idempotencyKey?: string
): Promise<CastoForumTransportResponse<CastoForumWriteAck>> {
  return executeWriteRoute({
    routeId: 'reactForumMessage',
    params: { guid },
    body,
    headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
    session,
    siteMeta,
  });
}

export async function starCastoForumMessage(
  guid: string,
  session: CastoSessionCredentials | null,
  siteMeta?: OptionalSiteMetadata,
  body?: Record<string, unknown>
): Promise<CastoForumTransportResponse<CastoForumWriteAck>> {
  return executeWriteRoute({
    routeId: 'starForumMessage',
    params: { guid },
    body,
    session,
    siteMeta,
  });
}

/**
 * Explicitly rejects unverified CastoLine write routes instead of sending
 * guessed request payloads or fabricating optimistic success.
 */
export function rejectUnsupportedCastoForumWrite(
  routeId: CastoForumRouteId
): CastoForumTransportResponse<never> {
  const contract = getCastoForumRouteContract(routeId);
  return {
    ok: false,
    httpStatus: 501,
    statusCategory: 'UNSUPPORTED',
    errorCode: 'CONTRACT_INCOMPLETE',
    message: `${contract.action} (${contract.method} ${contract.pathTemplate}) is currently unsupported because its request/response DTO contract has not been verified.`,
    gaps: [...contract.contractGaps],
  };
}
