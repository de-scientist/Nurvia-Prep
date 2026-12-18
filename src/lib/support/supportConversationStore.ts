import type { SupportMessageItem } from "@/lib/services/auth/supportService";

export type SupportSessionReply = {
  id: number;
  guidId?: string;
  parentGuidId: string;
  text: string;
  sentAt: string;
  status?: "sending" | "sent";
};

export type PendingSupportMessage = {
  tempId: string;
  parentGuidId?: string | null;
  text: string;
  subject?: string;
  category: string;
  createdAt: string;
};

const GUEST_STORAGE_KEY = "quiznurse_guest_support_conversations_v1";
const SESSION_REPLIES_STORAGE_KEY = "quiznurse_support_session_replies_v1";

export interface SupportStoreSnapshot {
  serverMessages: SupportMessageItem[];
  acknowledgedAuthMessages: SupportMessageItem[];
  guestMessages: SupportMessageItem[];
  sessionReplies: SupportSessionReply[];
  pendingMessage: PendingSupportMessage | null;
  selectedConversationId: string | null;
  hasFetchedAuth: boolean;
  isFetchingAuth: boolean;
  authFetchError: string | null;
}

const listeners = new Set<() => void>();

let state: SupportStoreSnapshot = {
  serverMessages: [],
  acknowledgedAuthMessages: [],
  guestMessages: [],
  sessionReplies: [],
  pendingMessage: null,
  selectedConversationId: null,
  hasFetchedAuth: false,
  isFetchingAuth: false,
  authFetchError: null,
};

let hydratedFromStorage = false;

function hydrateFromSessionStorage() {
  if (hydratedFromStorage || typeof window === "undefined") return;
  hydratedFromStorage = true;
  try {
    const rawGuest = window.sessionStorage.getItem(GUEST_STORAGE_KEY);
    if (rawGuest) {
      const parsed = JSON.parse(rawGuest);
      if (Array.isArray(parsed)) {
        state = { ...state, guestMessages: parsed as SupportMessageItem[] };
      }
    }
  } catch {
    // Ignore storage read failures
  }
  try {
    const rawReplies = window.sessionStorage.getItem(SESSION_REPLIES_STORAGE_KEY);
    if (rawReplies) {
      const parsed = JSON.parse(rawReplies);
      if (Array.isArray(parsed)) {
        state = { ...state, sessionReplies: parsed as SupportSessionReply[] };
      }
    }
  } catch {
    // Ignore storage read failures
  }
}

function persistGuestMessages(items: SupportMessageItem[]) {
  if (typeof window === "undefined") return;
  try {
    if (items.length === 0) {
      window.sessionStorage.removeItem(GUEST_STORAGE_KEY);
    } else {
      window.sessionStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(items));
    }
  } catch {
    // Ignore storage write failures
  }
}

function persistSessionReplies(replies: SupportSessionReply[]) {
  if (typeof window === "undefined") return;
  try {
    if (replies.length === 0) {
      window.sessionStorage.removeItem(SESSION_REPLIES_STORAGE_KEY);
    } else {
      window.sessionStorage.setItem(SESSION_REPLIES_STORAGE_KEY, JSON.stringify(replies));
    }
  } catch {
    // Ignore storage write failures
  }
}

function emitChange() {
  for (const listener of listeners) {
    listener();
  }
}

