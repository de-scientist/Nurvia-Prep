"use client";

import * as React from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import type { QuestionRendererProps } from "./types";
import { cn } from "@/lib/utils";
import { RichQuestionContent } from "@/components/exam/RichQuestionContent";
import { ContentIntegrityAlert } from "./ContentIntegrityAlert";
import { ReviewRationaleBox } from "./ReviewRationaleBox";

export const HighlightTextRenderer: React.FC<QuestionRendererProps> = ({
  question,
  value,
  onChange,
  disabled = false,
  isReview = false,
  hideRationaleBox = false,
}) => {
  const selectedIds = React.useMemo<string[]>(() => {
    if (!value) return [];
    try {
      if (value.startsWith("{")) {
        const parsed = JSON.parse(value);
        const list = parsed.SelectedOptionIds ?? parsed.selectedOptionIds;
        return Array.isArray(list) ? list.map(String) : [];
      }
      if (value.startsWith("[")) {
        return (JSON.parse(value) as unknown[]).map(String);
      }
      return [];
    } catch {
      return [];
    }
  }, [value]);

  const toggle = (id: string) => {
    if (disabled || !onChange) return;
    const next = selectedIds.includes(id)
      ? selectedIds.filter((x) => x !== id)
      : [...selectedIds, id];
    onChange(JSON.stringify({ SelectedOptionIds: next }));
  };

  if (question.contentIntegrityError || question.options.length === 0) {
    return (
      <div className="space-y-4">
        <ContentIntegrityAlert
          questionId={question.id}
          questionType={question.questionType}
          message={question.contentIntegrityError}
        />
        {isReview && !hideRationaleBox && (
          <ReviewRationaleBox question={question} value={value} />
        )}
      </div>
    );
  }

  const hasAnySelection =
    selectedIds.length > 0 || question.options.some((opt) => opt.wasSelected === true);

  return (
    <div className="space-y-2.5">
      {question.highlightPassage && question.highlightPassage !== question.stem && (
        <div className="rounded-md border border-border bg-surface-muted/40 p-2.5 text-xs sm:text-sm text-foreground leading-snug">
          <RichQuestionContent content={question.highlightPassage} />
        </div>
      )}

      <p className="text-xs font-semibold uppercase tracking-wider text-foreground-secondary">
        Click to highlight the relevant clinical findings or text spans:
      </p>

      {isReview && !hasAnySelection && (
        <div className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-900/60 px-3.5 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
          Your Submitted Answer: Unanswered
        </div>
      )}

      <div className="flex flex-wrap gap-1.5 rounded-md border border-border bg-background p-2.5">
        {question.options.map((opt) => {
          const active = selectedIds.includes(opt.id) || opt.wasSelected === true;
          let cls =
            "border-yellow-300/90 bg-yellow-100/80 text-slate-900 hover:bg-yellow-200/80 dark:border-yellow-700/60 dark:bg-yellow-950/35 dark:text-yellow-100 dark:hover:bg-yellow-900/50";
          if (active) {
            cls =
              "border-yellow-600 bg-yellow-300 text-slate-950 ring-2 ring-yellow-600/70 font-semibold dark:border-yellow-400 dark:bg-yellow-700/80 dark:text-yellow-50 dark:ring-yellow-400/70";
          }
          if (isReview) {
            if (opt.isCorrect) {
              cls = "border-emerald-500 bg-emerald-100 dark:bg-emerald-950/60 text-emerald-950 dark:text-emerald-100 ring-2 ring-emerald-500";
            } else if (active && !opt.isCorrect) {
              cls = "border-rose-500 bg-rose-100 dark:bg-rose-950/60 text-rose-950 dark:text-rose-100 ring-2 ring-rose-500";
            }
          }

          return (
            <button
              key={opt.id}
              type="button"
              disabled={disabled}
              aria-pressed={active}
              onClick={() => toggle(opt.id)}
              className={cn(
                "min-h-[44px] max-w-full text-left rounded-lg border px-3 py-2 text-sm font-medium transition-colors inline-flex flex-wrap items-center gap-1.5",
                disabled && "cursor-default",
                cls
              )}
            >
              <RichQuestionContent content={opt.optionText} as="span" />
              {isReview && opt.isCorrect && (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 shrink-0">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  {active ? "Your Highlight · Correct" : "Correct Highlight"}
                </span>
              )}
              {isReview && active && !opt.isCorrect && (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700 dark:text-rose-300 shrink-0">
                  <XCircle className="w-3.5 h-3.5 text-rose-500" />
                  Your Highlight · Incorrect
                </span>
              )}
            </button>
          );
        })}
      </div>

      {isReview && !hideRationaleBox && (
        <ReviewRationaleBox question={question} value={value} includeOptionRationales />
      )}
    </div>
  );
};
