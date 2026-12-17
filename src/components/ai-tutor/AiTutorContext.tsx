"use client";

import * as React from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { nurviaApi } from "@/lib/api-client";
import type { ExamAttemptSummaryDto } from "@/lib/api-types";
import { getAuthAccountKey } from "@/lib/auth/verification-state";
import {
  buildGroundedLearningContext,
  evaluateAiQotdAnswer,
  executeAiPendingAction,
  orchestrateQuizNurseAiMessage,
  type AiPendingAction,
  type AiQotdChallenge,
} from "@/lib/ai-tutor/ai-action-layer";

export interface AiTutorMessageItem {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: number;
  mode?: "llm" | "grounded-fallback" | "action-orchestrator";
  truncated?: boolean;
  pendingAction?: AiPendingAction;
  qotdChallenge?: AiQotdChallenge;
}

export type AiTutorProviderStatus = "loading" | "configured" | "unavailable" | "error";

const AI_TUTOR_CLIENT_TIMEOUT_MS = 55_000;

interface AiTutorContextValue {
  messages: AiTutorMessageItem[];
  isLoading: boolean;
  error: string | null;
  providerConfigured: boolean | null;
  providerStatus: AiTutorProviderStatus;
  isFloatingOpen: boolean;
  setFloatingOpen: React.Dispatch<React.SetStateAction<boolean>>;
  sendMessage: (content: string, pageContextSummary?: string) => Promise<void>;
  retryLastMessage: () => Promise<void>;
  clearConversation: () => void;
  approvePendingAction: (messageId: string) => void;
  cancelPendingAction: (messageId: string) => void;
  submitQotdChallengeOption: (messageId: string, optionId: string) => void;
}

const AiTutorContext = React.createContext<AiTutorContextValue | null>(null);

function getStorageKey(userId: string | undefined): string {
  return `quiznurse:ai-tutor:v1:${userId || "guest"}`;
}

