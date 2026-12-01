"use client";

import * as React from "react";
import { Bookmark, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ResponsiveModal } from "@/components/ui/responsive-modal";
import { cn } from "@/lib/utils";

export interface NavigatorQuestionItem {
  id: string;
  orderIndex?: number;
  isAnswered: boolean;
  isFlagged: boolean;
}

interface QuestionNavigatorModalProps {
  open: boolean;
  onClose: () => void;
  questions: NavigatorQuestionItem[];
  currentIndex: number;
  onSelectIndex: (index: number) => void;
}

export function QuestionNavigatorModal({
  open,
  onClose,
  questions,
  currentIndex,
  onSelectIndex,
}: QuestionNavigatorModalProps) {
  const answeredCount = questions.filter((q) => q.isAnswered).length;
  const flaggedCount = questions.filter((q) => q.isFlagged).length;
  const unansweredCount = questions.length - answeredCount;

  return (
    <ResponsiveModal
      open={open}
      onClose={onClose}
      ariaLabelledBy="question-navigator-title"
      panelClassName="max-w-xl p-4 sm:p-6 space-y-4 max-h-[85dvh] flex flex-col overflow-hidden"
    >
      <div className="flex items-start justify-between gap-3 shrink-0">
        <div className="min-w-0">
          <h2 id="question-navigator-title" className="font-brand text-lg font-bold text-foreground">
            Examination Navigator
          </h2>
          <p className="text-xs text-foreground-secondary mt-0.5">
            {answeredCount} answered · {unansweredCount} unanswered · {flaggedCount} flagged
          </p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          onClick={onClose}
          aria-label="Close question navigator"
          className="h-11 w-11 sm:h-9 sm:w-9 shrink-0"
        >
          <X className="w-4 h-4" />
        </Button>
      </div>

      <div className="flex flex-wrap gap-3 text-[11px] text-foreground-secondary pb-2 border-b border-border shrink-0">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-brand-teal inline-block" /> Current
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded border border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 inline-block" />{" "}
          Answered
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded border border-border bg-background inline-block" />{" "}
          Unanswered
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Bookmark className="w-3 h-3 text-amber-500 fill-amber-500" /> Flagged
        </span>
      </div>

      <div className="grid grid-cols-5 sm:grid-cols-8 gap-2 overflow-y-auto py-1 pr-1 flex-1 min-h-0">
        {questions.map((q, idx) => {
          const isCurrent = idx === currentIndex;
          const statusText = [
            isCurrent ? "Current" : null,
            q.isAnswered ? "Answered" : "Unanswered",
            q.isFlagged ? "Flagged" : null,
          ]
            .filter(Boolean)
            .join(", ");

          return (
            <button
              key={q.id}
              type="button"
              onClick={() => {
                onSelectIndex(idx);
                onClose();
              }}
              aria-label={`Question ${idx + 1} (${statusText})`}
              className={cn(
                "relative min-h-[44px] sm:min-h-0 sm:h-10 rounded-lg border text-xs font-bold transition-all flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal",
                isCurrent
                  ? "bg-brand-teal text-white border-brand-teal ring-2 ring-brand-teal/30"
                  : q.isAnswered
                    ? "border-emerald-500/50 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-950/50"
                    : "border-border bg-background text-foreground-secondary hover:bg-surface-muted"
              )}
            >
              {idx + 1}
              {q.isFlagged && (
                <Bookmark
                  className="w-2.5 h-2.5 text-amber-500 fill-amber-500 absolute -top-1 -right-1"
                  aria-hidden="true"
                />
              )}
            </button>
          );
        })}
      </div>

      <div className="flex justify-end pt-2 border-t border-border shrink-0">
        <Button variant="outline" size="sm" onClick={onClose} className="min-h-[44px] sm:min-h-0 w-full sm:w-auto">
          Close
        </Button>
      </div>
    </ResponsiveModal>
  );
}
