import type { ApiResponse, CommunityPostDetailDto, CommunityPostType, CommunityReplyDto } from "@/lib/api-types";

const SYNC_QUEUE_PREFIX = "quiznurse:offline-sync-queue:v1:";
const CARE_PLAN_LOCAL_PREFIX = "quiznurse:care-plan-local:v1:";

export type OfflineSyncOperationKind =
  | "forum_create_post"
  | "forum_add_reply"
  | "forum_toggle_vote";

export type OfflineSyncStatus = "pending" | "syncing" | "synced" | "failed";

export interface ForumCreatePostSyncPayload {
  channelId: string;
  title: string;
  content: string;
  postType?: CommunityPostType;
  cohortLabel?: string;
}

export interface ForumAddReplySyncPayload {
  postId: string;
  content: string;
}

export interface ForumToggleVoteSyncPayload {
  postId: string;
  direction: "up" | "down";
}

export type OfflineSyncPayload =
  | ForumCreatePostSyncPayload
  | ForumAddReplySyncPayload
  | ForumToggleVoteSyncPayload;

export interface OfflineSyncOperation {
  clientOpId: string;
  accountKey: string;
  kind: OfflineSyncOperationKind;
  payload: OfflineSyncPayload;
  status: OfflineSyncStatus;
  retryCount: number;
  lastError?: string;
  createdAtUtc: string;
  updatedAtUtc: string;
}

export interface OfflineSyncExecutors {
  createPost: (payload: ForumCreatePostSyncPayload) => Promise<ApiResponse<CommunityPostDetailDto>>;
  addReply: (postId: string, content: string) => Promise<ApiResponse<CommunityReplyDto>>;
  toggleVote: (postId: string, direction: "up" | "down") => Promise<ApiResponse<{ voteScore: number; userVote: "up" | "down" | null }>>;
  getPosts?: (params: { channelId?: string }) => Promise<ApiResponse<{ items: CommunityPostDetailDto[] }>>;
  getPost?: (postId: string) => Promise<ApiResponse<CommunityPostDetailDto>>;
}

export interface OfflineSyncFlushResult {
  accountKey: string;
  skippedDueToLock: boolean;
  processed: number;
  synced: number;
  pending: number;
  failed: number;
}

export interface LocalCarePlanProgressRecord {
  planSlug: string;
  accountKey: string;
  completedInterventions: string[];
  personalNotes: string;
  updatedAtUtc: string;
  syncState: "local_only";
}

const activeFlushes = new Set<string>();

function resolveStorage(storage?: Pick<Storage, "getItem" | "setItem" | "removeItem"> | null): Pick<Storage, "getItem" | "setItem" | "removeItem"> | null {
  if (storage !== undefined) return storage;
  if (typeof window !== "undefined" && window.localStorage) {
    return window.localStorage;
  }
  return null;
}

export function normalizeSyncAccountKey(accountKey?: string | null): string {
  const trimmed = (accountKey || "").trim();
  return trimmed.length > 0 ? trimmed : "guest";
}

export function getOfflineSyncStorageKey(accountKey?: string | null): string {
  return `${SYNC_QUEUE_PREFIX}${normalizeSyncAccountKey(accountKey)}`;
}

