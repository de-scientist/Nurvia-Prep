"use client";

import * as React from "react";
import { ChevronLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { StudyLibrarySummaryDto } from "@/lib/api-types";
import { formatPathwayLabel } from "@/lib/study-library/curriculum-consolidation";

interface StudyLibraryHeaderProps {
  isPublic?: boolean;
  summary: StudyLibrarySummaryDto | null;
  selectedPathway?: string;
  selectedSubject?: string;
  searchSlot?: React.ReactNode;
  onBackToCatalogue?: () => void;
}

export function StudyLibraryHeader({
  isPublic = false,
  selectedPathway,
  selectedSubject,
  searchSlot,
  onBackToCatalogue,
}: StudyLibraryHeaderProps) {
  const isExamView = Boolean(selectedSubject);

  if (isExamView) {
    const pathwayDisplay =
      selectedPathway && selectedPathway !== "All"
        ? selectedPathway === "PN_LPN"
          ? "LPN"
          : selectedPathway === "PN_Exit"
            ? "LPN Exit"
            : selectedPathway === "RN_Exit"
              ? "RN Exit"
              : formatPathwayLabel(selectedPathway)
        : "All Pathways";

    return (
      <header className="flex flex-col gap-2 border-b border-border pb-2.5">
        {/* Breadcrumb navigation */}
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-foreground-muted min-w-0">
          <button
            type="button"
            onClick={onBackToCatalogue}
            className="font-medium hover:text-brand-teal hover:underline flex items-center gap-0.5 shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-brand-teal rounded-sm"
          >
            <ChevronLeft className="h-3.5 w-3.5 text-brand-teal" />
            <span>Subject Catalogue</span>
          </button>
          <span aria-hidden="true">/</span>
          <span className="font-semibold text-foreground truncate min-w-0 max-w-full sm:max-w-md">
            {selectedSubject}
          </span>
        </nav>

        {/* Desktop/Tablet Row: [Subject Title] [Back to Subject Catalogue] [Search examinations...] [RN Badge] */}
        {/* Mobile: Top row: Title + Badge; Secondary rows: Back + Search stacked cleanly */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2.5 min-w-0">
          <div className="flex items-start sm:items-center justify-between md:justify-start gap-2 min-w-0 shrink-0">
            <h1 className="font-brand text-lg sm:text-xl lg:text-2xl font-extrabold tracking-tight text-foreground break-words sm:truncate min-w-0 leading-snug">
              {selectedSubject}
            </h1>
            {selectedPathway && selectedPathway !== "All" && (
              <span className="inline-flex md:hidden shrink-0 items-center rounded-full bg-brand-teal/15 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-brand-tealDark dark:text-teal-200">
                {pathwayDisplay}
              </span>
            )}
          </div>

          {/* Center controls: Back + Search stacked on narrow phones, inline on sm+ */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full md:w-auto md:flex-1 md:max-w-xl md:mx-3 min-w-0">
            {onBackToCatalogue && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onBackToCatalogue}
                className="min-h-[40px] sm:min-h-0 sm:h-9 w-full sm:w-auto shrink-0 flex items-center justify-center rounded-lg border border-border/60 bg-surface hover:border-teal-300 hover:text-teal-600 text-xs font-medium transition-colors shadow-2xs"
              >
                <ChevronLeft className="h-3.5 w-3.5 shrink-0 text-teal-600" />
                <span className="truncate">Back to Subject Catalogue</span>
              </Button>
            )}
            {searchSlot && (
              <div className="w-full min-w-0 flex-1">
                {searchSlot}
              </div>
            )}
          </div>

          {/* Desktop Pathway Badge */}
          {selectedPathway && selectedPathway !== "All" && (
            <span className="hidden md:inline-flex shrink-0 items-center rounded-full bg-brand-teal/15 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider text-brand-tealDark dark:text-teal-200">
              {pathwayDisplay}
            </span>
          )}
        </div>
      </header>
    );
  }

  return (
    <header className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 border-b border-border pb-3">
      <div className="space-y-0.5">
        <p className="text-xs font-semibold uppercase tracking-wider text-brand-teal">
          {isPublic ? "QuizNurse Study Catalogue" : "Learner Workspace"}
        </p>
        <h1 className="font-brand text-xl sm:text-2xl font-extrabold tracking-tight text-foreground">
          Subject Library
        </h1>
        <p className="max-w-xl text-xs sm:text-sm text-foreground-secondary">
          Explore comprehensive subject sets, high-yield nursing practice, and clinical decision rationales.
        </p>
      </div>
      {searchSlot && (
        <div className="w-full md:w-72 lg:w-80 shrink-0">
          {searchSlot}
        </div>
      )}
    </header>
  );
}
