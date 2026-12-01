import type { AuthUserDto } from "@/lib/api-types";

export type AuthSessionStatus = "loading" | "authenticated" | "unauthenticated" | "error";

/**
 * Authoritative email-verification resolution state for an authenticated session.
 * - "loading": background status check against the authoritative backend is in progress.
 * - "verified": backend has authoritatively confirmed the account's email is verified.
 * - "unverified": backend has authoritatively confirmed the account requires email verification.
 * - "error": verification status could not be confirmed (network error, backend 5xx, or
 *   unexpected payload omitting verification status). NEVER treated as verified or unverified.
 */
export type EmailVerificationStatus = "loading" | "verified" | "unverified" | "error";

export interface EmailInboxProvider {
  name: string;
  label: string;
  href: string;
}

const KNOWN_EMAIL_PROVIDERS: Record<string, EmailInboxProvider> = {
  "gmail.com": { name: "Gmail", label: "Open Gmail", href: "https://mail.google.com/" },
  "googlemail.com": { name: "Gmail", label: "Open Gmail", href: "https://mail.google.com/" },
  "outlook.com": { name: "Outlook", label: "Open Outlook", href: "https://outlook.live.com/mail/" },
  "hotmail.com": { name: "Outlook", label: "Open Outlook", href: "https://outlook.live.com/mail/" },
  "live.com": { name: "Outlook", label: "Open Outlook", href: "https://outlook.live.com/mail/" },
  "msn.com": { name: "Outlook", label: "Open Outlook", href: "https://outlook.live.com/mail/" },
  "yahoo.com": { name: "Yahoo Mail", label: "Open Yahoo Mail", href: "https://mail.yahoo.com/" },
  "ymail.com": { name: "Yahoo Mail", label: "Open Yahoo Mail", href: "https://mail.yahoo.com/" },
  "rocketmail.com": { name: "Yahoo Mail", label: "Open Yahoo Mail", href: "https://mail.yahoo.com/" },
  "icloud.com": { name: "iCloud Mail", label: "Open iCloud Mail", href: "https://www.icloud.com/mail" },
  "me.com": { name: "iCloud Mail", label: "Open iCloud Mail", href: "https://www.icloud.com/mail" },
  "mac.com": { name: "iCloud Mail", label: "Open iCloud Mail", href: "https://www.icloud.com/mail" },
  "proton.me": { name: "Proton Mail", label: "Open Proton Mail", href: "https://mail.proton.me/" },
  "protonmail.com": { name: "Proton Mail", label: "Open Proton Mail", href: "https://mail.proton.me/" },
  "pm.me": { name: "Proton Mail", label: "Open Proton Mail", href: "https://mail.proton.me/" },
  "zoho.com": { name: "Zoho Mail", label: "Open Zoho Mail", href: "https://mail.zoho.com/" },
  "zohomail.com": { name: "Zoho Mail", label: "Open Zoho Mail", href: "https://mail.zoho.com/" },
  "aol.com": { name: "AOL Mail", label: "Open AOL Mail", href: "https://mail.aol.com/" },
};

/**
 * Safely determines a trusted webmail inbox link from a user's email domain.
 * Returns `null` for custom, university, or hospital domains so the UI renders
 * an accessible inbox instruction instead of guessing an unverified destination.
 */
export function resolveEmailInboxProvider(email?: string | null): EmailInboxProvider | null {
  if (typeof email !== "string") return null;
  const trimmed = email.trim().toLowerCase();
  const atIndex = trimmed.lastIndexOf("@");
  if (atIndex <= 0 || atIndex === trimmed.length - 1) return null;
  const domain = trimmed.slice(atIndex + 1);
  return KNOWN_EMAIL_PROVIDERS[domain] ?? null;
}

/**
 * Derives authoritative verification status from a sanitized `/api/auth/me` user record.
 * Never interprets an absent or non-boolean verification field as verified or unverified.
 */
export function deriveVerificationStatusFromUser(
  user: AuthUserDto | null | undefined
): EmailVerificationStatus {
  if (!user) return "error";
  if (user.emailVerified === true) return "verified";
  if (user.emailVerified === false) return "unverified";
  return "error";
}

/**
 * Single authoritative gate for whether the email-verification dialog may be displayed.
 * The dialog MUST ONLY appear when the user is authenticated AND authoritatively confirmed
 * as unverified — never while loading, never on network/API errors, and never for verified users.
 */
export function shouldShowVerificationDialog(params: {
  authStatus: AuthSessionStatus;
  verificationStatus: EmailVerificationStatus;
  user: AuthUserDto | null;
}): boolean {
  return (
    params.authStatus === "authenticated" &&
    params.user !== null &&
    params.verificationStatus === "unverified" &&
    params.user.emailVerified === false
  );
}

/**
 * Builds an account fingerprint so verification state and in-flight checks
 * are strictly isolated across account switches.
 */
export function getAuthAccountKey(user: Pick<AuthUserDto, "id" | "guidId" | "email"> | null | undefined): string | null {
  if (!user) return null;
  const canonical = (user.guidId || user.id || user.email || "").trim().toLowerCase();
  return canonical || null;
}

