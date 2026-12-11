"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bookmark, BookmarkCheck, Copy, ExternalLink, MoreVertical, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ExamDeliveryMode, ExamLayoutPolicy, StudySetCardDto } from "@/lib/api-types";
import { isModeEnabled as sharedIsModeEnabled } from "@/lib/api-client";
import { useAuth } from "@/components/auth/auth-provider";
import { useFeedback } from "@/lib/feedback/feedback-context";
import {
  buildValidatedLearningContext,
  saveAuthReturnContext,
} from "@/lib/subscriptions/cart-store";
import { fetchSubscriptionStatus } from "@/lib/subscriptions/client-status";
import {
  CrossPathwayNoticeModal,
  type CrossPathwayNoticeState,
} from "./CrossPathwayNoticeModal";

export function isModeEnabled(
  modeAllowed: ExamDeliveryMode | string | undefined | null,
  target: "Exam" | "Review" | "Tutor"
): boolean {
  if (!modeAllowed) return false;
  const normalized = String(modeAllowed).trim().toLowerCase();
  if (normalized === "all") return true;
  if (normalized === "both") return target === "Exam" || target === "Review";
  return normalized === target.toLowerCase();
}

export function buildStudySessionHref(
  examId: string,
  mode: "Exam" | "Review" | "Tutor",
  layoutPolicy?: ExamLayoutPolicy,
  context?: { pathway?: string; subject?: string }
): string {
  const params = new URLSearchParams({ examId, mode });
  if (layoutPolicy === "AllInOneOnly") {
    params.set("layout", "AllInOne");
  } else if (layoutPolicy === "SequentialOnly") {
    params.set("layout", "Sequential");
  } else {
    params.set("layout", mode === "Review" ? "AllInOne" : "Sequential");
  }
  if (context?.pathway) {
    params.set("pathway", context.pathway);
  }
  if (context?.subject) {
    params.set("subject", context.subject);
  }
  return `/exam-session?${params.toString()}`;
}

interface StudySetCardActionsProps {
  studySet: StudySetCardDto;
}

interface StudySetOverflowMenuProps {
  studySet: StudySetCardDto;
  detailHref: string;
  isPublic?: boolean;
  onToggleSave?: (studySet: StudySetCardDto) => void;
  onNotify?: (message: string) => void;
}

