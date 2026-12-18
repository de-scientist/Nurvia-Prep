'use client';

import { useEffect, useState, useCallback, useSyncExternalStore, useMemo } from "react";
import {
  fetchRelativeSupportMessages,
  type ClientReadStatus,
  type SupportMessageItem,
} from "@/lib/services/auth/supportService";
import { HEED_STATUS_EVENT } from "@/lib/hooks/users/heed/status/useUpdateHeedMessageStatus";
import {
  getSupportStoreSnapshot,
  mergeSupportConversations,
  subscribeSupportStore,
  supportConversationActions,
} from "@/lib/support/supportConversationStore";

export type HeedMessageItem = SupportMessageItem;

export function extractSupportItems(raw: unknown): HeedMessageItem[] {
  if (Array.isArray(raw)) return raw as HeedMessageItem[];
  if (raw && typeof raw === "object") {
    const rec = raw as Record<string, unknown>;
    if (Array.isArray(rec.items)) return rec.items as HeedMessageItem[];
    if (Array.isArray(rec.data)) return rec.data as HeedMessageItem[];
    if (
      rec.data &&
      typeof rec.data === "object" &&
      Array.isArray((rec.data as Record<string, unknown>).items)
    ) {
      return (rec.data as Record<string, unknown>).items as HeedMessageItem[];
    }
  }
  return [];
}

export const useRelativeHeedMessage = ({
  items = 20,
  clientStatus = null,
  pollMs = 0,
  enabled = true,
}: {
  items?: number;
  clientStatus?: ClientReadStatus | null;
  pollMs?: number;
  enabled?: boolean;
} = {}) => {
  const isSharedInbox = clientStatus === null;
  const store = useSyncExternalStore(
    subscribeSupportStore,
    getSupportStoreSnapshot,
    getSupportStoreSnapshot
  );

  const [localMessages, setLocalMessages] = useState<HeedMessageItem[]>([]);
  const [messageSearch, setMessageSearch] = useState("");
  const [localLoading, setLocalLoading] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const fetchMessages = useCallback(
    async (search: string, isCancelled: () => boolean = () => false, silent = false) => {
      if (!enabled) {
        if (isSharedInbox) {
          supportConversationActions.resetAuthState();
        } else {
          setLocalMessages([]);
          setLocalError(null);
          setLocalLoading(false);
        }
        return;
      }

      try {
        if (!silent) {
          if (isSharedInbox) {
            supportConversationActions.setFetchingAuth(true);
            supportConversationActions.setAuthFetchError(null);
          } else {
            setLocalLoading(true);
            setLocalError(null);
          }
        }

        const result = await fetchRelativeSupportMessages({
          dynamicItems: items,
          dynamicSearch: search,
          dynamicClientStatus: clientStatus ?? undefined,
        });

        if (isCancelled()) return;

        if (result?.error || result?.success === false) {
          throw new Error(result.error ?? result.message ?? "Failed to Fetch Messages ⚓");
        }

        const extracted = extractSupportItems(result?.data ?? result);
        if (isSharedInbox) {
          supportConversationActions.setServerMessages(extracted);
        } else {
          setLocalMessages(extracted);
          setLocalError(null);
        }
      } catch (err) {
        if (isCancelled() || silent) return;
        const msg = err instanceof Error ? err.message : "Failed to Fetch Messages ⚓";
        if (isSharedInbox) {
          // Preserve already-known conversations on transient fetch failure
          supportConversationActions.setAuthFetchError(msg);
        } else {
          setLocalMessages([]);
          setLocalError(msg);
        }
      } finally {
        if (!silent && !isCancelled()) {
          if (isSharedInbox) {
            supportConversationActions.setFetchingAuth(false);
          } else {
            setLocalLoading(false);
          }
        }
      }
    },
    [items, clientStatus, enabled, isSharedInbox]
  );

  useEffect(() => {
    if (!enabled) {
      if (isSharedInbox) {
        supportConversationActions.resetAuthState();
      } else {
        setLocalMessages([]);
        setLocalError(null);
        setLocalLoading(false);
      }
      return;
    }

    let cancelled = false;
    const isCancelled = () => cancelled;

    void fetchMessages(messageSearch, isCancelled);

    const onChange = () => void fetchMessages(messageSearch, isCancelled, true);
    const onVisibility = () => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") {
        onChange();
      }
    };
    window.addEventListener(HEED_STATUS_EVENT, onChange);

    let timer: ReturnType<typeof setInterval> | undefined;
    if (pollMs > 0) {
      timer = setInterval(() => {
        if (typeof document === "undefined" || document.visibilityState === "visible") {
          onChange();
        }
      }, pollMs);
      window.addEventListener("focus", onChange);
      document.addEventListener("visibilitychange", onVisibility);
    }

    return () => {
      cancelled = true;
      window.removeEventListener(HEED_STATUS_EVENT, onChange);
      window.removeEventListener("focus", onChange);
      document.removeEventListener("visibilitychange", onVisibility);
      if (timer) clearInterval(timer);
    };
  }, [messageSearch, fetchMessages, pollMs, enabled, isSharedInbox]);

  const refetch = useCallback(() => fetchMessages(messageSearch), [fetchMessages, messageSearch]);

  const mergedMessages = useMemo(
    () =>
      isSharedInbox
        ? mergeSupportConversations(store.serverMessages, store.acknowledgedAuthMessages)
        : localMessages,
    [isSharedInbox, store.serverMessages, store.acknowledgedAuthMessages, localMessages]
  );

  return {
    messages: mergedMessages,
    messageSearch,
    setMessageSearch,
    isLoading: isSharedInbox ? store.isFetchingAuth : localLoading,
    error: isSharedInbox ? store.authFetchError : localError,
    hasFetched: isSharedInbox ? store.hasFetchedAuth : true,
    refetch,
  };
};
