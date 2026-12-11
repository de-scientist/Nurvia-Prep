"use client";

import * as React from "react";
import { AlertTriangle, ArrowLeft, ArrowRight, Crown, ShieldAlert, X } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface CrossPathwayNoticeState {
  subscribedPathway: "RN" | "PN_LPN";
  requestedPathway: "RN" | "PN_LPN";
  planName?: string;
  trialEligible: boolean;
  freeQuestionsRemaining: number;
  freeQuestionLimit: number;
  examTitle: string;
  mode: "Exam" | "Tutor" | "Review";
  destinationHref: string;
  upgradeHref: string;
}

interface CrossPathwayNoticeModalProps {
  notice: CrossPathwayNoticeState | null;
  onClose: () => void;
  onReturnToSubscribed: (subscribedPathway: "RN" | "PN_LPN") => void;
  onContinueToRequested: (destinationHref: string) => void;
  onUpgradeSubscription: (upgradeHref: string) => void;
}

function pathwayShortLabel(pathway: "RN" | "PN_LPN"): "RN" | "LPN" {
  return pathway === "PN_LPN" ? "LPN" : "RN";
}

function pathwayFullLabel(pathway: "RN" | "PN_LPN"): string {
  return pathway === "PN_LPN"
    ? "Licensed Practical Nursing (LPN)"
    : "Registered Nursing (RN)";
}

export function CrossPathwayNoticeModal({
  notice,
  onClose,
  onReturnToSubscribed,
  onContinueToRequested,
  onUpgradeSubscription,
}: CrossPathwayNoticeModalProps) {
  React.useEffect(() => {
    if (!notice) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [notice, onClose]);

  if (!notice) return null;

  const subscribedShort = pathwayShortLabel(notice.subscribedPathway);
  const requestedShort = pathwayShortLabel(notice.requestedPathway);
  const subscribedFull = pathwayFullLabel(notice.subscribedPathway);
  const requestedFull = pathwayFullLabel(notice.requestedPathway);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4 animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cross-pathway-notice-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="relative w-full max-w-md rounded-2xl border border-border bg-surface p-5 sm:p-6 shadow-2xl space-y-4">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close notification"
          className="absolute right-3.5 top-3.5 rounded-lg p-1.5 text-foreground-muted hover:bg-surface-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-start gap-3 pr-6">
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
              notice.trialEligible
                ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                : "bg-rose-500/15 text-rose-700 dark:text-rose-300"
            }`}
          >
            {notice.trialEligible ? (
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            ) : (
              <ShieldAlert className="h-5 w-5" aria-hidden="true" />
            )}
          </div>
          <div className="space-y-1">
            <h2
              id="cross-pathway-notice-title"
              className="font-brand text-base sm:text-lg font-bold text-foreground"
            >
              {requestedShort} Pathway Not Included in Your {subscribedShort} Subscription
            </h2>
            <p className="text-xs sm:text-sm text-foreground-secondary leading-relaxed">
              Your active subscription{notice.planName ? ` (${notice.planName})` : ""} covers{" "}
              <span className="font-semibold text-foreground">{subscribedFull}</span>. You have
              selected an examination in the{" "}
              <span className="font-semibold text-foreground">{requestedFull}</span> pathway, which
              is outside your current plan.
            </p>
          </div>
        </div>

        {notice.trialEligible ? (
          <div className="rounded-xl border border-brand-teal/25 bg-brand-teal/5 dark:bg-brand-teal/10 p-3.5 text-xs sm:text-sm text-foreground-secondary space-y-1">
            <p className="font-semibold text-brand-tealDark dark:text-teal-200">
              Limited Free Access Available ({notice.freeQuestionsRemaining} of{" "}
              {notice.freeQuestionLimit} free questions remaining)
            </p>
            <p className="text-xs leading-relaxed">
              You can return to your subscribed {subscribedShort} pathway at any time, or continue
              to <span className="font-medium text-foreground">{notice.examTitle}</span> in{" "}
              {notice.mode} Mode using your limited {notice.freeQuestionLimit}-question allowance.
            </p>
          </div>
        ) : (
          <div className="rounded-xl border border-amber-400/40 bg-amber-50/70 dark:bg-amber-950/25 p-3.5 text-xs sm:text-sm text-amber-950 dark:text-amber-100 space-y-1">
            <p className="font-semibold">
              Free Question Allowance Exhausted (0 of {notice.freeQuestionLimit} remaining)
            </p>
            <p className="text-xs leading-relaxed opacity-90">
              Continued access to {requestedShort} examinations requires an active{" "}
              {requestedShort} subscription. You can return to your subscribed {subscribedShort}{" "}
              pathway or upgrade your plan.
            </p>
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onReturnToSubscribed(notice.subscribedPathway)}
            className="flex-1 h-9 text-xs font-semibold border-brand-teal/40 text-brand-tealDark dark:text-teal-200 hover:bg-brand-teal/10"
          >
            <ArrowLeft className="h-3.5 w-3.5 mr-1.5 shrink-0" />
            Return to {subscribedShort}
          </Button>

          {notice.trialEligible ? (
            <Button
              type="button"
              size="sm"
              onClick={() => onContinueToRequested(notice.destinationHref)}
              className="flex-1 h-9 text-xs font-semibold bg-brand-teal hover:bg-brand-tealDark text-white"
            >
              Continue to {requestedShort}
              <ArrowRight className="h-3.5 w-3.5 ml-1.5 shrink-0" />
            </Button>
          ) : (
            <Button
              type="button"
              size="sm"
              onClick={() => onUpgradeSubscription(notice.upgradeHref)}
              className="flex-1 h-9 text-xs font-semibold bg-brand-teal hover:bg-brand-tealDark text-white"
            >
              <Crown className="h-3.5 w-3.5 mr-1.5 shrink-0" />
              Upgrade to {requestedShort}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
