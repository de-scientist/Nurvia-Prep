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
import { computePerformanceSummary } from '../src/lib/analytics/performance-analytics.ts';

const ROOT = process.cwd();
const readRel = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

const VISTA_PANELS = [
  'nclex-rn',
  'nclex-pn',
  'rn-nursing',
  'lpn-nursing',
  'ati-teas',
  'hesi-a2',
];

test('O6.15.1 History & Performance: year/season filtering, retry, empty states, and race-condition guards', () => {
  const historyPage = readRel('src/app/learner/history/page.tsx');
  const perfPage = readRel('src/app/learner/performance/page.tsx');
  const attemptHook = readRel('src/hooks/useAttemptYearSeasonFilters.ts');
  const attemptFilters = readRel('src/components/analytics/AttemptYearSeasonFilters.tsx');

  // History page: passes academicYear & season, handles filterMetadata & fallback, guards stale responses, distinguishes error vs filtered-empty vs empty
  assert.ok(
    historyPage.includes('historySeqRef') &&
      historyPage.includes('academicYear: selectedYear') &&
      historyPage.includes('season: selectedSeason') &&
      historyPage.includes('applyFilterMetadata(res.filterMetadata)') &&
      historyPage.includes('ensureAvailabilityLoaded()') &&
      historyPage.includes('loadFailed') &&
      historyPage.includes('No examination attempts match the selected year or season filters.') &&
      historyPage.includes('Attempt history could not be loaded. Please try again later.') &&
      historyPage.includes('onRetry={retryAvailability}'),
    'History page must preserve backend year/season filtering, race guards, retry, and distinct error/empty states'
  );

  // Performance page: passes entitlementAware + academicYear & season, guards stale responses, distinguishes error vs filtered-empty vs empty
  assert.ok(
    perfPage.includes('perfSeqRef') &&
      perfPage.includes('entitlementAware: "true"') &&
      perfPage.includes('queryParams.set("academicYear", selectedYear)') &&
      perfPage.includes('queryParams.set("season", selectedSeason)') &&
      perfPage.includes('applyFilterMetadata(json.filterMetadata)') &&
      perfPage.includes('No attempts match the selected year or season filters.') &&
      perfPage.includes('onRetry={retryAvailability}'),
    'Performance page must preserve entitlement-aware year/season filtering, race guards, retry, and distinct empty states'
  );

  // Hook: race-condition guard + forceRefresh retry + strict availability reconciliation on handleSeasonChange
  assert.ok(
    attemptHook.includes('metadataSeqRef') &&
      attemptHook.includes('hasMetadataRef') &&
      attemptHook.includes('forceRefresh ? { forceRefresh: true } : undefined') &&
      attemptHook.includes('availability ? reconciled.season : nextSeason.trim()'),
    'useAttemptYearSeasonFilters must guard stale metadata responses, support forceRefresh, and reject invalid seasons when availability is loaded'
  );

  // UI component: error state with Retry button, dependent seasons, and Clear Filters
  assert.ok(
    attemptFilters.includes('attempt-year-season-filters-error') &&
      attemptFilters.includes('onRetry') &&
      attemptFilters.includes('resolveAvailableSeasons') &&
      attemptFilters.includes('Clear Filters'),
    'AttemptYearSeasonFilters must render error/retry, dependent seasons, and Clear Filters'
  );
});

test('O6.15.1 Performance summary: empty filtered attempts do not fabricate zero-value scores', () => {
  const summary = computePerformanceSummary([]);
  assert.equal(summary.averageScore, null);
  assert.equal(summary.passRate, null);
  assert.equal(summary.bestScore, null);
  assert.equal(summary.latestScore, null);
  assert.equal(summary.completedAttempts, 0);
  assert.deepEqual(summary.progression, []);
  assert.deepEqual(summary.byCategory, []);
});