export function createClientOpId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `op-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Distinguishes transient network/server outages from authoritative 2xx empty responses
 * or 4xx validation/permission errors.
 */
export function isTransientOutageFailure(
  result?: Pick<ApiResponse<unknown>, "success" | "statusCode" | "errorCode"> | null,
  thrownError?: unknown
): boolean {
  if (thrownError !== undefined && thrownError !== null) {
    return true;
  }
  if (!result || result.success) {
    return false;
  }
  const code = result.statusCode ?? 0;
  if (code === 0 || code === 408 || code === 429 || code >= 500) {
    return true;
  }
  const errCode = (result.errorCode || "").toUpperCase();
  if (errCode === "NETWORK_ERROR" || errCode === "TIMEOUT" || errCode === "SERVICE_UNAVAILABLE") {
    return true;
  }
  return false;
}

export function loadOfflineSyncQueue(
  accountKey?: string | null,
  storage?: Pick<Storage, "getItem" | "setItem" | "removeItem"> | null
): OfflineSyncOperation[] {
  const store = resolveStorage(storage);
  const normalizedAccount = normalizeSyncAccountKey(accountKey);
  if (!store) return [];

  try {
    const raw = store.getItem(getOfflineSyncStorageKey(normalizedAccount));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is OfflineSyncOperation =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof item.clientOpId === "string" &&
        item.accountKey === normalizedAccount &&
        typeof item.kind === "string"
    );
  } catch {
    return [];
  }
}

export function saveOfflineSyncQueue(
  accountKey: string | null | undefined,
  operations: OfflineSyncOperation[],
  storage?: Pick<Storage, "getItem" | "setItem" | "removeItem"> | null
): boolean {
  const store = resolveStorage(storage);
  const normalizedAccount = normalizeSyncAccountKey(accountKey);
  if (!store) return false;

  try {
    const scoped = operations.filter((op) => op.accountKey === normalizedAccount);
    store.setItem(getOfflineSyncStorageKey(normalizedAccount), JSON.stringify(scoped));
    return true;
  } catch {
    return false;
  }
}

export function enqueueOfflineSyncOperation(
  accountKey: string | null | undefined,
  kind: OfflineSyncOperationKind,
  payload: OfflineSyncPayload,
  lastError?: string,
  storage?: Pick<Storage, "getItem" | "setItem" | "removeItem"> | null
): OfflineSyncOperation {
  const normalizedAccount = normalizeSyncAccountKey(accountKey);
  const now = new Date().toISOString();
  const existing = loadOfflineSyncQueue(normalizedAccount, storage);

  // Deduplicate identical pending operations for the same account
  const duplicate = existing.find(
    (op) =>
      (op.status === "pending" || op.status === "syncing") &&
      op.kind === kind &&
      JSON.stringify(op.payload) === JSON.stringify(payload)
  );
  if (duplicate) {
    return duplicate;
  }

  const op: OfflineSyncOperation = {
    clientOpId: createClientOpId(),
    accountKey: normalizedAccount,
    kind,
    payload,
    status: "pending",
    retryCount: 0,
    lastError,
    createdAtUtc: now,
    updatedAtUtc: now,
  };

  saveOfflineSyncQueue(normalizedAccount, [...existing, op], storage);
  return op;
}

export function removeOfflineSyncOperation(
  accountKey: string | null | undefined,
  clientOpId: string,
  storage?: Pick<Storage, "getItem" | "setItem" | "removeItem"> | null
): OfflineSyncOperation[] {
  const normalizedAccount = normalizeSyncAccountKey(accountKey);
  const next = loadOfflineSyncQueue(normalizedAccount, storage).filter(
    (op) => op.clientOpId !== clientOpId
  );
  saveOfflineSyncQueue(normalizedAccount, next, storage);
  return next;
}

export function retryFailedOfflineSyncOperation(
  accountKey: string | null | undefined,
  clientOpId: string,
  storage?: Pick<Storage, "getItem" | "setItem" | "removeItem"> | null
): OfflineSyncOperation[] {
  const normalizedAccount = normalizeSyncAccountKey(accountKey);
  const now = new Date().toISOString();
  const next = loadOfflineSyncQueue(normalizedAccount, storage).map((op) =>
    op.clientOpId === clientOpId
      ? { ...op, status: "pending" as const, updatedAtUtc: now }
      : op
  );
  saveOfflineSyncQueue(normalizedAccount, next, storage);
  return next;
}

export async function flushOfflineSyncQueue(
  accountKey: string | null | undefined,
  executors: OfflineSyncExecutors,
  storage?: Pick<Storage, "getItem" | "setItem" | "removeItem"> | null
): Promise<OfflineSyncFlushResult> {
  const normalizedAccount = normalizeSyncAccountKey(accountKey);

  if (activeFlushes.has(normalizedAccount)) {
    const current = loadOfflineSyncQueue(normalizedAccount, storage);
    return {
      accountKey: normalizedAccount,
      skippedDueToLock: true,
      processed: 0,
      synced: 0,
      pending: current.filter((o) => o.status === "pending" || o.status === "syncing").length,
      failed: current.filter((o) => o.status === "failed").length,
    };
  }

  activeFlushes.add(normalizedAccount);
  let processed = 0;
  let synced = 0;

  try {
    let queue = loadOfflineSyncQueue(normalizedAccount, storage);
    const pendingOps = queue.filter((op) => op.status === "pending");

    for (const target of pendingOps) {
      processed += 1;
      const now = new Date().toISOString();
      queue = queue.map((op) =>
        op.clientOpId === target.clientOpId
          ? { ...op, status: "syncing" as const, updatedAtUtc: now }
          : op
      );
      saveOfflineSyncQueue(normalizedAccount, queue, storage);

      try {
        let alreadyAppliedOnServer = false;
        let response: ApiResponse<unknown> | null = null;

        if (target.kind === "forum_create_post") {
          const payload = target.payload as ForumCreatePostSyncPayload;
          if (executors.getPosts) {
            const existingRes = await executors.getPosts({ channelId: payload.channelId });
            if (existingRes.success && existingRes.data?.items) {
              alreadyAppliedOnServer = existingRes.data.items.some(
                (p) =>
                  p.title.trim() === payload.title.trim() &&
                  p.content.trim() === payload.content.trim()
              );
            }
          }
          if (!alreadyAppliedOnServer) {
            response = await executors.createPost(payload);
          }
        } else if (target.kind === "forum_add_reply") {
          const payload = target.payload as ForumAddReplySyncPayload;
          if (executors.getPost) {
            const existingPost = await executors.getPost(payload.postId);
            if (existingPost.success && existingPost.data?.replies) {
              alreadyAppliedOnServer = existingPost.data.replies.some(
                (r) => r.content.trim() === payload.content.trim()
              );
            }
          }
          if (!alreadyAppliedOnServer) {
            response = await executors.addReply(payload.postId, payload.content);
          }
        } else if (target.kind === "forum_toggle_vote") {
          const payload = target.payload as ForumToggleVoteSyncPayload;
          if (executors.getPost) {
            const existingPost = await executors.getPost(payload.postId);
            if (existingPost.success && existingPost.data?.userVote === payload.direction) {
              alreadyAppliedOnServer = true;
            }
          }
          if (!alreadyAppliedOnServer) {
            response = await executors.toggleVote(payload.postId, payload.direction);
          }
        }

        const finishedAt = new Date().toISOString();
        if (alreadyAppliedOnServer || response?.success) {
          synced += 1;
          queue = queue.map((op) =>
            op.clientOpId === target.clientOpId
              ? { ...op, status: "synced" as const, lastError: undefined, updatedAtUtc: finishedAt }
              : op
          );
        } else if (isTransientOutageFailure(response)) {
          queue = queue.map((op) =>
            op.clientOpId === target.clientOpId
              ? {
                  ...op,
                  status: "pending" as const,
                  retryCount: op.retryCount + 1,
                  lastError: response?.message || "Connection unavailable. Will retry automatically.",
                  updatedAtUtc: finishedAt,
                }
              : op
          );
        } else {
          queue = queue.map((op) =>
            op.clientOpId === target.clientOpId
              ? {
                  ...op,
                  status: "failed" as const,
                  retryCount: op.retryCount + 1,
                  lastError: response?.message || "Server rejected this operation.",
                  updatedAtUtc: finishedAt,
                }
              : op
          );
        }
      } catch (err) {
        const finishedAt = new Date().toISOString();
        const errMsg = err instanceof Error ? err.message : "Network error while synchronizing.";
        queue = queue.map((op) =>
          op.clientOpId === target.clientOpId
            ? {
                ...op,
                status: "pending" as const,
                retryCount: op.retryCount + 1,
                lastError: errMsg,
                updatedAtUtc: finishedAt,
              }
            : op
        );
      }

      saveOfflineSyncQueue(normalizedAccount, queue, storage);
    }

    const finalQueue = loadOfflineSyncQueue(normalizedAccount, storage);
    return {
      accountKey: normalizedAccount,
      skippedDueToLock: false,
      processed,
      synced,
      pending: finalQueue.filter((o) => o.status === "pending" || o.status === "syncing").length,
      failed: finalQueue.filter((o) => o.status === "failed").length,
    };
  } finally {
    activeFlushes.delete(normalizedAccount);
  }
}

export function loadLocalCarePlanProgress(
  accountKey: string | null | undefined,
  planSlug: string,
  storage?: Pick<Storage, "getItem" | "setItem" | "removeItem"> | null
): LocalCarePlanProgressRecord | null {
  const store = resolveStorage(storage);
  const normalizedAccount = normalizeSyncAccountKey(accountKey);
  if (!store || !planSlug.trim()) return null;

  try {
    const raw = store.getItem(`${CARE_PLAN_LOCAL_PREFIX}${normalizedAccount}`);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, LocalCarePlanProgressRecord>;
    const record = map?.[planSlug];
    if (!record || record.accountKey !== normalizedAccount) return null;
    return record;
  } catch {
    return null;
  }
}

export function saveLocalCarePlanProgress(
  accountKey: string | null | undefined,
  planSlug: string,
  update: { completedInterventions?: string[]; personalNotes?: string },
  storage?: Pick<Storage, "getItem" | "setItem" | "removeItem"> | null
): { saved: boolean; record: LocalCarePlanProgressRecord; notice: string } {
  const store = resolveStorage(storage);
  const normalizedAccount = normalizeSyncAccountKey(accountKey);
  const existing = loadLocalCarePlanProgress(normalizedAccount, planSlug, storage);
  const record: LocalCarePlanProgressRecord = {
    planSlug,
    accountKey: normalizedAccount,
    completedInterventions: update.completedInterventions ?? existing?.completedInterventions ?? [],
    personalNotes: update.personalNotes ?? existing?.personalNotes ?? "",
    updatedAtUtc: new Date().toISOString(),
    syncState: "local_only",
  };

  let saved = false;
  if (store) {
    try {
      const raw = store.getItem(`${CARE_PLAN_LOCAL_PREFIX}${normalizedAccount}`);
      const map = raw ? (JSON.parse(raw) as Record<string, LocalCarePlanProgressRecord>) : {};
      map[planSlug] = record;
      store.setItem(`${CARE_PLAN_LOCAL_PREFIX}${normalizedAccount}`, JSON.stringify(map));
      saved = true;
    } catch {
      saved = false;
    }
  }

  return {
    saved,
    record,
    notice: saved
      ? "Saved locally on this device. Remote Care Plan sync is not yet provisioned on the backend."
      : "Unable to save Care Plan notes in browser storage.",
  };
}
