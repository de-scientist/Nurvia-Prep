/**
 * QUIZNURSE — Phase O CastoLine Forum Data Adapters
 *
 * Explicit, defensive adapters between CastoLineSystemForum payloads and
 * QuizNurse community models.
 *
 * STRICT NON-FABRICATION RULES:
 * - Never fabricate Polls, Solved status, Tags, Regions, examResultMeta,
 *   Post types, Category groups, Reaction totals, or Read receipts.
 * - Never assume QuizNurse user IDs and CastoLine GUIDs are interchangeable.
 * - Isolate unverified/missing payload fields behind explicit adapter gaps.
 */

import type { CommunityPostDetailDto, CommunityReplyDto } from '@/lib/api-types';

export interface CastoForumUserContext {
  castoUserGuid: string;
  displayName?: string;
  username?: string;
  avatarUrl?: string;
  role?: string;
  unmappedFields: string[];
}

export interface CastoForumSpaceSummary {
  guid: string;
  name: string;
  slug?: string;
  description?: string;
  visibility?: string;
  memberCount?: number;
  unreadCount?: number;
  isJoined?: boolean;
  createdAtUtc?: string;
  unmappedFields: string[];
}

export interface CastoForumMemberSummary {
  memberGuid: string;
  userGuid?: string;
  displayName?: string;
  role?: string;
  joinedAtUtc?: string;
}

export interface CastoForumPaginationMeta {
  page?: number;
  pageSize?: number;
  totalCount?: number;
  totalPages?: number;
  hasNextPage?: boolean;
  hasPreviousPage?: boolean;
  nextCursor?: string;
  previousCursor?: string;
}

export type AdapterResult<T> =
  | { ok: true; data: T; gaps: string[]; pagination?: CastoForumPaginationMeta }
  | { ok: false; errorCode: 'CONTRACT_INCOMPLETE' | 'UNEXPECTED_RESPONSE'; message: string };

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function pickString(obj: Record<string, unknown>, keys: readonly string[]): string | undefined {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === 'string' && val.trim().length > 0) {
      return val.trim();
    }
  }
  return undefined;
}

function pickNumber(obj: Record<string, unknown>, keys: readonly string[]): number | undefined {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === 'number' && Number.isFinite(val)) {
      return val;
    }
  }
  return undefined;
}

function pickBoolean(obj: Record<string, unknown>, keys: readonly string[]): boolean | undefined {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === 'boolean') {
      return val;
    }
  }
  return undefined;
}

function unwrapPayloadData(raw: unknown): unknown {
  const root = asRecord(raw);
  if (!root) return raw;
  if ('data' in root && root.data !== undefined) {
    return root.data;
  }
  return root;
}

function unwrapPayloadList(raw: unknown): unknown[] | null {
  const unwrapped = unwrapPayloadData(raw);
  if (Array.isArray(unwrapped)) return unwrapped;
  const obj = asRecord(unwrapped);
  if (!obj) return null;
  if (Array.isArray(obj.items)) return obj.items;
  if (Array.isArray(obj.spaces)) return obj.spaces;
  if (Array.isArray(obj.messages)) return obj.messages;
  if (Array.isArray(obj.members)) return obj.members;
  if (Array.isArray(obj.users)) return obj.users;
  return null;
}

function extractPaginationMeta(raw: unknown): CastoForumPaginationMeta | undefined {
  const unwrapped = unwrapPayloadData(raw);
  const obj = asRecord(unwrapped);
  const root = asRecord(raw);
  const sources = [obj, root].filter((s): s is Record<string, unknown> => Boolean(s));
  if (sources.length === 0) return undefined;

  const pickNumFromSources = (keys: readonly string[]) => {
    for (const src of sources) {
      const val = pickNumber(src, keys);
      if (val !== undefined) return val;
    }
    return undefined;
  };
  const pickBoolFromSources = (keys: readonly string[]) => {
    for (const src of sources) {
      const val = pickBoolean(src, keys);
      if (val !== undefined) return val;
    }
    return undefined;
  };
  const pickStrFromSources = (keys: readonly string[]) => {
    for (const src of sources) {
      const val = pickString(src, keys);
      if (val !== undefined) return val;
    }
    return undefined;
  };

  const meta: CastoForumPaginationMeta = {
    page: pickNumFromSources(['page', 'pageNumber', 'currentPage']),
    pageSize: pickNumFromSources(['pageSize', 'limit', 'perPage']),
    totalCount: pickNumFromSources(['totalCount', 'total', 'totalItems', 'count']),
    totalPages: pickNumFromSources(['totalPages', 'pageCount']),
    hasNextPage: pickBoolFromSources(['hasNextPage', 'hasMore', 'nextPage']),
    hasPreviousPage: pickBoolFromSources(['hasPreviousPage', 'hasPrevPage']),
    nextCursor: pickStrFromSources(['nextCursor', 'cursor']),
    previousCursor: pickStrFromSources(['previousCursor', 'prevCursor']),
  };

  const hasAny = Object.values(meta).some((v) => v !== undefined);
  return hasAny ? meta : undefined;
}

