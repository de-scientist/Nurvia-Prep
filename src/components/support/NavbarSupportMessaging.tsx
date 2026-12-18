"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  X,
  RefreshCw,
  Search,
  MessageSquareText,
  Send,
  Star,
  Clock,
  Mail,
  MailOpen,
  Inbox,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Headphones,
  LogIn,
  ListFilter,
} from "lucide-react";
import { useOptionalAuth } from "@/components/auth/auth-provider";
import { useCurrentSystemUser } from "@/lib/hooks/users/account/current/useCurrentSystemUser";
import {
  useRelativeHeedMessage,
  type HeedMessageItem,
} from "@/lib/hooks/users/heed/relative/useRelativeHeedMessage";
import {
  useUpdateHeedMessageStatus,
  HEED_STATUS_EVENT,
} from "@/lib/hooks/users/heed/status/useUpdateHeedMessageStatus";
import {
  submitSupportIssue,
  type ClientReadStatus,
} from "@/lib/services/auth/supportService";
import { feedback } from "@/lib/feedback/feedback-context";
import { cn } from "@/lib/utils";
import {
  SUPPORT_ISSUE_OPTIONS,
  insertIssueTextIntoComposer,
} from "@/app/(web)/pages/heed/partials/heedIssueHelpers";
import {
  SUPPORT_CATEGORIES,
  SupportChatThread,
  SupportComposerStatus,
  SupportPendingBubble,
  SupportSendButton,
  SupportStatusBadge,
  filterAndSearchSupportConversations,
  formatShortDate,
  getConversationKey,
  getConversationSortTime,
  selectMostRecentConversation,
  type SupportFilterTab,
  type SupportSessionReply,
} from "./SupportChatShared";
import {
  extractCreatedSupportMessage,
  getSupportStoreSnapshot,
  isPlaceholderGuid,
  subscribeSupportStore,
  supportConversationActions,
} from "@/lib/support/supportConversationStore";

export {
  SUPPORT_CATEGORIES,
  filterAndSearchSupportConversations,
  getConversationKey,
  selectMostRecentConversation,
  type SupportFilterTab,
};

export const OPEN_SUPPORT_MESSAGING_EVENT = "quiznurse:open-support-messaging";

export function FloatingSupportButton() {
  const pathname = usePathname();
  if (pathname !== "/") return null;

  return (
    <button
      type="button"
      data-testid="floating-support-messaging-button"
      data-support-floating-trigger="true"
      aria-label="Message Support"
      title="Message Support"
      onClick={() => {
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent(OPEN_SUPPORT_MESSAGING_EVENT));
        }
      }}
      className="fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] right-4 sm:right-6 z-40 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#0A6265] px-4 py-2.5 text-xs sm:text-sm font-bold text-white shadow-lg hover:bg-[#193B42] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6265] focus-visible:ring-offset-2 transition-all"
    >
      <Headphones className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>Message Support</span>
    </button>
  );
}