function createId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function AiTutorProvider({ children }: { children: React.ReactNode }) {
  const { user, status } = useAuth();
  const accountKey = getAuthAccountKey(user) || "";
  const storageKey = React.useMemo(() => getStorageKey(user?.id), [user?.id]);
  const [attemptHistory, setAttemptHistory] = React.useState<ExamAttemptSummaryDto[]>([]);
  const attemptsLoadedForRef = React.useRef<string | null>(null);

  const [messages, setMessages] = React.useState<AiTutorMessageItem[]>([]);
  const [isLoading, setIsLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = React.useState<string | null>(null);
  const lastFailedContextRef = React.useRef<string | undefined>(undefined);
  const [providerConfigured, setProviderConfigured] = React.useState<boolean | null>(null);
  const [providerStatus, setProviderStatus] = React.useState<AiTutorProviderStatus>("loading");
  const [isFloatingOpen, setFloatingOpen] = React.useState(false);
  const inFlightRef = React.useRef(false);
  const activeRequestAbortRef = React.useRef<AbortController | null>(null);
  const statusFetchedForUserRef = React.useRef<string | null>(null);

  // Fetch AI Tutor provider availability on mount / authenticated session change
  React.useEffect(() => {
    if (status === "loading") {
      setProviderStatus("loading");
      return;
    }
    if (status !== "authenticated" || !user?.id) {
      statusFetchedForUserRef.current = null;
      setProviderConfigured(null);
      setProviderStatus("unavailable");
      return;
    }
    if (statusFetchedForUserRef.current === user.id) {
      return;
    }
    statusFetchedForUserRef.current = user.id;

    const controller = new AbortController();
    setProviderStatus("loading");

    fetch("/api/ai-tutor/chat", {
      method: "GET",
      headers: { "Cache-Control": "no-store" },
      signal: controller.signal,
    })
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (controller.signal.aborted) return;
        if (res.ok && typeof data?.providerConfigured === "boolean") {
          setProviderConfigured(data.providerConfigured);
          setProviderStatus(data.providerConfigured ? "configured" : "unavailable");
        } else {
          setProviderStatus("error");
        }
      })
      .catch((err) => {
        if (controller.signal.aborted || err?.name === "AbortError") return;
        setProviderStatus("error");
      });

    if (attemptsLoadedForRef.current !== user.id) {
      attemptsLoadedForRef.current = user.id;
      void nurviaApi
        .getAttemptHistory()
        .then((res) => {
          if (res.success && Array.isArray(res.data)) {
            setAttemptHistory(res.data);
          }
        })
        .catch(() => {
          // Leave empty when unavailable
        });
    }

    return () => {
      controller.abort();
    };
  }, [status, user?.id]);

  // Abort any active chat request on unmount
  React.useEffect(() => {
    return () => {
      activeRequestAbortRef.current?.abort("unmount");
    };
  }, []);

  // Restore conversation for this authenticated user from sessionStorage
  React.useEffect(() => {
    if (typeof window === "undefined") return;
    if (status !== "authenticated" || !user?.id) {
      setMessages([]);
      return;
    }
    try {
      const raw = window.sessionStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setMessages(parsed);
        }
      }
    } catch {
      // Ignore corrupt sessionStorage
    }
  }, [storageKey, status, user?.id]);

  // Persist conversation in sessionStorage
  React.useEffect(() => {
    if (typeof window === "undefined" || status !== "authenticated" || !user?.id) return;
    try {
      window.sessionStorage.setItem(storageKey, JSON.stringify(messages.slice(-40)));
    } catch {
      // Ignore storage quota errors
    }
  }, [messages, storageKey, status, user?.id]);

  const dispatchPrompt = React.useCallback(
    async (trimmed: string, appendUserMessage: boolean, pageContextSummary?: string) => {
      if (!trimmed || inFlightRef.current) return;
      inFlightRef.current = true;
      setIsLoading(true);
      setError(null);
      setLastFailedPrompt(null);
      lastFailedContextRef.current = pageContextSummary;

      const historySnapshot = messages.slice(-12).map((m) => ({
        role: m.role,
        content: m.content,
      }));

      if (appendUserMessage) {
        const userMsg: AiTutorMessageItem = {
          id: createId(),
          role: "user",
          content: trimmed,
          createdAt: Date.now(),
        };
        setMessages((prev) => [...prev, userMsg]);
      }

      // Check if the controlled Frontend AI Action Layer handles this request
      const learnerPathway =
        (user as { pathway?: string | null } | null)?.pathway ?? user?.dashboardName ?? "RN";
      const learningContext = buildGroundedLearningContext(accountKey, {
        pathway: learnerPathway,
        attempts: attemptHistory,
      });
      const orchestrated = orchestrateQuizNurseAiMessage(trimmed, learningContext);
      if (orchestrated.handledLocally && orchestrated.reply) {
        const assistantMsg: AiTutorMessageItem = {
          id: createId(),
          role: "assistant",
          content: orchestrated.reply,
          createdAt: Date.now(),
          mode: "action-orchestrator",
          pendingAction: orchestrated.pendingAction,
          qotdChallenge: orchestrated.qotdChallenge,
        };
        setMessages((prev) => [...prev, assistantMsg]);
        inFlightRef.current = false;
        setIsLoading(false);
        return;
      }

      const controller = new AbortController();
      activeRequestAbortRef.current = controller;
      let timedOut = false;
      const timeoutId = setTimeout(() => {
        timedOut = true;
        controller.abort("timeout");
      }, AI_TUTOR_CLIENT_TIMEOUT_MS);

      try {
        const res = await fetch("/api/ai-tutor/chat", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Cache-Control": "no-store",
          },
          body: JSON.stringify({
            message: trimmed,
            history: historySnapshot,
            ...(pageContextSummary ? { questionContext: pageContextSummary } : {}),
          }),
          signal: controller.signal,
        });

        const data = await res.json().catch(() => null);
        if (typeof data?.providerConfigured === "boolean") {
          setProviderConfigured(data.providerConfigured);
          setProviderStatus(data.providerConfigured ? "configured" : "unavailable");
        }
        if (!res.ok || !data?.success || typeof data?.reply !== "string") {
          const msg =
            data?.message ||
            "Unable to reach the QuizNurse AI Tutor right now. Please try again.";
          setError(msg);
          setLastFailedPrompt(trimmed);
          return;
        }

        const assistantMsg: AiTutorMessageItem = {
          id: createId(),
          role: "assistant",
          content: data.reply,
          createdAt: Date.now(),
          mode: data.mode === "llm" ? "llm" : "grounded-fallback",
          ...(data.truncated ? { truncated: true } : {}),
        };
        setMessages((prev) => [...prev, assistantMsg]);
      } catch (err) {
        if (timedOut || (err instanceof Error && err.name === "AbortError")) {
          if (controller.signal.reason === "unmount") return;
          setError("The AI Tutor request timed out. Please try again.");
          setLastFailedPrompt(trimmed);
          return;
        }
        setError("Connection interrupted while contacting QuizNurse AI Tutor. Please retry.");
        setLastFailedPrompt(trimmed);
      } finally {
        clearTimeout(timeoutId);
        if (activeRequestAbortRef.current === controller) {
          activeRequestAbortRef.current = null;
        }
        inFlightRef.current = false;
        setIsLoading(false);
      }
    },
    [messages, accountKey, attemptHistory, user]
  );

  const approvePendingAction = React.useCallback(
    (messageId: string) => {
      setMessages((prev) =>
        prev.map((msg) => {
          if (msg.id !== messageId || !msg.pendingAction || msg.pendingAction.status !== "pending") {
            return msg;
          }
          const executed = executeAiPendingAction(accountKey, msg.pendingAction);
          return { ...msg, pendingAction: executed };
        })
      );
    },
    [accountKey]
  );

  const cancelPendingAction = React.useCallback((messageId: string) => {
    setMessages((prev) =>
      prev.map((msg) => {
        if (msg.id !== messageId || !msg.pendingAction || msg.pendingAction.status !== "pending") {
          return msg;
        }
        return {
          ...msg,
          pendingAction: {
            ...msg.pendingAction,
            status: "cancelled",
            resultMessage: "Action cancelled. No changes were saved.",
          },
        };
      })
    );
  }, []);

  const submitQotdChallengeOption = React.useCallback(
    (messageId: string, optionId: string) => {
      setMessages((prev) =>
        prev.map((msg) => {
          if (msg.id !== messageId || !msg.qotdChallenge || msg.qotdChallenge.submission) {
            return msg;
          }
          const evaluated = evaluateAiQotdAnswer(
            accountKey || "guest",
            msg.qotdChallenge.question.id,
            optionId
          );
          if (!evaluated) return msg;
          return {
            ...msg,
            qotdChallenge: {
              ...msg.qotdChallenge,
              submission: evaluated.result,
              followUpRecommendation: evaluated.followUpRecommendation,
            },
          };
        })
      );
    },
    [accountKey]
  );

  const sendMessage = React.useCallback(
    async (content: string, pageContextSummary?: string) => {
      const trimmed = content.trim();
      if (!trimmed) return;
      await dispatchPrompt(trimmed, true, pageContextSummary);
    },
    [dispatchPrompt]
  );

  const retryLastMessage = React.useCallback(async () => {
    if (!lastFailedPrompt) return;
    await dispatchPrompt(lastFailedPrompt, false, lastFailedContextRef.current);
  }, [dispatchPrompt, lastFailedPrompt]);

  const clearConversation = React.useCallback(() => {
    setMessages([]);
    setError(null);
    setLastFailedPrompt(null);
    if (typeof window !== "undefined") {
      try {
        window.sessionStorage.removeItem(storageKey);
      } catch {
        // ignore
      }
    }
  }, [storageKey]);

  const value = React.useMemo<AiTutorContextValue>(
    () => ({
      messages,
      isLoading,
      error,
      providerConfigured,
      providerStatus,
      isFloatingOpen,
      setFloatingOpen,
      sendMessage,
      retryLastMessage,
      clearConversation,
      approvePendingAction,
      cancelPendingAction,
      submitQotdChallengeOption,
    }),
    [
      messages,
      isLoading,
      error,
      providerConfigured,
      providerStatus,
      isFloatingOpen,
      sendMessage,
      retryLastMessage,
      clearConversation,
      approvePendingAction,
      cancelPendingAction,
      submitQotdChallengeOption,
    ]
  );

  return <AiTutorContext.Provider value={value}>{children}</AiTutorContext.Provider>;
}

export function useAiTutor() {
  const ctx = React.useContext(AiTutorContext);
  if (!ctx) {
    throw new Error("useAiTutor must be used within an AiTutorProvider");
  }
  return ctx;
}