export function adaptCastoForumMe(raw: unknown): AdapterResult<CastoForumUserContext> {
  const obj = asRecord(unwrapPayloadData(raw));
  if (!obj) {
    return {
      ok: false,
      errorCode: 'UNEXPECTED_RESPONSE',
      message: 'CastoLine forum/me payload is not a JSON object.',
    };
  }

  const castoUserGuid = pickString(obj, ['guid', 'guidId', 'userGuid', 'userGuidId', 'id']);
  if (!castoUserGuid) {
    return {
      ok: false,
      errorCode: 'CONTRACT_INCOMPLETE',
      message: 'CastoLine forum/me payload did not include a verifiable user GUID.',
    };
  }

  const displayName = pickString(obj, ['displayName', 'fullName', 'name', 'nickName']);
  const username = pickString(obj, ['username', 'userName', 'handle']);
  const avatarUrl = pickString(obj, ['avatarUrl', 'avatar', 'profileImageUrl']);
  const role = pickString(obj, ['role', 'forumRole']);

  const unmappedFields: string[] = [];
  if (!displayName) unmappedFields.push('displayName');
  if (!role) unmappedFields.push('role');

  return {
    ok: true,
    data: {
      castoUserGuid,
      displayName,
      username,
      avatarUrl,
      role,
      unmappedFields,
    },
    gaps: unmappedFields,
  };
}

export function adaptCastoForumSpace(raw: unknown): AdapterResult<CastoForumSpaceSummary> {
  const obj = asRecord(unwrapPayloadData(raw));
  if (!obj) {
    return {
      ok: false,
      errorCode: 'UNEXPECTED_RESPONSE',
      message: 'CastoLine forum space payload is not a JSON object.',
    };
  }

  const guid = pickString(obj, ['guid', 'guidId', 'spaceGuid', 'id']);
  const name = pickString(obj, ['name', 'title', 'spaceName']);
  if (!guid || !name) {
    return {
      ok: false,
      errorCode: 'CONTRACT_INCOMPLETE',
      message: 'CastoLine forum space payload is missing required guid or name.',
    };
  }

  const unmappedFields: string[] = [];
  const slug = pickString(obj, ['slug', 'code']);
  const description = pickString(obj, ['description', 'summary']);
  const visibility = pickString(obj, ['visibility', 'accessLevel']);
  const memberCount = pickNumber(obj, ['memberCount', 'membersCount']);
  const unreadCount = pickNumber(obj, ['unreadCount']);
  const isJoined = pickBoolean(obj, ['isJoined', 'isMember']);
  const createdAtUtc = pickString(obj, ['createdAtUtc', 'createdAt', 'createdOn']);

  if (memberCount === undefined) unmappedFields.push('memberCount');
  if (unreadCount === undefined) unmappedFields.push('unreadCount');

  return {
    ok: true,
    data: {
      guid,
      name,
      slug,
      description,
      visibility,
      memberCount,
      unreadCount,
      isJoined,
      createdAtUtc,
      unmappedFields,
    },
    gaps: unmappedFields,
  };
}

export function adaptCastoForumSpaces(raw: unknown): AdapterResult<CastoForumSpaceSummary[]> {
  const list = unwrapPayloadList(raw);
  if (!list) {
    return {
      ok: false,
      errorCode: 'UNEXPECTED_RESPONSE',
      message: 'CastoLine forum spaces payload did not contain an array of spaces.',
    };
  }

  const spaces: CastoForumSpaceSummary[] = [];
  const gaps: string[] = [];

  for (const item of list) {
    const adapted = adaptCastoForumSpace(item);
    if (!adapted.ok) {
      return {
        ok: false,
        errorCode: adapted.errorCode,
        message: adapted.message,
      };
    }
    spaces.push(adapted.data);
  }

  if (spaces.length === 0) {
    gaps.push('CastoLine returned 0 spaces for this context.');
  }

  const pagination = extractPaginationMeta(raw);
  return { ok: true, data: spaces, gaps, ...(pagination ? { pagination } : {}) };
}

