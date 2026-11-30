"use client";

import * as React from "react";
import Link from "next/link";
import { Lock, Sparkles, ArrowRight, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";

interface TrialSubscriptionGateModalProps {
  open: boolean;
  pathway: string;
  examId?: string;
  mode?: "Exam" | "Tutor" | "Review";
  subject?: string;
  returnTo?: string;
  onClose?: () => void;
}

export function TrialSubscriptionGateModal({
  open,
  pathway = "RN",
  examId,
  mode = "Exam",
  subject,
  returnTo,
  onClose,
}: TrialSubscriptionGateModalProps) {
  if (!open) return null;

  const normalizedPathway =
    pathway.toUpperCase().includes("PN") || pathway.toUpperCase().includes("LPN")
      ? "LPN"
      : "RN";

  const subscriptionUrl = `/learner/subscription?requiredMode=${encodeURIComponent(mode)}&pathway=${encodeURIComponent(normalizedPathway)}${
    examId ? `&examId=${encodeURIComponent(examId)}` : ""
  }${subject ? `&subject=${encodeURIComponent(subject)}` : ""}${
    returnTo ? `&returnTo=${encodeURIComponent(returnTo)}` : ""
  }`;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="trial-gate-title"
    >
      <div
        className="w-full max-w-md rounded-2xl border border-border/80 bg-surface p-6 sm:p-7 shadow-2xl space-y-5 text-center relative"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 shadow-xs">
          <Lock className="h-7 w-7" />
        </div>

        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 dark:bg-amber-950/60 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
            <Sparkles className="h-3 w-3" />
            <span>Free Learning Allowance Completed</span>
          </div>
          <h2 id="trial-gate-title" className="font-brand text-xl sm:text-2xl font-bold text-foreground">
            10 Free Questions Answered
          </h2>
          <p className="text-xs sm:text-sm text-foreground-secondary leading-relaxed">
            You have experienced your account-wide allowance of 10 free trial questions. Subscribe now to continue this examination and unlock unlimited access to the complete {normalizedPathway} curriculum.
          </p>
        </div>

        <div className="rounded-xl border border-border/70 bg-surface-muted/50 p-3.5 text-left text-xs space-y-1.5">
          <div className="flex items-center gap-2 text-foreground font-semibold">
            <ShieldCheck className="h-4 w-4 text-brand-teal" />
            <span>Your examination progress is safely saved</span>
          </div>
          <p className="text-[11px] text-foreground-muted pl-6">
            Activating your subscription allows you to continue answering questions immediately without restarting.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-2.5 pt-1">
          {onClose && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              className="w-full sm:w-auto text-xs h-9 rounded-xl font-semibold"
            >
              Review Completed Questions
            </Button>
          )}
          <Link href={subscriptionUrl} className="w-full flex-1 block">
            <Button
              size="sm"
              className="w-full text-xs h-9 font-bold rounded-xl bg-brand-teal hover:bg-brand-tealDark text-white shadow-xs flex items-center justify-center gap-1.5"
            >
              <span>View {normalizedPathway} Subscription Plans</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
