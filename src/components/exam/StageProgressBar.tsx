"use client";

import * as React from "react";
import { BookOpenCheck, Check, ClipboardCheck, Lock, Sparkles, Trophy } from "lucide-react";
import { cn } from "@/lib/utils";
import type {
  ExamExperienceStage,
  StageAvailability,
} from "@/lib/attempts/exam-experience-state";

interface StageProgressBarProps {
  currentStage: ExamExperienceStage;
  availability: Record<ExamExperienceStage, StageAvailability>;
  onSelectStage: (stage: ExamExperienceStage) => void;
  tutorQuestionNumber?: number;
  compact?: boolean;
}

const STAGES: Array<{
  key: ExamExperienceStage;
  number: string;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    key: "assessment",
    number: "1",
    label: "Assessment",
    subtitle: "Measure performance",
    icon: ClipboardCheck,
  },
  {
    key: "results",
    number: "2",
    label: "Results",
    subtitle: "Score summary",
    icon: Trophy,
  },
  {
    key: "review",
    number: "3",
    label: "Review",
    subtitle: "Understand why",
    icon: BookOpenCheck,
  },
  {
    key: "tutor",
    number: "4",
    label: "Tutor",
    subtitle: "Build mastery",
    icon: Sparkles,
  },
];

const STAGE_ORDER: Record<ExamExperienceStage, number> = {
  assessment: 0,
  results: 1,
  review: 2,
  tutor: 3,
};

export function StageProgressBar({
  currentStage,
  availability,
  onSelectStage,
  tutorQuestionNumber,
  compact = false,
}: StageProgressBarProps) {
  const currentIdx = STAGE_ORDER[currentStage] ?? 0;

  if (compact) {
    return (
      <nav
        aria-label="Examination Experience Stages"
        data-testid="desktop-stage-progress-stepper"
        className="inline-flex items-center shrink-0"
      >
        <ol className="inline-flex items-center gap-1">
          {STAGES.map((step, idx) => {
            const isCurrent = currentStage === step.key;
            const stageInfo = availability[step.key];
            const canEnter = isCurrent || stageInfo.canEnter;
            const isCompleted = !isCurrent && canEnter && idx < currentIdx;
            const displayLabel =
              step.key === "tutor" && isCurrent && tutorQuestionNumber
                ? `Tutor (Q${tutorQuestionNumber})`
                : step.label;

            return (
              <li key={step.key} className="shrink-0">
                <button
                  type="button"
                  disabled={!canEnter}
                  aria-current={isCurrent ? "step" : undefined}
                  title={canEnter ? `${step.label}: ${step.subtitle}` : stageInfo.reason}
                  onClick={() => {
                    if (canEnter && !isCurrent) onSelectStage(step.key);
                  }}
                  className={cn(
                    "inline-flex items-center gap-1 h-7 rounded-md border px-2 text-[11px] font-semibold transition-all whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal",
                    isCurrent
                      ? "border-brand-teal bg-brand-teal text-white shadow-2xs"
                      : isCompleted
                        ? "border-brand-teal/40 bg-brand-teal/10 hover:bg-brand-teal/15 text-brand-tealDark dark:text-teal-200"
                        : canEnter
                          ? "border-border bg-surface hover:bg-surface-muted text-foreground"
                          : "border-border/50 bg-surface-muted/50 text-foreground-muted cursor-not-allowed opacity-65"
                  )}
                >
                  {!canEnter ? (
                    <Lock className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                  ) : isCompleted ? (
                    <Check className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                  ) : null}
                  <span>{displayLabel}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>
    );
  }

  return (
    <nav
      aria-label="Examination Experience Stages"
      data-testid="stage-progress-stepper"
      className="mx-auto max-w-3xl w-full"
    >
      <ol className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
        {STAGES.map((step, idx) => {
          const Icon = step.icon;
          const isCurrent = currentStage === step.key;
          const stageInfo = availability[step.key];
          const canEnter = isCurrent || stageInfo.canEnter;
          const isCompleted = !isCurrent && canEnter && idx < currentIdx;
          const displayLabel =
            step.key === "tutor" && isCurrent && tutorQuestionNumber
              ? `Tutor (Q${tutorQuestionNumber})`
              : step.label;

          return (
            <li key={step.key} className="min-w-0">
              <button
                type="button"
                disabled={!canEnter}
                aria-current={isCurrent ? "step" : undefined}
                title={canEnter ? `${step.label}: ${step.subtitle}` : stageInfo.reason}
                onClick={() => {
                  if (canEnter && !isCurrent) onSelectStage(step.key);
                }}
                className={cn(
                  "w-full flex items-center gap-1.5 rounded-lg border px-2 py-1 text-left transition-all min-w-0",
                  isCurrent
                    ? "border-brand-teal bg-brand-teal/10 text-brand-teal shadow-2xs"
                    : isCompleted
                      ? "border-brand-teal/35 bg-brand-teal/5 hover:bg-brand-teal/10 text-foreground"
                      : canEnter
                        ? "border-border/80 bg-background/80 hover:bg-surface-muted text-foreground"
                        : "border-border/40 bg-surface-muted/40 text-foreground-muted cursor-not-allowed opacity-65"
                )}
              >
                <span
                  className={cn(
                    "w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-bold shrink-0",
                    isCurrent
                      ? "bg-brand-teal text-white"
                      : isCompleted
                        ? "bg-brand-teal/20 text-brand-tealDark dark:text-teal-200"
                        : canEnter
                          ? "bg-surface-muted text-foreground-secondary border border-border"
                          : "bg-surface-muted text-foreground-muted"
                  )}
                >
                  {!canEnter ? (
                    <Lock className="w-2.5 h-2.5" aria-hidden="true" />
                  ) : isCompleted ? (
                    <Check className="w-2.5 h-2.5" aria-hidden="true" />
                  ) : (
                    step.number
                  )}
                </span>
                <div className="min-w-0 flex-1 leading-tight">
                  <div className="flex items-center gap-1 text-[11px] font-bold truncate">
                    <Icon className="w-3 h-3 shrink-0 hidden sm:inline-block" aria-hidden="true" />
                    <span className="truncate">{displayLabel}</span>
                  </div>
                  <div className="hidden md:block text-[10px] text-foreground-secondary truncate">
                    {!canEnter && stageInfo.reason ? "Locked" : step.subtitle}
                  </div>
                </div>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
