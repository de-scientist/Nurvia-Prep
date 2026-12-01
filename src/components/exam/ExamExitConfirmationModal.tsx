"use client";

import * as React from "react";
import { AlertTriangle, Loader2, LogOut, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ResponsiveModal } from "@/components/ui/responsive-modal";

export interface ExamExitConfirmationModalProps {
  open: boolean;
  examTitle: string;
  mode?: "Exam" | "Review" | "Tutor";
  answeredCount?: number;
  totalQuestions?: number;
  isSaving: boolean;
  saveError: string | null;
  onCancel: () => void;
  onConfirmSaveAndExit: () => void;
}

export function ExamExitConfirmationModal({
  open,
  examTitle,
  mode = "Exam",
  answeredCount,
  totalQuestions,
  isSaving,
  saveError,
  onCancel,
  onConfirmSaveAndExit,
}: ExamExitConfirmationModalProps) {
  const modeLabel = mode === "Tutor" ? "Tutor Mode" : "Exam Mode";

  return (
    <ResponsiveModal
      open={open}
      onClose={() => {
        if (!isSaving) onCancel();
      }}
      closeOnBackdrop={!isSaving}
      ariaLabelledBy="exam-exit-modal-title"
      ariaDescribedBy="exam-exit-modal-description"
      panelClassName="max-w-md p-4 sm:p-6 space-y-4"
    >
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/25">
          <LogOut className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="min-w-0 space-y-1">
          <h2
            id="exam-exit-modal-title"
            className="font-brand text-base sm:text-lg font-bold text-foreground leading-snug"
          >
            Leave Active {modeLabel} Session?
          </h2>
          <p
            id="exam-exit-modal-description"
            className="text-xs text-foreground-secondary leading-relaxed"
          >
            You are leaving <strong className="text-foreground">{examTitle}</strong> while it is still
            in progress.
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-[#D6E9E3] dark:border-border bg-[#F1F6F4]/80 dark:bg-surface-muted/60 p-3.5 text-xs space-y-1.5">
        <div className="flex items-center gap-2 font-semibold text-[#193B42] dark:text-foreground">
          <ShieldCheck className="h-4 w-4 text-[#0A6265] dark:text-teal-400 shrink-0" aria-hidden="true" />
          <span>Your attempt will stay In Progress</span>
        </div>
        <p className="text-[11px] text-foreground-secondary leading-relaxed pl-6">
          Choosing <strong>Save &amp; Exit to Dashboard</strong> saves your latest answers so you can
          resume later. Your assessment will <strong>not</strong> be submitted or graded.
        </p>
        {typeof answeredCount === "number" && typeof totalQuestions === "number" && totalQuestions > 0 && (
          <p className="text-[11px] font-medium text-[#0A6265] dark:text-teal-300 pl-6">
            Progress: {answeredCount} of {totalQuestions} questions answered
          </p>
        )}
      </div>

      {saveError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/40 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2"
        >
          <AlertTriangle className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-0.5 min-w-0">
            <p className="font-semibold">Unable to save your progress</p>
            <p className="leading-relaxed">{saveError}</p>
          </div>
        </div>
      )}

      <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-1">
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={isSaving}
          className="min-h-[44px] sm:min-h-0 sm:h-10 text-xs font-semibold"
        >
          Cancel — Stay in Exam
        </Button>
        <Button
          type="button"
          variant="primary"
          onClick={onConfirmSaveAndExit}
          disabled={isSaving}
          data-testid="confirm-save-and-exit"
          className="min-h-[44px] sm:min-h-0 sm:h-10 text-xs font-semibold bg-[#0A6265] hover:bg-[#084F52] text-white"
        >
          {isSaving ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin mr-1.5" aria-hidden="true" />
              Saving Progress...
            </>
          ) : saveError ? (
            "Retry Save & Exit"
          ) : (
            "Save & Exit to Dashboard"
          )}
        </Button>
      </div>
    </ResponsiveModal>
  );
}
