"use client";

import { useEffect, useRef, useState } from "react";
import { Send, MessageSquarePlus, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import {
  SupportComposerStatus,
  SupportSendButton,
} from "@/components/support/SupportChatShared";
import {
  submitSupportIssue,
  type SupportMessageItem,
} from "@/lib/services/auth/supportService";
import { useOptionalAuth } from "@/components/auth/auth-provider";
import { useCurrentSystemUser } from "@/lib/hooks/users/account/current/useCurrentSystemUser";
import {
  extractCreatedSupportMessage,
  supportConversationActions,
} from "@/lib/support/supportConversationStore";
import {
  ISSUE_TEMPLATES,
  SUPPORT_ISSUE_OPTIONS,
  insertIssueTextIntoComposer,
} from "./heedIssueHelpers";

const CATEGORIES = SUPPORT_ISSUE_OPTIONS;

const MIN_LENGTH = 10;
const MIN_SUBJECT_LENGTH = 3;

export default function HeedReplyBox({
  parent = null,
  onSent,
}: {
  parent?: SupportMessageItem | null;
  onSent?: (text: string, sentAt: string, createdItem?: SupportMessageItem) => void;
}) {
  const optionalAuth = useOptionalAuth();
  const { user } = useCurrentSystemUser();
  const authUser = optionalAuth?.status === "authenticated" ? optionalAuth.user : null;

  const [category, setCategory] = useState<string>(CATEGORIES[0]);
  const [subject, setSubject] = useState("");
  const [text, setText] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState("");
  const [subjectError, setSubjectError] = useState("");
  const [messageError, setMessageError] = useState("");
  const [success, setSuccess] = useState("");
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const lastAutofilledRef = useRef<string>("");

  const selectIssueCategory = (nextCategory: string) => {
    setCategory(nextCategory);
    setError("");
    setSubjectError("");
    setMessageError("");
    const { nextText, insertedTemplate } = insertIssueTextIntoComposer(
      text,
      nextCategory,
      lastAutofilledRef.current
    );
    setText(nextText);
    lastAutofilledRef.current = insertedTemplate;
    areaRef.current?.focus();
  };

  useEffect(() => {
    if (parent || typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const requested = params.get("issue") || params.get("category");
    if (requested) {
      const matched =
        CATEGORIES.find((c) => c.toLowerCase() === requested.trim().toLowerCase()) ||
        requested.trim();
      selectIssueCategory(matched);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [parent]);

  useEffect(() => {
    const el = areaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(Math.max(el.scrollHeight, parent ? 44 : 112), 200)}px`;
  }, [text, parent]);

  useEffect(() => {
    if (!success) return;
    const t = setTimeout(() => setSuccess(""), 4000);
    return () => clearTimeout(t);
  }, [success]);

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (isSending) return;
    setError("");
    setSubjectError("");
    setMessageError("");
    setSuccess("");

    const cleanSubject = subject.trim();
    const clean = text.trim();

    if (!parent && cleanSubject.length < MIN_SUBJECT_LENGTH) {
      setSubjectError(`Please enter a subject (at least ${MIN_SUBJECT_LENGTH} characters).`);
      return;
    }

    if (clean.length < MIN_LENGTH) {
      setMessageError(`Please write at least ${MIN_LENGTH} characters (${clean.length}/${MIN_LENGTH}).`);
      return;
    }

    const rawPhone = user?.phones?.find((p) => p.isPrimary)?.phoneNumber;
    const userPhone = rawPhone
      ? rawPhone.startsWith("+")
        ? rawPhone
        : "+" + rawPhone.replace(/\D/g, "")
      : "";

    const email = parent?.email || user?.email || authUser?.email || "";
    const phone = parent?.phone || userPhone;
    const userGuidId = user?.guidId || authUser?.id;

    if (!email) {
      setError("No email on file for your account. Please sign in or use the Support page.");
      return;
    }

    const body = parent
      ? `[Reply to "${parent.title}" · Ref ${parent.guidId}]\n\n${clean}`
      : cleanSubject
        ? `[Subject: ${cleanSubject}]\n\n${clean}`
        : clean;

    const categoryToSend = parent?.category ?? category;

    try {
      setIsSending(true);
      supportConversationActions.setPendingMessage({
        tempId: `pending-${Date.now()}`,
        parentGuidId: parent ? parent.guidId || String(parent.id) : null,
        text: clean,
        subject: cleanSubject || undefined,
        category: categoryToSend,
        createdAt: new Date().toISOString(),
      });

      const result = await submitSupportIssue({
        ...(userGuidId ? { userGuidId } : {}),
        email,
        phone,
        category: categoryToSend,
        ...(cleanSubject && !parent ? { title: cleanSubject } : {}),
        message: body,
      });

      if (result?.error || result?.success === false) {
        throw new Error(result.error ?? result.message ?? "Failed to send message.");
      }

      const createdItem = extractCreatedSupportMessage(
        result,
        {
          email,
          phone,
          category: categoryToSend,
          title: cleanSubject || undefined,
          message: body,
          userGuidId: userGuidId ?? null,
        },
        false
      );

      setSubject("");
      setText("");
      lastAutofilledRef.current = "";
      setSuccess("Your message has been sent to QuizNurse Support.");
      onSent?.(clean, createdItem.createdAt || new Date().toISOString(), createdItem);
    } catch (err) {
      supportConversationActions.setPendingMessage(null);
      setError(err instanceof Error ? err.message : "Failed to send message.");
    } finally {
      setIsSending(false);
    }
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (!isSending) void handleSend();
    }
  };

  // Reply composer (active conversation thread — unified with NavbarSupportMessaging)
  if (parent) {
    return (
      <form onSubmit={handleSend} className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold text-foreground-secondary">
            Reply to conversation
          </span>
          <span className="text-[10px] font-medium text-foreground-muted">
            Enter to send · Shift+Enter for new line
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Support issue options">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              disabled={isSending}
              onClick={() => selectIssueCategory(c)}
              aria-pressed={category === c}
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition ${
                category === c
                  ? "border-[#0A6265] bg-[#0A6265] text-white"
                  : "border-border bg-background text-foreground-secondary hover:border-[#0A6265]/50 hover:text-foreground"
              }`}
            >
              {c}
            </button>
          ))}
        </div>
        <div className="flex items-end gap-2">
          <div className="w-full flex-1 min-w-0">
            <label htmlFor="heed-reply-message" className="sr-only">
              Reply message
            </label>
            <textarea
              id="heed-reply-message"
              ref={areaRef}
              rows={2}
              value={text}
              disabled={isSending}
              onChange={(e) => {
                setText(e.target.value);
                if (messageError) setMessageError("");
              }}
              onKeyDown={onKeyDown}
              placeholder="Write a message to support (min 10 chars)…"
              className="w-full min-h-[44px] max-h-40 resize-none rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground outline-none transition focus:border-[#0A6265] focus:ring-2 focus:ring-[#0A6265]/25 disabled:opacity-60"
            />
          </div>
          <SupportSendButton submitting={isSending} />
        </div>
        <SupportComposerStatus
          error={messageError || error || null}
          success={success || null}
          onRetry={error ? () => void handleSend() : undefined}
        />
      </form>
    );
  }

  // New conversation card (always-visible mobile-first single-column form)
  return (
    <section
      aria-labelledby="heed-new-message-heading"
      className="w-full rounded-xl border border-border bg-surface p-4 sm:p-5 shadow-xs space-y-4"
    >
      <div className="space-y-1 min-w-0">
        <h2
          id="heed-new-message-heading"
          className="flex items-center gap-2 font-brand text-base font-bold text-foreground"
        >
          <MessageSquarePlus className="h-4 w-4 text-[#0A6265] shrink-0" />
          <span>New Message to Support</span>
        </h2>
        <p className="text-xs text-foreground-secondary">
          Select an issue below or type your message to QuizNurse Support.
        </p>
      </div>

      <div className="space-y-1.5">
        <span className="block text-xs font-semibold text-foreground-secondary">
          Select an issue
        </span>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Support issue options">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              disabled={isSending}
              onClick={() => selectIssueCategory(c)}
              aria-pressed={category === c}
              className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                category === c
                  ? "border-[#0A6265] bg-[#0A6265] text-white"
                  : "border-border bg-background text-foreground-secondary hover:border-[#0A6265]/50 hover:text-foreground"
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      <form onSubmit={handleSend} noValidate className="space-y-3">
        <div className="space-y-1">
          <label
            htmlFor="heed-support-subject"
            className="block text-xs font-semibold text-foreground"
          >
            Subject <span className="text-rose-600">*</span>
          </label>
          <input
            id="heed-support-subject"
            type="text"
            maxLength={140}
            value={subject}
            disabled={isSending}
            onChange={(e) => {
              setSubject(e.target.value);
              if (subjectError) setSubjectError("");
            }}
            placeholder="Brief summary of your inquiry"
            aria-invalid={Boolean(subjectError)}
            aria-describedby={subjectError ? "heed-support-subject-error" : undefined}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-foreground-muted outline-none transition focus:border-[#0A6265] focus:ring-2 focus:ring-[#0A6265]/25 disabled:opacity-60"
          />
          {subjectError && (
            <p
              id="heed-support-subject-error"
              role="alert"
              className="text-xs font-medium text-rose-600 dark:text-rose-400"
            >
              {subjectError}
            </p>
          )}
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="heed-support-message"
              className="block text-xs font-semibold text-foreground"
            >
              Message <span className="text-rose-600">*</span>
            </label>
            <span className="text-[11px] text-foreground-muted">
              {text.trim().length}/{MIN_LENGTH}+ chars
            </span>
          </div>
          <textarea
            id="heed-support-message"
            ref={areaRef}
            rows={4}
            value={text}
            disabled={isSending}
            onChange={(e) => {
              setText(e.target.value);
              if (messageError) setMessageError("");
            }}
            onKeyDown={onKeyDown}
            placeholder="Describe what you need help with..."
            aria-invalid={Boolean(messageError)}
            aria-describedby={messageError ? "heed-support-message-error" : undefined}
            className="w-full min-h-[112px] max-h-56 resize-y rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-foreground-muted outline-none transition focus:border-[#0A6265] focus:ring-2 focus:ring-[#0A6265]/25 disabled:opacity-60"
          />
          {messageError && (
            <p
              id="heed-support-message-error"
              role="alert"
              className="text-xs font-medium text-rose-600 dark:text-rose-400"
            >
              {messageError}
            </p>
          )}
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div
            role="status"
            className="flex items-start gap-2 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600" />
            <span>{success}</span>
          </div>
        )}

        <div className="pt-1">
          <button
            type="submit"
            disabled={isSending}
            className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-lg bg-[#0A6265] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#193B42] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6265] focus-visible:ring-offset-2 disabled:opacity-50"
          >
            {isSending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Sending Message...</span>
              </>
            ) : (
              <>
                <Send className="h-4 w-4" />
                <span>Send Message</span>
              </>
            )}
          </button>
        </div>
      </form>
    </section>
  );
}