export function StudySetCardActions({
  studySet,
}: StudySetCardActionsProps) {
  const router = useRouter();
  const { status, user, verificationStatus, recheckVerification } = useAuth();
  const feedback = useFeedback();
  const [checkingMode, setCheckingMode] = React.useState<"Exam" | "Review" | "Tutor" | null>(null);
  const [crossPathwayNotice, setCrossPathwayNotice] = React.useState<CrossPathwayNoticeState | null>(null);

  const canExam = isModeEnabled(studySet.modeAllowed, "Exam");
  const canReview = isModeEnabled(studySet.modeAllowed, "Review");
  const canTutor = isModeEnabled(studySet.modeAllowed, "Tutor");

  const handleLaunchMode = async (mode: "Exam" | "Review" | "Tutor", e: React.MouseEvent) => {
    e.preventDefault();
    const resolvedLayout =
      studySet.allowedLayouts === "AllInOneOnly" ? "AllInOne" : "Sequential";
    const activePathway =
      studySet.pathway ||
      (typeof window !== "undefined"
        ? new URLSearchParams(window.location.search).get("track") || "RN"
        : "RN");
    const pathwayParam = encodeURIComponent(activePathway);
    const activeSubject =
      studySet.subject ||
      (typeof window !== "undefined"
        ? new URLSearchParams(window.location.search).get("subject") || ""
        : "");
    const destination = buildStudySessionHref(studySet.id, mode, studySet.allowedLayouts, {
      pathway: activePathway,
      subject: activeSubject || undefined,
    });
    const subjectParam = activeSubject ? `&subject=${encodeURIComponent(activeSubject)}` : "";
    const subDestination = `/learner/subscription?requiredMode=${mode}&examId=${encodeURIComponent(studySet.id)}&pathway=${pathwayParam}${subjectParam}&layout=${resolvedLayout}&returnTo=${encodeURIComponent(destination)}`;

    // Preserve exact intended examination + mode return destination across auth and verification
    // so learners return directly to the selected exam without unnecessary subscription redirects.
    const persistReturnCtx = (targetReturnTo: string) => {
      saveAuthReturnContext(
        buildValidatedLearningContext({
          returnTo: targetReturnTo,
          requiredMode: mode,
          examId: studySet.id,
          pathway: activePathway,
          subject: activeSubject || undefined,
          layout: resolvedLayout,
          ownerUserId: user?.id,
          ownerEmail: user?.email,
        })
      );
    };

    if (status === "unauthenticated" || !user) {
      persistReturnCtx(destination);
      router.push(`/sign-in?returnTo=${encodeURIComponent(destination)}`);
      return;
    }

    let resolvedVerification = verificationStatus;
    if (status === "authenticated" && resolvedVerification === "loading") {
      setCheckingMode(mode);
      resolvedVerification = await recheckVerification({ force: false });
      setCheckingMode(null);
    }

    if (status === "authenticated" && resolvedVerification === "error") {
      feedback.showWarning(
        "We couldn't confirm your email verification status right now. Please try again in a moment.",
        "Verification Check Unavailable"
      );
      return;
    }

    if (status === "authenticated" && (resolvedVerification === "unverified" || user?.emailVerified === false)) {
      persistReturnCtx(destination);
      feedback.showWarning(
        "Please verify your email address before launching " + mode + " Mode.",
        "Email Verification Required"
      );
      router.push(
        `/auth/validate?reason=verification&email=${encodeURIComponent(user.email || "")}&returnTo=${encodeURIComponent(destination)}`
      );
      return;
    }

    setCheckingMode(mode);
    try {
      const data = await fetchSubscriptionStatus({
        endpoint: `/api/subscriptions/status?mode=${mode}&pathway=${pathwayParam}&examId=${encodeURIComponent(studySet.id)}`,
      });

      if (data.success && data.allowed) {
        router.push(destination);
        return;
      }

      // Free learners can always review their permitted first 10 attempted questions per eligible exam
      if (
        mode === "Review" &&
        (data.status === "None" || data.errorCode === "NO_SUBSCRIPTION" || data.crossPathwayTrialEligible)
      ) {
        router.push(destination);
        return;
      }

      // Cross-pathway subscription notice (e.g. RN subscriber selecting LPN, or LPN subscriber selecting RN)
      if (data.success && data.crossPathwayMismatch && data.subscribedPathway && data.requestedPathway) {
        persistReturnCtx(subDestination);
        setCrossPathwayNotice({
          subscribedPathway: data.subscribedPathway,
          requestedPathway: data.requestedPathway,
          planName: data.planName,
          trialEligible: Boolean(data.crossPathwayTrialEligible),
          freeQuestionsRemaining: Number(data.freeQuestionsRemaining ?? data.trial?.remaining ?? 0),
          freeQuestionLimit: Number(data.trial?.limit ?? 10),
          examTitle: studySet.title,
          mode,
          destinationHref: destination,
          upgradeHref: subDestination,
        });
        return;
      }

      persistReturnCtx(subDestination);

      if (data.status === "None" || data.errorCode === "NO_SUBSCRIPTION") {
        feedback.showInfo(
          `An active subscription is required to access ${mode} Mode. Redirecting to subscription plans…`,
          "Subscription Required"
        );
        router.push(subDestination);
      } else if (data.status === "Expired" || data.errorCode === "SUBSCRIPTION_EXPIRED") {
        feedback.showWarning(
          "Your subscription has expired. Please renew your plan to continue.",
          "Subscription Expired"
        );
        router.push(subDestination);
      } else if (data.status === "Cancelled" || data.errorCode === "SUBSCRIPTION_CANCELLED") {
        feedback.showWarning(
          "Your subscription has been cancelled. Please resubscribe to continue.",
          "Subscription Cancelled"
        );
        router.push(subDestination);
      } else if (data.errorCode === "ENTITLEMENT_LACKING") {
        feedback.showWarning(
          data.message || `Your current plan does not include access to ${mode} Mode. Please upgrade your subscription.`,
          "Plan Upgrade Required"
        );
        router.push(subDestination);
      } else {
        feedback.showError(
          data.message || "Unable to verify subscription status at this time. Please try again.",
          "Service Unavailable"
        );
      }
    } catch {
      feedback.showError("Unable to verify subscription status. Please check your connection.", "Network Error");
    } finally {
      setCheckingMode(null);
    }
  };

  return (
    <>
      <div className="grid grid-cols-3 gap-1 sm:gap-1.5 pt-2 border-t border-border/60 w-full min-w-0">
      {canExam ? (
        <Link
          href={buildStudySessionHref(studySet.id, "Exam", studySet.allowedLayouts)}
          onClick={(e) => handleLaunchMode("Exam", e)}
          className="block w-full min-w-0"
        >
          <Button
            size="sm"
            disabled={checkingMode !== null}
            className="w-full min-w-0 h-auto min-h-[38px] sm:min-h-0 sm:h-7.5 px-1 sm:px-2 py-1 text-[11px] sm:text-xs font-semibold leading-tight text-center rounded-md whitespace-normal sm:whitespace-nowrap bg-brand-teal hover:bg-brand-tealDark text-white shadow-2xs"
          >
            {checkingMode === "Exam" ? (
              <>
                <Loader2 className="mr-1 h-3 w-3 shrink-0 animate-spin" />
                Verifying…
              </>
            ) : (
              "Exam Mode"
            )}
          </Button>
        </Link>
      ) : (
        <Button
          type="button"
          size="sm"
          disabled
          title="Exam mode is not enabled for this examination."
          className="w-full min-w-0 h-auto min-h-[38px] sm:min-h-0 sm:h-7.5 px-1 sm:px-2 py-1 text-[11px] sm:text-xs font-semibold leading-tight text-center rounded-md whitespace-normal sm:whitespace-nowrap opacity-50 cursor-not-allowed"
        >
          Exam Mode
        </Button>
      )}

      {canReview ? (
        <Link
          href={buildStudySessionHref(studySet.id, "Review", studySet.allowedLayouts)}
          onClick={(e) => handleLaunchMode("Review", e)}
          className="block w-full min-w-0"
        >
          <Button
            variant="outline"
            size="sm"
            disabled={checkingMode !== null}
            className="w-full min-w-0 h-auto min-h-[38px] sm:min-h-0 sm:h-7.5 px-1 sm:px-2 py-1 text-[11px] sm:text-xs font-semibold leading-tight text-center rounded-md whitespace-normal sm:whitespace-nowrap border border-blue-600/35 bg-blue-500/10 text-blue-800 shadow-2xs transition-colors hover:bg-blue-500/20 hover:border-blue-600/60 hover:text-blue-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 dark:border-blue-400/35 dark:bg-blue-500/15 dark:text-blue-200 dark:hover:bg-blue-500/25 dark:hover:border-blue-400/60 dark:hover:text-blue-100"
          >
            {checkingMode === "Review" ? (
              <>
                <Loader2 className="mr-1 h-3 w-3 shrink-0 animate-spin" />
                Verifying…
              </>
            ) : (
              "Review"
            )}
          </Button>
        </Link>
      ) : (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled
          title="Review mode is not enabled for this examination."
          className="w-full min-w-0 h-auto min-h-[38px] sm:min-h-0 sm:h-7.5 px-1 sm:px-2 py-1 text-[11px] sm:text-xs font-semibold leading-tight text-center rounded-md whitespace-normal sm:whitespace-nowrap border border-border bg-surface-muted text-foreground-muted shadow-none disabled:opacity-60 cursor-not-allowed"
        >
          Review
        </Button>
      )}

      {canTutor ? (
        <Link
          href={buildStudySessionHref(studySet.id, "Tutor", studySet.allowedLayouts)}
          onClick={(e) => handleLaunchMode("Tutor", e)}
          className="block w-full min-w-0"
        >
          <Button
            variant="outline"
            size="sm"
            disabled={checkingMode !== null}
            className="w-full min-w-0 h-auto min-h-[38px] sm:min-h-0 sm:h-7.5 px-1 sm:px-2 py-1 text-[11px] sm:text-xs font-semibold leading-tight text-center rounded-md whitespace-normal sm:whitespace-nowrap border border-brand-teal/40 bg-brand-teal/15 text-brand-tealDark shadow-2xs transition-colors hover:bg-brand-teal/25 hover:border-brand-teal/70 hover:text-brand-tealDark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal focus-visible:ring-offset-2 dark:border-brand-teal/40 dark:bg-brand-teal/15 dark:text-teal-200 dark:hover:bg-brand-teal/25 dark:hover:border-brand-teal/70 dark:hover:text-teal-100"
          >
            {checkingMode === "Tutor" ? (
              <>
                <Loader2 className="mr-1 h-3 w-3 shrink-0 animate-spin" />
                Verifying…
              </>
            ) : (
              "Tutor Mode"
            )}
          </Button>
        </Link>
      ) : (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled
          title="Tutor mode is not enabled for this examination."
          className="w-full min-w-0 h-auto min-h-[38px] sm:min-h-0 sm:h-7.5 px-1 sm:px-2 py-1 text-[11px] sm:text-xs font-semibold leading-tight text-center rounded-md whitespace-normal sm:whitespace-nowrap border border-border bg-surface-muted text-foreground-muted shadow-none hover:bg-surface-muted hover:text-foreground-muted dark:border-border dark:bg-surface-muted dark:text-foreground-muted dark:hover:bg-surface-muted disabled:opacity-60 cursor-not-allowed"
        >
          Tutor Mode
        </Button>
      )}
      </div>

      <CrossPathwayNoticeModal
        notice={crossPathwayNotice}
        onClose={() => setCrossPathwayNotice(null)}
        onReturnToSubscribed={(subscribedPathway) => {
          setCrossPathwayNotice(null);
          router.push(`/learner/exams?track=${encodeURIComponent(subscribedPathway)}`);
        }}
        onContinueToRequested={(destinationHref) => {
          setCrossPathwayNotice(null);
          router.push(destinationHref);
        }}
        onUpgradeSubscription={(upgradeHref) => {
          setCrossPathwayNotice(null);
          router.push(upgradeHref);
        }}
      />
    </>
  );
}

