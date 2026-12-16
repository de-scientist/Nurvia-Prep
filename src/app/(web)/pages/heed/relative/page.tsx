"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Check,
  CheckCheck,
  Clock,
  Inbox,
  Mail,
  MailOpen,
  RefreshCw,
  Star,
  Headset,
  Search,
  LogIn,
  ArrowLeft,
  MessageSquarePlus,
  ExternalLink,
} from "lucide-react";
import { useOptionalAuth } from "@/components/auth/auth-provider";
import { useCurrentSystemUser } from "@/lib/hooks/users/account/current/useCurrentSystemUser";
import {
  useRelativeHeedMessage,
  type HeedMessageItem,
} from "@/lib/hooks/users/heed/relative/useRelativeHeedMessage";
import { useUpdateHeedMessageStatus } from "@/lib/hooks/users/heed/status/useUpdateHeedMessageStatus";
import type { ClientReadStatus } from "@/lib/services/auth/supportService";
import HeedReplyBox from "../partials/HeedReplyBox";
import { categoryTone, formatDay, formatTime, timeAgo } from "../partials/heedFormat";

const DEFAULT_PER_PAGE = 10;

type Filter = "All" | ClientReadStatus;
const FILTERS: { key: Filter; label: string; icon: React.ReactNode }[] = [
  { key: "All", label: "All", icon: <Inbox className="h-3.5 w-3.5" /> },
  { key: "Unread", label: "Unread", icon: <Mail className="h-3.5 w-3.5" /> },
  { key: "Later", label: "Later", icon: <Clock className="h-3.5 w-3.5" /> },
  { key: "Starred", label: "Starred", icon: <Star className="h-3.5 w-3.5" /> },
];

type SessionReply = { id: number; parentGuidId: string; text: string; sentAt: string };

function getSortTimestamp(item: HeedMessageItem): number {
  const raw = item.respondedAt ?? item.updatedAt ?? item.createdAt;
  if (!raw) return 0;
  const ms = new Date(raw).getTime();
  return Number.isFinite(ms) ? ms : 0;
}

function selectMostRecentConversation(items: HeedMessageItem[]): HeedMessageItem | null {
  if (items.length === 0) return null;
  return items.reduce((best, candidate) =>
    getSortTimestamp(candidate) > getSortTimestamp(best) ? candidate : best
  );
}

