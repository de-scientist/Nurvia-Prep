"use client";

import * as React from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { getAuthAccountKey } from "@/lib/auth/verification-state";
import { nurviaApi } from "@/lib/api-client";
import {
  enqueueOfflineSyncOperation,
  flushOfflineSyncQueue,
  loadOfflineSyncQueue,
  normalizeSyncAccountKey,
  removeOfflineSyncOperation,
  retryFailedOfflineSyncOperation,
  type OfflineSyncOperation,
  type OfflineSyncOperationKind,
  type OfflineSyncPayload,
} from "./offline-sync-queue";

export function useOfflineSyncQueue(onSynced?: () => void) {
  const { user } = useAuth();
  const accountKey = normalizeSyncAccountKey(getAuthAccountKey(user));
  const [operations, setOperations] = React.useState<OfflineSyncOperation[]>([]);
  const [isOnline, setIsOnline] = React.useState<boolean>(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [isSyncing, setIsSyncing] = React.useState(false);

  const refreshQueue = React.useCallback(() => {
    setOperations(loadOfflineSyncQueue(accountKey));
  }, [accountKey]);

  const syncNow = React.useCallback(async () => {
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setIsOnline(false);
      return;
    }
    setIsSyncing(true);
    try {
      const result = await flushOfflineSyncQueue(accountKey, {
        createPost: (payload) => nurviaApi.createCommunityPost(payload),
        addReply: (postId, content) => nurviaApi.addCommunityReply(postId, content),
        toggleVote: (postId, direction) => nurviaApi.toggleCommunityVote(postId, direction),
        getPosts: (params) => nurviaApi.getCommunityPosts(params),
        getPost: (postId) => nurviaApi.getCommunityPost(postId),
      });
      refreshQueue();
      if (result.synced > 0 && onSynced) {
        onSynced();
      }
    } finally {
      setIsSyncing(false);
    }
  }, [accountKey, onSynced, refreshQueue]);

  React.useEffect(() => {
    refreshQueue();
    if (typeof navigator === "undefined" || navigator.onLine) {
      const pending = loadOfflineSyncQueue(accountKey).some((o) => o.status === "pending");
      if (pending) {
        void syncNow();
      }
    }
  }, [accountKey, refreshQueue, syncNow]);

  React.useEffect(() => {
    if (typeof window === "undefined") return;

    const handleOnline = () => {
      setIsOnline(true);
      void syncNow();
    };
    const handleOffline = () => {
      setIsOnline(false);
    };
    const handleVisibility = () => {
      if (document.visibilityState === "visible" && navigator.onLine) {
        setIsOnline(true);
        if (loadOfflineSyncQueue(accountKey).some((o) => o.status === "pending")) {
          void syncNow();
        }
      }
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [accountKey, syncNow]);

  const enqueue = React.useCallback(
    (kind: OfflineSyncOperationKind, payload: OfflineSyncPayload, lastError?: string) => {
      const op = enqueueOfflineSyncOperation(accountKey, kind, payload, lastError);
      refreshQueue();
      return op;
    },
    [accountKey, refreshQueue]
  );

  const discard = React.useCallback(
    (clientOpId: string) => {
      setOperations(removeOfflineSyncOperation(accountKey, clientOpId));
    },
    [accountKey]
  );

  const retryOne = React.useCallback(
    async (clientOpId: string) => {
      setOperations(retryFailedOfflineSyncOperation(accountKey, clientOpId));
      await syncNow();
    },
    [accountKey, syncNow]
  );

  const activeOperations = React.useMemo(
    () => operations.filter((op) => op.status !== "synced"),
    [operations]
  );

  return {
    accountKey,
    isOnline,
    isSyncing,
    operations,
    activeOperations,
    enqueue,
    discard,
    retryOne,
    syncNow,
    refreshQueue,
  };
}
