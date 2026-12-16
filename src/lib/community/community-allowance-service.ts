/**
 * QUIZNURSE — Community Free Participation Allowance Engine
 *
 * Implements the agreed business rule:
 * An unsubscribed learner receives 10 total successful community interactions,
 * shared across RN Community and LPN Community.
 *
 * Backend Dependency Note:
 * CastoLine does not currently expose a dedicated community participation
 * allowance endpoint or field. This module enforces the allowance authoritatively
 * on the Next.js server using a durable server-side persistence adapter
 * (keyed by authenticated learner userId) with per-user concurrency locking and
 * idempotency deduplication, and can be swapped to a backend adapter once
 * CastoLine provisions a dedicated community allowance contract.
 */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

export const COMMUNITY_FREE_INTERACTION_LIMIT = 10;

export const COMMUNITY_ALLOWANCE_BACKEND_DEPENDENCY_NOTE =
  "CastoLine does not yet expose a community participation allowance endpoint; allowance is enforced server-side via Next.js durable JSON storage (single-instance, multiInstanceSafe: false) keyed by authenticated learner userId.";

export interface LearnerCommunityAllowanceState {
  userId: string;
  interactionKeys: Set<string>;
  processedIdempotencyKeys: Set<string>;
  lastUpdatedUtc: string;
}

interface PersistedCommunityAllowanceRecord {
  userId: string;
  interactionKeys: string[];
  processedIdempotencyKeys: string[];
  lastUpdatedUtc: string;
}

export interface CommunityAllowanceStatus {
  limit: number;
  used: number;
  remaining: number;
  exhausted: boolean;
  sharedAcrossPathways: true;
  authoritativeSource: "server_allowance_store";
}

export interface CommunityAllowancePersistenceAdapter {
  readonly kind: "local-json" | "custom";
  readonly multiInstanceSafe: boolean;
  loadAll(): Map<string, LearnerCommunityAllowanceState>;
  saveAll(map: Map<string, LearnerCommunityAllowanceState>): void;
}

const globalCommunityScope = globalThis as typeof globalThis & {
  __quiznurseCommunityAllowanceRegistry?: Map<string, LearnerCommunityAllowanceState>;
  __quiznurseCommunityAllowanceAdapter?: CommunityAllowancePersistenceAdapter;
  __quiznurseCommunityAllowanceLocks?: Map<string, Promise<unknown>>;
  __quiznurseCommunityIdempotencyCache?: Map<
    string,
    { status: number; body: Record<string, unknown> }
  >;
};

function getStorageFilePath(): string {
  return path.resolve(process.cwd(), ".data", "quiznurse-community-allowance.json");
}

function createLocalJsonAllowanceAdapter(): CommunityAllowancePersistenceAdapter {
  return {
    kind: "local-json",
    multiInstanceSafe: false,
    loadAll(): Map<string, LearnerCommunityAllowanceState> {
      const map = new Map<string, LearnerCommunityAllowanceState>();
      try {
        const filePath = getStorageFilePath();
        if (!fs.existsSync(filePath)) return map;
        const raw = fs.readFileSync(filePath, "utf8");
        const parsed = JSON.parse(raw) as PersistedCommunityAllowanceRecord[];
        if (Array.isArray(parsed)) {
          for (const rec of parsed) {
            if (rec && typeof rec.userId === "string") {
              map.set(rec.userId, {
                userId: rec.userId,
                interactionKeys: new Set(
                  Array.isArray(rec.interactionKeys) ? rec.interactionKeys : []
                ),
                processedIdempotencyKeys: new Set(
                  Array.isArray(rec.processedIdempotencyKeys) ? rec.processedIdempotencyKeys : []
                ),
                lastUpdatedUtc: rec.lastUpdatedUtc || new Date().toISOString(),
              });
            }
          }
        }
      } catch {
        // Return empty map if storage file is unreadable or corrupt
      }
      return map;
    },
    saveAll(map: Map<string, LearnerCommunityAllowanceState>): void {
      try {
        const filePath = getStorageFilePath();
        const dir = path.dirname(filePath);
        fs.mkdirSync(dir, { recursive: true });
        const payload: PersistedCommunityAllowanceRecord[] = [];
        for (const state of map.values()) {
          payload.push({
            userId: state.userId,
            interactionKeys: Array.from(state.interactionKeys),
            processedIdempotencyKeys: Array.from(state.processedIdempotencyKeys),
            lastUpdatedUtc: state.lastUpdatedUtc,
          });
        }
        const tmpPath = path.join(
          dir,
          `.quiznurse-community-allowance.${process.pid}.${Date.now()}.${crypto.randomUUID()}.tmp`
        );
        fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2), "utf8");
        fs.renameSync(tmpPath, filePath);
      } catch {
        // Non-fatal in read-only test environments
      }
    },
  };
}