function StatusBadge({ status }: { status?: string | null }) {
  const classes =
    status === "Resolved"
      ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
      : status === "Responded"
        ? "bg-[#D6E9E3] text-[#193B42] dark:bg-teal-950/60 dark:text-teal-300"
        : "bg-[#F5EDE2] text-[#193B42] dark:bg-amber-950/60 dark:text-amber-300";
  return (
    <span className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${classes}`}>
      {status || "Open"}
    </span>
  );
}

const getVisiblePages = (current: number, total: number, windowSize = 2) => {
  const pages: (number | "ellipsis")[] = [];
  const start = Math.max(2, current - windowSize);
  const end = Math.min(total - 1, current + windowSize);
  pages.push(1);
  if (start > 2) pages.push("ellipsis");
  for (let i = start; i <= end; i++) pages.push(i);
  if (end < total - 1) pages.push("ellipsis");
  if (total > 1) pages.push(total);
  return pages;
};

export default function RelativeHeedMessagesPage() {
  const optionalAuth = useOptionalAuth();
  const { user: sysUser, loading: sysLoading } = useCurrentSystemUser();
  const isAuthenticated = Boolean(
    sysUser || (optionalAuth?.status === "authenticated" && optionalAuth?.user)
  );
  const authChecking = optionalAuth?.status === "loading" || sysLoading;

  const [statusFilter, setStatusFilter] = useState<Filter>("All");

  const { messages: rawMessages, setMessageSearch, isLoading, error, refetch } = useRelativeHeedMessage({
    items: 100,
    clientStatus: null,
    enabled: isAuthenticated,
  });
  const { updateStatus, isUpdating, error: updateError } = useUpdateHeedMessageStatus();

  const [searchInput, setSearchInput] = useState("");
  const [perPage, setPerPage] = useState(DEFAULT_PER_PAGE);
  const [currentPage, setCurrentPage] = useState(1);
  const [selected, setSelected] = useState<string[]>([]);
  const [activeGuidId, setActiveGuidId] = useState<string | null>(null);
  const [mobileShowThread, setMobileShowThread] = useState(false);
  const [composeNewMode, setComposeNewMode] = useState(false);
  const [sessionReplies, setSessionReplies] = useState<SessionReply[]>([]);
  const threadBottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      if (isAuthenticated) {
        setMessageSearch(searchInput.trim());
      }
      setCurrentPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [searchInput, isAuthenticated, setMessageSearch]);

  const counts = useMemo(
    () => ({
      All: rawMessages.length,
      Unread: rawMessages.filter((m) => m.clientReadStatus === "Unread").length,
      Later: rawMessages.filter((m) => m.clientReadStatus === "Later").length,
      Starred: rawMessages.filter((m) => m.clientReadStatus === "Starred").length,
    }),
    [rawMessages]
  );

  const messages = useMemo(() => {
    const q = searchInput.trim().toLowerCase();
    const filtered = rawMessages.filter((m) => {
      if (statusFilter !== "All" && m.clientReadStatus !== statusFilter) return false;
      if (q) {
        const hay = [m.title, m.message, m.response, m.category, m.status]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    return [...filtered].sort((a, b) => getSortTimestamp(b) - getSortTimestamp(a));
  }, [rawMessages, statusFilter, searchInput]);

  // Automatically open the learner's most recent conversation when one exists
  useEffect(() => {
    if (!isAuthenticated) {
      setActiveGuidId(null);
      return;
    }
    if (messages.length === 0) {
      setActiveGuidId(null);
      return;
    }
    const stillVisible = activeGuidId && messages.some((m) => m.guidId === activeGuidId);
    if (!stillVisible) {
      const mostRecent = selectMostRecentConversation(messages);
      if (mostRecent) {
        setActiveGuidId(mostRecent.guidId);
      }
    }
  }, [isAuthenticated, messages, activeGuidId]);

  const activeConversation = useMemo(
    () =>
      activeGuidId
        ? messages.find((m) => m.guidId === activeGuidId) ??
          rawMessages.find((m) => m.guidId === activeGuidId) ??
          null
        : null,
    [messages, rawMessages, activeGuidId]
  );

  useEffect(() => {
    setSelected((prev) => {
      const next = prev.filter((id) => messages.some((m) => m.guidId === id));
      return next.length === prev.length ? prev : next;
    });
  }, [messages]);

  const total = messages.length;
  const totalPages = Math.max(1, Math.ceil(total / perPage));
  const safePage = Math.min(currentPage, totalPages);

  const pageItems = useMemo(
    () => messages.slice((safePage - 1) * perPage, safePage * perPage),
    [messages, safePage, perPage]
  );

  const unreadIds = useMemo(
    () => rawMessages.filter((m) => m.clientReadStatus === "Unread").map((m) => m.guidId),
    [rawMessages]
  );

  const allPageSelected = pageItems.length > 0 && pageItems.every((m) => selected.includes(m.guidId));

  const toggleSelect = (id: string) =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const togglePageSelection = () =>
    setSelected(allPageSelected ? [] : pageItems.map((m) => m.guidId));

  const apply = async (ids: string[], status: ClientReadStatus) => {
    const ok = await updateStatus(ids, status);
    if (ok) {
      setSelected([]);
      await refetch();
    }
  };

  const openConversation = (item: HeedMessageItem) => {
    setActiveGuidId(item.guidId);
    setComposeNewMode(false);
    setMobileShowThread(true);
    if (item.clientReadStatus === "Unread") {
      void updateStatus([item.guidId], "Read").then(() => refetch());
    }
  };

  const activeSessionReplies = useMemo(
    () =>
      activeConversation
        ? sessionReplies.filter((r) => r.parentGuidId === activeConversation.guidId)
        : [],
    [sessionReplies, activeConversation]
  );

  useEffect(() => {
    if (activeSessionReplies.length > 0) {
      threadBottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [activeSessionReplies.length]);

  const iconBtn =
    "flex h-8 w-8 items-center justify-center rounded-full border border-border bg-surface text-foreground-secondary transition hover:border-[#0A6265] hover:text-[#0A6265] disabled:opacity-40";

  return (
    <main className="min-h-screen bg-background px-3 sm:px-4 pb-14 pt-6 sm:pt-8 text-foreground">
      <div className="mx-auto max-w-6xl space-y-4">
        {/* Top Back Navigation */}
        <div className="flex items-center justify-between">
          <Link
            href="/learner"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground-secondary hover:text-[#0A6265]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Workspace</span>
          </Link>
        </div>

        {/* QuizNurse Branded Header */}
        <div className="rounded-2xl border border-[#0A6265]/30 bg-gradient-to-r from-[#F1F6F4] via-surface to-[#F5EDE2]/60 dark:from-[#193B42]/50 dark:via-surface dark:to-surface px-5 py-4 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h1 className="font-brand text-xl sm:text-2xl font-extrabold text-foreground">
              QuizNurse Support Inbox
            </h1>
            <p className="text-xs sm:text-sm text-foreground-secondary">
              Direct messaging with the QuizNurse Support team
            </p>
          </div>
          {isAuthenticated && (
            <div className="flex items-center gap-2">
              {unreadIds.length > 0 ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0A6265] px-3 py-1 text-xs font-bold text-white">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
                  {unreadIds.length} unread conversation{unreadIds.length === 1 ? "" : "s"}
                </span>
              ) : (
                <span className="inline-flex items-center rounded-full bg-[#D6E9E3]/80 dark:bg-slate-800 px-3 py-1 text-xs font-semibold text-[#193B42] dark:text-teal-200">
                  {counts.All > 0 ? "All caught up" : "Ready to assist"}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Guest Authentication Gate */}
        {!authChecking && !isAuthenticated ? (
          <div className="rounded-2xl border border-border bg-surface p-8 text-center space-y-4 shadow-xs">
            <Inbox className="mx-auto h-10 w-10 text-[#0A6265]" />
            <div className="space-y-1">
              <h2 className="font-brand text-lg font-bold text-foreground">
                Sign In to Access Your Support Inbox
              </h2>
              <p className="text-xs sm:text-sm text-foreground-secondary max-w-md mx-auto">
                To protect learner privacy, viewing past support conversations and replies requires signing in to your QuizNurse account.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <Link
                href={`/sign-in?returnTo=${encodeURIComponent("/pages/heed/relative")}`}
                className="inline-flex items-center gap-2 rounded-xl bg-[#0A6265] hover:bg-[#193B42] px-5 py-2.5 text-xs font-bold text-white shadow-xs transition"
              >
                <LogIn className="h-4 w-4" />
                <span>Sign In to View Inbox</span>
              </Link>
              <Link
                href="/auth/support"
                className="inline-flex items-center gap-2 rounded-xl border border-border bg-background px-5 py-2.5 text-xs font-semibold text-foreground hover:bg-surface-muted transition"
              >
                <span>Submit Guest Inquiry</span>
              </Link>
            </div>
          </div>
        ) : (
          <>
            {(error || updateError) && (
              <div
                role="alert"
                className="rounded-xl border border-rose-300 bg-rose-50 dark:border-rose-900 dark:bg-rose-950/40 px-4 py-3 text-xs font-semibold text-rose-800 dark:text-rose-200"
              >
                {error ?? updateError}
              </div>
            )}

            {/* Empty State when no conversation exists: welcoming empty state + always-available composer */}
            {!error && !isLoading && rawMessages.length === 0 ? (
              <div className="space-y-4">
                <div
                  data-testid="heed-empty-state"
                  className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-[#0A6265]/30 bg-[#F1F6F4]/60 dark:bg-teal-950/20 px-4 py-10 text-center"
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#D6E9E3] text-[#0A6265]">
                    <Headset className="h-6 w-6" />
                  </div>
                  <h2 className="font-brand text-base font-bold text-foreground">
                    Welcome to QuizNurse Support
                  </h2>
                  <p className="text-xs sm:text-sm text-foreground-secondary max-w-md">
                    You don&apos;t have any conversations yet. Select an issue below or type your message to start chatting with our team.
                  </p>
                </div>

                <HeedReplyBox onSent={() => void refetch()} />
              </div>
            ) : (
              /* Split-pane Messaging Interface (Desktop) / Switchable View (Mobile) */
              <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-4 items-start">
                {/* Left Column: Conversation List, Filters & Search */}
                <section
                  aria-label="Support conversations"
                  className={`rounded-2xl border border-border bg-surface p-3.5 shadow-xs space-y-3 ${
                    mobileShowThread ? "hidden lg:block" : "block"
                  }`}
                >
                  {/* Filters */}
                  <div className="grid grid-cols-4 gap-1 rounded-xl bg-surface-muted p-1">
                    {FILTERS.map((f) => {
                      const count = counts[f.key as keyof typeof counts] ?? 0;
                      return (
                        <button
                          key={f.key}
                          type="button"
                          onClick={() => {
                            setStatusFilter(f.key);
                            setCurrentPage(1);
                            setSelected([]);
                          }}
                          className={`flex items-center justify-center gap-1 rounded-lg px-1.5 py-1.5 text-[11px] font-bold transition ${
                            statusFilter === f.key
                              ? "bg-[#0A6265] text-white shadow-2xs"
                              : "text-foreground-secondary hover:bg-surface hover:text-foreground"
                          }`}
                        >
                          {f.icon}
                          <span className="truncate">
                            {f.label}
                            {count > 0 ? ` (${count})` : ""}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Search */}
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-foreground-muted" />
                    <input
                      type="search"
                      value={searchInput}
                      onChange={(e) => setSearchInput(e.target.value)}
                      placeholder="Search conversations…"
                      aria-label="Search conversations"
                      className="w-full rounded-xl border border-border bg-background pl-9 pr-3 py-2 text-xs text-foreground placeholder:text-foreground-muted focus:outline-none focus:ring-2 focus:ring-[#0A6265]"
                    />
                  </div>

                  {/* Compact Toolbar */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <label className="flex cursor-pointer items-center gap-1.5 font-semibold text-foreground">
                        <input
                          type="checkbox"
                          checked={allPageSelected}
                          onChange={togglePageSelection}
                          disabled={pageItems.length === 0}
                          className="rounded border-border text-[#0A6265] focus:ring-[#0A6265]"
                        />
                        Select
                      </label>
                      <select
                        aria-label="Items per page"
                        value={perPage}
                        onChange={(e) => {
                          setPerPage(Number(e.target.value));
                          setCurrentPage(1);
                        }}
                        className="rounded-lg border border-border bg-background px-2 py-1 text-[11px] font-semibold text-foreground"
                      >
                        {[10, 20, 50].map((n) => (
                          <option key={n} value={n}>
                            {n} / page
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {unreadIds.length > 0 && (
                        <button
                          type="button"
                          onClick={() => void apply(unreadIds, "Read")}
                          disabled={isUpdating}
                          className="flex items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1 text-[11px] font-bold text-foreground transition hover:border-[#0A6265] disabled:opacity-40"
                        >
                          <CheckCheck className="h-3 w-3 text-[#0A6265]" />
                          Mark read
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void refetch()}
                        disabled={isLoading}
                        aria-label="Refresh conversations"
                        className="flex items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1 text-[11px] font-bold text-foreground transition hover:border-[#0A6265] disabled:opacity-40"
                      >
                        <RefreshCw className={`h-3 w-3 ${isLoading ? "animate-spin text-[#0A6265]" : ""}`} />
                      </button>
                    </div>
                  </div>

                  {/* Bulk bar */}
                  {selected.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[#0A6265]/40 bg-[#F1F6F4] dark:bg-teal-950/30 p-2 text-[11px] font-bold">
                      <span>{selected.length} selected</span>
                      <button
                        type="button"
                        onClick={() => void apply(selected, "Read")}
                        disabled={isUpdating}
                        className="rounded-full border border-border bg-surface px-2 py-0.5 hover:border-[#0A6265]"
                      >
                        Read
                      </button>
                      <button
                        type="button"
                        onClick={() => void apply(selected, "Unread")}
                        disabled={isUpdating}
                        className="rounded-full border border-border bg-surface px-2 py-0.5 hover:border-[#0A6265]"
                      >
                        Unread
                      </button>
                      <button
                        type="button"
                        onClick={() => void apply(selected, "Later")}
                        disabled={isUpdating}
                        className="rounded-full border border-border bg-surface px-2 py-0.5 hover:border-[#0A6265]"
                      >
                        Later
                      </button>
                      <button
                        type="button"
                        onClick={() => void apply(selected, "Starred")}
                        disabled={isUpdating}
                        className="rounded-full border border-border bg-surface px-2 py-0.5 hover:border-[#0A6265]"
                      >
                        Star
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelected([])}
                        className="ml-auto rounded-full border border-border bg-surface px-2 py-0.5"
                      >
                        Clear
                      </button>
                    </div>
                  )}

                  {/* Loading skeletons */}
                  {!error && isLoading && rawMessages.length === 0 && (
                    <div className="space-y-2">
                      {[0, 1, 2].map((i) => (
                        <div key={i} className="flex animate-pulse items-center gap-3 rounded-xl border border-border p-3">
                          <div className="h-9 w-9 rounded-full bg-surface-muted" />
                          <div className="flex-1 space-y-1.5">
                            <div className="h-3 w-1/2 rounded bg-surface-muted" />
                            <div className="h-2.5 w-3/4 rounded bg-surface-muted" />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Filtered Empty */}
                  {!error && !isLoading && messages.length === 0 && (
                    <div className="rounded-xl border border-dashed border-border p-6 text-center space-y-1">
                      <p className="text-xs font-bold text-foreground">
                        No {statusFilter === "All" ? "matching" : statusFilter.toLowerCase()} conversations
                      </p>
                      <p className="text-[11px] text-foreground-secondary">
                        Try clearing your search or switching tabs.
                      </p>
                    </div>
                  )}

                  {/* Conversation List Items */}
                  <div className="space-y-2 max-h-[540px] overflow-y-auto pr-0.5" data-testid="heed-conversation-list">
                    {pageItems.map((m) => {
                      const isUnread = m.clientReadStatus === "Unread";
                      const isStarred = m.clientReadStatus === "Starred";
                      const isLater = m.clientReadStatus === "Later";
                      const isSelected = selected.includes(m.guidId);
                      const isActive = activeConversation?.guidId === m.guidId && !composeNewMode;

                      return (
                        <div
                          key={m.guidId}
                          className={`group relative flex items-start gap-2.5 rounded-xl border p-3 transition cursor-pointer ${
                            isActive
                              ? "border-[#0A6265] bg-[#D6E9E3]/45 dark:bg-teal-950/40 shadow-2xs"
                              : isUnread
                                ? "border-[#0A6265]/45 bg-[#F1F6F4]/60 dark:bg-teal-950/20"
                                : "border-border bg-background hover:border-[#0A6265]/40"
                          }`}
                        >
                          <input
                            type="checkbox"
                            className="mt-1 shrink-0 rounded border-border text-[#0A6265]"
                            checked={isSelected}
                            onChange={() => toggleSelect(m.guidId)}
                            aria-label="Select conversation"
                          />

                          <button
                            type="button"
                            onClick={() => openConversation(m)}
                            className="flex min-w-0 flex-1 items-start gap-2.5 text-left"
                          >
                            <div className="relative shrink-0">
                              <div
                                className={`flex h-9 w-9 items-center justify-center rounded-full text-xs font-extrabold text-white ${categoryTone(m.category)}`}
                              >
                                {(m.title?.[0] ?? "S").toUpperCase()}
                              </div>
                              {isUnread && (
                                <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-surface bg-[#0A6265]" />
                              )}
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-1.5">
                                <h2
                                  className={`truncate text-xs text-foreground ${
                                    isUnread ? "font-extrabold" : "font-semibold"
                                  }`}
                                >
                                  {m.title || `Inquiry: ${m.category}`}
                                </h2>
                                <span className="shrink-0 text-[10px] text-foreground-muted">
                                  {timeAgo(m.respondedAt ?? m.updatedAt ?? m.createdAt)}
                                </span>
                              </div>

                              <p className="mt-0.5 line-clamp-1 text-[11px] text-foreground-secondary">
                                {m.response ? `Support: ${m.response}` : m.message}
                              </p>

                              <div className="mt-1.5 flex items-center gap-1.5">
                                <StatusBadge status={m.status} />
                                {isStarred && <Star className="h-3 w-3 fill-[#C58B43] text-[#C58B43]" />}
                                {isLater && <Clock className="h-3 w-3 text-[#C58B43]" />}
                              </div>
                            </div>
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  {/* Pagination */}
                  {total > perPage && (
                    <div className="flex items-center justify-center gap-1.5 pt-1">
                      <button
                        type="button"
                        disabled={safePage === 1}
                        onClick={() => setCurrentPage(safePage - 1)}
                        className="rounded-lg border border-border bg-background px-2.5 py-1 text-[11px] font-bold disabled:opacity-40"
                      >
                        Prior
                      </button>
                      {getVisiblePages(safePage, totalPages).map((p, i) =>
                        p === "ellipsis" ? (
                          <span key={`e-${i}`} className="px-1 text-xs text-foreground-muted">
                            …
                          </span>
                        ) : (
                          <button
                            type="button"
                            key={p}
                            onClick={() => setCurrentPage(p)}
                            className={`h-7 w-7 rounded-lg border text-[11px] font-bold ${
                              p === safePage
                                ? "border-[#0A6265] bg-[#0A6265] text-white"
                                : "border-border bg-background"
                            }`}
                          >
                            {p}
                          </button>
                        )
                      )}
                      <button
                        type="button"
                        disabled={safePage === totalPages}
                        onClick={() => setCurrentPage(safePage + 1)}
                        className="rounded-lg border border-border bg-background px-2.5 py-1 text-[11px] font-bold disabled:opacity-40"
                      >
                        Next
                      </button>
                    </div>
                  )}
                </section>

                {/* Right Column: Active Conversational Thread + Always-Available Composer */}
                <section
                  aria-label="Active support conversation"
                  className={`rounded-2xl border border-border bg-surface shadow-xs flex flex-col overflow-hidden ${
                    !mobileShowThread && activeConversation ? "hidden lg:flex" : "flex"
                  }`}
                >
                  {composeNewMode || !activeConversation ? (
                    <div className="p-4 sm:p-5 space-y-4">
                      <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
                        <div className="flex items-center gap-2">
                          {activeConversation && (
                            <button
                              type="button"
                              onClick={() => setComposeNewMode(false)}
                              className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-xs font-semibold hover:border-[#0A6265]"
                            >
                              <ArrowLeft className="h-3.5 w-3.5" />
                              Back to thread
                            </button>
                          )}
                          <span className="text-xs font-semibold text-foreground-secondary">
                            QuizNurse Support Composer
                          </span>
                        </div>
                      </div>
                      <HeedReplyBox
                        onSent={() => {
                          setComposeNewMode(false);
                          void refetch();
                        }}
                      />
                    </div>
                  ) : (
                    <>
                      {/* Thread Header */}
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-muted/40 px-4 py-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <button
                            type="button"
                            onClick={() => setMobileShowThread(false)}
                            aria-label="Back to conversations"
                            className="lg:hidden flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-surface text-foreground-secondary"
                          >
                            <ArrowLeft className="h-4 w-4" />
                          </button>
                          <div
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-extrabold text-white ${categoryTone(activeConversation.category)}`}
                          >
                            {(activeConversation.title?.[0] ?? "S").toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <h2 className="font-brand truncate text-sm sm:text-base font-bold text-foreground">
                              {activeConversation.title || `Inquiry: ${activeConversation.category}`}
                            </h2>
                            <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                              <StatusBadge status={activeConversation.status} />
                              <span className="text-[11px] font-semibold text-[#0A6265] dark:text-teal-300">
                                {activeConversation.category}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              void apply(
                                [activeConversation.guidId],
                                activeConversation.clientReadStatus === "Starred" ? "Read" : "Starred"
                              )
                            }
                            disabled={isUpdating}
                            title={activeConversation.clientReadStatus === "Starred" ? "Remove star" : "Star"}
                            aria-label={activeConversation.clientReadStatus === "Starred" ? "Remove star" : "Star"}
                            className={iconBtn}
                          >
                            <Star
                              className={`h-4 w-4 ${
                                activeConversation.clientReadStatus === "Starred"
                                  ? "fill-[#C58B43] text-[#C58B43]"
                                  : ""
                              }`}
                            />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void apply(
                                [activeConversation.guidId],
                                activeConversation.clientReadStatus === "Later" ? "Read" : "Later"
                              )
                            }
                            disabled={isUpdating}
                            title="Mark for later"
                            aria-label="Mark for later"
                            className={iconBtn}
                          >
                            <Clock
                              className={`h-4 w-4 ${
                                activeConversation.clientReadStatus === "Later" ? "text-[#C58B43]" : ""
                              }`}
                            />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void apply(
                                [activeConversation.guidId],
                                activeConversation.clientReadStatus === "Unread" ? "Read" : "Unread"
                              )
                            }
                            disabled={isUpdating}
                            title={
                              activeConversation.clientReadStatus === "Unread"
                                ? "Mark as read"
                                : "Mark as unread"
                            }
                            aria-label={
                              activeConversation.clientReadStatus === "Unread"
                                ? "Mark as read"
                                : "Mark as unread"
                            }
                            className={iconBtn}
                          >
                            {activeConversation.clientReadStatus === "Unread" ? (
                              <MailOpen className="h-4 w-4" />
                            ) : (
                              <Mail className="h-4 w-4" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => setComposeNewMode(true)}
                            className="inline-flex items-center gap-1 rounded-full border border-[#0A6265]/40 bg-[#F1F6F4] dark:bg-teal-950/40 px-2.5 py-1 text-[11px] font-bold text-[#0A6265] dark:text-teal-300 hover:bg-[#0A6265] hover:text-white transition"
                          >
                            <MessageSquarePlus className="h-3.5 w-3.5" />
                            <span className="hidden sm:inline">New Topic</span>
                          </button>
                          <Link
                            href={`/pages/heed/current?id=${encodeURIComponent(activeConversation.guidId)}`}
                            title="Open standalone thread"
                            aria-label="Open standalone thread"
                            className={iconBtn}
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </Link>
                        </div>
                      </div>

                      {/* Chronological Conversation Bubbles */}
                      <div
                        data-testid="heed-chat-thread"
                        className="flex-1 space-y-4 p-4 sm:p-5 bg-background/40 max-h-[460px] overflow-y-auto"
                      >
                        {formatDay(activeConversation.createdAt) && (
                          <div className="flex justify-center">
                            <span className="rounded-full bg-surface-muted px-3 py-0.5 text-[11px] font-semibold text-foreground-secondary">
                              {formatDay(activeConversation.createdAt)}
                            </span>
                          </div>
                        )}

                        {/* Learner Message Bubble (Right-aligned) */}
                        <div className="flex justify-end" data-testid="heed-learner-message">
                          <div className="max-w-[85%] md:max-w-[75%]">
                            <p className="mb-1 mr-2 text-right text-[11px] font-bold uppercase tracking-wide text-foreground-muted">
                              You
                            </p>
                            <div className="rounded-2xl rounded-tr-sm bg-[#0A6265] px-4 py-3 text-white shadow-xs">
                              <p className="whitespace-pre-wrap break-words text-sm">
                                {activeConversation.message}
                              </p>
                              <div className="mt-1.5 flex items-center justify-end gap-1 text-[10px] text-teal-100">
                                <span>{formatTime(activeConversation.createdAt)}</span>
                                {activeConversation.response ? (
                                  <CheckCheck className="h-3.5 w-3.5 text-teal-200" />
                                ) : (
                                  <Check className="h-3.5 w-3.5" />
                                )}
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* QuizNurse Support Response Bubble (Left-aligned, beneath learner message) */}
                        {activeConversation.response ? (
                          <div className="flex items-end gap-2.5" data-testid="heed-support-response">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#193B42] text-white shadow-2xs">
                              <Headset className="h-4 w-4" />
                            </div>
                            <div className="max-w-[85%] md:max-w-[75%]">
                              <p className="mb-1 ml-2 text-[11px] font-bold uppercase tracking-wide text-foreground-muted">
                                QuizNurse Support
                              </p>
                              <div className="rounded-2xl rounded-tl-sm border border-[#0A6265]/30 bg-[#F1F6F4] dark:bg-teal-950/30 px-4 py-3 text-foreground shadow-xs">
                                <p className="whitespace-pre-wrap break-words text-sm">
                                  {activeConversation.response}
                                </p>
                                <div className="mt-1.5 text-right text-[10px] text-foreground-muted">
                                  {formatTime(activeConversation.respondedAt)}
                                </div>
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-end gap-2.5">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#193B42] text-white shadow-2xs">
                              <Headset className="h-4 w-4" />
                            </div>
                            <div className="rounded-2xl rounded-tl-sm border border-dashed border-border bg-surface px-4 py-2.5">
                              <p className="text-xs text-foreground-secondary">
                                QuizNurse Support is reviewing your message and will reply here shortly.
                              </p>
                            </div>
                          </div>
                        )}

                        {/* Confirmed Session Replies */}
                        {activeSessionReplies.map((r) => (
                          <div key={r.id} className="flex justify-end">
                            <div className="max-w-[85%] md:max-w-[75%]">
                              <p className="mb-1 mr-2 text-right text-[11px] font-bold uppercase tracking-wide text-foreground-muted">
                                You
                              </p>
                              <div className="rounded-2xl rounded-tr-sm bg-[#0A6265] px-4 py-3 text-white shadow-xs">
                                <p className="whitespace-pre-wrap break-words text-sm">{r.text}</p>
                                <div className="mt-1 flex items-center justify-end gap-1 text-[10px] text-teal-100">
                                  <span>{formatTime(r.sentAt)}</span>
                                  <Check className="h-3.5 w-3.5" />
                                </div>
                              </div>
                            </div>
                          </div>
                        ))}
                        <div ref={threadBottomRef} />
                      </div>

                      {/* Reply Composer */}
                      <div className="border-t border-border bg-surface p-3.5 sm:p-4">
                        <HeedReplyBox
                          parent={activeConversation}
                          onSent={(text, sentAt) => {
                            setSessionReplies((prev) => [
                              ...prev,
                              {
                                id: Date.now(),
                                parentGuidId: activeConversation.guidId,
                                text,
                                sentAt,
                              },
                            ]);
                            void refetch();
                          }}
                        />
                      </div>
                    </>
                  )}
                </section>
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}
