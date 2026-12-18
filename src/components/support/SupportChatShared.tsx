"use client";

import * as React from "react";
import {
  AlertCircle,
  Check,
  CheckCheck,
  CheckCircle2,
  Headset,
  Loader2,
  Send,
} from "lucide-react";
import type { HeedMessageItem } from "@/lib/hooks/users/heed/relative/useRelativeHeedMessage";
import { SUPPORT_ISSUE_OPTIONS } from "@/app/(web)/pages/heed/partials/heedIssueHelpers";
import {
  formatDay,
  formatTime,
} from "@/app/(web)/pages/heed/partials/heedFormat";
import { cn } from "@/lib/utils";
import type {
  PendingSupportMessage,
  SupportSessionReply,
} from "@/lib/support/supportConversationStore";

export const SUPPORT_CATEGORIES = SUPPORT_ISSUE_OPTIONS;

export type SupportFilterTab = "All" | "Unread" | "Later" | "Starred";

export type { PendingSupportMessage, SupportSessionReply };

export function formatShortDate(dateStr?: string | null): string {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return "—";
  const now = new Date();
  const sameYear = d.getFullYear() === now.getFullYear();
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    ...(sameYear ? {} : { year: "numeric" }),
  });
}

export function formatMessageTimestamp(dateStr?: string | null): string {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return "—";
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  if (sameDay) {
    return d.toLocaleTimeString(undefined, {
      hour: "numeric",
      minute: "2-digit",
    });
  }
  return `${formatShortDate(dateStr)} · ${d.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  })}`;
}

export function getConversationSortTime(item: HeedMessageItem): number {
  const raw = item.respondedAt || item.updatedAt || item.createdAt;
  if (!raw) return 0;
  const ms = new Date(raw).getTime();
  return Number.isFinite(ms) ? ms : 0;
}

export function getConversationKey(item: HeedMessageItem): string {
  return item.guidId || String(item.id);
}

export function selectMostRecentConversation(
  items: HeedMessageItem[]
): HeedMessageItem | null {
  if (!items || items.length === 0) return null;
  let best = items[0];
  let bestTime = getConversationSortTime(best);
  for (let i = 1; i < items.length; i += 1) {
    const candidate = items[i];
    const t = getConversationSortTime(candidate);
    if (t > bestTime) {
      best = candidate;
      bestTime = t;
    }
  }
  return best;
}

export function filterAndSearchSupportConversations(
  items: HeedMessageItem[],
  filter: SupportFilterTab,
  query: string
): HeedMessageItem[] {
  const trimmed = query.trim().toLowerCase();
  return items.filter((item) => {
    if (filter !== "All" && item.clientReadStatus !== filter) {
      return false;
    }
    if (trimmed) {
      const hay = [item.title, item.message, item.response, item.category, item.status]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!hay.includes(trimmed)) {
        return false;
      }
    }
    return true;
  });
}

export function SupportStatusBadge({ status }: { status?: string | null }) {
  const norm = (status || "").toLowerCase();
  const classes =
    norm === "resolved"
      ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-300/40"
      : norm === "responded"
        ? "bg-[#D6E9E3] text-[#193B42] dark:bg-teal-950/60 dark:text-teal-300 border-[#0A6265]/30"
        : "bg-[#F5EDE2] text-[#193B42] dark:bg-amber-950/60 dark:text-amber-300 border-[#C58B43]/40";

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider shrink-0",
        classes
      )}
    >
      {status || "Open"}
    </span>
  );
}

interface SupportChatThreadProps {
  conversation: HeedMessageItem;
  sessionReplies?: SupportSessionReply[];
  pendingMessage?: PendingSupportMessage | null;
  isGuestThread?: boolean;
  compact?: boolean;
  /** Optional test ID prefix: "support" (popover) or "heed" (full inbox) */
  testIdVariant?: "support" | "heed";
  learnerBubbleTestId?: string;
  supportBubbleTestId?: string;
  className?: string;
}

