"use client";

import * as React from "react";
import { X } from "lucide-react";
import type { YearSeasonAvailabilityDto } from "@/lib/api-types";
import {
  resolveAvailableSeasons,
  resolveAvailableYears,
} from "@/lib/study-library/year-season-filters";

export interface AttemptYearSeasonFiltersProps {
  academicYear: string;
  season: string;
  availability: YearSeasonAvailabilityDto | null;
  loading: boolean;
  error?: string | null;
  onChangeYear: (nextYear: string) => void;
  onChangeSeason: (nextSeason: string) => void;
  onRetry?: () => void;
  onClearAll?: () => void;
  idPrefix?: string;
}

/**
 * Backend-driven Year and Season filter controls for Assessment History and Performance interfaces.
 * Never fabricates year ranges or hardcoded season lists; renders only backend-supplied options.
 */
export function AttemptYearSeasonFilters({
  academicYear,
  season,
  availability,
  loading,
  error,
  onChangeYear,
  onChangeSeason,
  onRetry,
  onClearAll,
  idPrefix = "attempt",
}: AttemptYearSeasonFiltersProps) {
  const yearOptions = React.useMemo(
    () => resolveAvailableYears(availability?.academicYears).map(String),
    [availability?.academicYears]
  );

  const seasonOptions = React.useMemo(
    () =>
      resolveAvailableSeasons({
        seasons: availability?.seasons,
        seasonsByYear: availability?.seasonsByYear,
        selectedYear: academicYear,
      }),
    [availability?.seasons, availability?.seasonsByYear, academicYear]
  );

  if (!loading && error && yearOptions.length === 0 && seasonOptions.length === 0) {
    return (
      <div
        role="status"
        data-testid="attempt-year-season-filters-error"
        className="flex flex-wrap items-center gap-2 text-xs text-rose-700 dark:text-rose-300"
      >
        <span>Year and season filters are temporarily unavailable.</span>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="underline font-medium hover:text-rose-900 dark:hover:text-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal rounded"
          >
            Retry
          </button>
        )}
      </div>
    );
  }

  const yearId = `${idPrefix}-filter-year`;
  const seasonId = `${idPrefix}-filter-season`;

  return (
    <div
      data-testid="attempt-year-season-filters"
      className="flex flex-wrap items-center gap-2 min-w-0 max-w-full"
      role="group"
      aria-label="Year and Season filters"
    >
      <div className="flex items-center gap-1.5 min-w-0">
        <label
          htmlFor={yearId}
          className="text-xs font-medium text-foreground-secondary shrink-0"
        >
          Year
        </label>
        <select
          id={yearId}
          aria-label="Filter by Year"
          value={academicYear}
          disabled={loading || yearOptions.length === 0}
          onChange={(e) => onChangeYear(e.target.value)}
          className="h-9 sm:h-8 min-w-[112px] max-w-full rounded-lg border border-border bg-surface px-2.5 text-xs font-medium text-foreground disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal"
        >
          <option value="">
            {loading
              ? "Loading…"
              : yearOptions.length === 0
                ? "No years available"
                : "All Years"}
          </option>
          {yearOptions.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
        {academicYear && (
          <button
            type="button"
            onClick={() => onChangeYear("")}
            aria-label="Clear Year filter"
            title="Clear Year filter"
            className="inline-flex h-8 w-8 sm:h-7 sm:w-7 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-muted text-foreground-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <div className="flex items-center gap-1.5 min-w-0">
        <label
          htmlFor={seasonId}
          className="text-xs font-medium text-foreground-secondary shrink-0"
        >
          Season
        </label>
        <select
          id={seasonId}
          aria-label="Filter by Season"
          value={season}
          disabled={loading || seasonOptions.length === 0}
          onChange={(e) => onChangeSeason(e.target.value)}
          className="h-9 sm:h-8 min-w-[120px] max-w-full rounded-lg border border-border bg-surface px-2.5 text-xs font-medium text-foreground disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal"
        >
          <option value="">
            {loading
              ? "Loading…"
              : seasonOptions.length === 0
                ? "No seasons available"
                : "All Seasons"}
          </option>
          {seasonOptions.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        {season && (
          <button
            type="button"
            onClick={() => onChangeSeason("")}
            aria-label="Clear Season filter"
            title="Clear Season filter"
            className="inline-flex h-8 w-8 sm:h-7 sm:w-7 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-muted text-foreground-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {(academicYear || season) && onClearAll && (
        <button
          type="button"
          onClick={onClearAll}
          className="h-8 rounded-lg border border-border bg-surface px-2.5 text-xs font-medium text-foreground-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal"
        >
          Clear Filters
        </button>
      )}
    </div>
  );
}