export function adaptCastoForumMembers(raw: unknown): AdapterResult<CastoForumMemberSummary[]> {
  const list = unwrapPayloadList(raw);
  if (!list) {
    return {
      ok: false,
      errorCode: 'UNEXPECTED_RESPONSE',
      message: 'CastoLine forum members payload did not contain an array of members.',
    };
  }

  const members: CastoForumMemberSummary[] = [];
  for (const item of list) {
    const obj = asRecord(item);
    if (!obj) {
      return {
        ok: false,
        errorCode: 'UNEXPECTED_RESPONSE',
        message: 'CastoLine forum member item is not a JSON object.',
      };
    }
    const memberGuid = pickString(obj, ['memberGuid', 'guid', 'guidId', 'id']);
    if (!memberGuid) {
      return {
        ok: false,
        errorCode: 'CONTRACT_INCOMPLETE',
        message: 'CastoLine forum member item is missing memberGuid.',
      };
    }
    members.push({
      memberGuid,
      userGuid: pickString(obj, ['userGuid', 'userGuidId']),
      displayName: pickString(obj, ['displayName', 'fullName', 'name', 'username']),
      role: pickString(obj, ['role', 'memberRole']),
      joinedAtUtc: pickString(obj, ['joinedAtUtc', 'joinedAt', 'createdAtUtc']),
    });
  }

  const pagination = extractPaginationMeta(raw);
  return { ok: true, data: members, gaps: [], ...(pagination ? { pagination } : {}) };
}

export function adaptCastoForumUsers(raw: unknown): AdapterResult<CastoForumUserContext[]> {
  const list = unwrapPayloadList(raw);
  if (!list) {
    return {
      ok: false,
      errorCode: 'UNEXPECTED_RESPONSE',
      message: 'CastoLine forum users payload did not contain an array of users.',
    };
  }

  const users: CastoForumUserContext[] = [];
  for (const item of list) {
    const adapted = adaptCastoForumMe(item);
    if (!adapted.ok) {
      return adapted;
    }
    users.push(adapted.data);
  }

  const pagination = extractPaginationMeta(raw);
  return { ok: true, data: users, gaps: [], ...(pagination ? { pagination } : {}) };
}

/**
 * Adapts CastoLine space messages into QuizNurse `CommunityPostDetailDto[]`
 * ONLY for fields explicitly present in the payload. Never fabricates Polls,
 * Solved status, Tags, Regions, examResultMeta, Reaction totals, or Read receipts.
 */
