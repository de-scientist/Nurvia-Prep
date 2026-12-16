"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight, RotateCcw, SearchX, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { InlineLoader } from "@/components/shared/feedback";
import {
  FILTER_RECOVERY_CTA,
  FILTER_RECOVERY_MESSAGE,
} from "@/lib/study-library/filter-recovery";

export function StudyLibraryLoadingState() {
  return (
    <div className="grid gap-3 sm:gap-3.5 grid-cols-1 sm:grid-cols-2 xl:grid-cols-3" aria-busy="true" aria-label="Loading exams">
      {Array.from({ length: 6 }).map((_, idx) => (
        <Card key={idx} className="flex h-56 sm:h-64 min-w-0 flex-col justify-between p-3 sm:p-5">
          <div className="space-y-3">
            <div className="h-5 w-28 animate-pulse rounded-full bg-surface-muted" />
            <div className="h-6 w-3/4 animate-pulse rounded bg-surface-muted" />
            <div className="h-4 w-full animate-pulse rounded bg-surface-muted" />
            <div className="h-4 w-2/3 animate-pulse rounded bg-surface-muted" />
          </div>
          <div className="space-y-2">
            <div className="h-9 w-full animate-pulse rounded-lg bg-surface-muted" />
            <div className="grid grid-cols-2 gap-1 sm:gap-1.5">
              <div className="h-[38px] sm:h-7.5 animate-pulse rounded-md bg-surface-muted" />
              <div className="h-[38px] sm:h-7.5 animate-pulse rounded-md bg-surface-muted" />
            </div>
          </div>
        </Card>
      ))}
    </div>
  );
}

export function StudyLibraryEmptyState({
  hasActiveFilters,
  onClearFilters,
  itemLabel = "exams",
}: {
  hasActiveFilters: boolean;
  onClearFilters: () => void;
  itemLabel?: string;
}) {
  return (
    <Card className="flex flex-col items-center justify-center p-6 sm:p-10 text-center">
      <SearchX className="h-10 w-10 text-foreground-muted" aria-hidden="true" />
      <h2 className="mt-3 font-brand text-base sm:text-lg font-bold text-foreground">
        No published {itemLabel} match your criteria
      </h2>
      <p className="mt-1 max-w-md text-sm text-foreground-secondary">
        {hasActiveFilters
          ? "Try adjusting your search keywords or clearing one or more academic filters."
          : `Published ${itemLabel} will appear here once released.`}
      </p>
      {hasActiveFilters && (
        <Button type="button" variant="outline" size="sm" onClick={onClearFilters} className="mt-4 min-h-[44px] sm:min-h-0">
          RESET
        </Button>
      )}
    </Card>
  );
}

export function FilterRecoveryDialog({
  open,
  onReset,
  onDismiss,
}: {
  open: boolean;
  onReset: () => void;
  onDismiss: () => void;
}) {
  const resetBtnRef = React.useRef<HTMLButtonElement>(null);

  React.useEffect(() => {
    if (!open) return;
    resetBtnRef.current?.focus();
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onDismiss();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onDismiss]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#193B42]/45 p-4 backdrop-blur-[2px]"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onDismiss();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="filter-recovery-title"
        aria-describedby="filter-recovery-description"
        data-testid="filter-recovery-dialog"
        className="relative w-full max-w-md rounded-2xl border border-[#0A6265]/25 bg-surface p-6 text-foreground shadow-2xl"
      >
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss filter recovery dialog"
          className="absolute right-3 top-3 inline-flex h-9 w-9 items-center justify-center rounded-lg text-foreground-secondary hover:bg-surface-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6265]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="flex flex-col items-center text-center space-y-3 pt-1">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#D6E9E3] text-[#0A6265] dark:bg-teal-950/60 dark:text-teal-300">
            <RotateCcw className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2
            id="filter-recovery-title"
            className="font-brand text-base sm:text-lg font-bold text-[#193B42] dark:text-foreground"
          >
            No matching exams or subjects
          </h2>
          <p
            id="filter-recovery-description"
            className="text-sm leading-relaxed text-foreground-secondary"
          >
            {FILTER_RECOVERY_MESSAGE}
          </p>
          <div className="flex w-full items-center justify-center gap-2.5 pt-2">
            <Button
              ref={resetBtnRef}
              type="button"
              onClick={onReset}
              data-testid="filter-recovery-reset-button"
              className="min-h-[44px] min-w-[140px] bg-[#0A6265] px-6 font-bold text-white hover:bg-[#193B42] focus-visible:ring-2 focus-visible:ring-[#0A6265] focus-visible:ring-offset-2"
            >
              {FILTER_RECOVERY_CTA}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function StudyLibraryResultsHeader({
  shownCount,
  totalCount,
  pageNumber,
  totalPages,
  itemLabel = "exam",
  isUpdating = false,
  filtersSlot,
}: {
  shownCount: number;
  totalCount: number;
  pageNumber: number;
  totalPages: number;
  itemLabel?: string;
  isUpdating?: boolean;
  filtersSlot?: React.ReactNode;
}) {
  const plural = totalCount === 1 ? itemLabel : `${itemLabel}s`;
  return (
    <div
      className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 text-xs text-foreground-muted"
      aria-live="polite"
    >
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2 min-w-0">
        <div className="flex items-center gap-2.5">
          <p className="text-foreground-secondary">
            Showing <span className="font-semibold text-foreground">{shownCount}</span> of{" "}
            <span className="font-semibold text-foreground">{totalCount}</span> published{" "}
            {plural}
          </p>
          {isUpdating && <InlineLoader message="Updating results…" />}
        </div>
        {filtersSlot && (
          <>
            <span className="hidden sm:inline text-border select-none" aria-hidden="true">
              |
            </span>
            {filtersSlot}
          </>
        )}
      </div>
      {totalPages > 1 && (
        <p className="shrink-0">
          Page <span className="font-semibold text-foreground">{pageNumber}</span> of {totalPages}
        </p>
      )}
    </div>
  );
}

export function StudyLibraryPagination({
  pageNumber,
  totalPages,
  onPageChange,
}: {
  pageNumber: number;
  totalPages: number;
  onPageChange: (nextPage: number) => void;
}) {
  if (totalPages <= 1) return null;

  return (
    <nav aria-label="Study library pagination" className="flex flex-wrap items-center justify-center gap-2 pt-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={pageNumber <= 1}
        onClick={() => onPageChange(pageNumber - 1)}
        className="min-h-[40px] sm:min-h-0"
      >
        <ChevronLeft className="mr-1 h-4 w-4" />
        Previous
      </Button>
      <span className="px-3 text-xs font-medium text-foreground-secondary">
        Page {pageNumber} / {totalPages}
      </span>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={pageNumber >= totalPages}
        onClick={() => onPageChange(pageNumber + 1)}
        className="min-h-[40px] sm:min-h-0"
      >
        Next
        <ChevronRight className="ml-1 h-4 w-4" />
      </Button>
    </nav>
  );
}
