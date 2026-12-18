/**
 * Pure helpers for backend-driven Academic Year and Season filters.
 * Never fabricates years, future years, or hardcoded season lists.
 */

export function resolveAvailableYears(academicYears: unknown): number[] {
  if (!Array.isArray(academicYears)) return [];
  const unique = new Set<number>();
  for (const item of academicYears) {
    if (typeof item === 'number' && Number.isFinite(item)) {
      unique.add(item);
    } else if (typeof item === 'string' && /^\d{4}$/.test(item.trim())) {
      unique.add(Number(item.trim()));
    }
  }
  return Array.from(unique).sort((a, b) => b - a);
}

export function resolveAvailableSeasons(params: {
  seasons?: unknown;
  seasonsByYear?: Record<string, string[]>;
  selectedYear?: string;
}): string[] {
  const { seasons, seasonsByYear, selectedYear } = params;
  const trimmedYear = (selectedYear ?? '').trim();
  const source =
    trimmedYear && seasonsByYear && Array.isArray(seasonsByYear[trimmedYear])
      ? seasonsByYear[trimmedYear]
      : seasons;

  if (!Array.isArray(source)) return [];
  const unique = new Set<string>();
  for (const item of source) {
    if (typeof item === 'string' && item.trim()) {
      unique.add(item.trim());
    }
  }
  return Array.from(unique);
}

export function reconcileYearSeasonSelection(params: {
  selectedYear: string;
  selectedSeason: string;
  academicYears?: unknown;
  seasons?: unknown;
  seasonsByYear?: Record<string, string[]>;
}): { academicYear: string; season: string } {
  const validYears = resolveAvailableYears(params.academicYears).map(String);
  const nextYear =
    params.selectedYear && validYears.includes(params.selectedYear.trim())
      ? params.selectedYear.trim()
      : '';

  const validSeasons = resolveAvailableSeasons({
    seasons: params.seasons,
    seasonsByYear: params.seasonsByYear,
    selectedYear: nextYear,
  });

  const nextSeason =
    params.selectedSeason && validSeasons.includes(params.selectedSeason.trim())
      ? params.selectedSeason.trim()
      : '';

  return {
    academicYear: nextYear,
    season: nextSeason,
  };
}