function getAdapter(): CommunityAllowancePersistenceAdapter {
  if (!globalCommunityScope.__quiznurseCommunityAllowanceAdapter) {
    globalCommunityScope.__quiznurseCommunityAllowanceAdapter = createLocalJsonAllowanceAdapter();
  }
  return globalCommunityScope.__quiznurseCommunityAllowanceAdapter;
}

export function setCommunityAllowanceAdapterForTests(
  adapter: CommunityAllowancePersistenceAdapter | null
): void {
  globalCommunityScope.__quiznurseCommunityAllowanceAdapter =
    adapter ?? createLocalJsonAllowanceAdapter();
  globalCommunityScope.__quiznurseCommunityAllowanceRegistry = undefined;
  globalCommunityScope.__quiznurseCommunityIdempotencyCache = undefined;
}

function getRegistry(): Map<string, LearnerCommunityAllowanceState> {
  if (!globalCommunityScope.__quiznurseCommunityAllowanceRegistry) {
    globalCommunityScope.__quiznurseCommunityAllowanceRegistry = getAdapter().loadAll();
  }
  return globalCommunityScope.__quiznurseCommunityAllowanceRegistry;
}

function getOrCreateState(userId: string): LearnerCommunityAllowanceState {
  const registry = getRegistry();
  let state = registry.get(userId);
  if (!state) {
    state = {
      userId,
      interactionKeys: new Set<string>(),
      processedIdempotencyKeys: new Set<string>(),
      lastUpdatedUtc: new Date().toISOString(),
    };
    registry.set(userId, state);
  }
  return state;
}

export function getCommunityAllowanceStatus(userId: string): CommunityAllowanceStatus {
  const cleanId = (userId || "").trim();
  if (!cleanId) {
    return {
      limit: COMMUNITY_FREE_INTERACTION_LIMIT,
      used: COMMUNITY_FREE_INTERACTION_LIMIT,
      remaining: 0,
      exhausted: true,
      sharedAcrossPathways: true,
      authoritativeSource: "server_allowance_store",
    };
  }
  const state = getOrCreateState(cleanId);
  const used = state.interactionKeys.size;
  const remaining = Math.max(0, COMMUNITY_FREE_INTERACTION_LIMIT - used);
  return {
    limit: COMMUNITY_FREE_INTERACTION_LIMIT,
    used,
    remaining,
    exhausted: remaining <= 0,
    sharedAcrossPathways: true,
    authoritativeSource: "server_allowance_store",
  };
}

/**
 * Serializes concurrent participation mutations per learner so concurrent
 * requests cannot race past the 10-interaction shared allowance.
 */
export async function withUserAllowanceLock<T>(
  userId: string,
  fn: () => Promise<T>
): Promise<T> {
  const cleanId = (userId || "").trim() || "__anon__";
  if (!globalCommunityScope.__quiznurseCommunityAllowanceLocks) {
    globalCommunityScope.__quiznurseCommunityAllowanceLocks = new Map();
  }
  const locks = globalCommunityScope.__quiznurseCommunityAllowanceLocks;
  const previous = locks.get(cleanId) ?? Promise.resolve();
  let release!: () => void;
  const current = new Promise<void>((resolve) => {
    release = resolve;
  });
  locks.set(cleanId, current);
  await previous.catch(() => {});
  try {
    return await fn();
  } finally {
    release();
    if (locks.get(cleanId) === current) {
      locks.delete(cleanId);
    }
  }
}

