/**
 * QUIZNURSE — Phase O CastoLineSystemForum Route & Contract Registry
 *
 * Records all 22 documented CastoLineSystemForum routes with their exact HTTP
 * methods, path templates, Action names, RouteKeys, parameter constraints,
 * and current contract verification status.
 *
 * IMPORTANT:
 * - Do NOT invent request fields, response fields, GUIDs, or pagination params.
 * - `Auth: false` in route discovery metadata does NOT permit exposing
 *   credentials or bypassing QuizNurse authentication/session context.
 */

import { assertSafeBackendPath } from '@/lib/lexmacasto/client';

export type CastoForumHttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE';

export type CastoForumContractClassification =
  | 'ROUTE_DOCUMENTED'
  | 'CONTRACT_VERIFIED'
  | 'READ_INTEGRATED'
  | 'WRITE_INTEGRATED'
  | 'CONTRACT_INCOMPLETE'
  | 'AUTHENTICATION_REQUIRED'
  | 'AUTHORIZATION_REQUIRED'
  | 'UNSUPPORTED';

export type CastoForumRouteId =
  | 'openForumDirect'
  | 'readForumMe'
  | 'updateForumMessage'
  | 'deleteForumMessage'
  | 'flagForumMessage'
  | 'pinForumMessage'
  | 'reactForumMessage'
  | 'starForumMessage'
  | 'readForumSpaces'
  | 'createForumSpace'
  | 'readForumSpace'
  | 'updateForumSpace'
  | 'deleteForumSpace'
  | 'joinForumSpace'
  | 'leaveForumSpace'
  | 'readForumMembers'
  | 'createForumMember'
  | 'updateForumMember'
  | 'readForumMessages'
  | 'createForumMessage'
  | 'markForumSpaceRead'
  | 'readForumUsers';

export interface CastoForumRouteContract {
  id: CastoForumRouteId;
  index: number;
  group: 'direct_and_me' | 'messages' | 'spaces' | 'space_messages' | 'users';
  method: CastoForumHttpMethod;
  pathTemplate: string;
  action: string;
  routeKey: string;
  metadataAuth: false;
  requiresQuizNurseSession: true;
  pathParams: readonly ('guid' | 'memberGuid')[];
  operationKind: 'read' | 'write';
  classification: CastoForumContractClassification;
  integrationStatus: 'READ_INTEGRATED' | 'WRITE_INTEGRATED' | 'UNSUPPORTED';
  reversible: boolean | 'unknown';
  idempotent: boolean | 'unknown';
  contractGaps: readonly string[];
}

