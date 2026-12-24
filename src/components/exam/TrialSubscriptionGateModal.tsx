"use client";

import * as React from "react";
import Link from "next/link";
import { Lock, Sparkles, ArrowRight, ShieldCheck } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { ResponsiveModal } from "@/components/ui/responsive-modal";

interface TrialSubscriptionGateModalProps {
  open: boolean;
  pathway: string;
  examId?: string;
  mode?: "Exam" | "Tutor" | "Review";
  subject?: string;
  returnTo?: string;
  onReviewQuestions?: () => void | Promise<void>;
  isSubmittingResults?: boolean;
  onClose?: () => void;
}

export function TrialSubscriptionGateModal({
  open,
  pathway = "RN",
  examId,
  mode = "Exam",
  subject,
  returnTo,
  onReviewQuestions,
  isSubmittingResults = false,
  onClose,
}: TrialSubscriptionGateModalProps) {
  if (!open) return null;

  const rawPathway = String(pathway ?? "").trim();
  const upperPathway = rawPathway.toUpperCase().replace(/[\s-]+/g, "_");
  const isAtiTeas = upperPathway === "ATI_TEAS" || upperPathway === "TEAS";
  const isHesiA2 = upperPathway === "HESI_A2" || upperPathway === "HESIA2";
  const isLpn = upperPathway.includes("PN") || upperPathway.includes("LPN");
  const isRn = upperPathway === "RN" || upperPathway === "RN_EXIT";

  const normalizedPathway = isAtiTeas
    ? "ATI_TEAS"
    : isHesiA2
      ? "HESI_A2"
      : isLpn
        ? "LPN"
        : isRn
          ? "RN"
          : "";
  const displayPathwayLabel = isAtiTeas
    ? "ATI TEAS"
    : isHesiA2
      ? "HESI A2"
      : isLpn
        ? "LPN"
        : isRn
          ? "RN"
          : "QuizNurse";

  const subscriptionUrl = `/learner/subscription?requiredMode=${encodeURIComponent(mode)}${
    normalizedPathway ? `&pathway=${encodeURIComponent(normalizedPathway)}` : ""
  }${
    examId ? `&examId=${encodeURIComponent(examId)}` : ""
  }${subject ? `&subject=${encodeURIComponent(subject)}` : ""}${
    returnTo ? `&returnTo=${encodeURIComponent(returnTo)}` : ""
  }`;

  const handleReview = () => {
    if (onReviewQuestions) {
      onReviewQuestions();
    } else {
      onClose?.();
    }
  };

  return (
    <ResponsiveModal
      open={open}
      onClose={() => onClose?.()}
      closeOnBackdrop={Boolean(onClose)}
      ariaLabelledBy="trial-gate-title"
      panelClassName="max-w-md p-5 sm:p-7 space-y-4 text-center"
    >
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#C58B43]/15 text-[#C58B43] border border-[#C58B43]/30 shadow-xs">
        <Lock className="h-6 w-6" />
      </div>

      <div className="space-y-2">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#F5EDE2] dark:bg-[#193B42] px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#193B42] dark:text-[#D6E9E3]">
          <Sparkles className="h-3 w-3 text-[#C58B43]" />
          <span>10 Free Questions Completed</span>
        </div>
        <h2 id="trial-gate-title" className="font-brand text-xl sm:text-2xl font-bold text-foreground">
          You&apos;ve completed your 10 free questions.
        </h2>
        <p className="text-xs sm:text-sm text-foreground-secondary leading-relaxed">
          Review the questions you&apos;ve attempted or subscribe to continue your preparation with the full exam.
        </p>
      </div>

      <div className="rounded-xl border border-[#0A6265]/20 bg-[#F1F6F4] dark:bg-[#193B42]/40 p-3 text-left text-xs space-y-1">
        <div className="flex items-center gap-2 text-[#193B42] dark:text-[#F1F6F4] font-semibold">
          <ShieldCheck className="h-4 w-4 text-[#0A6265] dark:text-teal-300 shrink-0" />
          <span>Your examination progress is safely saved</span>
        </div>
        <p className="text-[11px] text-foreground-muted pl-6">
          Activating your {displayPathwayLabel} subscription allows you to continue from question 11 immediately without restarting.
        </p>
      </div>

      <div className="flex flex-col gap-2 pt-1">
        <Link
          href={subscriptionUrl}
          className={buttonVariants({
            size: "sm",
            className:
              "w-full min-h-[42px] text-xs font-bold rounded-xl bg-[#0A6265] hover:bg-[#193B42] text-white shadow-xs flex items-center justify-center gap-1.5",
          })}
        >
          <span>Subscribe Now</span>
          <ArrowRight className="h-3.5 w-3.5 shrink-0" />
        </Link>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {(onReviewQuestions || onClose) && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isSubmittingResults}
              onClick={handleReview}
              className="w-full min-h-[40px] text-xs rounded-xl font-semibold border-blue-600/35 bg-blue-500/10 text-blue-800 hover:bg-blue-500/20 dark:border-blue-400/35 dark:bg-blue-500/15 dark:text-blue-200"
            >
              {isSubmittingResults ? "Loading Results..." : "Review Results"}
            </Button>
          )}
          <Link
            href="/learner/exams"
            className={buttonVariants({
              variant: "outline",
              size: "sm",
              className: "w-full min-h-[40px] text-xs rounded-xl font-semibold flex items-center justify-center",
            })}
          >
            Return to Library
          </Link>
        </div>
      </div>
    </ResponsiveModal>
  );
}
