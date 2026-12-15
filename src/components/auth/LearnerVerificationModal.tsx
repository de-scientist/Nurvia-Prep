"use client";

import * as React from "react";
import Link from "next/link";
import {
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  LogOut,
  Loader2,
  ShieldCheck,
  ExternalLink,
  ArrowLeft,
  HelpCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { QuizNurseLogo } from "@/components/brand/QuizNurseLogo";
import { useAuth } from "@/components/auth/auth-provider";
import { useFeedback } from "@/lib/feedback/feedback-context";
import { confirmEmailVerificationCode } from "@/lib/services/auth/supportService";
import {
  broadcastVerificationCompleted,
  resolveEmailInboxProvider,
  sanitizeVerificationErrorMessage,
} from "@/lib/auth/verification-state";

interface LearnerVerificationModalProps {
  isOpen: boolean;
  onVerified?: () => void;
  returnTo?: string;
}

const RESEND_COOLDOWN_SECONDS = 60;
const BACKGROUND_POLL_INTERVAL_MS = 8000;

export function LearnerVerificationModal({
  isOpen,
  onVerified,
  returnTo,
}: LearnerVerificationModalProps) {
  const {
    status,
    user,
    verificationStatus,
    requiresEmailVerification,
    recheckVerification,
    signOut,
  } = useAuth();
  const feedback = useFeedback();

  const dialogRef = React.useRef<HTMLDivElement | null>(null);
  const previousFocusRef = React.useRef<HTMLElement | null>(null);
  const notifiedVerifiedRef = React.useRef(false);

  const [resending, setResending] = React.useState(false);
  const [checking, setChecking] = React.useState(false);
  const [submittingCode, setSubmittingCode] = React.useState(false);
  const [verificationCode, setVerificationCode] = React.useState("");
  const [codeError, setCodeError] = React.useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = React.useState(0);
  const [resendStatus, setResendStatus] = React.useState<"idle" | "success" | "error">("idle");
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);
  const [recheckNotice, setRecheckNotice] = React.useState<string | null>(null);

  const shouldRender = Boolean(
    isOpen &&
      status === "authenticated" &&
      requiresEmailVerification &&
      user &&
      user.emailVerified === false
  );

  // Reset per-account dialog UI state if the authenticated user changes
  const accountKey = user ? `${user.guidId || user.id}:${user.email}` : "";
  React.useEffect(() => {
    setResending(false);
    setChecking(false);
    setSubmittingCode(false);
    setVerificationCode("");
    setCodeError(null);
    setResendCooldown(0);
    setResendStatus("idle");
    setStatusMessage(null);
    setRecheckNotice(null);
    notifiedVerifiedRef.current = false;
  }, [accountKey]);

  // Resend cooldown countdown
  React.useEffect(() => {
    if (resendCooldown <= 0) return;
    const interval = setInterval(() => {
      setResendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [resendCooldown]);

  // Periodic background revalidation while dialog is open (cross-tab & focus sync
  // are also active in AuthProvider, so returning from an email link updates immediately).
  React.useEffect(() => {
    if (!shouldRender) return;

    let active = true;
    const timer = setInterval(() => {
      if (!active || (typeof document !== "undefined" && document.visibilityState === "hidden")) {
        return;
      }
      void recheckVerification({ force: false }).catch(() => {
        // Handled centrally by AuthProvider verificationStatus
      });
    }, BACKGROUND_POLL_INTERVAL_MS);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [shouldRender, recheckVerification]);

  // Automatically close, announce success, and continue once backend confirms verification
  React.useEffect(() => {
    if (
      isOpen &&
      status === "authenticated" &&
      verificationStatus === "verified" &&
      user?.emailVerified === true &&
      !notifiedVerifiedRef.current
    ) {
      notifiedVerifiedRef.current = true;
      feedback.showSuccess(
        "Your email address has been verified. Continuing to your QuizNurse workspace.",
        "Email Verified"
      );
      onVerified?.();
    }
  }, [isOpen, status, verificationStatus, user?.emailVerified, onVerified, feedback]);

  // Accessible focus management & keyboard trap inside the modal
  React.useEffect(() => {
    if (!shouldRender) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const frame = requestAnimationFrame(() => {
      const container = dialogRef.current;
      if (!container) return;
      const focusables = container.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      if (focusables.length > 0) {
        focusables[0].focus();
      } else {
        container.focus();
      }
    });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      const container = dialogRef.current;
      if (!container) return;
      const focusables = Array.from(
        container.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      );
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey) {
        if (document.activeElement === first || !container.contains(document.activeElement)) {
          event.preventDefault();
          last.focus();
        }
      } else if (document.activeElement === last || !container.contains(document.activeElement)) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("keydown", handleKeyDown);
      previousFocusRef.current?.focus();
    };
  }, [shouldRender]);

  if (!shouldRender || !user) {
    return null;
  }

  const inboxProvider = resolveEmailInboxProvider(user.email);

  const handleResend = async () => {
    if (resending || resendCooldown > 0) return;

    setResending(true);
    setStatusMessage(null);
    setRecheckNotice(null);
    setResendStatus("idle");

    try {
      const res = await fetch("/api/auth/support/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          email: user.email,
          userGuidId: user.guidId || user.id,
          context: "verification",
          action: "resend-verification",
          returnTo: returnTo || undefined,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (res.ok && data.success !== false) {
        setResendStatus("success");
        setResendCooldown(RESEND_COOLDOWN_SECONDS);
        setStatusMessage(
          `We sent a fresh verification link to ${user.email}. Open the email and click the link to finish verifying your account.`
        );
        feedback.showSuccess(
          `Verification link sent to ${user.email}.`,
          "Verification Email Sent"
        );
      } else {
        setResendStatus("error");
        const safeErr = sanitizeVerificationErrorMessage(
          data.message || data.error,
          res.status,
          "resend"
        );
        setStatusMessage(safeErr);
        feedback.showError(safeErr, "Unable to Resend");
      }
    } catch {
      setResendStatus("error");
      const netMsg =
        "We couldn't reach QuizNurse to resend your verification email. Check your connection and try again.";
      setStatusMessage(netMsg);
      feedback.showError(netMsg, "Connection Error");
    } finally {
      setResending(false);
    }
  };

  const handleCheckStatus = async () => {
    if (checking) return;
    setChecking(true);
    setRecheckNotice(null);

    try {
      const resolved = await recheckVerification({ force: true });
      if (resolved === "unverified") {
        setRecheckNotice(
          "Your email isn't confirmed yet. Click the verification link in your inbox, then check again."
        );
      } else if (resolved === "error") {
        setRecheckNotice(
          "We couldn't confirm your verification status right now. Please check your connection and try again."
        );
      }
    } catch {
      setRecheckNotice(
        "We couldn't check your verification status right now. Please try again in a moment."
      );
    } finally {
      setChecking(false);
    }
  };

  const handleSubmitCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = verificationCode.trim();
    if (!trimmed) {
      setCodeError("Please enter the verification code sent to your email.");
      return;
    }
    if (submittingCode) return;
    setSubmittingCode(true);
    setCodeError(null);
    setRecheckNotice(null);

    try {
      const result = await confirmEmailVerificationCode(
        String(user.guidId || user.id || ""),
        user.email || "",
        trimmed,
        "verification"
      );
      if (result && result.success !== false && !result.error) {
        broadcastVerificationCompleted();
        const resolved = await recheckVerification({ force: true });
        if (resolved === "verified") {
          return;
        }
        setStatusMessage("Code accepted. Finalizing your verification status…");
      } else {
        const safeErr = sanitizeVerificationErrorMessage(
          result?.message || result?.error,
          400,
          "status"
        );
        setCodeError(safeErr);
      }
    } catch {
      setCodeError("Unable to verify that code right now. Please check your connection and try again.");
    } finally {
      setSubmittingCode(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="verification-dialog-title"
      aria-describedby="verification-dialog-description"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 p-4 bg-[#193B42]/75 backdrop-blur-md"
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        data-testid="email-verification-modal"
        className="relative w-full max-w-md max-h-[calc(100vh-5rem)] overflow-y-auto rounded-3xl border border-[#D6E9E3] bg-white p-5 sm:p-6 shadow-2xl space-y-4 auth-animate-fade-in-up focus:outline-none dark:border-[#0A6265]/40 dark:bg-[#193B42]"
      >
        {/* Top Brand Header */}
        <div className="flex flex-col items-center text-center space-y-1">
          <div className="inline-flex items-center gap-2">
            <QuizNurseLogo size="sm" variant="full" />
            <CheckCircle2 className="h-5 w-5 text-[#0A6265] dark:text-[#D6E9E3]" aria-hidden="true" />
          </div>
          <p className="text-xs font-medium text-[#193B42]/75 dark:text-[#D6E9E3]/80">
            One last step . . . <span className="sr-only">Verify your email address. One quick step remains before you continue.</span>
          </p>
        </div>

        {/* Inner Soft-Sage Verification Card */}
        <form
          onSubmit={(e) => void handleSubmitCode(e)}
          className="rounded-2xl border border-[#0A6265]/30 bg-[#F1F6F4] p-4 sm:p-5 space-y-4 dark:border-[#0A6265]/50 dark:bg-[#0A6265]/20"
        >
          <div className="text-center space-y-1.5">
            <h2
              id="verification-dialog-title"
              className="font-brand text-base sm:text-lg font-bold text-[#0A6265] dark:text-[#F1F6F4] inline-flex items-center justify-center gap-1.5"
            >
              <span>Account created</span>
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#C58B43]" aria-hidden="true" />
              <span>Verify your account</span>
            </h2>
            <p
              id="verification-dialog-description"
              className="text-xs sm:text-[13px] text-[#193B42]/85 dark:text-[#D6E9E3] leading-relaxed"
            >
              We sent a link and a code to{" "}
              <strong className="font-bold underline underline-offset-2 text-[#193B42] dark:text-white break-all">
                {user.email || "your registered email"}
              </strong>
              . Click the link, or enter the code below.
            </p>
          </div>

          {/* Verification Code Input */}
          <div>
            <label htmlFor="verification-code-input" className="sr-only">
              Verification code
            </label>
            <input
              id="verification-code-input"
              data-testid="verification-code-input"
              type="text"
              inputMode="text"
              autoComplete="one-time-code"
              value={verificationCode}
              onChange={(e) => {
                setVerificationCode(e.target.value);
                if (codeError) setCodeError(null);
              }}
              placeholder="•  •  •  •  •  •  •  •"
              disabled={submittingCode}
              className="h-12 w-full rounded-xl border border-[#0A6265]/25 bg-white px-4 text-center font-mono text-base font-semibold tracking-[0.25em] text-[#193B42] placeholder:text-[#193B42]/35 focus:border-[#0A6265] focus:outline-none focus:ring-2 focus:ring-[#0A6265]/30 dark:border-[#0A6265]/50 dark:bg-[#193B42] dark:text-white dark:placeholder:text-[#D6E9E3]/40"
            />
          </div>

          {/* Live Status & Error Feedback */}
          {codeError && (
            <div
              role="alert"
              aria-live="assertive"
              className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" aria-hidden="true" />
              <p className="leading-relaxed">{codeError}</p>
            </div>
          )}

          {resendStatus === "success" && statusMessage && (
            <div
              role="status"
              aria-live="polite"
              className="flex items-start gap-2 rounded-xl border border-[#0A6265]/25 bg-white/90 p-3 text-xs text-[#193B42] dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-[#0A6265] dark:text-emerald-400" aria-hidden="true" />
              <p className="leading-relaxed">{statusMessage}</p>
            </div>
          )}

          {resendStatus === "error" && statusMessage && (
            <div
              role="alert"
              aria-live="assertive"
              className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" aria-hidden="true" />
              <p className="leading-relaxed">{statusMessage}</p>
            </div>
          )}

          {recheckNotice && (
            <div
              role="status"
              aria-live="polite"
              className="flex items-start gap-2 rounded-xl border border-[#C58B43]/35 bg-[#F5EDE2] p-3 text-xs text-[#193B42] dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-200"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#C58B43]" aria-hidden="true" />
              <p className="leading-relaxed">{recheckNotice}</p>
            </div>
          )}

          {/* Submit & Resend Row */}
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2.5">
            <Button
              type="submit"
              data-testid="verification-submit-code"
              disabled={submittingCode}
              className="h-11 rounded-xl bg-[#0A6265] text-white font-semibold shadow-sm hover:bg-[#193B42] disabled:opacity-60"
            >
              {submittingCode ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                  Confirming…
                </>
              ) : (
                <>
                  <CheckCircle2 className="mr-2 h-4 w-4" aria-hidden="true" />
                  Submit &amp; Confirm Code
                </>
              )}
            </Button>

            <Button
              type="button"
              variant="outline"
              data-testid="verification-resend-button"
              aria-label="Resend verification email"
              title="Resend verification email"
              disabled={resending || resendCooldown > 0}
              onClick={() => void handleResend()}
              className="h-11 rounded-xl border-[#D6E9E3] bg-white px-4 text-xs font-semibold text-[#193B42] hover:bg-[#D6E9E3]/50 disabled:opacity-60 dark:border-[#0A6265]/40 dark:bg-[#193B42] dark:text-[#F1F6F4]"
            >
              {resending ? (
                <>
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  Sending…
                </>
              ) : resendCooldown > 0 ? (
                `Resend in ${resendCooldown}s`
              ) : (
                "Resend Code"
              )}
            </Button>
          </div>

          {/* Back / Switch Account */}
          <Button
            type="button"
            variant="outline"
            onClick={() => void signOut()}
            className="h-10 w-full rounded-xl border-[#193B42]/20 bg-white text-xs font-semibold text-[#193B42] hover:bg-[#D6E9E3]/40 dark:border-[#0A6265]/40 dark:bg-[#193B42] dark:text-[#F1F6F4]"
          >
            <ArrowLeft className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
            Back
          </Button>

          {/* Secondary Helpers: Open Inbox + Recheck Status */}
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 pt-1 text-[11px]">
            {inboxProvider && (
              <a
                href={inboxProvider.href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-[#0A6265] hover:underline dark:text-[#D6E9E3]"
              >
                <span>{inboxProvider.label}</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            )}
            <button
              type="button"
              disabled={checking}
              onClick={() => void handleCheckStatus()}
              className="inline-flex items-center gap-1 font-medium text-[#0A6265] hover:underline disabled:opacity-60 dark:text-[#D6E9E3]"
            >
              <RefreshCw className={`h-3 w-3 ${checking ? "animate-spin" : ""}`} aria-hidden="true" />
              <span>{checking ? "Checking…" : "I've verified via link"}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Support Pill Below Card */}
      <Link
        href="/auth/support"
        className="inline-flex items-center gap-2 rounded-full border border-[#D6E9E3] bg-white px-5 py-2.5 text-xs font-bold text-[#0A6265] shadow-md transition-colors hover:bg-[#F1F6F4] dark:border-[#0A6265]/50 dark:bg-[#193B42] dark:text-[#D6E9E3]"
      >
        <HelpCircle className="h-4 w-4" aria-hidden="true" />
        <span>Having Trouble ? Contact Support</span>
      </Link>
    </div>
  );
}

interface VerificationStatusRecoveryCardProps {
  mode: "loading" | "error";
  errorMessage?: string | null;
  onRetry?: () => void;
  onSignOut?: () => void;
  retrying?: boolean;
}

/**
 * Reusable Clinical Warmth state card shown while background verification status
 * is loading or if the authoritative verification-status endpoint is temporarily unavailable.
 * Ensures unconfirmed accounts are never treated as verified AND verified accounts are never
 * falsely shown the unverified dialog during transient outages.
 */
export function VerificationStatusRecoveryCard({
  mode,
  errorMessage,
  onRetry,
  onSignOut,
  retrying = false,
}: VerificationStatusRecoveryCardProps) {
  if (mode === "loading") {
    return (
      <div
        role="status"
        aria-live="polite"
        className="mx-auto my-12 max-w-md rounded-2xl border border-[#D6E9E3] bg-[#F1F6F4]/70 p-8 text-center shadow-xs space-y-3 dark:border-border dark:bg-surface"
      >
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-[#0A6265] ring-1 ring-[#D6E9E3] dark:bg-surface-muted dark:text-brand-teal dark:ring-border">
          <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
        </div>
        <h2 className="font-brand text-base font-bold text-[#193B42] dark:text-foreground">
          Checking account verification
        </h2>
        <p className="text-xs text-foreground-secondary leading-relaxed">
          Confirming your email verification status in the background…
        </p>
      </div>
    );
  }

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="mx-auto my-12 max-w-md rounded-2xl border border-[#C58B43]/40 bg-[#F5EDE2]/70 p-7 text-center shadow-xs space-y-4 dark:border-amber-800/60 dark:bg-surface"
    >
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-[#C58B43] ring-1 ring-[#C58B43]/30 dark:bg-amber-950/40 dark:text-amber-400">
        <AlertCircle className="h-6 w-6" aria-hidden="true" />
      </div>
      <div className="space-y-1.5">
        <h2 className="font-brand text-base font-bold text-[#193B42] dark:text-foreground">
          Unable to confirm verification status
        </h2>
        <p className="text-xs text-foreground-secondary leading-relaxed">
          {errorMessage ||
            "We couldn't confirm your email verification status right now. Please check your connection and try again."}
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
        {onRetry && (
          <Button
            type="button"
            size="sm"
            disabled={retrying}
            onClick={onRetry}
            className="rounded-xl bg-[#0A6265] text-white hover:bg-[#084F52] focus-visible:ring-2 focus-visible:ring-[#0A6265]"
          >
            {retrying ? (
              <>
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                Checking…
              </>
            ) : (
              <>
                <RefreshCw className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                Retry check
              </>
            )}
          </Button>
        )}
        {onSignOut && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onSignOut}
            className="rounded-xl text-xs"
          >
            <LogOut className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
            Sign out
          </Button>
        )}
      </div>
    </div>
  );
}
