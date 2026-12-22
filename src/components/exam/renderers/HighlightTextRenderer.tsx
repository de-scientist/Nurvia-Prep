"use client";

import * as React from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import type { QuestionRendererProps } from "./types";
import { cn } from "@/lib/utils";
import { RichQuestionContent } from "@/components/exam/RichQuestionContent";
import { ContentIntegrityAlert } from "./ContentIntegrityAlert";
import { ReviewRationaleBox } from "./ReviewRationaleBox";
import { HIGHLIGHT_DARK_YELLOW_CLASS, HIGHLIGHT_LIGHT_YELLOW_CLASS } from "./highlight-styles";

type InlinePart =
  | { type: "text"; value: string }
  | { type: "highlight"; label: string; value: string; optionId: string | null };

function parseHighlightPassage(
  passage: string,
  options: QuestionRendererProps["question"]["options"]
): InlinePart[] | null {
  const regex = /\[\[\[(\d+)\]([\s\S]*?)\]\]/g;
  if (!regex.test(passage)) return null;
  regex.lastIndex = 0;

  const optionByLabel = new Map<string, string>();
  options.forEach((opt, idx) => {
    if (opt.label != null) optionByLabel.set(String(opt.label), opt.id);
    else optionByLabel.set(String(idx + 1), opt.id);
  });

  const parts: InlinePart[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(passage)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ type: "text", value: passage.slice(lastIndex, match.index) });
    }
    const label = match[1];
    parts.push({
      type: "highlight",
      label,
      value: match[2],
      optionId: optionByLabel.get(label) ?? null,
    });
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < passage.length) {
    parts.push({ type: "text", value: passage.slice(lastIndex) });
  }
  return parts;
}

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

  const rawPassage = question.highlightPassage || question.stem || "";
  const inlineParts = React.useMemo(
    () => parseHighlightPassage(rawPassage, question.options),
    [rawPassage, question.options]
  );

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
      {!inlineParts && question.highlightPassage && question.highlightPassage !== question.stem && (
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

      {inlineParts ? (
        <div className="rounded-md border border-border bg-background p-3.5 text-sm leading-relaxed text-foreground">
          {inlineParts.map((part, idx) => {
            if (part.type === "text") {
              return <RichQuestionContent key={`txt-${idx}`} content={part.value} as="span" />;
            }
            const opt = question.options.find((o) => o.id === part.optionId);
            const active = opt ? selectedIds.includes(opt.id) || opt.wasSelected === true : false;
            let cls = HIGHLIGHT_LIGHT_YELLOW_CLASS;
            if (active) cls = HIGHLIGHT_DARK_YELLOW_CLASS;
            if (isReview && opt) {
              if (opt.isCorrect) {
                cls = "border-emerald-500 bg-emerald-100 dark:bg-emerald-950/60 text-emerald-950 dark:text-emerald-100 ring-2 ring-emerald-500";
              } else if (active && !opt.isCorrect) {
                cls = "border-rose-500 bg-rose-100 dark:bg-rose-950/60 text-rose-950 dark:text-rose-100 ring-2 ring-rose-500";
              }
            }
            return (
              <button
                key={`hl-${idx}-${part.label}`}
                type="button"
                disabled={disabled || !opt}
                aria-pressed={active}
                data-highlighted="true"
                onClick={() => opt && toggle(opt.id)}
                className={cn(
                  "mx-0.5 inline rounded-md border px-1.5 py-0.5 text-left transition-colors",
                  disabled && "cursor-default",
                  cls
                )}
              >
                <RichQuestionContent content={part.value} as="span" />
              </button>
            );
          })}
        </div>
      ) : (
      <div className="flex flex-wrap gap-1.5 rounded-md border border-border bg-background p-2.5">
        {question.options.map((opt) => {
          const active = selectedIds.includes(opt.id) || opt.wasSelected === true;
          let cls = HIGHLIGHT_LIGHT_YELLOW_CLASS;
          if (active) {
            cls = HIGHLIGHT_DARK_YELLOW_CLASS;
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
      )}

      {isReview && !hideRationaleBox && (
        <ReviewRationaleBox question={question} value={value} includeOptionRationales />
      )}
    </div>
  );
};
