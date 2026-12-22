import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  extractYearSeasonAvailabilityFromRecords,
  filterAttemptsByYearAndSeason,
  parseValidExamYear,
  reconcileYearSeasonSelection,
  resolveAvailableSeasons,
  resolveAvailableYears,
} from '../src/lib/study-library/year-season-filters.ts';

const ROOT = process.cwd();
const readRel = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('O6.15 Backend year data: dynamic years, removal, duplicates, malformed, and empty responses', () => {
  // Multiple backend years sorted descending
  assert.deepEqual(resolveAvailableYears([2019, 2022, 2024, 2025, 2026]), [2026, 2025, 2024, 2022, 2019]);

  // Backend introduces a previously unknown year (2027) without frontend changes
  assert.deepEqual(resolveAvailableYears([2019, 2022, 2024, 2025, 2026, 2027]), [2027, 2026, 2025, 2024, 2022, 2019]);

  // Backend removes an old year (2019) -> not retained from any static fallback
  assert.deepEqual(resolveAvailableYears([2024, 2025, 2026]), [2026, 2025, 2024]);

  // Duplicate numeric & string years deduplicated
  assert.deepEqual(resolveAvailableYears([2025, '2025', 2024, ' 2024 ']), [2025, 2024]);

  // Malformed, out-of-range, fractional, and non-numeric values safely ignored
  assert.deepEqual(resolveAvailableYears([0, -1, 1899, 2101, 2025.5, 'abc', '', null, undefined, NaN]), []);
  assert.equal(parseValidExamYear(0), null);
  assert.equal(parseValidExamYear(2027), 2027);
  assert.equal(parseValidExamYear('2028'), 2028);

  // Empty / missing responses do not invent years
  assert.deepEqual(resolveAvailableYears([]), []);
  assert.deepEqual(resolveAvailableYears(null), []);
  assert.deepEqual(resolveAvailableYears(undefined), []);
});

test('O6.15 Backend season data: dynamic seasons, deduplication, malformed values, and year-specific seasonsByYear', () => {
  assert.deepEqual(resolveAvailableSeasons({ seasons: ['Fall', 'Spring', 'Summer'] }), ['Fall', 'Spring', 'Summer']);

  // Backend introduces a new season without frontend changes
  assert.deepEqual(
    resolveAvailableSeasons({ seasons: ['Fall', 'Spring', 'Summer', 'Winter'] }),
    ['Fall', 'Spring', 'Summer', 'Winter']
  );

  // Case-insensitive deduplication preserving first-seen backend casing & whitespace trimming
  assert.deepEqual(
    resolveAvailableSeasons({ seasons: [' Fall ', 'fall', 'Spring', 'SPRING', '', '   ', null, 123] }),
    ['Fall', 'Spring']
  );

  // Year-specific seasonsByYear respected
  const seasonsByYear = {
    '2025': ['Spring', 'Summer'],
    '2026': ['Fall'],
    '2027': ['Winter'],
  };
  assert.deepEqual(
    resolveAvailableSeasons({ seasons: ['Fall', 'Spring', 'Summer', 'Winter'], seasonsByYear, selectedYear: '2026' }),
    ['Fall']
  );
  assert.deepEqual(
    resolveAvailableSeasons({ seasons: ['Fall', 'Spring', 'Summer', 'Winter'], seasonsByYear, selectedYear: '2027' }),
    ['Winter']
  );

  // Empty / malformed responses yield []
  assert.deepEqual(resolveAvailableSeasons({ seasons: [] }), []);
  assert.deepEqual(resolveAvailableSeasons({ seasons: [null, '', '  '] }), []);
});

