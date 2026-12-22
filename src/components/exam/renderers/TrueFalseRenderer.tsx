"use client";

import * as React from "react";
import { QuestionRendererProps } from "./types";
import { cn } from "@/lib/utils";
import { CheckCircle2, Check, X, XCircle } from "lucide-react";
import { RichQuestionContent } from "@/components/exam/RichQuestionContent";
import { ReviewRationaleBox } from "./ReviewRationaleBox";
import { resolveOptionHighlightClass } from "./highlight-styles";

export function TrueFalseRenderer({
  question,
  value,
  onChange,
  disabled = false,
  isReview = false,
  hideRationaleBox = false,
  highlightMode = false,
  highlightedOptionIds = [],
  onToggleHighlightOption,
}: QuestionRendererProps) {
  const selectedChoice = React.useMemo<string | null>(() => {
    if (!value) return null;
    try {
      if (value.startsWith("{")) {
        const parsed = JSON.parse(value);
        const raw = parsed.SelectedOptionId ?? parsed.value;
        return raw !== undefined && raw !== null ? String(raw) : null;
      }
      return value.replace(/^"(.*)"$/, "$1");
    } catch {
      return value;
    }
  }, [value]);

  const handleSelect = (choiceId: string) => {
    if (disabled) return;
    if (highlightMode && onToggleHighlightOption) {
      onToggleHighlightOption(choiceId);
      return;
    }
    onChange?.(JSON.stringify({ value: choiceId }));
  };

  const expectedMetaLower = (
    question.correctAnswerMeta?.modelAnswerHtml ||
    question.correctAnswerMeta?.expectedNumeric ||
    ""
  )
    .trim()
    .toLowerCase();

  const trueOpt =
    question.options.find((o) => o.optionText.toLowerCase().includes("true")) || {
      id: "true",
      optionIndex: 1,
      optionText: "True",
      isCorrect: expectedMetaLower === "true" ? true : expectedMetaLower === "false" ? false : undefined,
      wasSelected: undefined as boolean | undefined,
    };

  const falseOpt =
    question.options.find((o) => o.optionText.toLowerCase().includes("false")) || {
      id: "false",
      optionIndex: 2,
      optionText: "False",
      isCorrect: expectedMetaLower === "false" ? true : expectedMetaLower === "true" ? false : undefined,
      wasSelected: undefined as boolean | undefined,
    };

  const hasSelection =
    Boolean(selectedChoice && selectedChoice.trim()) ||
    [trueOpt, falseOpt].some((o) => o.wasSelected === true);

  return (
    <div className="space-y-4">
      {isReview && !hasSelection && (
        <div className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-900/60 px-3.5 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
          Your Submitted Answer: Unanswered
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        {[trueOpt, falseOpt].map((opt) => {
          const isTrue = opt.optionText.toLowerCase().includes("true");
          const normalizedSelected = selectedChoice?.toLowerCase().trim();
          const isSelected =
            selectedChoice === opt.id ||
            normalizedSelected === (isTrue ? "true" : "false") ||
            opt.wasSelected === true;

          const isHighlighted = highlightedOptionIds.includes(opt.id);
          let borderClass = "border-border bg-background hover:bg-surface-muted text-foreground";

          if (isSelected) {
            borderClass = "border-brand-teal bg-brand-teal/10 text-foreground ring-2 ring-brand-teal";
          }

          const highlightClass = !isReview ? resolveOptionHighlightClass(isHighlighted, isSelected) : null;
          if (highlightClass) {
            borderClass = highlightClass;
          }

          if (isReview) {
            if (opt.isCorrect) {
              borderClass =
                "border-emerald-500 bg-emerald-50/90 dark:bg-emerald-950/40 text-emerald-950 dark:text-emerald-100 ring-2 ring-emerald-500";
            } else if (isSelected) {
              borderClass =
                "border-rose-500/80 bg-rose-50/80 dark:bg-rose-950/30 text-rose-950 dark:text-rose-100 ring-2 ring-rose-500/60";
            }
          }

          return (
            <button
              key={opt.id}
              type="button"
              disabled={disabled}
              aria-pressed={isSelected}
              data-highlighted={isHighlighted ? "true" : "false"}
              onClick={() => handleSelect(opt.id)}
              className={cn(
                "p-4 sm:p-6 min-h-[56px] min-w-0 rounded-2xl border text-center transition-all flex flex-col items-center justify-center gap-2 font-brand font-bold text-base sm:text-lg",
                disabled && "cursor-default",
                borderClass
              )}
            >
              <div
                className={cn(
                  "w-12 h-12 rounded-full flex items-center justify-center text-xl",
                  isTrue ? "bg-emerald-500/10 text-emerald-600" : "bg-rose-500/10 text-rose-600"
                )}
              >
                {isTrue ? <Check className="w-6 h-6" /> : <X className="w-6 h-6" />}
              </div>
              <RichQuestionContent content={opt.optionText} as="span" />
              {isReview && (
                <span className="text-xs font-sans font-semibold flex items-center gap-1 mt-1">
                  {opt.isCorrect ? (
                    <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{isSelected ? "Your Answer · Correct ✓" : "Correct Answer ✓"}</span>
                    </span>
                  ) : isSelected ? (
                    <span className="inline-flex items-center gap-1 text-rose-700 dark:text-rose-300">
                      <XCircle className="w-4 h-4" />
                      <span>Your Answer · Incorrect ✕</span>
                    </span>
                  ) : null}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {isReview && !hideRationaleBox && (
        <ReviewRationaleBox question={question} value={value} />
      )}
    </div>
  );
}