export function hasProcessedCommunityIdempotencyKey(
  userId: string,
  idempotencyKey?: string
): boolean {
  const cleanUserId = (userId || "").trim();
  const cleanIdem = (idempotencyKey || "").trim();
  if (!cleanUserId || !cleanIdem) return false;
  const state = getRegistry().get(cleanUserId);
  return Boolean(state?.processedIdempotencyKeys.has(cleanIdem));
}

export function getCachedCommunityIdempotencyResponse(
  userId: string,
  idempotencyKey?: string
): { status: number; body: Record<string, unknown> } | undefined {
  const cleanUserId = (userId || "").trim();
  const cleanIdem = (idempotencyKey || "").trim();
  if (!cleanUserId || !cleanIdem) return undefined;
  return globalCommunityScope.__quiznurseCommunityIdempotencyCache?.get(
    `${cleanUserId}::${cleanIdem}`
  );
}

export function cacheCommunityIdempotencyResponse(
  userId: string,
  idempotencyKey: string | undefined,
  response: { status: number; body: Record<string, unknown> }
): void {
  const cleanUserId = (userId || "").trim();
  const cleanIdem = (idempotencyKey || "").trim();
  if (!cleanUserId || !cleanIdem) return;
  if (!globalCommunityScope.__quiznurseCommunityIdempotencyCache) {
    globalCommunityScope.__quiznurseCommunityIdempotencyCache = new Map();
  }
  globalCommunityScope.__quiznurseCommunityIdempotencyCache.set(
    `${cleanUserId}::${cleanIdem}`,
    response
  );
}

/**
 * Records a successful, unique learner-initiated community interaction.
 * Duplicate interactionKeys or idempotencyKeys do NOT consume additional units.
 */
export function recordCommunityInteraction(params: {
  userId: string;
  interactionKey: string;
  idempotencyKey?: string;
}): {
  recorded: boolean;
  deduplicated: boolean;
  status: CommunityAllowanceStatus;
} {
  const cleanUserId = (params.userId || "").trim();
  const cleanKey = (params.interactionKey || "").trim();
  const cleanIdem = (params.idempotencyKey || "").trim();

  if (!cleanUserId || !cleanKey) {
    return {
      recorded: false,
      deduplicated: false,
      status: getCommunityAllowanceStatus(cleanUserId),
    };
  }

  const registry = getRegistry();
  const state = getOrCreateState(cleanUserId);

  if (
    state.interactionKeys.has(cleanKey) ||
    (cleanIdem && state.processedIdempotencyKeys.has(cleanIdem))
  ) {
    return {
      recorded: false,
      deduplicated: true,
      status: getCommunityAllowanceStatus(cleanUserId),
    };
  }

  if (state.interactionKeys.size >= COMMUNITY_FREE_INTERACTION_LIMIT) {
    return {
      recorded: false,
      deduplicated: false,
      status: getCommunityAllowanceStatus(cleanUserId),
    };
  }

  state.interactionKeys.add(cleanKey);
  if (cleanIdem) {
    state.processedIdempotencyKeys.add(cleanIdem);
  }
  state.lastUpdatedUtc = new Date().toISOString();
  registry.set(cleanUserId, state);
  getAdapter().saveAll(registry);

  return {
    recorded: true,
    deduplicated: false,
    status: getCommunityAllowanceStatus(cleanUserId),
  };
}

export function resetCommunityAllowanceForUser(userId: string): void {
  const registry = getRegistry();
  registry.delete(userId);
  getAdapter().saveAll(registry);
}
