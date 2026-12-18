"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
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
import {
  SupportChatThread,
  SupportPendingBubble,
  SupportStatusBadge,
  getConversationSortTime,
  selectMostRecentConversation,
} from "@/components/support/SupportChatShared";
import {
  getSupportStoreSnapshot,
  isPlaceholderGuid,
  subscribeSupportStore,
  supportConversationActions,
} from "@/lib/support/supportConversationStore";
import HeedReplyBox from "../partials/HeedReplyBox";
import { categoryTone, timeAgo } from "../partials/heedFormat";

const DEFAULT_PER_PAGE = 10;

type Filter = "All" | ClientReadStatus;
const FILTERS: { key: Filter; label: string; icon: React.ReactNode }[] = [
  { key: "All", label: "All", icon: <Inbox className="h-3.5 w-3.5" /> },
  { key: "Unread", label: "Unread", icon: <Mail className="h-3.5 w-3.5" /> },
  { key: "Later", label: "Later", icon: <Clock className="h-3.5 w-3.5" /> },
  { key: "Starred", label: "Starred", icon: <Star className="h-3.5 w-3.5" /> },
];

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
    pollMs: isAuthenticated ? 10_000 : 0,
    enabled: isAuthenticated,
  });
  const { updateStatus, isUpdating, error: updateError } = useUpdateHeedMessageStatus();

  const store = useSyncExternalStore(
    subscribeSupportStore,
    getSupportStoreSnapshot,
    getSupportStoreSnapshot
  );

  const [searchInput, setSearchInput] = useState("");
  const [perPage, setPerPage] = useState(DEFAULT_PER_PAGE);
  const [currentPage, setCurrentPage] = useState(1);
  const [selected, setSelected] = useState<string[]>([]);
  const activeGuidId = store.selectedConversationId;
  const setActiveGuidId = supportConversationActions.setSelectedConversationId;
  const [mobileShowThread, setMobileShowThread] = useState(false);
  const [composeNewMode, setComposeNewMode] = useState(false);
  const sessionReplies = store.sessionReplies;
  const guestMessages = store.guestMessages;
  const pendingMessage = store.pendingMessage;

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
    return [...filtered].sort((a, b) => getConversationSortTime(b) - getConversationSortTime(a));
  }, [rawMessages, statusFilter, searchInput]);

  // Automatically open the learner's most recent conversation when one exists
  useEffect(() => {
    if (!isAuthenticated) {
      if (guestMessages.length === 0) {
        setActiveGuidId(null);
      }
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
  }, [isAuthenticated, guestMessages.length, messages, activeGuidId, setActiveGuidId]);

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

        {/* QuizNurse Branded Compact Header */}
        <div className="rounded-2xl border border-[#0A6265]/30 bg-gradient-to-r from-[#F1F6F4] via-surface to-[#F5EDE2]/60 dark:from-[#193B42]/50 dark:via-surface dark:to-surface px-4 py-3 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h1 className="font-brand text-lg sm:text-xl font-extrabold text-foreground">
              QuizNurse Support
            </h1>
            <p className="text-xs text-foreground-secondary">
              Direct messaging with our support team
            </p>
          </div>
          {isAuthenticated && (
            <div className="flex items-center gap-2">
              {unreadIds.length > 0 ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0A6265] px-2.5 py-0.5 text-[11px] font-bold text-white">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
                  {unreadIds.length} unread
                </span>
              ) : (
                <span className="inline-flex items-center rounded-full bg-[#D6E9E3]/80 dark:bg-slate-800 px-2.5 py-0.5 text-[11px] font-semibold text-[#193B42] dark:text-teal-200">
                  {counts.All > 0 ? "All caught up" : "Ready to assist"}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Guest Authentication Gate */}
        {!authChecking && !isAuthenticated ? (
          <div className="space-y-4">
            <div className="rounded-2xl border border-border bg-surface p-5 text-center space-y-3 shadow-xs">
              <Inbox className="mx-auto h-8 w-8 text-[#0A6265]" />
              <div className="space-y-1">
                <h2 className="font-brand text-base font-bold text-foreground">
                  Need help?
                </h2>
                <p className="text-xs text-foreground-secondary max-w-md mx-auto">
                  Send us a message or sign in to view your conversations.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-0.5">
                <Link
                  href={`/sign-in?returnTo=${encodeURIComponent("/pages/heed/relative")}`}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0A6265] hover:bg-[#193B42] px-4 py-2 text-xs font-bold text-white shadow-xs transition"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  <span>Sign In</span>
                </Link>
                <Link
                  href="/auth/support"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-4 py-2 text-xs font-semibold text-foreground hover:bg-surface-muted transition"
                >
                  <span>Submit Guest Inquiry</span>
                </Link>
              </div>
            </div>

            {guestMessages.length > 0 && (
              <section
                aria-label="Submitted guest inquiries"
                className="rounded-2xl border border-border bg-surface p-4 sm:p-5 shadow-xs space-y-4"
                data-testid="heed-guest-thread"
              >
                <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
                  <div>
                    <h2 className="font-brand text-sm sm:text-base font-bold text-foreground">
                      Your Submitted Guest Inquiry
                    </h2>
                    <p className="text-[11px] text-foreground-secondary">
                      Acknowledged in this browser session
                    </p>
                  </div>
                  <SupportStatusBadge status={guestMessages[0].status} />
                </div>
                <SupportChatThread
                  conversation={guestMessages[0]}
                  isGuestThread
                  testIdVariant="heed"
                  learnerBubbleTestId="heed-learner-message"
                  supportBubbleTestId="heed-support-response"
                />
              </section>
            )}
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
                {pendingMessage ? (
                  <div className="rounded-2xl border border-border bg-surface p-4 sm:p-5 shadow-xs">
                    <SupportPendingBubble text={pendingMessage.text} />
                  </div>
                ) : (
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
                )}

                <HeedReplyBox
                  onSent={(_text, _sentAt, createdItem) => {
                    if (createdItem) {
                      setStatusFilter("All");
                      setSearchInput("");
                      supportConversationActions.recordAcknowledgedAuthMessage(createdItem);
                    }
                    void refetch();
                  }}
                />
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
                                <SupportStatusBadge status={m.status} />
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

                {/* Right Column: Active Conversational Thread + Bottom-Docked Composer */}
                <section
                  aria-label="Active support conversation"
                  className={`rounded-2xl border border-border bg-surface shadow-xs flex flex-col overflow-hidden h-[min(640px,calc(100dvh-13rem))] min-h-[420px] ${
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
                        onSent={(_text, _sentAt, createdItem) => {
                          setComposeNewMode(false);
                          setMobileShowThread(true);
                          if (createdItem) {
                            setStatusFilter("All");
                            setSearchInput("");
                            supportConversationActions.recordAcknowledgedAuthMessage(createdItem);
                          }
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
                              <SupportStatusBadge status={activeConversation.status} />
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

                      {/* Chronological Conversation Bubbles (renders data-testid="heed-learner-message" & data-testid="heed-support-response") */}
                      <div
                        data-testid="heed-chat-thread"
                        className="flex-1 min-h-0 p-4 sm:p-5 bg-background/40 overflow-y-auto"
                      >
                        <SupportChatThread
                          conversation={activeConversation}
                          sessionReplies={activeSessionReplies}
                          pendingMessage={pendingMessage}
                          testIdVariant="heed"
                          learnerBubbleTestId="heed-learner-message"
                          supportBubbleTestId="heed-support-response"
                        />
                      </div>

                      {/* Bottom-Docked Reply Composer */}
                      <div className="border-t border-border bg-surface p-3 sm:p-3.5 shrink-0">
                        <HeedReplyBox
                          parent={activeConversation}
                          onSent={(text, sentAt, createdItem) => {
                            supportConversationActions.addSessionReply({
                              id: createdItem?.id || Date.now(),
                              guidId:
                                createdItem && !isPlaceholderGuid(createdItem.guidId)
                                  ? createdItem.guidId
                                  : undefined,
                              parentGuidId: activeConversation.guidId,
                              text,
                              sentAt,
                            });
                            supportConversationActions.setPendingMessage(null);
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
