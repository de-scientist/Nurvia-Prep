"use client";

import * as React from "react";
import { ChevronLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { StudyLibrarySummaryDto } from "@/lib/api-types";
import { formatPathwayLabel } from "@/lib/study-library/curriculum-consolidation";

export interface StudyLibraryTrackHeader {
  badge: string;
  categoryBadge?: string;
  title: string;
  subtitle: string;
}

interface StudyLibraryHeaderProps {
  isPublic?: boolean;
  summary: StudyLibrarySummaryDto | null;
  selectedPathway?: string;
  selectedSubject?: string;
  searchSlot?: React.ReactNode;
  resultsCountSlot?: React.ReactNode;
  trackHeader?: StudyLibraryTrackHeader;
  onBackToCatalogue?: () => void;
}

export function StudyLibraryHeader({
  isPublic = false,
  selectedPathway,
  selectedSubject,
  searchSlot,
  resultsCountSlot,
  trackHeader,
  onBackToCatalogue,
}: StudyLibraryHeaderProps) {
  const isExamView = Boolean(selectedSubject);

  if (isExamView) {
    const pathwayDisplay =
      selectedPathway && selectedPathway !== "All"
        ? selectedPathway === "PN_LPN"
          ? "LPN Nursing Exams"
          : selectedPathway === "RN"
            ? "RN Nursing Exams"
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

          {/* Center controls: Back (left) + Search (right) side-by-side across mobile and desktop */}
          <div className="flex flex-row items-center gap-1.5 sm:gap-2 w-full md:w-auto md:flex-1 md:max-w-xl md:mx-3 min-w-0">
            {onBackToCatalogue && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onBackToCatalogue}
                className="h-9 shrink-0 max-w-[54%] sm:max-w-none flex items-center justify-center gap-1 rounded-lg border border-border/60 bg-surface hover:border-teal-300 hover:text-teal-600 px-2 sm:px-3 text-[11px] sm:text-xs font-medium transition-colors shadow-2xs"
              >
                <ChevronLeft className="h-3.5 w-3.5 shrink-0 text-teal-600" />
                <span className="truncate">Back to Subject Catalogue</span>
              </Button>
            )}
            {searchSlot && (
              <div className="min-w-0 flex-1">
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

  if (trackHeader) {
    return (
      <header
        data-testid="pathway-track-header"
        className="rounded-xl border border-border bg-gradient-to-r from-surface via-surface to-brand-teal/5 px-4 py-3.5 sm:px-5 sm:py-4"
      >
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-full border border-brand-teal/25 bg-brand-teal/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-brand-tealDark dark:text-teal-200">
                {trackHeader.badge}
              </span>
              {trackHeader.categoryBadge && (
                <span className="inline-flex items-center rounded-full border border-border bg-surface px-2 py-0.5 text-[10px] font-semibold text-foreground-secondary">
                  {trackHeader.categoryBadge}
                </span>
              )}
              <span className="text-[11px] font-semibold uppercase tracking-wider text-foreground-muted">
                Learner Workspace · Subject Library
              </span>
            </div>
            <h1 className="font-brand text-lg sm:text-xl lg:text-2xl font-extrabold tracking-tight text-foreground break-words">
              {trackHeader.title}
            </h1>
            <p className="max-w-2xl text-xs sm:text-sm text-foreground-secondary leading-snug">
              {trackHeader.subtitle}
            </p>
          </div>
          {searchSlot && (
            <div className="w-full lg:w-72 xl:w-80 shrink-0 space-y-1.5">
              {searchSlot}
              {resultsCountSlot && (
                <div data-testid="subject-count-below-search" className="px-0.5">
                  {resultsCountSlot}
                </div>
              )}
            </div>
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
        <div className="w-full md:w-72 lg:w-80 shrink-0 space-y-1.5">
          {searchSlot}
          {resultsCountSlot && (
            <div data-testid="subject-count-below-search" className="px-0.5">
              {resultsCountSlot}
            </div>
          )}
        </div>
      )}
    </header>
  );
}
