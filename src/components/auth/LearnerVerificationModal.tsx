"use client";

import * as React from "react";
import Link from "next/link";
import {
  Mail,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  LogOut,
  Loader2,
  ShieldCheck,
  ExternalLink,
  KeyRound,
  Info,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/components/auth/auth-provider";
import { useFeedback } from "@/lib/feedback/feedback-context";
import {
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

  const manualCodeHref = (() => {
    const qs = new URLSearchParams({ reason: "verification" });
    if (user.email) qs.set("email", user.email);
    if (returnTo) qs.set("returnTo", returnTo);
    return `/auth/validate?${qs.toString()}`;
  })();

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
        if (res.status === 429) {
          setResendCooldown((prev) => (prev > 0 ? prev : RESEND_COOLDOWN_SECONDS));
        }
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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="verification-dialog-title"
      aria-describedby="verification-dialog-description"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#193B42]/75 backdrop-blur-md"
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="relative w-full max-w-lg max-h-[calc(100vh-2rem)] overflow-y-auto rounded-3xl border border-[#D6E9E3] bg-surface-elevated p-6 sm:p-8 shadow-2xl space-y-5 auth-animate-fade-in-up focus:outline-none dark:border-border"
      >
        {/* Clinical Warmth Header Icon */}
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F1F6F4] text-[#0A6265] ring-1 ring-[#D6E9E3] shadow-xs dark:bg-clinical-mist/15 dark:text-brand-teal dark:ring-border">
          <Mail className="h-7 w-7" aria-hidden="true" />
        </div>

        {/* Heading & Calm Description */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#D6E9E3] bg-[#F1F6F4] px-3 py-0.5 text-[11px] font-semibold text-[#0A6265] dark:border-border dark:bg-surface-muted dark:text-brand-teal">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Email Verification Required</span>
          </div>
          <h2
            id="verification-dialog-title"
            className="font-brand text-2xl font-bold tracking-tight text-[#193B42] dark:text-foreground"
          >
            Verify your email address
          </h2>
          <p
            id="verification-dialog-description"
            className="text-sm text-foreground-secondary leading-relaxed"
          >
            One quick step remains before you continue. We&apos;ve sent a verification link to your
            registered email address.
          </p>
        </div>

        {/* Registered Email Display */}
        <div className="rounded-2xl border border-[#D6E9E3] bg-[#F1F6F4]/80 px-4 py-3.5 text-center dark:border-border dark:bg-surface-muted/60">
          <span className="text-[10px] uppercase tracking-widest text-foreground-muted font-bold block mb-1">
            Verification Sent To
          </span>
          <span className="font-semibold text-sm sm:text-base text-[#193B42] dark:text-foreground break-all">
            {user.email || "Your registered email address"}
          </span>
        </div>

        {/* Live Status & Error Feedback */}
        {resendStatus === "success" && statusMessage && (
          <div
            role="status"
            aria-live="polite"
            className="flex items-start gap-2.5 rounded-xl border border-[#D6E9E3] bg-[#F1F6F4] p-3.5 text-xs text-[#193B42] dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
          >
            <CheckCircle2
              className="h-4 w-4 shrink-0 mt-0.5 text-[#0A6265] dark:text-emerald-400"
              aria-hidden="true"
            />
            <p className="leading-relaxed">{statusMessage}</p>
          </div>
        )}

        {resendStatus === "error" && statusMessage && (
          <div
            role="alert"
            aria-live="assertive"
            className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-950 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" aria-hidden="true" />
            <p className="leading-relaxed">{statusMessage}</p>
          </div>
        )}

        {recheckNotice && (
          <div
            role="status"
            aria-live="polite"
            className="flex items-start gap-2.5 rounded-xl border border-[#C58B43]/35 bg-[#F5EDE2]/80 p-3.5 text-xs text-[#193B42] dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-200"
          >
            <Info
              className="h-4 w-4 shrink-0 mt-0.5 text-[#C58B43] dark:text-amber-400"
              aria-hidden="true"
            />
            <p className="leading-relaxed">{recheckNotice}</p>
          </div>
        )}

        {/* Supporting Inbox & Spam Guidance */}
        <div className="rounded-2xl border border-[#C58B43]/25 bg-[#F5EDE2]/55 p-4 text-xs text-[#193B42]/90 space-y-1.5 dark:border-border dark:bg-background/60 dark:text-foreground-secondary">
          <p className="font-semibold text-[#193B42] dark:text-foreground">
            {inboxProvider
              ? "Open your inbox and select the verification link from QuizNurse."
              : "Open your email client and select the verification link from QuizNurse."}
          </p>
          <p className="leading-relaxed">
            Check your spam or junk folder if the message does not arrive within a minute. Once you
            confirm your email—even in another tab—this page will continue automatically.
          </p>
        </div>

        {/* Primary & Secondary Actions */}
        <div className="space-y-2.5 pt-0.5">
          {/* Primary Action: Resend verification email */}
          <Button
            type="button"
            size="lg"
            className="w-full h-11 rounded-xl bg-[#0A6265] text-white font-semibold shadow-md transition-all hover:bg-[#084F52] hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6265] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-65"
            disabled={resending || resendCooldown > 0}
            onClick={() => void handleResend()}
          >
            {resending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                Sending verification email…
              </>
            ) : resendCooldown > 0 ? (
              `Resend available in ${resendCooldown}s`
            ) : (
              <>
                <Mail className="mr-2 h-4 w-4" aria-hidden="true" />
                Resend verification email
              </>
            )}
          </Button>

          {/* Secondary Action: Provider-safe Open email inbox OR accessible recheck layout */}
          <div className={inboxProvider ? "grid grid-cols-1 sm:grid-cols-2 gap-2.5" : "space-y-2.5"}>
            {inboxProvider && (
              <a
                href={inboxProvider.href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#D6E9E3] bg-[#F1F6F4] px-4 text-xs font-semibold text-[#193B42] transition-all hover:border-[#0A6265]/40 hover:bg-[#D6E9E3]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6265] focus-visible:ring-offset-2 dark:border-border dark:bg-surface-muted dark:text-foreground"
              >
                <span>{inboxProvider.label}</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </a>
            )}

            <Button
              type="button"
              variant="outline"
              size="lg"
              className="w-full h-11 rounded-xl border border-border bg-background text-xs font-semibold text-[#193B42] hover:bg-[#F1F6F4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6265] focus-visible:ring-offset-2 transition-all disabled:opacity-60 dark:text-foreground dark:hover:bg-surface-muted"
              disabled={checking}
              onClick={() => void handleCheckStatus()}
            >
              {checking ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                  Checking status…
                </>
              ) : (
                <>
                  <RefreshCw className="mr-2 h-3.5 w-3.5" aria-hidden="true" />
                  {"I've verified my email"}
                </>
              )}
            </Button>
          </div>

          {/* Recovery links: manual code entry & account switch / sign out */}
          <div className="pt-2 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs">
            <Link
              href={manualCodeHref}
              className="inline-flex items-center gap-1.5 font-medium text-[#0A6265] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6265] rounded px-1 py-0.5 dark:text-brand-teal"
            >
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Enter verification code</span>
            </Link>
            <button
              type="button"
              onClick={() => void signOut()}
              className="inline-flex items-center gap-1.5 text-foreground-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6265] rounded px-1 py-0.5 transition-colors"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign out or switch account</span>
            </button>
          </div>
        </div>
      </div>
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