test('O6.15.1 Six Vista overview pages: independent context, year/season scoping, and reconciliation', () => {
  for (const panel of VISTA_PANELS) {
    const rel = `src/app/dashboards/${panel}/vista/assessment/exams/distinct/overview/page.tsx`;
    const src = readRel(rel);
    assert.ok(
      src.includes(`const VISTA_STRATA_PANEL = "${panel}"`),
      `${panel} must bind its own VISTA_STRATA_PANEL context`
    );
    assert.ok(
      src.includes('activeYear === "all"') &&
        src.includes('!availableYears.some((y) => String(y) === activeYear)') &&
        src.includes('setActiveYear("all")') &&
        src.includes('!availableSeasons.includes(activeSeason)') &&
        src.includes('setActiveSeason("all")'),
      `${panel} vista overview must reconcile both invalid activeYear and incompatible activeSeason`
    );
  }
});

test('O6.15.1 Filter restoration, context change, invalid backend data, and reset scenarios', () => {
  const seasonsByYear = {
    '2025': ['Fall', 'Spring', 'Summer'],
    '2026': ['Fall', 'Spring'],
  };

  // Scenario 2: Year change from 2025 + Summer -> 2026 clears Summer
  assert.deepEqual(
    reconcileYearSeasonSelection({
      selectedYear: '2025',
      selectedSeason: 'Summer',
      academicYears: [2026, 2025],
      seasons: ['Fall', 'Spring', 'Summer'],
      seasonsByYear,
    }),
    { academicYear: '2025', season: 'Summer' }
  );
  assert.deepEqual(
    reconcileYearSeasonSelection({
      selectedYear: '2026',
      selectedSeason: 'Summer',
      academicYears: [2026, 2025],
      seasons: ['Fall', 'Spring', 'Summer'],
      seasonsByYear,
    }),
    { academicYear: '2026', season: '' }
  );

  // Scenario 3 & 5: Context change or page restoration with stale year/season
  assert.deepEqual(
    reconcileYearSeasonSelection({
      selectedYear: '2019',
      selectedSeason: 'Fall',
      academicYears: [2026, 2025],
      seasons: ['Fall', 'Spring', 'Summer'],
      seasonsByYear,
    }),
    { academicYear: '', season: 'Fall' }
  );

  // Scenario 9: Invalid backend data normalization
  assert.equal(parseValidExamYear(1899), null);
  assert.equal(parseValidExamYear(2101), null);
  assert.equal(parseValidExamYear('2026'), 2026);
  assert.deepEqual(
    resolveAvailableSeasons({
      seasons: ['Fall', 'fall', 'SPRING', 'Spring'],
    }),
    ['Fall', 'SPRING']
  );

  // Scenario 4 & 7: Filter reset & genuine empty filtered result
  const sampleAttempts = [
    { attemptId: '1', academicYear: 2026, season: 'Fall' },
    { attemptId: '2', academicYear: 2025, season: 'Summer' },
  ];
  assert.equal(filterAttemptsByYearAndSeason(sampleAttempts, '2026', 'Summer').length, 0);
  assert.equal(filterAttemptsByYearAndSeason(sampleAttempts, '', '').length, 2);

  // Availability extraction from records ignores invalid years and preserves year->season mapping
  const extracted = extractYearSeasonAvailabilityFromRecords([
    { academicYear: 2026, season: 'Fall' },
    { year: 2026, term: 'Spring' },
    { year: 'invalid', season: 'Summer' },
  ]);
  assert.deepEqual(extracted.academicYears, [2026]);
  assert.deepEqual(extracted.seasonsByYear, { '2026': ['Fall', 'Spring'] });
});

test('O6.15.1 API client cache/forceRefresh, scoped availability, and StudyLibraryView preservation', () => {
  const apiClient = readRel('src/lib/api-client.ts');
  const libraryView = readRel('src/components/study/study-library-view.tsx');

  assert.ok(
    apiClient.includes('if (params?.forceRefresh)') &&
      apiClient.includes('clearStudyLibraryCaches();') &&
      apiClient.includes('if (!curriculum.catalogLoaded)') &&
      apiClient.includes('resolveRequestedFilterConstraints(params)'),
    'api-client must clear caches on forceRefresh, fail explicitly when curriculum fails, and scope availability'
  );

  assert.ok(
    libraryView.includes('filtersRetryCount') &&
      libraryView.includes('forceRefresh: filtersRetryCount > 0') &&
      libraryView.includes('examination-year-season-filters-error') &&
      libraryView.includes('examination-year-season-filters-empty'),
    'StudyLibraryView must preserve O6.15 scoped year/season filtering, retry, and empty/error states'
  );
});
