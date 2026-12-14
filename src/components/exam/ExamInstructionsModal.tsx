"use client";

import * as React from "react";
import { HelpCircle, X } from "lucide-react";
import { ResponsiveModal } from "@/components/ui/responsive-modal";
import { Button } from "@/components/ui/button";
import { RichQuestionContent } from "@/components/exam/RichQuestionContent";

interface ExamInstructionsModalProps {
  open: boolean;
  onClose: () => void;
  instructions?: string;
}

const GUIDE_STEPS = [
  {
    number: "1",
    title: "Navigation",
    circleClass: "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300",
    body: (
      <>
        Use the <strong>Previous Item</strong> and <strong>Next</strong> buttons or open the{" "}
        <strong>Question List</strong> to jump directly to any question.
      </>
    ),
  },
  {
    number: "2",
    title: "Flag for Review",
    circleClass: "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300",
    body: (
      <>
        Click the <strong>Flag</strong> icon on the question card to mark questions you want to revisit.
      </>
    ),
  },
  {
    number: "3",
    title: "Calculator & Tools",
    circleClass: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
    body: (
      <>
        Access the built-in mini calculator anytime by clicking the <strong>Calculator</strong> button in the top
        navigation bar.
      </>
    ),
  },
  {
    number: "4",
    title: "Ending & Submitting",
    circleClass: "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300",
    body: (
      <>
        Click <strong>End</strong> in the top toolbar when you are finished. You will see an answer summary before
        confirming submission.
      </>
    ),
  },
] as const;

export function ExamInstructionsModal({
  open,
  onClose,
  instructions,
}: ExamInstructionsModalProps) {
  const trimmedInstructions = (instructions || "").trim();

  return (
    <ResponsiveModal
      open={open}
      onClose={onClose}
      ariaLabel="Exam Instructions & Help"
      panelClassName="max-w-lg p-0 overflow-hidden"
    >
      {/* Dark Header matching Reference B with QuizNurse Clinical Warmth palette */}
      <div className="flex items-center justify-between bg-[#193B42] px-5 py-3.5 text-white">
        <div className="flex items-center gap-2.5 min-w-0">
          <HelpCircle className="h-5 w-5 text-[#2DD4BF] shrink-0" aria-hidden="true" />
          <h2 className="font-brand text-sm sm:text-base font-bold tracking-tight truncate">
            Exam Instructions &amp; Help
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close exam instructions"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2DD4BF]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="p-4 sm:p-5 space-y-4 bg-surface">
        {trimmedInstructions && (
          <div
            data-testid="backend-exam-instructions"
            className="rounded-xl border border-[#0A6265]/20 bg-[#F1F6F4] dark:bg-[#193B42]/40 p-3 text-xs sm:text-sm text-foreground leading-relaxed"
          >
            <RichQuestionContent content={trimmedInstructions} />
          </div>
        )}

        <ol className="space-y-3.5">
          {GUIDE_STEPS.map((step) => (
            <li key={step.number} className="flex items-start gap-3">
              <span
                aria-hidden="true"
                className={`mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${step.circleClass}`}
              >
                {step.number}
              </span>
              <div className="min-w-0 space-y-0.5">
                <h3 className="text-sm font-bold text-foreground">{step.title}</h3>
                <p className="text-xs sm:text-sm text-foreground-secondary leading-relaxed">
                  {step.body}
                </p>
              </div>
            </li>
          ))}
        </ol>

        <Button
          type="button"
          onClick={onClose}
          className="w-full h-11 rounded-xl bg-[#0A6265] hover:bg-[#193B42] text-white font-semibold text-sm shadow-xs"
        >
          Got it, Resume Exam
        </Button>
      </div>
    </ResponsiveModal>
  );
}