export function SupportPendingBubble({
  text,
  compact = false,
}: {
  text: string;
  compact?: boolean;
}) {
  return (
    <div className="flex justify-end" data-testid="support-pending-bubble">
      <div className={cn(compact ? "max-w-[85%]" : "max-w-[85%] md:max-w-[75%]")}>
        <p className="mb-1 mr-2 text-right text-[10px] font-bold uppercase tracking-wide text-foreground-muted">
          You
        </p>
        <div
          className={cn(
            "rounded-2xl rounded-tr-sm bg-[#0A6265]/80 text-white shadow-xs",
            compact ? "px-3.5 py-2.5" : "px-4 py-3"
          )}
        >
          <p className={cn("whitespace-pre-wrap break-words leading-relaxed", compact ? "text-xs" : "text-sm")}>
            {text}
          </p>
          <div className="mt-1.5 flex items-center justify-end gap-1 text-[10px] text-teal-100">
            <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
            <span>Sending…</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function SupportChatThread({
  conversation,
  sessionReplies = [],
  pendingMessage = null,
  isGuestThread = false,
  compact = false,
  testIdVariant = "support",
  learnerBubbleTestId,
  supportBubbleTestId,
  className,
}: SupportChatThreadProps) {
  const threadBottomRef = React.useRef<HTMLDivElement>(null);
  const convKey = getConversationKey(conversation);
  const prevConvKeyRef = React.useRef<string>(convKey);
  const prevRepliesLenRef = React.useRef<number>(sessionReplies.length);
  const dayLabel = formatDay(conversation.createdAt);

  const uniqueReplies = React.useMemo(() => {
    const seen = new Set<string>();
    return sessionReplies.filter((r) => {
      const key = r.guidId ? `guid:${r.guidId}` : `${r.id}:${r.text}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [sessionReplies]);

  // Auto-scroll on conversation switch, user-sent reply, pending send, or when already near the bottom
  React.useEffect(() => {
    const switchedConversation = prevConvKeyRef.current !== convKey;
    const addedReply = uniqueReplies.length > prevRepliesLenRef.current;
    prevConvKeyRef.current = convKey;
    prevRepliesLenRef.current = uniqueReplies.length;

    const frame = requestAnimationFrame(() => {
      const bottomEl = threadBottomRef.current;
      if (!bottomEl) return;
      const scrollParent = bottomEl.closest(".overflow-y-auto") as HTMLElement | null;
      const isNearBottom = scrollParent
        ? scrollParent.scrollHeight - scrollParent.scrollTop - scrollParent.clientHeight < 80
        : true;

      if (switchedConversation || addedReply || Boolean(pendingMessage) || isNearBottom) {
        bottomEl.scrollIntoView({ behavior: switchedConversation ? "auto" : "smooth", block: "end" });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [convKey, conversation.response, uniqueReplies.length, pendingMessage]);

  const learnerTestId =
    learnerBubbleTestId ??
    (testIdVariant === "heed" ? "heed-learner-message" : "support-learner-bubble");
  const supportTestId =
    supportBubbleTestId ??
    (testIdVariant === "heed" ? "heed-support-response" : "support-response-bubble");

  return (
    <div
      className={cn(
        "space-y-3.5",
        compact ? "text-xs" : "text-sm",
        className
      )}
    >
      {dayLabel && (
        <div className="flex justify-center">
          <span className="rounded-full bg-surface-muted px-3 py-0.5 text-[11px] font-semibold text-foreground-secondary">
            {dayLabel}
          </span>
        </div>
      )}

      {/* Learner Message Bubble (Right-aligned) */}
      <div className="flex justify-end" data-testid={learnerTestId}>
        <div className={cn(compact ? "max-w-[85%]" : "max-w-[85%] md:max-w-[75%]")}>
          <p className="mb-1 mr-2 text-right text-[10px] font-bold uppercase tracking-wide text-foreground-muted">
            You
          </p>
          <div
            className={cn(
              "rounded-2xl rounded-tr-sm bg-[#0A6265] text-white shadow-xs",
              compact ? "px-3.5 py-2.5" : "px-4 py-3"
            )}
          >
            <p className={cn("whitespace-pre-wrap break-words leading-relaxed", compact ? "text-xs" : "text-sm")}>
              {conversation.message}
            </p>
            <div className="mt-1.5 flex items-center justify-end gap-1 text-[10px] text-teal-100">
              <span>{formatTime(conversation.createdAt) || formatMessageTimestamp(conversation.createdAt)}</span>
              {conversation.response ? (
                <CheckCheck className="h-3.5 w-3.5 text-teal-200" aria-label="Responded" />
              ) : (
                <Check className="h-3.5 w-3.5" aria-label="Sent" />
              )}
            </div>
          </div>
        </div>
      </div>

      {/* QuizNurse Support Response Bubble (Left-aligned) */}
      {conversation.response ? (
        <div className="flex items-end gap-2" data-testid={supportTestId}>
          <div
            className={cn(
              "flex shrink-0 items-center justify-center rounded-full bg-[#193B42] text-white shadow-2xs",
              compact ? "h-7 w-7" : "h-8 w-8"
            )}
          >
            <Headset className={compact ? "h-3.5 w-3.5" : "h-4 w-4"} aria-hidden="true" />
          </div>
          <div className={cn(compact ? "max-w-[85%]" : "max-w-[85%] md:max-w-[75%]")}>
            <p className="mb-1 ml-2 text-[10px] font-bold uppercase tracking-wide text-foreground-muted">
              QuizNurse Support
            </p>
            <div
              className={cn(
                "rounded-2xl rounded-tl-sm border border-[#0A6265]/30 bg-[#F1F6F4] dark:bg-teal-950/35 text-foreground shadow-xs",
                compact ? "px-3.5 py-2.5" : "px-4 py-3"
              )}
            >
              <p className={cn("whitespace-pre-wrap break-words leading-relaxed", compact ? "text-xs" : "text-sm")}>
                {conversation.response}
              </p>
              <div className="mt-1.5 text-right text-[10px] text-foreground-muted">
                {formatTime(conversation.respondedAt) || formatMessageTimestamp(conversation.respondedAt)}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex items-end gap-2">
          <div
            className={cn(
              "flex shrink-0 items-center justify-center rounded-full bg-[#193B42] text-white shadow-2xs",
              compact ? "h-7 w-7" : "h-8 w-8"
            )}
          >
            <Headset className={compact ? "h-3.5 w-3.5" : "h-4 w-4"} aria-hidden="true" />
          </div>
          <div className="rounded-2xl rounded-tl-sm border border-dashed border-border bg-surface px-3.5 py-2">
            <p className="text-[11px] text-foreground-secondary">
              {isGuestThread
                ? "Your inquiry has been received by QuizNurse Support. Our team will follow up via the email you provided. Sign in to track replies in your inbox."
                : "QuizNurse Support is reviewing your message and will reply here shortly."}
            </p>
          </div>
        </div>
      )}

      {/* Confirmed Session Replies */}
      {uniqueReplies.map((r) => (
        <div key={r.guidId || r.id} className="flex justify-end">
          <div className={cn(compact ? "max-w-[85%]" : "max-w-[85%] md:max-w-[75%]")}>
            <p className="mb-1 mr-2 text-right text-[10px] font-bold uppercase tracking-wide text-foreground-muted">
              You
            </p>
            <div
              className={cn(
                "rounded-2xl rounded-tr-sm bg-[#0A6265] text-white shadow-xs",
                compact ? "px-3.5 py-2.5" : "px-4 py-3"
              )}
            >
              <p className={cn("whitespace-pre-wrap break-words leading-relaxed", compact ? "text-xs" : "text-sm")}>
                {r.text}
              </p>
              <div className="mt-1 flex items-center justify-end gap-1 text-[10px] text-teal-100">
                <span>{formatTime(r.sentAt) || formatMessageTimestamp(r.sentAt)}</span>
                <Check className="h-3.5 w-3.5" aria-label="Sent" />
              </div>
            </div>
          </div>
        </div>
      ))}

      {pendingMessage && pendingMessage.parentGuidId === convKey && (
        <SupportPendingBubble text={pendingMessage.text} compact={compact} />
      )}

      <div ref={threadBottomRef} />
    </div>
  );
}

interface SupportComposerStatusProps {
  error?: string | null;
  success?: string | null;
  onRetry?: () => void;
}

export function SupportComposerStatus({
  error,
  success,
  onRetry,
}: SupportComposerStatusProps) {
  if (!error && !success) return null;
  return (
    <div className="space-y-1.5">
      {error && (
        <div
          role="alert"
          className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 px-3 py-2 text-[11px] text-rose-800 dark:text-rose-200 flex items-center justify-between gap-2"
        >
          <span className="flex items-center gap-1.5 min-w-0">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            <span className="break-words">{error}</span>
          </span>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="shrink-0 font-bold underline hover:opacity-80"
            >
              Retry
            </button>
          )}
        </div>
      )}
      {success && (
        <div
          role="status"
          className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 px-3 py-2 text-[11px] text-emerald-800 dark:text-emerald-200 flex items-center gap-1.5"
        >
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
          <span>{success}</span>
        </div>
      )}
    </div>
  );
}

export function SupportSendButton({
  submitting,
  label = "Send",
}: {
  submitting: boolean;
  label?: string;
}) {
  return (
    <button
      type="submit"
      disabled={submitting}
      aria-label="Send message"
      className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#0A6265] hover:bg-[#193B42] text-white px-3.5 text-xs font-bold shadow-xs transition disabled:opacity-50"
    >
      {submitting ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : (
        <Send className="h-3.5 w-3.5" />
      )}
      <span>{submitting ? "Sending…" : label}</span>
    </button>
  );
}