export const CASTOLINE_FORUM_ROUTES: readonly CastoForumRouteContract[] = [
  // A. Direct forum and current user
  {
    id: 'openForumDirect',
    index: 1,
    group: 'direct_and_me',
    method: 'POST',
    pathTemplate: '/api/castoline/users/forum/direct',
    action: 'ActionOpenForumDirect',
    routeKey: 'CASTO_BLANC_DASHBOARDS_AUTH_USERS_FORUM_FORUM_SPACES_DIRECT_CREATE',
    metadataAuth: false,
    requiresQuizNurseSession: true,
    pathParams: [],
    operationKind: 'write',
    classification: 'WRITE_INTEGRATED',
    integrationStatus: 'WRITE_INTEGRATED',
    reversible: 'unknown',
    idempotent: 'unknown',
    contractGaps: [
      'Request body schema (target user GUID / space options) unverified without authenticated Swagger or live response.',
      'Response DTO schema unverified.',
    ],
  },
  {
    id: 'readForumMe',
    index: 2,
    group: 'direct_and_me',
    method: 'GET',
    pathTemplate: '/api/castoline/users/forum/me',
    action: 'ActionReadForumMe',
    routeKey: 'CASTO_BLANC_DASHBOARDS_AUTH_USERS_FORUM_FORUM_SPACES_ME_READ',
    metadataAuth: false,
    requiresQuizNurseSession: true,
    pathParams: [],
    operationKind: 'read',
    classification: 'CONTRACT_INCOMPLETE',
    integrationStatus: 'READ_INTEGRATED',
    reversible: true,
    idempotent: true,
    contractGaps: [
      'Response DTO field names (e.g., forum user GUID vs QuizNurse userId, displayName, role) require live authenticated verification.',
    ],
  },

  // B. Forum messages
  {
    id: 'updateForumMessage',
    index: 3,
    group: 'messages',
    method: 'PUT',
    pathTemplate: '/api/castoline/users/forum/messages/{guid:guid}',
    action: 'ActionUpdateForumMessage',
    routeKey: 'CASTO_BLANC_DASHBOARDS_AUTH_USERS_FORUM_FORUM_SPACES_MESSAGES_UPDATE',
    metadataAuth: false,
    requiresQuizNurseSession: true,
    pathParams: ['guid'],
    operationKind: 'write',
    classification: 'WRITE_INTEGRATED',
    integrationStatus: 'WRITE_INTEGRATED',
    reversible: false,
    idempotent: true,
    contractGaps: [
      'Request body fields (content/body/title) and ownership error codes unverified.',
      'Response DTO schema unverified.',
    ],
  },
  {
    id: 'deleteForumMessage',
    index: 4,
    group: 'messages',
    method: 'DELETE',
    pathTemplate: '/api/castoline/users/forum/messages/{guid:guid}',
    action: 'ActionDeleteForumMessage',
    routeKey: 'CASTO_BLANC_DASHBOARDS_AUTH_USERS_FORUM_FORUM_SPACES_MESSAGES_DELETE',
    metadataAuth: false,
    requiresQuizNurseSession: true,
    pathParams: ['guid'],
    operationKind: 'write',
    classification: 'WRITE_INTEGRATED',
    integrationStatus: 'WRITE_INTEGRATED',
    reversible: false,
    idempotent: 'unknown',
    contractGaps: [
      'Soft vs hard delete behavior, ownership rules, and response DTO unverified.',
    ],
  },
  {
    id: 'flagForumMessage',
    index: 5,
    group: 'messages',
    method: 'POST',
    pathTemplate: '/api/castoline/users/forum/messages/{guid:guid}/flag',
    action: 'ActionFlagForumMessage',
    routeKey: 'CASTO_BLANC_DASHBOARDS_AUTH_USERS_FORUM_FORUM_SPACES_MESSAGES_FLAG',
    metadataAuth: false,
    requiresQuizNurseSession: true,
    pathParams: ['guid'],
    operationKind: 'write',
    classification: 'WRITE_INTEGRATED',
    integrationStatus: 'WRITE_INTEGRATED',
    reversible: 'unknown',
    idempotent: 'unknown',
    contractGaps: [
      'Request body fields (reason/category) and response DTO unverified.',
    ],
  },
  {
    id: 'pinForumMessage',
    index: 6,
    group: 'messages',
    method: 'POST',
    pathTemplate: '/api/castoline/users/forum/messages/{guid:guid}/pin',
    action: 'ActionPinForumMessage',
    routeKey: 'CASTO_BLANC_DASHBOARDS_AUTH_USERS_FORUM_FORUM_SPACES_MESSAGES_PIN',
    metadataAuth: false,
    requiresQuizNurseSession: true,
    pathParams: ['guid'],
    operationKind: 'write',
    classification: 'WRITE_INTEGRATED',
    integrationStatus: 'WRITE_INTEGRATED',
    reversible: true,
    idempotent: 'unknown',
    contractGaps: [
      'Moderator/staff role enforcement and toggle vs body payload unverified.',
    ],
  },
  {
    id: 'reactForumMessage',
    index: 7,
    group: 'messages',
    method: 'POST',
    pathTemplate: '/api/castoline/users/forum/messages/{guid:guid}/reactions',
    action: 'ActionReactForumMessage',
    routeKey: 'CASTO_BLANC_DASHBOARDS_AUTH_USERS_FORUM_FORUM_SPACES_MESSAGES_REACT',
    metadataAuth: false,
    requiresQuizNurseSession: true,
    pathParams: ['guid'],
    operationKind: 'write',
    classification: 'WRITE_INTEGRATED',
    integrationStatus: 'WRITE_INTEGRATED',
    reversible: true,
    idempotent: 'unknown',
    contractGaps: [
      'Reaction payload schema (emoji/type/toggle) and response totals unverified.',
    ],
  },
  {
    id: 'starForumMessage',
    index: 8,
    group: 'messages',
    method: 'POST',
    pathTemplate: '/api/castoline/users/forum/messages/{guid:guid}/star',
    action: 'ActionStarForumMessage',
    routeKey: 'CASTO_BLANC_DASHBOARDS_AUTH_USERS_FORUM_FORUM_SPACES_MESSAGES_STAR',
    metadataAuth: false,
    requiresQuizNurseSession: true,
    pathParams: ['guid'],
    operationKind: 'write',
    classification: 'WRITE_INTEGRATED',
    integrationStatus: 'WRITE_INTEGRATED',
    reversible: true,
    idempotent: 'unknown',
    contractGaps: [
      'Toggle vs explicit state body and response DTO unverified.',
    ],
  },

  // C. Forum spaces
  {
    id: 'readForumSpaces',
    index: 9,
    group: 'spaces',
    method: 'GET',
    pathTemplate: '/api/castoline/users/forum/spaces',
    action: 'ActionReadForumSpaces',
    routeKey: 'CASTO_BLANC_DASHBOARDS_AUTH_USERS_FORUM_FORUM_SPACES_LIST',
    metadataAuth: false,
    requiresQuizNurseSession: true,
    pathParams: [],
    operationKind: 'read',
    classification: 'CONTRACT_INCOMPLETE',
    integrationStatus: 'READ_INTEGRATED',
    reversible: true,
    idempotent: true,
    contractGaps: [
      'Pagination/query parameters and exact space item DTO fields require live authenticated verification.',
    ],
  },
  {
    id: 'createForumSpace',
    index: 10,
    group: 'spaces',
    method: 'POST',
    pathTemplate: '/api/castoline/users/forum/spaces',
    action: 'ActionCreateForumSpace',
    routeKey: 'CASTO_BLANC_DASHBOARDS_AUTH_USERS_FORUM_FORUM_SPACES_CREATE',
    metadataAuth: false,
    requiresQuizNurseSession: true,
    pathParams: [],
    operationKind: 'write',
    classification: 'WRITE_INTEGRATED',
    integrationStatus: 'WRITE_INTEGRATED',
    reversible: false,
    idempotent: false,
    contractGaps: [
      'Request body fields and staff/admin authorization rules unverified.',
    ],
  },
  {
    id: 'readForumSpace',
    index: 11,
    group: 'spaces',
    method: 'GET',
    pathTemplate: '/api/castoline/users/forum/spaces/{guid:guid}',
    action: 'ActionReadForumSpace',
    routeKey: 'CASTO_BLANC_DASHBOARDS_AUTH_USERS_FORUM_FORUM_SPACES_READ',
    metadataAuth: false,
    requiresQuizNurseSession: true,
    pathParams: ['guid'],
    operationKind: 'read',
    classification: 'CONTRACT_INCOMPLETE',
    integrationStatus: 'READ_INTEGRATED',
    reversible: true,
    idempotent: true,
    contractGaps: [
      'Space detail DTO fields require live authenticated verification.',
    ],
  },
  {
    id: 'updateForumSpace',
    index: 12,
    group: 'spaces',
    method: 'PUT',
    pathTemplate: '/api/castoline/users/forum/spaces/{guid:guid}',
    action: 'ActionUpdateForumSpace',
    routeKey: 'CASTO_BLANC_DASHBOARDS_AUTH_USERS_FORUM_FORUM_SPACES_UPDATE',
    metadataAuth: false,
    requiresQuizNurseSession: true,
    pathParams: ['guid'],
    operationKind: 'write',
    classification: 'WRITE_INTEGRATED',
    integrationStatus: 'WRITE_INTEGRATED',
    reversible: false,
    idempotent: true,
    contractGaps: [
      'Request body fields and staff/admin authorization rules unverified.',
    ],
  },
  {
    id: 'deleteForumSpace',
    index: 13,
    group: 'spaces',
    method: 'DELETE',
    pathTemplate: '/api/castoline/users/forum/spaces/{guid:guid}',
    action: 'ActionDeleteForumSpace',
    routeKey: 'CASTO_BLANC_DASHBOARDS_AUTH_USERS_FORUM_FORUM_SPACES_DELETE',
    metadataAuth: false,
    requiresQuizNurseSession: true,
    pathParams: ['guid'],
    operationKind: 'write',
    classification: 'WRITE_INTEGRATED',
    integrationStatus: 'WRITE_INTEGRATED',
    reversible: false,
    idempotent: 'unknown',
    contractGaps: [
      'Staff/admin authorization rules and response DTO unverified.',
    ],
  },
  {
    id: 'joinForumSpace',
    index: 14,
    group: 'spaces',
    method: 'POST',
    pathTemplate: '/api/castoline/users/forum/spaces/{guid:guid}/join',
    action: 'ActionJoinForumSpace',
    routeKey: 'CASTO_BLANC_DASHBOARDS_AUTH_USERS_FORUM_FORUM_SPACES_JOIN',
    metadataAuth: false,
    requiresQuizNurseSession: true,
    pathParams: ['guid'],
    operationKind: 'write',
    classification: 'WRITE_INTEGRATED',
    integrationStatus: 'WRITE_INTEGRATED',
    reversible: true,
    idempotent: 'unknown',
    contractGaps: [
      'Optional request body and membership response DTO unverified.',
    ],
  },
  {
    id: 'leaveForumSpace',
    index: 15,
    group: 'spaces',
    method: 'POST',
    pathTemplate: '/api/castoline/users/forum/spaces/{guid:guid}/leave',
    action: 'ActionLeaveForumSpace',
    routeKey: 'CASTO_BLANC_DASHBOARDS_AUTH_USERS_FORUM_FORUM_SPACES_LEAVE',
    metadataAuth: false,
    requiresQuizNurseSession: true,
    pathParams: ['guid'],
    operationKind: 'write',
    classification: 'WRITE_INTEGRATED',
    integrationStatus: 'WRITE_INTEGRATED',
    reversible: true,
    idempotent: 'unknown',
    contractGaps: [
      'Request body (if any) and response DTO unverified.',
    ],
  },
  {
    id: 'readForumMembers',
    index: 16,
    group: 'spaces',
    method: 'GET',
    pathTemplate: '/api/castoline/users/forum/spaces/{guid:guid}/members',
    action: 'ActionReadForumMembers',
    routeKey: 'CASTO_BLANC_DASHBOARDS_AUTH_USERS_FORUM_FORUM_SPACES_MEMBERS_LIST',
    metadataAuth: false,
    requiresQuizNurseSession: true,
    pathParams: ['guid'],
    operationKind: 'read',
    classification: 'CONTRACT_INCOMPLETE',
    integrationStatus: 'READ_INTEGRATED',
    reversible: true,
    idempotent: true,
    contractGaps: [
      'Member item DTO fields and pagination params require live authenticated verification.',
    ],
  },
  {
    id: 'createForumMember',
    index: 17,
    group: 'spaces',
    method: 'POST',
    pathTemplate: '/api/castoline/users/forum/spaces/{guid:guid}/members',
    action: 'ActionCreateForumMember',
    routeKey: 'CASTO_BLANC_DASHBOARDS_AUTH_USERS_FORUM_FORUM_SPACES_MEMBERS_CREATE',
    metadataAuth: false,
    requiresQuizNurseSession: true,
    pathParams: ['guid'],
    operationKind: 'write',
    classification: 'WRITE_INTEGRATED',
    integrationStatus: 'WRITE_INTEGRATED',
    reversible: true,
    idempotent: false,
    contractGaps: [
      'Request body fields (userGuid/role) and authorization rules unverified.',
    ],
  },
  {
    id: 'updateForumMember',
    index: 18,
    group: 'spaces',
    method: 'PUT',
    pathTemplate: '/api/castoline/users/forum/spaces/{guid:guid}/members/{memberGuid:guid}',
    action: 'ActionUpdateForumMember',
    routeKey: 'CASTO_BLANC_DASHBOARDS_AUTH_USERS_FORUM_FORUM_SPACES_MEMBERS_UPDATE',
    metadataAuth: false,
    requiresQuizNurseSession: true,
    pathParams: ['guid', 'memberGuid'],
    operationKind: 'write',
    classification: 'WRITE_INTEGRATED',
    integrationStatus: 'WRITE_INTEGRATED',
    reversible: true,
    idempotent: true,
    contractGaps: [
      'Request body fields (role/status) and moderator authorization rules unverified.',
    ],
  },

  // D. Space messages
  {
    id: 'readForumMessages',
    index: 19,
    group: 'space_messages',
    method: 'GET',
    pathTemplate: '/api/castoline/users/forum/spaces/{guid:guid}/messages',
    action: 'ActionReadForumMessages',
    routeKey: 'CASTO_BLANC_DASHBOARDS_AUTH_USERS_FORUM_FORUM_SPACES_MESSAGES_LIST',
    metadataAuth: false,
    requiresQuizNurseSession: true,
    pathParams: ['guid'],
    operationKind: 'read',
    classification: 'CONTRACT_INCOMPLETE',
    integrationStatus: 'READ_INTEGRATED',
    reversible: true,
    idempotent: true,
    contractGaps: [
      'Message item DTO fields, threading/reply structure, and pagination params require live authenticated verification.',
    ],
  },
  {
    id: 'createForumMessage',
    index: 20,
    group: 'space_messages',
    method: 'POST',
    pathTemplate: '/api/castoline/users/forum/spaces/{guid:guid}/messages',
    action: 'ActionCreateForumMessage',
    routeKey: 'CASTO_BLANC_DASHBOARDS_AUTH_USERS_FORUM_FORUM_SPACES_MESSAGES_CREATE',
    metadataAuth: false,
    requiresQuizNurseSession: true,
    pathParams: ['guid'],
    operationKind: 'write',
    classification: 'WRITE_INTEGRATED',
    integrationStatus: 'WRITE_INTEGRATED',
    reversible: false,
    idempotent: false,
    contractGaps: [
      'Request body fields (body/content/title/parentMessageGuid) and idempotency key support unverified.',
    ],
  },
  {
    id: 'markForumSpaceRead',
    index: 21,
    group: 'space_messages',
    method: 'POST',
    pathTemplate: '/api/castoline/users/forum/spaces/{guid:guid}/read',
    action: 'ActionMarkForumSpaceRead',
    routeKey: 'CASTO_BLANC_DASHBOARDS_AUTH_USERS_FORUM_FORUM_SPACES_MARK_READ',
    metadataAuth: false,
    requiresQuizNurseSession: true,
    pathParams: ['guid'],
    operationKind: 'write',
    classification: 'WRITE_INTEGRATED',
    integrationStatus: 'WRITE_INTEGRATED',
    reversible: true,
    idempotent: true,
    contractGaps: [
      'Optional lastReadMessageGuid body and response DTO unverified.',
    ],
  },

  // E. Forum users
  {
    id: 'readForumUsers',
    index: 22,
    group: 'users',
    method: 'GET',
    pathTemplate: '/api/castoline/users/forum/users',
    action: 'ActionReadForumUsers',
    routeKey: 'CASTO_BLANC_DASHBOARDS_AUTH_USERS_FORUM_FORUM_SPACES_USERS_LIST',
    metadataAuth: false,
    requiresQuizNurseSession: true,
    pathParams: [],
    operationKind: 'read',
    classification: 'CONTRACT_INCOMPLETE',
    integrationStatus: 'READ_INTEGRATED',
    reversible: true,
    idempotent: true,
    contractGaps: [
      'User list DTO fields and pagination/search params require live authenticated verification.',
    ],
  },
] as const;

const GUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidCastoGuid(value: unknown): value is string {
  return typeof value === 'string' && GUID_REGEX.test(value.trim());
}

export function getCastoForumRouteContract(id: CastoForumRouteId): CastoForumRouteContract {
  const found = CASTOLINE_FORUM_ROUTES.find((r) => r.id === id);
  if (!found) {
    throw new Error(`Unknown CastoLine forum route id: ${id}`);
  }
  return found;
}

export function buildCastoForumPath(
  id: CastoForumRouteId,
  params?: { guid?: string; memberGuid?: string }
): string {
  const contract = getCastoForumRouteContract(id);
  let resolved = contract.pathTemplate;

  if (contract.pathParams.includes('guid')) {
    const guid = params?.guid?.trim();
    if (!isValidCastoGuid(guid)) {
      throw new Error(`Valid GUID is required for ${contract.action} (${contract.pathTemplate}).`);
    }
    resolved = resolved.replace('{guid:guid}', encodeURIComponent(guid));
  }

  if (contract.pathParams.includes('memberGuid')) {
    const memberGuid = params?.memberGuid?.trim();
    if (!isValidCastoGuid(memberGuid)) {
      throw new Error(`Valid memberGuid is required for ${contract.action} (${contract.pathTemplate}).`);
    }
    resolved = resolved.replace('{memberGuid:guid}', encodeURIComponent(memberGuid));
  }

  return assertSafeBackendPath(resolved);
}

export function getCastoForumContractInventorySummary() {
  const readRoutes = CASTOLINE_FORUM_ROUTES.filter((r) => r.operationKind === 'read');
  const writeRoutes = CASTOLINE_FORUM_ROUTES.filter((r) => r.operationKind === 'write');
  return {
    totalRoutes: CASTOLINE_FORUM_ROUTES.length,
    readRouteCount: readRoutes.length,
    writeRouteCount: writeRoutes.length,
    readIntegratedCount: CASTOLINE_FORUM_ROUTES.filter((r) => r.integrationStatus === 'READ_INTEGRATED').length,
    writeIntegratedCount: CASTOLINE_FORUM_ROUTES.filter((r) => r.integrationStatus === 'WRITE_INTEGRATED').length,
    unsupportedWriteCount: CASTOLINE_FORUM_ROUTES.filter((r) => r.integrationStatus === 'UNSUPPORTED').length,
    routes: CASTOLINE_FORUM_ROUTES,
  };
}
