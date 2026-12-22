/**
 * Pure helpers for backend-driven Academic Year and Season filters.
 * Never fabricates years, future years, or hardcoded season lists.
 */

/**
 * Parses a valid 4-digit exam year (1900..2100) from a backend value without
 * fabricating or coercing out-of-range/malformed numbers.
 */
export function parseValidExamYear(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isInteger(raw) && raw >= 1900 && raw <= 2100) {
    return raw;
  }
  if (typeof raw === 'string' && /^\d{4}$/.test(raw.trim())) {
    const num = Number(raw.trim());
    if (Number.isInteger(num) && num >= 1900 && num <= 2100) {
      return num;
    }
  }
  return null;
}

export function resolveAvailableYears(academicYears: unknown): number[] {
  if (!Array.isArray(academicYears)) return [];
  const unique = new Set<number>();
  for (const item of academicYears) {
    const parsed = parseValidExamYear(item);
    if (parsed !== null) {
      unique.add(parsed);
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
  const hasYearSpecificMap =
    Boolean(seasonsByYear) &&
    typeof seasonsByYear === 'object' &&
    Object.keys(seasonsByYear as Record<string, string[]>).length > 0;

  const source =
    trimmedYear && hasYearSpecificMap
      ? Array.isArray(seasonsByYear?.[trimmedYear])
        ? seasonsByYear[trimmedYear]
        : []
      : seasons;

  if (!Array.isArray(source)) return [];
  const seenLower = new Set<string>();
  const result: string[] = [];
  for (const item of source) {
    if (typeof item === 'string') {
      const trimmed = item.trim();
      if (trimmed) {
        const lower = trimmed.toLowerCase();
        if (!seenLower.has(lower)) {
          seenLower.add(lower);
          result.push(trimmed);
        }
      }
    }
  }
  return result;
}

export function extractYearSeasonAvailabilityFromRecords(
  records: ReadonlyArray<Record<string, unknown>>
): {
  academicYears: number[];
  seasons: string[];
  seasonsByYear: Record<string, string[]>;
} {
  const yearSet = new Set<number>();
  const seasonSet = new Set<string>();
  const seasonsByYearSets = new Map<string, Set<string>>();

  for (const rec of records) {
    if (!rec || typeof rec !== 'object') continue;
    const rawYear = rec.academicYear ?? rec.year;
    const resolvedYear = parseValidExamYear(rawYear);
    if (resolvedYear !== null) {
      yearSet.add(resolvedYear);
    }

    const rawSeason = rec.season ?? rec.term;
    const resolvedSeason = typeof rawSeason === 'string' && rawSeason.trim() ? rawSeason.trim() : '';
    if (resolvedSeason) {
      seasonSet.add(resolvedSeason);
    }

    if (resolvedYear !== null && resolvedSeason) {
      const yKey = String(resolvedYear);
      if (!seasonsByYearSets.has(yKey)) {
        seasonsByYearSets.set(yKey, new Set<string>());
      }
      seasonsByYearSets.get(yKey)!.add(resolvedSeason);
    }
  }

  return {
    academicYears: Array.from(yearSet).sort((a, b) => b - a),
    seasons: Array.from(seasonSet),
    seasonsByYear: Object.fromEntries(
      Array.from(seasonsByYearSets.entries()).map(([y, set]) => [y, Array.from(set)])
    ),
  };
}

export function filterAttemptsByYearAndSeason<
  T extends { academicYear?: number | null; season?: string | null },
>(attempts: readonly T[], academicYear?: string, season?: string): T[] {
  const trimmedYear = (academicYear ?? '').trim();
  const trimmedSeason = (season ?? '').trim().toLowerCase();

  if (!trimmedYear && !trimmedSeason) {
    return [...attempts];
  }

  return attempts.filter((attempt) => {
    if (trimmedYear) {
      if (attempt.academicYear === null || attempt.academicYear === undefined) {
        return false;
      }
      if (String(attempt.academicYear) !== trimmedYear) {
        return false;
      }
    }
    if (trimmedSeason) {
      const attemptSeason =
        typeof attempt.season === 'string' ? attempt.season.trim().toLowerCase() : '';
      if (!attemptSeason || attemptSeason !== trimmedSeason) {
        return false;
      }
    }
    return true;
  });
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

  const trimmedSeason = (params.selectedSeason ?? '').trim();
  const matchedSeason = trimmedSeason
    ? validSeasons.find((s) => s.toLowerCase() === trimmedSeason.toLowerCase()) ?? ''
    : '';

  return {
    academicYear: nextYear,
    season: matchedSeason,
  };
}
