"use client";

import * as React from "react";
import { nurviaApi } from "@/lib/api-client";
import type { YearSeasonAvailabilityDto } from "@/lib/api-types";
import { reconcileYearSeasonSelection } from "@/lib/study-library/year-season-filters";

export function useAttemptYearSeasonFilters() {
  const [selectedYear, setSelectedYear] = React.useState<string>("");
  const [selectedSeason, setSelectedSeason] = React.useState<string>("");
  const [availability, setAvailability] = React.useState<YearSeasonAvailabilityDto | null>(null);
  const [filtersLoading, setFiltersLoading] = React.useState<boolean>(true);
  const [filtersError, setFiltersError] = React.useState<string | null>(null);

  const metadataSeqRef = React.useRef(0);
  const hasMetadataRef = React.useRef(false);

  const selectedYearRef = React.useRef(selectedYear);
  selectedYearRef.current = selectedYear;
  const selectedSeasonRef = React.useRef(selectedSeason);
  selectedSeasonRef.current = selectedSeason;

  const applyFilterMetadata = React.useCallback(
    (metadata?: YearSeasonAvailabilityDto | null) => {
      if (!metadata) return;
      hasMetadataRef.current = true;
      setAvailability(metadata);
      setFiltersError(null);
      setFiltersLoading(false);

      const curYear = selectedYearRef.current;
      const curSeason = selectedSeasonRef.current;
      const reconciled = reconcileYearSeasonSelection({
        selectedYear: curYear,
        selectedSeason: curSeason,
        academicYears: metadata.academicYears,
        seasons: metadata.seasons,
        seasonsByYear: metadata.seasonsByYear,
      });

      if (reconciled.academicYear !== curYear) {
        setSelectedYear(reconciled.academicYear);
      }
      if (reconciled.season !== curSeason) {
        setSelectedSeason(reconciled.season);
      }
    },
    []
  );

  const loadAvailability = React.useCallback(
    async (forceRefresh = false) => {
      if (!forceRefresh && hasMetadataRef.current) return;
      if (forceRefresh) {
        hasMetadataRef.current = false;
        setFiltersError(null);
      }
      const seq = ++metadataSeqRef.current;
      setFiltersLoading(true);
      try {
        const res = await nurviaApi.getStudyLibraryFilters(
          forceRefresh ? { forceRefresh: true } : undefined
        );
        if (seq !== metadataSeqRef.current || hasMetadataRef.current) return;
        if (res.success && res.data) {
          applyFilterMetadata({
            academicYears: res.data.academicYears,
            seasons: res.data.seasons,
            seasonsByYear: res.data.seasonsByYear,
          });
        } else {
          setFiltersError(res.message || "Unable to load year and season filters.");
          setFiltersLoading(false);
        }
      } catch {
        if (seq !== metadataSeqRef.current || hasMetadataRef.current) return;
        setFiltersError("Unable to load year and season filters.");
        setFiltersLoading(false);
      }
    },
    [applyFilterMetadata]
  );

  const ensureAvailabilityLoaded = React.useCallback(async () => {
    await loadAvailability(false);
  }, [loadAvailability]);

  const retryAvailability = React.useCallback(async () => {
    await loadAvailability(true);
  }, [loadAvailability]);

  const handleYearChange = React.useCallback(
    (nextYear: string) => {
      if (!nextYear) {
        const reconciled = reconcileYearSeasonSelection({
          selectedYear: "",
          selectedSeason,
          academicYears: availability?.academicYears,
          seasons: availability?.seasons,
          seasonsByYear: availability?.seasonsByYear,
        });
        setSelectedYear("");
        setSelectedSeason(reconciled.season);
        return;
      }

      const reconciled = reconcileYearSeasonSelection({
        selectedYear: nextYear,
        selectedSeason,
        academicYears: availability?.academicYears,
        seasons: availability?.seasons,
        seasonsByYear: availability?.seasonsByYear,
      });
      setSelectedYear(reconciled.academicYear);
      setSelectedSeason(reconciled.season);
    },
    [availability, selectedSeason]
  );

  const handleSeasonChange = React.useCallback(
    (nextSeason: string) => {
      if (!nextSeason) {
        setSelectedSeason("");
        return;
      }
      const reconciled = reconcileYearSeasonSelection({
        selectedYear,
        selectedSeason: nextSeason,
        academicYears: availability?.academicYears,
        seasons: availability?.seasons,
        seasonsByYear: availability?.seasonsByYear,
      });
      setSelectedSeason(availability ? reconciled.season : nextSeason.trim());
    },
    [availability, selectedYear]
  );

  const clearFilters = React.useCallback(() => {
    setSelectedYear("");
    setSelectedSeason("");
  }, []);

  return {
    selectedYear,
    selectedSeason,
    availability,
    filtersLoading,
    filtersError,
    applyFilterMetadata,
    ensureAvailabilityLoaded,
    retryAvailability,
    handleYearChange,
    handleSeasonChange,
    clearFilters,
  };
}