export function StudySetOverflowMenu({
  studySet,
  detailHref,
  isPublic = false,
  onToggleSave,
  onNotify,
}: StudySetOverflowMenuProps) {
  const [open, setOpen] = React.useState(false);
  const menuRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const handleCopyLink = async () => {
    setOpen(false);
    try {
      const url = `${window.location.origin}${detailHref}`;
      await navigator.clipboard.writeText(url);
      onNotify?.("Exam link copied to clipboard.");
    } catch {
      onNotify?.("Unable to copy link.");
    }
  };

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`More actions for ${studySet.title}`}
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex h-9 w-9 sm:h-8 sm:w-8 items-center justify-center rounded-lg text-foreground-muted transition-colors hover:bg-surface-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal"
      >
        <MoreVertical className="h-4 w-4" />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-10 sm:top-9 z-20 w-52 max-w-[calc(100vw-2rem)] rounded-xl border border-border bg-surface p-1.5 shadow-lg"
        >
          <Link
            href={detailHref}
            role="menuitem"
            onClick={() => setOpen(false)}
            className="flex min-h-[40px] sm:min-h-0 w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-foreground hover:bg-surface-muted"
          >
            <ExternalLink className="h-3.5 w-3.5 shrink-0 text-brand-teal" />
            View details
          </Link>

          {!isPublic && onToggleSave && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onToggleSave(studySet);
              }}
              className="flex min-h-[40px] sm:min-h-0 w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-foreground hover:bg-surface-muted"
            >
              {studySet.isSaved ? (
                <>
                  <BookmarkCheck className="h-3.5 w-3.5 shrink-0 text-brand-teal" />
                  Remove from My Library
                </>
              ) : (
                <>
                  <Bookmark className="h-3.5 w-3.5 shrink-0 text-brand-teal" />
                  Save to My Library
                </>
              )}
            </button>
          )}

          <button
            type="button"
            role="menuitem"
            onClick={() => void handleCopyLink()}
            className="flex min-h-[40px] sm:min-h-0 w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-foreground hover:bg-surface-muted"
          >
            <Copy className="h-3.5 w-3.5 shrink-0 text-foreground-muted" />
            Copy study-set link
          </button>
        </div>
      )}
    </div>
  );
}