test('O6.15 Combined filtering & reconciliation: case-insensitive normalization and clearing incompatible selections', () => {
  const seasonsByYear = {
    '2025': ['Spring', 'Summer'],
    '2026': ['Fall', 'Spring'],
  };

  // URL param ?season=fall reconciles to backend casing 'Fall'
  const normalized = reconcileYearSeasonSelection({
    selectedYear: '2026',
    selectedSeason: 'fall',
    academicYears: [2025, 2026],
    seasons: ['Fall', 'Spring', 'Summer'],
    seasonsByYear,
  });
  assert.deepEqual(normalized, { academicYear: '2026', season: 'Fall' });

  // Switching to 2025 clears 'Fall' because 2025 only has Spring and Summer
  const cleared = reconcileYearSeasonSelection({
    selectedYear: '2025',
    selectedSeason: 'Fall',
    academicYears: [2025, 2026],
    seasons: ['Fall', 'Spring', 'Summer'],
    seasonsByYear,
  });
  assert.deepEqual(cleared, { academicYear: '2025', season: '' });

  // Combined attempt filtering: year only, season only, year + season, reset
  const attempts = [
    { attemptId: 'a1', academicYear: 2026, season: 'Fall' },
    { attemptId: 'a2', academicYear: 2026, season: 'Spring' },
    { attemptId: 'a3', academicYear: 2025, season: 'Spring' },
  ];
  assert.deepEqual(filterAttemptsByYearAndSeason(attempts, '2026', '').map((a) => a.attemptId), ['a1', 'a2']);
  assert.deepEqual(filterAttemptsByYearAndSeason(attempts, '', 'spring').map((a) => a.attemptId), ['a2', 'a3']);
  assert.deepEqual(filterAttemptsByYearAndSeason(attempts, '2026', 'Spring').map((a) => a.attemptId), ['a2']);
  assert.deepEqual(filterAttemptsByYearAndSeason(attempts, '', '').map((a) => a.attemptId), ['a1', 'a2', 'a3']);

  // Malformed year in records is safely ignored by extractYearSeasonAvailabilityFromRecords
  const extracted = extractYearSeasonAvailabilityFromRecords([
    { academicYear: 0, season: 'Fall' },
    { year: 2027, term: 'Winter' },
  ]);
  assert.deepEqual(extracted.academicYears, [2027]);
  assert.deepEqual(extracted.seasons, ['Fall', 'Winter']);
  assert.deepEqual(extracted.seasonsByYear, { '2027': ['Winter'] });
});

test('O6.15 UI & API client integration: error/empty/retry states, scoped filters, and vista year-season consistency', () => {
  const apiClient = readRel('src/lib/api-client.ts');
  const libraryView = readRel('src/components/study/study-library-view.tsx');
  const attemptFilters = readRel('src/components/analytics/AttemptYearSeasonFilters.tsx');
  const attemptHook = readRel('src/hooks/useAttemptYearSeasonFilters.ts');

  assert.ok(
    apiClient.includes('if (!curriculum.catalogLoaded)') &&
      apiClient.includes('forceRefresh') &&
      apiClient.includes('parseValidExamYear'),
    'api-client getStudyLibraryFilters must fail explicitly when curriculum fails, support forceRefresh, and validate years'
  );

  assert.ok(
    libraryView.includes('examination-year-season-filters-error') &&
      libraryView.includes('examination-year-season-filters-empty') &&
      libraryView.includes('filtersRetryCount'),
    'StudyLibraryView must expose error, empty, and retry states for year/season filters'
  );

  assert.ok(
    attemptFilters.includes('onRetry') && attemptHook.includes('retryAvailability'),
    'AttemptYearSeasonFilters and useAttemptYearSeasonFilters must support retrying failed filter loads'
  );

  for (const panel of ['nclex-rn', 'nclex-pn', 'rn-nursing', 'lpn-nursing', 'ati-teas', 'hesi-a2']) {
    const vistaOverview = readRel(`src/app/dashboards/${panel}/vista/assessment/exams/distinct/overview/page.tsx`);
    assert.ok(
      vistaOverview.includes('activeYear === "all"') && vistaOverview.includes('!availableSeasons.includes(activeSeason)'),
      `${panel} vista overview must scope availableSeasons by activeYear and clear incompatible activeSeason`
    );
  }
});
