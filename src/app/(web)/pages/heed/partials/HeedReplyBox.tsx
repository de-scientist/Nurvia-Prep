"use client";

import { useEffect, useRef, useState } from "react";
import { Send, X, MessageSquarePlus, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import {
  submitSupportIssue,
  type SupportMessageItem,
} from "@/lib/services/auth/supportService";
import { useCurrentSystemUser } from "@/lib/hooks/users/account/current/useCurrentSystemUser";

const CATEGORIES = [
  "Unable To Access Account",
  "Account Recovery Problem",
  "Payment / Billing Issue",
  "Exam or Technical Issue",
  "Something Else",
];

const ISSUE_TEMPLATES: Record<string, string> = {
  "Unable To Access Account":
    "Issue: Unable To Access Account\nDetails: I am having trouble signing in or accessing my QuizNurse account. ",
  "Account Recovery Problem":
    "Issue: Account Recovery Problem\nDetails: I need help recovering my QuizNurse account or resetting my credentials. ",
  "Payment / Billing Issue":
    "Issue: Payment / Billing Issue\nDetails: I need assistance with a subscription payment or billing inquiry. ",
  "Exam or Technical Issue":
    "Issue: Exam or Technical Issue\nDetails: I encountered a technical or examination issue while studying. ",
  "Something Else":
    "Issue: General Support Inquiry\nDetails: ",
};

const MIN_LENGTH = 10;
const MIN_SUBJECT_LENGTH = 3;

export default function HeedReplyBox({
  parent = null,
  onSent,
}: {
  parent?: SupportMessageItem | null;
  onSent?: (text: string, sentAt: string) => void;
}) {
  const { user } = useCurrentSystemUser();

  const [open, setOpen] = useState(!!parent);
  const [category, setCategory] = useState(CATEGORIES[0]);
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
    setOpen(true);
    setError("");
    setSubjectError("");
    setMessageError("");
    const template = ISSUE_TEMPLATES[nextCategory] ?? `Issue: ${nextCategory}\nDetails: `;
    const trimmed = text.trim();
    const prevAutofill = lastAutofilledRef.current.trim();
    if (
      !trimmed ||
      trimmed === prevAutofill ||
      Object.values(ISSUE_TEMPLATES).some((t) => t.trim() === trimmed)
    ) {
      setText(template);
      lastAutofilledRef.current = template;
    }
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
  }, [text, open, parent]);

  useEffect(() => {
    if (!success) return;
    const t = setTimeout(() => setSuccess(""), 4000);
    return () => clearTimeout(t);
  }, [success]);

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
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

    const email = parent?.email || user?.email || "";
    const phone = parent?.phone || userPhone;

    if (!email) {
      setError("No email on file for your account. Please sign in or use the Support page.");
      return;
    }

    const body = parent
      ? `[Reply to "${parent.title}" · Ref ${parent.guidId}]\n\n${clean}`
      : cleanSubject
        ? `[Subject: ${cleanSubject}]\n\n${clean}`
        : clean;

    try {
      setIsSending(true);

      const result = await submitSupportIssue({
        ...(user ? { userGuidId: user.guidId } : {}),
        email,
        phone,
        category: parent?.category ?? category,
        ...(cleanSubject && !parent ? { title: cleanSubject } : {}),
        message: body,
      });

      if (result?.error || result?.success === false) {
        throw new Error(result.error ?? result.message ?? "Failed to send message.");
      }

      setSubject("");
      setText("");
      setSuccess("Your message has been sent to QuizNurse Support.");
      onSent?.(clean, new Date().toISOString());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send message.");
    } finally {
      setIsSending(false);
    }
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (parent && e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (!isSending) void handleSend();
    }
  };

  // Collapsed "new message" button (list page)
  if (!open) {
    return (
      <button
        type="button"
        onClick={() => selectIssueCategory(category)}
        className="group flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#0A6265]/35 bg-[#F1F6F4]/60 px-4 py-3 text-sm font-bold text-[#193B42] transition hover:border-[#0A6265] hover:bg-[#D6E9E3]/60 dark:border-teal-500/35 dark:bg-teal-950/20 dark:text-teal-100"
      >
        <MessageSquarePlus className="h-4 w-4 text-[#0A6265] transition group-hover:scale-110" />
        Start A New Conversation
      </button>
    );
  }

  // Reply composer (single message thread page)
  if (parent) {
    return (
      <form onSubmit={handleSend} className="space-y-2">
        <div className="flex flex-col sm:flex-row sm:items-end gap-2">
          <div className="w-full flex-1">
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
              placeholder="Type a reply..."
              className="w-full min-h-[48px] max-h-44 resize-none rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground outline-none transition focus:border-[#0A6265] focus:ring-2 focus:ring-[#0A6265]/25 disabled:opacity-60"
            />
          </div>
          <button
            type="submit"
            disabled={isSending || text.trim().length === 0}
            aria-label="Send reply"
            className="inline-flex h-11 w-full sm:w-auto shrink-0 items-center justify-center gap-2 rounded-xl bg-[#0A6265] px-4 text-sm font-semibold text-white shadow-xs transition hover:bg-[#193B42] disabled:opacity-50"
          >
            {isSending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Sending...</span>
              </>
            ) : (
              <>
                <Send className="h-4 w-4" />
                <span>Send</span>
              </>
            )}
          </button>
        </div>
        {(error || messageError) && (
          <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
            {messageError || error}
          </p>
        )}
        {success && (
          <p role="status" className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
            {success}
          </p>
        )}
      </form>
    );
  }

  // New conversation card (mobile-first single-column form)
  return (
    <section
      aria-labelledby="heed-new-message-heading"
      className="w-full rounded-xl border border-border bg-surface p-4 sm:p-5 shadow-xs space-y-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <h2
            id="heed-new-message-heading"
            className="flex items-center gap-2 font-brand text-base font-bold text-foreground"
          >
            <MessageSquarePlus className="h-4 w-4 text-[#0A6265] shrink-0" />
            <span>New Message to Support</span>
          </h2>
          <p className="text-xs text-foreground-secondary">
            Send a message to QuizNurse Support about your account, billing, or an examination.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Close new message form"
          className="rounded-lg p-1.5 text-foreground-muted hover:bg-surface-muted hover:text-foreground transition shrink-0"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="space-y-1.5">
        <span className="block text-xs font-semibold text-foreground-secondary">
          Topic
        </span>
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              disabled={isSending}
              onClick={() => selectIssueCategory(c)}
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
