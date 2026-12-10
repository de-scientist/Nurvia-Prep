"use client";

import * as React from "react";
import { CheckCircle2, XCircle, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";
import type { PublicQuestionOption } from "@/lib/content/public-questions-repository";

interface PublicQuestionInteractiveProps {
  options: PublicQuestionOption[];
  rationale: string;
}

export function PublicQuestionInteractive({
  options,
  rationale,
}: PublicQuestionInteractiveProps) {
  const [selectedIndex, setSelectedIndex] = React.useState<number | null>(null);
  const hasSelected = selectedIndex !== null;

  return (
    <div className="space-y-3" data-testid="public-question-interactive">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-wider text-foreground-muted">
          Interactive Self-Check (Select an option)
        </p>
        {hasSelected && (
          <button
            type="button"
            onClick={() => setSelectedIndex(null)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-brand-teal hover:underline"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        )}
      </div>

      <div className="space-y-2.5" role="radiogroup" aria-label="Answer choices">
        {options.map((opt, idx) => {
          const isChosen = selectedIndex === idx;
          const showCorrect = hasSelected && opt.isCorrect;
          const showWrong = hasSelected && isChosen && !opt.isCorrect;

          return (
            <button
              key={opt.label}
              type="button"
              role="radio"
              aria-checked={isChosen}
              onClick={() => setSelectedIndex(idx)}
              className={cn(
                "w-full text-left rounded-xl border p-4 transition-all flex items-start gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal",
                !hasSelected &&
                  "border-border bg-surface hover:border-brand-teal/60 hover:bg-surface-muted/50",
                showCorrect &&
                  "border-emerald-500/60 bg-emerald-500/10 text-foreground",
                showWrong &&
                  "border-rose-500/60 bg-rose-500/10 text-foreground",
                hasSelected &&
                  !showCorrect &&
                  !showWrong &&
                  "border-border/60 bg-surface opacity-75"
              )}
            >
              <span
                className={cn(
                  "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold border",
                  showCorrect
                    ? "bg-emerald-600 text-white border-emerald-600"
                    : showWrong
                      ? "bg-rose-600 text-white border-rose-600"
                      : "bg-surface-muted text-foreground border-border"
                )}
              >
                {opt.label}
              </span>
              <span className="flex-1 text-sm leading-relaxed text-foreground">
                {opt.text}
              </span>
              {showCorrect && (
                <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 mt-0.5" />
              )}
              {showWrong && (
                <XCircle className="h-5 w-5 shrink-0 text-rose-600 mt-0.5" />
              )}
            </button>
          );
        })}
      </div>

      {hasSelected && (
        <div
          role="status"
          className={cn(
            "rounded-xl border p-4 text-sm leading-relaxed",
            options[selectedIndex!]?.isCorrect
              ? "border-emerald-500/40 bg-emerald-500/10 text-foreground"
              : "border-amber-500/40 bg-amber-500/10 text-foreground"
          )}
        >
          <p className="font-bold mb-1">
            {options[selectedIndex!]?.isCorrect
              ? "Correct — Clinical Rationale:"
              : "Review the Clinical Rationale:"}
          </p>
          <p className="text-foreground-secondary">{rationale}</p>
        </div>
      )}
    </div>
  );
}