export function subscribeSupportStore(listener: () => void): () => void {
  hydrateFromSessionStorage();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getSupportStoreSnapshot(): SupportStoreSnapshot {
  hydrateFromSessionStorage();
  return state;
}

export function isPlaceholderGuid(guidId?: string | null): boolean {
  if (!guidId) return true;
  return guidId.startsWith("pending-sync-") || guidId.startsWith("guest-local-");
}

function getDedupIdentity(item: SupportMessageItem): string {
  if (item.guidId && !isPlaceholderGuid(item.guidId)) {
    return `guid:${item.guidId}`;
  }
  if (typeof item.id === "number" && item.id > 0) {
    return `id:${item.id}`;
  }
  return `guid:${item.guidId || item.createdAt}`;
}

export function mergeSupportConversations(
  serverItems: SupportMessageItem[],
  acknowledgedItems: SupportMessageItem[]
): SupportMessageItem[] {
  const result: SupportMessageItem[] = [];
  const seen = new Set<string>();

  for (const item of serverItems) {
    const key = getDedupIdentity(item);
    if (!seen.has(key)) {
      seen.add(key);
      result.push(item);
    }
  }

  for (const ack of acknowledgedItems) {
    const key = getDedupIdentity(ack);
    if (seen.has(key)) continue;

    // If ack had a placeholder guid, check if the server already returned the matching item
    if (isPlaceholderGuid(ack.guidId)) {
      const ackTime = new Date(ack.createdAt).getTime();
      const matchedServer = serverItems.some((srv) => {
        if (srv.message.trim() !== ack.message.trim()) return false;
        const srvTime = new Date(srv.createdAt).getTime();
        if (!Number.isFinite(ackTime) || !Number.isFinite(srvTime)) return true;
        return Math.abs(srvTime - ackTime) <= 120_000;
      });
      if (matchedServer) continue;
    }

    seen.add(key);
    result.push(ack);
  }

  return result;
}

export function extractCreatedSupportMessage(
  rawResponse: unknown,
  fallback: {
    email: string;
    phone?: string;
    category: string;
    title?: string;
    message: string;
    userGuidId?: string | null;
  },
  isGuest = false
): SupportMessageItem {
  const nowIso = new Date().toISOString();
  const candidates: Record<string, unknown>[] = [];

  if (rawResponse && typeof rawResponse === "object") {
    const top = rawResponse as Record<string, unknown>;
    if (top.data && typeof top.data === "object" && !Array.isArray(top.data)) {
      const d = top.data as Record<string, unknown>;
      if (d.item && typeof d.item === "object") {
        candidates.push(d.item as Record<string, unknown>);
      }
      candidates.push(d);
    }
    if (top.item && typeof top.item === "object") {
      candidates.push(top.item as Record<string, unknown>);
    }
    candidates.push(top);
  }

  const matched = candidates.find(
    (c) =>
      typeof c.guidId === "string" ||
      typeof c.id === "number" ||
      typeof c.message === "string"
  );

  const rawGuid =
    matched && typeof matched.guidId === "string" && matched.guidId.trim()
      ? matched.guidId.trim()
      : `${isGuest ? "guest-local" : "pending-sync"}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  const rawId =
    matched && typeof matched.id === "number" && Number.isFinite(matched.id)
      ? matched.id
      : 0;

  return {
    id: rawId,
    guidId: rawGuid,
    userId: matched && typeof matched.userId === "number" ? matched.userId : null,
    userGuidId:
      matched && typeof matched.userGuidId === "string"
        ? matched.userGuidId
        : fallback.userGuidId ?? null,
    userName: matched && typeof matched.userName === "string" ? matched.userName : null,
    email:
      matched && typeof matched.email === "string" && matched.email
        ? matched.email
        : fallback.email,
    phone:
      matched && typeof matched.phone === "string"
        ? matched.phone
        : fallback.phone ?? null,
    category:
      matched && typeof matched.category === "string" && matched.category
        ? matched.category
        : fallback.category,
    priority:
      matched && typeof matched.priority === "string" && matched.priority
        ? matched.priority
        : "Normal",
    status:
      matched && typeof matched.status === "string" && matched.status
        ? matched.status
        : "Open",
    title:
      matched && typeof matched.title === "string" && matched.title
        ? matched.title
        : fallback.title || `Inquiry: ${fallback.category}`,
    message:
      matched && typeof matched.message === "string" && matched.message
        ? matched.message
        : fallback.message,
    isRead: matched && typeof matched.isRead === "boolean" ? matched.isRead : true,
    readAt: matched && typeof matched.readAt === "string" ? matched.readAt : null,
    clientReadStatus:
      matched && typeof matched.clientReadStatus === "string"
        ? (matched.clientReadStatus as SupportMessageItem["clientReadStatus"])
        : "Read",
    clientReadAt:
      matched && typeof matched.clientReadAt === "string" ? matched.clientReadAt : null,
    target:
      matched && typeof matched.target === "string" ? matched.target : "Support",
    response:
      matched && typeof matched.response === "string" ? matched.response : null,
    respondedAt:
      matched && typeof matched.respondedAt === "string" ? matched.respondedAt : null,
    createdAt:
      matched && typeof matched.createdAt === "string" && matched.createdAt
        ? matched.createdAt
        : nowIso,
    updatedAt:
      matched && typeof matched.updatedAt === "string" ? matched.updatedAt : null,
  };
}

export const supportConversationActions = {
  setFetchingAuth(isFetching: boolean) {
    if (state.isFetchingAuth === isFetching) return;
    state = { ...state, isFetchingAuth: isFetching };
    emitChange();
  },

  setServerMessages(serverItems: SupportMessageItem[]) {
    // Prune any acknowledgedAuthMessages that are now present in serverItems
    const remainingAck = state.acknowledgedAuthMessages.filter((ack) => {
      const ackKey = getDedupIdentity(ack);
      if (serverItems.some((srv) => getDedupIdentity(srv) === ackKey)) {
        return false;
      }
      if (isPlaceholderGuid(ack.guidId)) {
        const ackTime = new Date(ack.createdAt).getTime();
        const matched = serverItems.some((srv) => {
          if (srv.message.trim() !== ack.message.trim()) return false;
          const srvTime = new Date(srv.createdAt).getTime();
          if (!Number.isFinite(ackTime) || !Number.isFinite(srvTime)) return true;
          return Math.abs(srvTime - ackTime) <= 120_000;
        });
        if (matched) return false;
      }
      return true;
    });

    state = {
      ...state,
      serverMessages: serverItems,
      acknowledgedAuthMessages: remainingAck,
      hasFetchedAuth: true,
      isFetchingAuth: false,
      authFetchError: null,
    };
    emitChange();
  },

  setAuthFetchError(error: string | null) {
    state = {
      ...state,
      isFetchingAuth: false,
      authFetchError: error,
    };
    emitChange();
  },

  resetAuthState() {
    state = {
      ...state,
      serverMessages: [],
      acknowledgedAuthMessages: [],
      hasFetchedAuth: false,
      isFetchingAuth: false,
      authFetchError: null,
    };
    emitChange();
  },

  setPendingMessage(pending: PendingSupportMessage | null) {
    state = { ...state, pendingMessage: pending };
    emitChange();
  },

  recordAcknowledgedAuthMessage(item: SupportMessageItem) {
    const itemKey = getDedupIdentity(item);
    const existsInServer = state.serverMessages.some((m) => getDedupIdentity(m) === itemKey);
    const nextAck = existsInServer
      ? state.acknowledgedAuthMessages
      : [
          item,
          ...state.acknowledgedAuthMessages.filter((m) => getDedupIdentity(m) !== itemKey),
        ];
    const key = item.guidId || String(item.id);
    state = {
      ...state,
      acknowledgedAuthMessages: nextAck,
      selectedConversationId: key,
      pendingMessage: null,
    };
    emitChange();
  },

  recordAcknowledgedGuestMessage(item: SupportMessageItem) {
    hydrateFromSessionStorage();
    const itemKey = getDedupIdentity(item);
    const nextGuest = [
      item,
      ...state.guestMessages.filter((m) => getDedupIdentity(m) !== itemKey),
    ];
    persistGuestMessages(nextGuest);
    const key = item.guidId || String(item.id);
    state = {
      ...state,
      guestMessages: nextGuest,
      selectedConversationId: key,
      pendingMessage: null,
    };
    emitChange();
  },

  addSessionReply(reply: SupportSessionReply) {
    hydrateFromSessionStorage();
    const exists = state.sessionReplies.some(
      (r) =>
        r.parentGuidId === reply.parentGuidId &&
        ((reply.guidId && r.guidId === reply.guidId) ||
          (r.id === reply.id && r.text === reply.text))
    );
    if (exists) return;
    const nextReplies = [...state.sessionReplies, reply];
    persistSessionReplies(nextReplies);
    state = { ...state, sessionReplies: nextReplies };
    emitChange();
  },

  setSelectedConversationId(id: string | null) {
    if (state.selectedConversationId === id) return;
    state = { ...state, selectedConversationId: id };
    emitChange();
  },

  clearGuestMessages() {
    persistGuestMessages([]);
    state = { ...state, guestMessages: [] };
    emitChange();
  },
};

export function resetSupportStoreForTests() {
  state = {
    serverMessages: [],
    acknowledgedAuthMessages: [],
    guestMessages: [],
    sessionReplies: [],
    pendingMessage: null,
    selectedConversationId: null,
    hasFetchedAuth: false,
    isFetchingAuth: false,
    authFetchError: null,
  };
  hydratedFromStorage = false;
  persistGuestMessages([]);
  persistSessionReplies([]);
  emitChange();
}