export function NavbarSupportMessaging({
  listenForOpenEvent = false,
}: {
  listenForOpenEvent?: boolean;
}) {
  const [isOpen, setIsOpen] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const pathname = usePathname();

  const optionalAuth = useOptionalAuth();
  const authUser = optionalAuth?.user ?? null;
  const authStatus = optionalAuth?.status ?? "unauthenticated";
  const { user: sysUser } = useCurrentSystemUser({
    enabled: authStatus === "authenticated" && isOpen,
  });

  const currentUser = React.useMemo(() => {
    if (sysUser) {
      return {
        email: sysUser.email,
        userName: sysUser.userName,
        guidId: sysUser.guidId,
        phone: sysUser.phones?.find((p) => p.isPrimary)?.phoneNumber || "",
      };
    }
    if (authUser && authStatus === "authenticated") {
      return {
        email: authUser.email,
        userName: authUser.name,
        guidId: authUser.id,
        phone: "",
      };
    }
    return null;
  }, [sysUser, authUser, authStatus]);

  const isAuthenticated = Boolean(currentUser);

  const [activeTab, setActiveTab] = React.useState<SupportFilterTab>("All");
  const [searchInput, setSearchInput] = React.useState("");
  const [debouncedSearch, setDebouncedSearch] = React.useState("");

  React.useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  // Authoritative conversation dataset (only queried when authenticated to prevent guest 401 errors)
  const {
    messages: allMessages,
    isLoading,
    error,
    refetch,
    setMessageSearch,
  } = useRelativeHeedMessage({
    items: 100,
    clientStatus: null,
    pollMs: isOpen && isAuthenticated ? 10_000 : 0,
    enabled: isAuthenticated,
  });

  const { updateStatus, isUpdating } = useUpdateHeedMessageStatus();

  React.useEffect(() => {
    if (isAuthenticated) {
      setMessageSearch(debouncedSearch);
    }
  }, [debouncedSearch, isAuthenticated, setMessageSearch]);

  // Always-visible composer state
  const [composerSubject, setComposerSubject] = React.useState("");
  const [composerCategory, setComposerCategory] = React.useState<string>(
    SUPPORT_CATEGORIES[0]
  );
  const [composerMessage, setComposerMessage] = React.useState("");
  const lastAutofilledRef = React.useRef<string>("");
  const composerTextareaRef = React.useRef<HTMLTextAreaElement>(null);
  const [guestEmail, setGuestEmail] = React.useState("");
  const [guestPhone, setGuestPhone] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [composerError, setComposerError] = React.useState<string | null>(null);
  const [composerSuccess, setComposerSuccess] = React.useState<string | null>(null);

  const handleSelectIssueChip = (nextCategory: string) => {
    setComposerCategory(nextCategory);
    setComposerError(null);
    const { nextText, insertedTemplate } = insertIssueTextIntoComposer(
      composerMessage,
      nextCategory,
      lastAutofilledRef.current
    );
    setComposerMessage(nextText);
    lastAutofilledRef.current = insertedTemplate;
    composerTextareaRef.current?.focus();
  };

  // Selected conversation & shared conversation store state
  const store = React.useSyncExternalStore(
    subscribeSupportStore,
    getSupportStoreSnapshot,
    getSupportStoreSnapshot
  );
  const selectedConversationId = store.selectedConversationId;
  const setSelectedConversationId = supportConversationActions.setSelectedConversationId;
  const [showConversationList, setShowConversationList] = React.useState(false);
  const sessionReplies = store.sessionReplies;
  const guestMessages = store.guestMessages;
  const pendingMessage = store.pendingMessage;

  // Derived conversation counts independent of currently selected filter tab
  const counts = React.useMemo(() => {
    return {
      All: allMessages.length,
      Unread: allMessages.filter((m) => m.clientReadStatus === "Unread").length,
      Later: allMessages.filter((m) => m.clientReadStatus === "Later").length,
      Starred: allMessages.filter((m) => m.clientReadStatus === "Starred").length,
    };
  }, [allMessages]);

  const unreadCount = counts.Unread;

  const visibleMessages = React.useMemo(() => {
    const filtered = filterAndSearchSupportConversations(
      allMessages,
      activeTab,
      debouncedSearch
    );
    return [...filtered].sort(
      (a, b) => getConversationSortTime(b) - getConversationSortTime(a)
    );
  }, [allMessages, activeTab, debouncedSearch]);

  const activeConversationList = isAuthenticated ? visibleMessages : guestMessages;
  const allActiveMessages = isAuthenticated ? allMessages : guestMessages;

  // Automatically open the most recent conversation when conversations exist
  React.useEffect(() => {
    if (activeConversationList.length === 0) {
      if (isAuthenticated || guestMessages.length === 0) {
        setSelectedConversationId(null);
      }
      return;
    }
    const stillVisible =
      selectedConversationId &&
      activeConversationList.some((m) => getConversationKey(m) === selectedConversationId);
    if (!stillVisible) {
      const mostRecent = selectMostRecentConversation(activeConversationList);
      if (mostRecent) {
        setSelectedConversationId(getConversationKey(mostRecent));
      }
    }
  }, [isAuthenticated, activeConversationList, guestMessages.length, selectedConversationId, setSelectedConversationId]);

  const selectedConversation = React.useMemo(
    () =>
      selectedConversationId
        ? activeConversationList.find((m) => getConversationKey(m) === selectedConversationId) ??
          allActiveMessages.find((m) => getConversationKey(m) === selectedConversationId) ??
          null
        : null,
    [activeConversationList, allActiveMessages, selectedConversationId]
  );

  // Close popup when clicking outside
  React.useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as HTMLElement | null;
      if (target?.closest?.('[data-support-floating-trigger="true"]')) {
        return;
      }
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  // Allow floating support button to open/toggle this exact support dialog
  React.useEffect(() => {
    if (!listenForOpenEvent || typeof window === "undefined") return;
    function handleGlobalOpen() {
      setIsOpen((prev) => !prev);
      setShowConversationList(false);
    }
    window.addEventListener(OPEN_SUPPORT_MESSAGING_EVENT, handleGlobalOpen);
    return () => window.removeEventListener(OPEN_SUPPORT_MESSAGING_EVENT, handleGlobalOpen);
  }, [listenForOpenEvent]);

  // Close on Escape key and restore focus to trigger
  React.useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    }
    if (isOpen) {
      document.addEventListener("keydown", handleKeyDown);
    }
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  const inboxStatusLabel = React.useMemo(() => {
    if (!isAuthenticated) return "Support Desk";
    if (isLoading && allMessages.length === 0) return "Syncing…";
    if (error && allMessages.length === 0) return "Unavailable";
    if (unreadCount > 0) return `${unreadCount} unread`;
    if (counts.All > 0) return "All caught up";
    return "0 conversations";
  }, [isAuthenticated, isLoading, error, allMessages.length, unreadCount, counts.All]);

  const currentReturnHref = React.useMemo(() => {
    const dest = pathname && pathname.startsWith("/") ? pathname : "/";
    return `/sign-in?returnTo=${encodeURIComponent(dest)}`;
  }, [pathname]);

  const handleSelectConversation = (item: HeedMessageItem) => {
    const keyId = getConversationKey(item);
    setSelectedConversationId(keyId);
    setShowConversationList(false);
    if (item.clientReadStatus === "Unread") {
      void updateStatus([item.guidId], "Read").then(() => refetch());
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setComposerError(null);
    setComposerSuccess(null);

    const text = composerMessage.trim();
    if (text.length < 10) {
      setComposerError("Please enter at least 10 characters to describe your message.");
      return;
    }

    const email = (currentUser?.email || selectedConversation?.email || guestEmail).trim();
    if (!email || !email.includes("@")) {
      setComposerError("A valid email address is required so our support team can reply.");
      return;
    }

    const cleanSubject = composerSubject.trim();
    const formattedBody = cleanSubject
      ? `[Subject: ${cleanSubject}]\n\n${text}`
      : selectedConversation
        ? `[Reply to "${selectedConversation.title || `Inquiry #${selectedConversation.id}`}" · Ref ${selectedConversation.guidId}]\n\n${text}`
        : text;
    const resolvedPhone =
      (currentUser?.phone || selectedConversation?.phone || guestPhone).trim() ||
      "+10000000000";

    const isReplyToExisting = Boolean(selectedConversation && !cleanSubject && isAuthenticated);
    const parentKey = isReplyToExisting && selectedConversation ? getConversationKey(selectedConversation) : null;

    setSubmitting(true);
    supportConversationActions.setPendingMessage({
      tempId: `pending-${Date.now()}`,
      parentGuidId: parentKey,
      text,
      subject: cleanSubject || undefined,
      category: cleanSubject
        ? composerCategory
        : selectedConversation?.category || composerCategory,
      createdAt: new Date().toISOString(),
    });

    try {
      const categoryToSend = cleanSubject
        ? composerCategory
        : selectedConversation?.category || composerCategory;
      const res = await submitSupportIssue({
        ...(currentUser?.guidId ? { userGuidId: currentUser.guidId } : {}),
        email,
        phone: resolvedPhone,
        category: categoryToSend,
        ...(cleanSubject ? { title: cleanSubject } : {}),
        message: formattedBody,
      });

      if (res?.error || res?.success === false) {
        throw new Error(
          res.error ?? res.message ?? "Unable to submit message. Please try again."
        );
      }

      const createdItem = extractCreatedSupportMessage(
        res,
        {
          email,
          phone: resolvedPhone,
          category: categoryToSend,
          title: cleanSubject || undefined,
          message: formattedBody,
          userGuidId: currentUser?.guidId ?? null,
        },
        !isAuthenticated
      );

      const confirmMsg = "Your message has been sent to our support team.";
      setComposerSuccess(confirmMsg);
      feedback.success(confirmMsg, "Message Sent");

      if (isAuthenticated) {
        if (isReplyToExisting && parentKey) {
          supportConversationActions.addSessionReply({
            id: createdItem.id || Date.now(),
            guidId: isPlaceholderGuid(createdItem.guidId) ? undefined : createdItem.guidId,
            parentGuidId: parentKey,
            text,
            sentAt: createdItem.createdAt || new Date().toISOString(),
          });
          supportConversationActions.setPendingMessage(null);
        } else {
          setActiveTab("All");
          if (searchInput) setSearchInput("");
          if (debouncedSearch) setDebouncedSearch("");
          setShowConversationList(false);
          supportConversationActions.recordAcknowledgedAuthMessage(createdItem);
        }
      } else {
        setShowConversationList(false);
        supportConversationActions.recordAcknowledgedGuestMessage(createdItem);
      }

      setComposerSubject("");
      setComposerMessage("");
      lastAutofilledRef.current = "";

      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event(HEED_STATUS_EVENT));
      }

      if (isAuthenticated) {
        await refetch();
      }

      setTimeout(() => {
        setComposerSuccess(null);
      }, 2500);
    } catch (err) {
      supportConversationActions.setPendingMessage(null);
      const errMsg = err instanceof Error ? err.message : "Failed to send support message.";
      setComposerError(errMsg);
      feedback.error(errMsg, "Support Submission Failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStar = async (item: HeedMessageItem, e: React.MouseEvent) => {
    e.stopPropagation();
    const nextStatus: ClientReadStatus =
      item.clientReadStatus === "Starred" ? "Read" : "Starred";
    const ok = await updateStatus([item.guidId], nextStatus);
    if (ok) await refetch();
  };

  const handleToggleLater = async (item: HeedMessageItem, e: React.MouseEvent) => {
    e.stopPropagation();
    const nextStatus: ClientReadStatus =
      item.clientReadStatus === "Later" ? "Read" : "Later";
    const ok = await updateStatus([item.guidId], nextStatus);
    if (ok) await refetch();
  };

  const handleToggleRead = async (item: HeedMessageItem, e: React.MouseEvent) => {
    e.stopPropagation();
    const nextStatus: ClientReadStatus =
      item.clientReadStatus === "Unread" ? "Read" : "Unread";
    const ok = await updateStatus([item.guidId], nextStatus);
    if (ok) await refetch();
  };

  return (
    <div className="relative inline-block" ref={containerRef}>
      {/* Trigger Button */}
      <button
        ref={triggerRef}
        type="button"
        data-testid="navbar-support-messaging-trigger"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        onClick={() => {
          setIsOpen((prev) => !prev);
          setShowConversationList(false);
        }}
        aria-label={unreadCount > 0 ? `Message Support (${unreadCount} unread)` : "Message Support"}
        title="Message Support"
        className={cn(
          "relative inline-flex h-8 w-8 min-[360px]:h-9 min-[360px]:w-9 items-center justify-center rounded-lg border transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6265]",
          isOpen
            ? "border-[#0A6265] bg-[#0A6265]/12 text-[#0A6265] dark:text-teal-300 shadow-2xs"
            : "border-border bg-surface text-foreground-secondary hover:border-[#0A6265]/60 hover:text-[#0A6265] dark:hover:text-teal-300"
        )}
      >
        <MessageSquareText className="h-4 w-4" />
        {isAuthenticated && unreadCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#0A6265] px-1 text-[9px] font-bold text-white shadow-2xs">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {/* Responsive Support Popover / Mobile Panel */}
      {isOpen && (
        <div
          role="dialog"
          aria-modal="false"
          aria-label="Message Support"
          className="fixed inset-x-2.5 top-15 z-50 mx-auto max-w-md sm:absolute sm:inset-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[420px] rounded-2xl border border-border bg-surface shadow-2xl overflow-hidden flex flex-col text-foreground max-h-[calc(100dvh-8rem)] sm:max-h-[640px]"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-border bg-gradient-to-r from-[#F1F6F4] via-surface to-[#F5EDE2]/50 dark:from-[#193B42]/50 dark:via-surface dark:to-surface px-4 py-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#0A6265]/12 text-[#0A6265] dark:text-teal-300">
                <Headphones className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-bold text-foreground truncate">Message Support</h2>
                  <span
                    className={cn(
                      "inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold shrink-0",
                      unreadCount > 0
                        ? "bg-[#0A6265] text-white"
                        : "bg-[#D6E9E3]/70 dark:bg-slate-800 text-[#193B42] dark:text-teal-200"
                    )}
                  >
                    {inboxStatusLabel}
                  </span>
                </div>
                <p className="text-[11px] text-foreground-secondary truncate">
                  Direct messaging with QuizNurse Support
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {isAuthenticated && (
                <button
                  type="button"
                  onClick={() => void refetch()}
                  disabled={isLoading}
                  aria-label="Refresh conversations"
                  title="Refresh conversations"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-foreground-secondary hover:bg-surface-muted hover:text-foreground transition disabled:opacity-40"
                >
                  <RefreshCw className={cn("h-3.5 w-3.5", isLoading && "animate-spin text-[#0A6265]")} />
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close support interface"
                title="Close"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-foreground-secondary hover:bg-surface-muted hover:text-foreground transition"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Filters & Search Bar (retained) */}
          {isAuthenticated && (
            <div className="px-3 pt-2.5 pb-2 bg-surface-muted/40 border-b border-border space-y-2 shrink-0">
              <div
                role="tablist"
                aria-label="Conversation filters"
                className="grid grid-cols-4 gap-1 rounded-xl bg-surface-muted p-1"
              >
                {(["All", "Unread", "Later", "Starred"] as SupportFilterTab[]).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === tab}
                    onClick={() => {
                      setActiveTab(tab);
                    }}
                    className={cn(
                      "rounded-lg py-1.5 px-1 text-[11px] font-bold transition text-center truncate",
                      activeTab === tab
                        ? "bg-surface text-[#0A6265] dark:text-teal-300 shadow-2xs"
                        : "text-foreground-secondary hover:text-foreground"
                    )}
                  >
                    {tab}
                    {counts[tab] > 0 ? ` (${counts[tab]})` : ""}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                <div className="relative flex-1 min-w-0">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-foreground-muted" />
                  <input
                    type="search"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder="Search conversations…"
                    aria-label="Search support conversations"
                    className="w-full rounded-xl border border-border bg-surface pl-8 pr-3 py-1.5 text-xs text-foreground placeholder:text-foreground-muted focus:outline-none focus:ring-2 focus:ring-[#0A6265]"
                  />
                </div>
                {allMessages.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowConversationList((prev) => !prev)}
                    aria-expanded={showConversationList}
                    aria-label="Toggle conversation switcher"
                    className={cn(
                      "inline-flex h-8 shrink-0 items-center gap-1 rounded-xl border px-2.5 text-[11px] font-semibold transition",
                      showConversationList
                        ? "border-[#0A6265] bg-[#0A6265]/10 text-[#0A6265] dark:text-teal-300"
                        : "border-border bg-surface text-foreground-secondary hover:text-foreground"
                    )}
                  >
                    <ListFilter className="h-3.5 w-3.5" />
                    <span>Threads ({visibleMessages.length})</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Body Content: Conversational Thread, Switcher List, or Empty/Guest State */}
          <div className="flex-1 overflow-y-auto p-3 space-y-2.5 min-h-[180px] max-h-[300px] bg-background/40">
            {!isAuthenticated ? (
              guestMessages.length > 0 && selectedConversation ? (
                <div className="space-y-3" data-testid="support-chat-thread">
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-surface px-3 py-2">
                    <div className="min-w-0">
                      <h3 className="text-xs font-bold text-foreground truncate">
                        {selectedConversation.title || `Inquiry: ${selectedConversation.category}`}
                      </h3>
                      <span className="text-[10px] font-semibold text-[#0A6265] dark:text-teal-300 truncate block">
                        Guest Inquiry · {selectedConversation.category || "General Support"}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <SupportStatusBadge status={selectedConversation.status} />
                      <Link
                        href={currentReturnHref}
                        onClick={() => setIsOpen(false)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#0A6265]/40 bg-[#F1F6F4] px-2 py-1 text-[10px] font-bold text-[#0A6265] hover:bg-[#0A6265] hover:text-white transition"
                      >
                        <LogIn className="h-3 w-3" />
                        <span>Sign In</span>
                      </Link>
                    </div>
                  </div>

                  <SupportChatThread
                    conversation={selectedConversation}
                    pendingMessage={pendingMessage}
                    isGuestThread
                    compact
                    testIdVariant="support"
                  />
                </div>
              ) : submitting && pendingMessage ? (
                <div className="space-y-3" data-testid="support-chat-thread">
                  <SupportPendingBubble text={pendingMessage.text} compact />
                </div>
              ) : (
                <div className="py-3 px-2.5 text-center space-y-2">
                  <div className="mx-auto flex h-8 w-8 items-center justify-center rounded-xl bg-[#F1F6F4] text-[#0A6265]">
                    <Headphones className="h-4 w-4" />
                  </div>
                  <div className="space-y-0.5">
                    <p className="text-xs font-bold text-foreground">
                      Need help?
                    </p>
                    <p className="text-[11px] text-foreground-secondary leading-snug max-w-xs mx-auto">
                      Send us a message below or sign in to view your conversations.
                    </p>
                  </div>
                  <Link
                    href={currentReturnHref}
                    onClick={() => setIsOpen(false)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#0A6265]/40 bg-[#F1F6F4] px-3.5 py-1.5 text-xs font-bold text-[#0A6265] hover:bg-[#0A6265] hover:text-white transition"
                  >
                    <LogIn className="h-3.5 w-3.5" />
                    <span>Sign In</span>
                  </Link>
                </div>
              )
            ) : isLoading && allMessages.length === 0 && !submitting ? (
              <div className="py-10 text-center space-y-2">
                <Loader2 className="mx-auto h-6 w-6 animate-spin text-[#0A6265]" />
                <p className="text-xs text-foreground-secondary">Loading your conversations…</p>
              </div>
            ) : error && allMessages.length === 0 && !submitting ? (
              <div className="py-8 text-center space-y-2">
                <AlertCircle className="mx-auto h-6 w-6 text-rose-500" />
                <p className="text-xs text-rose-600 dark:text-rose-400 font-semibold">{error}</p>
                <button
                  type="button"
                  onClick={() => void refetch()}
                  className="text-xs text-[#0A6265] dark:text-teal-300 font-bold hover:underline"
                >
                  Try Again
                </button>
              </div>
            ) : submitting && allMessages.length === 0 && pendingMessage ? (
              <div className="space-y-3" data-testid="support-chat-thread">
                <SupportPendingBubble text={pendingMessage.text} compact />
              </div>
            ) : allMessages.length === 0 ? (
              <div
                data-testid="support-empty-state"
                className="py-4 px-3 text-center space-y-1.5 rounded-xl border border-dashed border-[#0A6265]/25 bg-[#F1F6F4]/60 dark:bg-teal-950/20"
              >
                <div className="mx-auto flex h-8 w-8 items-center justify-center rounded-full bg-[#D6E9E3] text-[#0A6265]">
                  <Inbox className="h-4 w-4" />
                </div>
                <p className="text-xs font-bold text-[#193B42] dark:text-teal-200">
                  Need help?
                </p>
                <p className="text-[11px] text-foreground-secondary max-w-xs mx-auto leading-snug">
                  No conversations yet. Send a message below to start chatting with QuizNurse Support.
                </p>
              </div>
            ) : visibleMessages.length === 0 ? (
              <div className="py-8 text-center space-y-2">
                <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-full bg-surface-muted text-foreground-muted">
                  <Inbox className="h-4 w-4" />
                </div>
                <p className="text-xs font-semibold text-foreground">
                  {debouncedSearch
                    ? "No matching conversations found"
                    : `No conversations in ${activeTab}`}
                </p>
                <p className="text-[11px] text-foreground-muted max-w-xs mx-auto">
                  {debouncedSearch
                    ? "Try clearing your search or switching conversation filters."
                    : `No conversations are currently marked as ${activeTab}.`}
                </p>
              </div>
            ) : showConversationList ? (
              /* Conversation Switcher List */
              <div className="space-y-2" data-testid="support-conversation-list">
                {visibleMessages.map((item) => {
                  const isUnread = item.clientReadStatus === "Unread";
                  const isStarred = item.clientReadStatus === "Starred";
                  const isLater = item.clientReadStatus === "Later";
                  const keyId = getConversationKey(item);
                  const isSelected = keyId === selectedConversationId;

                  return (
                    <div
                      key={keyId}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          handleSelectConversation(item);
                        }
                      }}
                      onClick={() => handleSelectConversation(item)}
                      className={cn(
                        "group relative rounded-xl border p-2.5 transition-all cursor-pointer hover:shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6265]",
                        isSelected
                          ? "border-[#0A6265] bg-[#D6E9E3]/40 dark:bg-teal-950/40"
                          : isUnread
                            ? "border-[#0A6265]/45 bg-[#F1F6F4]/60 dark:bg-teal-950/25"
                            : "border-border bg-surface hover:border-[#0A6265]/35"
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2 min-w-0">
                          {isUnread && (
                            <span
                              aria-label="Unread"
                              className="mt-1 h-2 w-2 rounded-full bg-[#0A6265] shrink-0"
                            />
                          )}
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <h4
                                className={cn(
                                  "text-xs text-foreground truncate",
                                  isUnread ? "font-extrabold" : "font-bold"
                                )}
                              >
                                {item.title || `Inquiry: ${item.category}`}
                              </h4>
                              {isStarred && (
                                <Star className="h-3 w-3 shrink-0 fill-[#C58B43] text-[#C58B43]" />
                              )}
                              {isLater && <Clock className="h-3 w-3 shrink-0 text-[#C58B43]" />}
                            </div>
                            <p className="text-[11px] text-foreground-secondary line-clamp-1 mt-0.5">
                              {item.response ? `Support: ${item.response}` : item.message}
                            </p>
                          </div>
                        </div>
                        <span className="text-[10px] text-foreground-muted shrink-0">
                          {formatShortDate(item.respondedAt || item.updatedAt || item.createdAt)}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 mt-2 pt-1.5 border-t border-border/60">
                        <SupportStatusBadge status={item.status} />
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            disabled={isUpdating}
                            onClick={(e) => void handleToggleRead(item, e)}
                            aria-label={isUnread ? "Mark as Read" : "Mark as Unread"}
                            title={isUnread ? "Mark as Read" : "Mark as Unread"}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-foreground-muted hover:bg-surface-muted hover:text-foreground"
                          >
                            {isUnread ? (
                              <MailOpen className="h-3.5 w-3.5" />
                            ) : (
                              <Mail className="h-3.5 w-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            disabled={isUpdating}
                            onClick={(e) => void handleToggleLater(item, e)}
                            aria-label={isLater ? "Remove from Later" : "Move to Later"}
                            title={isLater ? "Remove from Later" : "Move to Later"}
                            className={cn(
                              "inline-flex h-7 w-7 items-center justify-center rounded-lg",
                              isLater
                                ? "text-[#C58B43]"
                                : "text-foreground-muted hover:bg-surface-muted hover:text-foreground"
                            )}
                          >
                            <Clock className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={isUpdating}
                            onClick={(e) => void handleToggleStar(item, e)}
                            aria-label={isStarred ? "Unstar" : "Star"}
                            title={isStarred ? "Unstar" : "Star"}
                            className={cn(
                              "inline-flex h-7 w-7 items-center justify-center rounded-lg",
                              isStarred
                                ? "text-[#C58B43] fill-[#C58B43]"
                                : "text-foreground-muted hover:bg-surface-muted hover:text-foreground"
                            )}
                          >
                            <Star className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : selectedConversation ? (
              /* Active Conversation Chat Bubble View */
              <div className="space-y-3" data-testid="support-chat-thread">
                {/* Thread Metadata Bar */}
                <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-surface px-3 py-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {selectedConversation.clientReadStatus === "Unread" && (
                        <span
                          aria-label="Unread"
                          className="h-2 w-2 rounded-full bg-[#0A6265] shrink-0"
                        />
                      )}
                      <h3 className="text-xs font-bold text-foreground truncate">
                        {selectedConversation.title || `Inquiry #${selectedConversation.id}`}
                      </h3>
                    </div>
                    <span className="text-[10px] font-semibold text-[#0A6265] dark:text-teal-300 truncate block">
                      {selectedConversation.category || "General Support"}
                    </span>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <SupportStatusBadge status={selectedConversation.status} />
                    <button
                      type="button"
                      disabled={isUpdating}
                      onClick={(e) => void handleToggleRead(selectedConversation, e)}
                      aria-label={
                        selectedConversation.clientReadStatus === "Unread"
                          ? "Mark as Read"
                          : "Mark as Unread"
                      }
                      title={
                        selectedConversation.clientReadStatus === "Unread"
                          ? "Mark as Read"
                          : "Mark as Unread"
                      }
                      className="rounded-lg p-1 text-foreground-muted hover:bg-surface-muted hover:text-foreground"
                    >
                      {selectedConversation.clientReadStatus === "Unread" ? (
                        <MailOpen className="h-3.5 w-3.5" />
                      ) : (
                        <Mail className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={isUpdating}
                      onClick={(e) => void handleToggleLater(selectedConversation, e)}
                      aria-label={
                        selectedConversation.clientReadStatus === "Later"
                          ? "Remove from Later"
                          : "Move to Later"
                      }
                      title={
                        selectedConversation.clientReadStatus === "Later"
                          ? "Remove from Later"
                          : "Move to Later"
                      }
                      className={cn(
                        "rounded-lg p-1",
                        selectedConversation.clientReadStatus === "Later"
                          ? "text-[#C58B43]"
                          : "text-foreground-muted hover:bg-surface-muted hover:text-foreground"
                      )}
                    >
                      <Clock className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={isUpdating}
                      onClick={(e) => void handleToggleStar(selectedConversation, e)}
                      aria-label={
                        selectedConversation.clientReadStatus === "Starred" ? "Unstar" : "Star"
                      }
                      title={
                        selectedConversation.clientReadStatus === "Starred" ? "Unstar" : "Star"
                      }
                      className={cn(
                        "rounded-lg p-1",
                        selectedConversation.clientReadStatus === "Starred"
                          ? "text-[#C58B43] fill-[#C58B43]"
                          : "text-foreground-muted hover:bg-surface-muted hover:text-foreground"
                      )}
                    >
                      <Star className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Chronological Chat Bubbles (Shared WhatsApp-style Thread) */}
                <SupportChatThread
                  conversation={selectedConversation}
                  sessionReplies={sessionReplies.filter(
                    (r) => r.parentGuidId === getConversationKey(selectedConversation)
                  )}
                  pendingMessage={pendingMessage}
                  compact
                  testIdVariant="support"
                />
              </div>
            ) : null}
          </div>

          {/* Bottom-Docked Persistent Message Composer (WhatsApp-style) */}
          <form
            onSubmit={handleSendMessage}
            data-testid="support-always-visible-composer"
            className="p-3 border-t border-border bg-surface space-y-2 shrink-0"
          >
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="support-composer-message"
                className="text-xs font-bold text-[#193B42] dark:text-teal-200"
              >
                {selectedConversation ? "Reply to conversation" : "Your message"}
              </label>
              <span className="text-[10px] font-medium text-foreground-muted">
                Enter to send · Shift+Enter for new line
              </span>
            </div>

            <div
              className="flex flex-wrap gap-1.5"
              role="group"
              aria-label="Supported support issues"
              data-testid="support-issue-chips"
            >
              {SUPPORT_CATEGORIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  disabled={submitting}
                  onClick={() => handleSelectIssueChip(c)}
                  aria-pressed={composerCategory === c}
                  className={cn(
                    "rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition",
                    composerCategory === c
                      ? "border-[#0A6265] bg-[#0A6265] text-white"
                      : "border-border bg-background text-foreground-secondary hover:border-[#0A6265]/50 hover:text-foreground"
                  )}
                >
                  {c}
                </button>
              ))}
            </div>

            {!isAuthenticated && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="email"
                  required
                  aria-label="Your Email"
                  value={guestEmail}
                  onChange={(e) => setGuestEmail(e.target.value)}
                  placeholder="Your email (required) *"
                  className="w-full rounded-xl border border-border bg-background px-2.5 py-1.5 text-xs text-foreground placeholder:text-foreground-muted focus:outline-none focus:ring-2 focus:ring-[#0A6265]"
                />
                <input
                  type="tel"
                  aria-label="Phone (Optional)"
                  value={guestPhone}
                  onChange={(e) => setGuestPhone(e.target.value)}
                  placeholder="Phone (optional)"
                  className="w-full rounded-xl border border-border bg-background px-2.5 py-1.5 text-xs text-foreground placeholder:text-foreground-muted focus:outline-none focus:ring-2 focus:ring-[#0A6265]"
                />
              </div>
            )}

            <div className="flex items-end gap-2">
              <textarea
                id="support-composer-message"
                ref={composerTextareaRef}
                rows={2}
                required
                value={composerMessage}
                onChange={(e) => setComposerMessage(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    if (!submitting) {
                      void handleSendMessage(e as unknown as React.FormEvent);
                    }
                  }
                }}
                placeholder={
                  selectedConversation
                    ? "Write a message to support (min 10 chars)…"
                    : "Type your message to QuizNurse Support (min 10 chars)…"
                }
                className="flex-1 min-w-0 rounded-xl border border-border bg-background p-2.5 text-xs text-foreground placeholder:text-foreground-muted focus:outline-none focus:ring-2 focus:ring-[#0A6265] resize-none"
              />
              <SupportSendButton submitting={submitting} />
            </div>

            <SupportComposerStatus
              error={composerError}
              success={composerSuccess}
              onRetry={composerError ? () => void handleSendMessage({ preventDefault: () => {} } as React.FormEvent) : undefined}
            />
          </form>

          {/* Footer: Open Full Inbox Page */}
          <div className="border-t border-border bg-surface-muted/50 p-2.5 flex items-center justify-between gap-2 shrink-0">
            {selectedConversation && isAuthenticated && !isPlaceholderGuid(selectedConversation.guidId) ? (
              <Link
                href={`/pages/heed/current?id=${encodeURIComponent(selectedConversation.guidId)}`}
                onClick={() => setIsOpen(false)}
                className="text-[11px] font-semibold text-foreground-secondary hover:text-[#0A6265] dark:hover:text-teal-300 hover:underline truncate"
              >
                Open Thread View
              </Link>
            ) : (
              <span className="text-[11px] text-foreground-muted">QuizNurse Support</span>
            )}
            <Link
              href={
                isAuthenticated || guestMessages.length > 0
                  ? "/pages/heed/relative"
                  : `/sign-in?returnTo=${encodeURIComponent("/pages/heed/relative")}`
              }
              onClick={() => setIsOpen(false)}
              className="inline-flex items-center justify-center gap-1.5 text-xs font-bold text-[#0A6265] dark:text-teal-300 hover:underline transition shrink-0"
            >
              <span>Open Full Inbox Page</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