const SENSITIVE_ERROR_PATTERN =
  /stack\s*trace|sql\s+exception|108\.61\.9\.189|explicitbackend\.com|SKEW_LINE|x-casto-|x-site-key|bearer\s+[a-z0-9._-]+|exception\s+at\s+/i;

/**
 * Produces calm, safe user-facing feedback for verification and resend failures
 * without exposing internal backend implementation details.
 */
export function sanitizeVerificationErrorMessage(
  rawMessage?: string | null,
  statusCode?: number,
  action: "status" | "resend" = "status"
): string {
  if (statusCode === 401) {
    return "Your sign-in session has expired. Please sign in again to continue.";
  }
  if (statusCode === 429) {
    return action === "resend"
      ? "You have requested verification emails too quickly. Please wait a minute before trying again."
      : "Too many verification status checks. Please wait a moment and try again.";
  }
  if (statusCode !== undefined && statusCode >= 500) {
    return action === "resend"
      ? "Our email delivery service is temporarily unavailable. Please try again in a moment."
      : "We couldn't confirm your email verification status right now. Please retry in a moment.";
  }

  const trimmed = typeof rawMessage === "string" ? rawMessage.trim() : "";
  if (trimmed && !SENSITIVE_ERROR_PATTERN.test(trimmed) && !trimmed.startsWith("<")) {
    return trimmed.slice(0, 220);
  }

  return action === "resend"
    ? "We couldn't send a new verification email right now. Please try again shortly."
    : "We couldn't confirm your email verification status right now. Please check your connection and retry.";
}

export const VERIFICATION_CHANNEL_NAME = "quiznurse:email-verification-sync";
export const VERIFICATION_SIGNAL_KEY = "quiznurse:verification-recheck-signal";

/**
 * Notifies other open QuizNurse tabs that email verification completed so they
 * re-query the authoritative backend (`/api/auth/me`).
 * Note: This is purely an event trigger — authoritative verification status is
 * NEVER persisted in localStorage or sessionStorage.
 */
export function broadcastVerificationCompleted(hint?: {
  email?: string;
  userGuidId?: string;
}): void {
  if (typeof window === "undefined") return;
  const payload = {
    type: "verification-completed",
    ts: Date.now(),
    ...(hint?.email ? { email: hint.email.trim().toLowerCase() } : {}),
    ...(hint?.userGuidId ? { userGuidId: hint.userGuidId.trim() } : {}),
  };

  try {
    if (typeof BroadcastChannel !== "undefined") {
      const channel = new BroadcastChannel(VERIFICATION_CHANNEL_NAME);
      channel.postMessage(payload);
      channel.close();
    }
  } catch {
    // BroadcastChannel unavailable in restricted environments
  }

  // Trigger cross-tab `storage` event for browsers without BroadcastChannel support,
  // immediately removing the ephemeral key so no verification flag ever persists in storage.
  try {
    window.localStorage.setItem(VERIFICATION_SIGNAL_KEY, String(payload.ts));
    window.localStorage.removeItem(VERIFICATION_SIGNAL_KEY);
  } catch {
    // Ignore storage access errors in private/restricted browsing contexts
  }
}

/**
 * Subscribes to cross-tab verification notifications and tab focus/visibility returns,
 * invoking `onRecheck` (throttled) so the active session refreshes from `/api/auth/me`.
 */
export function subscribeVerificationSync(
  onRecheck: () => void,
  options: { focusThrottleMs?: number } = {}
): () => void {
  if (typeof window === "undefined") return () => {};

  const throttleMs = options.focusThrottleMs ?? 2000;
  let lastTriggerAt = 0;

  const trigger = (bypassThrottle = false) => {
    const now = Date.now();
    if (!bypassThrottle && now - lastTriggerAt < throttleMs) return;
    lastTriggerAt = now;
    onRecheck();
  };

  let channel: BroadcastChannel | null = null;
  try {
    if (typeof BroadcastChannel !== "undefined") {
      channel = new BroadcastChannel(VERIFICATION_CHANNEL_NAME);
      channel.onmessage = (event: MessageEvent) => {
        if (event?.data?.type === "verification-completed") {
          trigger(true);
        }
      };
    }
  } catch {
    channel = null;
  }

  const handleStorage = (event: StorageEvent) => {
    if (event.key === VERIFICATION_SIGNAL_KEY && event.newValue) {
      trigger(true);
    }
  };

  const handleVisibility = () => {
    if (typeof document !== "undefined" && document.visibilityState === "visible") {
      trigger(false);
    }
  };

  const handleFocus = () => {
    trigger(false);
  };

  window.addEventListener("storage", handleStorage);
  window.addEventListener("focus", handleFocus);
  document.addEventListener("visibilitychange", handleVisibility);

  return () => {
    if (channel) {
      try {
        channel.close();
      } catch {
        // Ignore close errors
      }
    }
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener("focus", handleFocus);
    document.removeEventListener("visibilitychange", handleVisibility);
  };
}