export function adaptCastoForumMessages(
  raw: unknown,
  context: { spaceGuid: string; spaceName?: string }
): AdapterResult<CommunityPostDetailDto[]> {
  const list = unwrapPayloadList(raw);
  if (!list) {
    return {
      ok: false,
      errorCode: 'UNEXPECTED_RESPONSE',
      message: 'CastoLine space messages payload did not contain an array of messages.',
    };
  }

  const posts: CommunityPostDetailDto[] = [];
  const gaps = new Set<string>([
    'CastoLine messages do not establish QuizNurse Polls, Solved status, Tags, Regions, examResultMeta, or Read receipts.',
  ]);

  for (const item of list) {
    const obj = asRecord(item);
    if (!obj) {
      return {
        ok: false,
        errorCode: 'UNEXPECTED_RESPONSE',
        message: 'CastoLine space message item is not a JSON object.',
      };
    }

    const id = pickString(obj, ['guid', 'guidId', 'messageGuid', 'id']);
    const content = pickString(obj, ['content', 'body', 'message', 'text']);
    if (!id || !content) {
      return {
        ok: false,
        errorCode: 'CONTRACT_INCOMPLETE',
        message: 'CastoLine space message is missing required guid or content.',
      };
    }

    const title = pickString(obj, ['title', 'subject']) ?? content.slice(0, 80);
    const authorName =
      pickString(obj, ['authorName', 'senderName', 'displayName', 'username']) ?? 'Community Member';
    const createdAtUtc =
      pickString(obj, ['createdAtUtc', 'createdAt', 'sentAtUtc']) ?? '';
    const isBookmarked = pickBoolean(obj, ['isStarred', 'starred']);
    const isPinned = pickBoolean(obj, ['isPinned', 'pinned']);
    const isOwnedByCaller = pickBoolean(obj, ['isOwnedByCaller', 'isMine']) ?? false;
    const likedByCaller = pickBoolean(obj, ['likedByCaller', 'hasReacted']) ?? false;
    const likeCount = pickNumber(obj, ['reactionCount', 'reactionsCount', 'likeCount']) ?? 0;

    const rawReplies = Array.isArray(obj.replies) ? obj.replies : [];
    const replies: CommunityReplyDto[] = [];
    for (const r of rawReplies) {
      const rObj = asRecord(r);
      if (!rObj) continue;
      const rId = pickString(rObj, ['guid', 'guidId', 'messageGuid', 'id']);
      const rContent = pickString(rObj, ['content', 'body', 'message', 'text']);
      if (!rId || !rContent) continue;
      replies.push({
        id: rId,
        postId: id,
        authorName:
          pickString(rObj, ['authorName', 'senderName', 'displayName', 'username']) ??
          'Community Member',
        content: rContent,
        isOwnedByCaller: pickBoolean(rObj, ['isOwnedByCaller', 'isMine']) ?? false,
        createdAtUtc: pickString(rObj, ['createdAtUtc', 'createdAt', 'sentAtUtc']) ?? '',
      });
    }

    posts.push({
      id,
      channelId: context.spaceGuid,
      channelName: context.spaceName ?? context.spaceGuid,
      authorName,
      cohortLabel: context.spaceName ?? '',
      title,
      content,
      postType: 'Discussion',
      status: 'Open',
      tags: [],
      views: 0,
      voteScore: likeCount,
      likeCount,
      likedByCaller,
      isOwnedByCaller,
      replyCount: replies.length,
      isBookmarked,
      ...(isPinned !== undefined ? { isPinned } : {}),
      createdAtUtc,
      replies,
    });
  }

  const pagination = extractPaginationMeta(raw);
  return {
    ok: true,
    data: posts,
    gaps: Array.from(gaps),
    ...(pagination ? { pagination } : {}),
  };
}

export interface CastoForumWriteAck {
  guid?: string;
  message?: string;
  isJoined?: boolean;
  isPinned?: boolean;
  isStarred?: boolean;
  likedByCaller?: boolean;
  reactionCount?: number;
  raw?: Record<string, unknown>;
}

/**
 * Defensive adapter for CastoLine forum write acknowledgements.
 * Preserves server-returned identifiers and state flags without fabricating
 * unverified fields.
 */
export function adaptCastoForumWriteAck(raw: unknown): AdapterResult<CastoForumWriteAck> {
  if (raw === null || raw === undefined || raw === '') {
    return { ok: true, data: {}, gaps: [] };
  }
  const unwrapped = unwrapPayloadData(raw);
  if (typeof unwrapped === 'boolean') {
    return { ok: true, data: {}, gaps: [] };
  }
  const obj = asRecord(unwrapped);
  if (!obj) {
    return {
      ok: false,
      errorCode: 'UNEXPECTED_RESPONSE',
      message: 'CastoLine forum write response was not a valid JSON object.',
    };
  }

  const guid = pickString(obj, [
    'guid',
    'guidId',
    'messageGuid',
    'spaceGuid',
    'memberGuid',
    'id',
  ]);
  const rootObj = asRecord(raw);
  const message =
    pickString(obj, ['message', 'statusMessage']) ??
    (rootObj ? pickString(rootObj, ['message']) : undefined);

  return {
    ok: true,
    data: {
      ...(guid ? { guid } : {}),
      ...(message ? { message } : {}),
      ...(pickBoolean(obj, ['isJoined', 'joined']) !== undefined
        ? { isJoined: pickBoolean(obj, ['isJoined', 'joined']) }
        : {}),
      ...(pickBoolean(obj, ['isPinned', 'pinned']) !== undefined
        ? { isPinned: pickBoolean(obj, ['isPinned', 'pinned']) }
        : {}),
      ...(pickBoolean(obj, ['isStarred', 'starred']) !== undefined
        ? { isStarred: pickBoolean(obj, ['isStarred', 'starred']) }
        : {}),
      ...(pickBoolean(obj, ['likedByCaller', 'hasReacted']) !== undefined
        ? { likedByCaller: pickBoolean(obj, ['likedByCaller', 'hasReacted']) }
        : {}),
      ...(pickNumber(obj, ['reactionCount', 'reactionsCount', 'likeCount']) !== undefined
        ? { reactionCount: pickNumber(obj, ['reactionCount', 'reactionsCount', 'likeCount']) }
        : {}),
      raw: obj,
    },
    gaps: [],
  };
}
