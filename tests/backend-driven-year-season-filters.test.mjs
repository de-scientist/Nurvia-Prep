import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  extractYearSeasonAvailabilityFromRecords,
  filterAttemptsByYearAndSeason,
  reconcileYearSeasonSelection,
  resolveAvailableSeasons,
  resolveAvailableYears,
} from '../src/lib/study-library/year-season-filters.ts';

const ROOT = process.cwd();
const readRel = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('Backend year availability: renders exact backend years without generating missing years (2020, 2021, 2023)', () => {
  const backendYears = [2019, 2022, 2024, 2025, 2026];
  const resolved = resolveAvailableYears(backendYears);
  assert.deepEqual(resolved, [2026, 2025, 2024, 2022, 2019]);
  assert.equal(resolved.includes(2020), false);
  assert.equal(resolved.includes(2021), false);
  assert.equal(resolved.includes(2023), false);

  // Newly returned year appears dynamically without frontend code changes
  const withNewYear = resolveAvailableYears([2019, 2022, 2024, 2025, 2026, 2027]);
  assert.equal(withNewYear.includes(2027), true);
  assert.deepEqual(withNewYear, [2027, 2026, 2025, 2024, 2022, 2019]);
});

test('Backend season availability: preserves backend ordering and supports dynamic seasons without fallback', () => {
  const seasons = resolveAvailableSeasons({ seasons: ['Fall', 'Spring', 'Summer'] });
  assert.deepEqual(seasons, ['Fall', 'Spring', 'Summer']);

  // Newly returned season appears dynamically
  const dynamicSeasons = resolveAvailableSeasons({ seasons: ['Fall', 'Spring', 'Summer', 'Winter'] });
  assert.deepEqual(dynamicSeasons, ['Fall', 'Spring', 'Summer', 'Winter']);

  // Empty / missing / failed metadata yields empty array (no fallback)
  assert.deepEqual(resolveAvailableSeasons({ seasons: [] }), []);
  assert.deepEqual(resolveAvailableSeasons({ seasons: null }), []);
  assert.deepEqual(resolveAvailableSeasons({ seasons: undefined }), []);
  assert.deepEqual(resolveAvailableYears([]), []);
  assert.deepEqual(resolveAvailableYears(null), []);
});

test('Year-season relationship: respects seasonsByYear and clears incompatible selections', () => {
  const seasonsByYear = {
    '2019': ['Fall', 'Spring'],
    '2022': ['Summer'],
    '2024': ['Fall', 'Spring', 'Summer'],
    '2025': ['Spring', 'Summer'],
    '2026': ['Fall', 'Spring'],
  };
  const globalSeasons = ['Fall', 'Spring', 'Summer'];

  assert.deepEqual(
    resolveAvailableSeasons({ seasons: globalSeasons, seasonsByYear, selectedYear: '2022' }),
    ['Summer']
  );
  assert.deepEqual(
    resolveAvailableSeasons({ seasons: globalSeasons, seasonsByYear, selectedYear: '2026' }),
    ['Fall', 'Spring']
  );
  // Year absent from seasonsByYear returns empty instead of fabricating global seasons
  assert.deepEqual(
    resolveAvailableSeasons({ seasons: globalSeasons, seasonsByYear, selectedYear: '2023' }),
    []
  );

  // Changing year clears incompatible season
  const reconciled = reconcileYearSeasonSelection({
    selectedYear: '2022',
    selectedSeason: 'Fall',
    academicYears: [2019, 2022, 2024, 2025, 2026],
    seasons: globalSeasons,
    seasonsByYear,
  });
  assert.deepEqual(reconciled, { academicYear: '2022', season: '' });

  // Invalid previously selected year is cleared
  const invalidYearReconciled = reconcileYearSeasonSelection({
    selectedYear: '2020',
    selectedSeason: 'Fall',
    academicYears: [2019, 2022, 2024, 2025, 2026],
    seasons: globalSeasons,
    seasonsByYear,
  });
  assert.deepEqual(invalidYearReconciled, { academicYear: '', season: 'Fall' });

  // When backend does not supply year-specific seasonsByYear, global seasons are preserved
  assert.deepEqual(
    resolveAvailableSeasons({ seasons: globalSeasons, selectedYear: '2022' }),
    ['Fall', 'Spring', 'Summer']
  );
});

test('extractYearSeasonAvailabilityFromRecords extracts only actual backend records without fabrication', () => {
  const records = [
    { id: 'ex-1', academicYear: 2026, season: 'Fall' },
    { id: 'ex-2', year: '2025', season: 'Spring' },
    { id: 'ex-3', academicYear: 2024, term: 'Summer' },
    { id: 'ex-4', academicYear: 2022, season: 'Fall' },
    { id: 'ex-5', academicYear: 2019, season: 'Spring' },
  ];
  const extracted = extractYearSeasonAvailabilityFromRecords(records);
  assert.deepEqual(extracted.academicYears, [2026, 2025, 2024, 2022, 2019]);
  assert.deepEqual(extracted.seasons, ['Fall', 'Spring', 'Summer']);
  assert.deepEqual(extracted.seasonsByYear, {
    '2026': ['Fall'],
    '2025': ['Spring'],
    '2024': ['Summer'],
    '2022': ['Fall'],
    '2019': ['Spring'],
  });
});

test('filterAttemptsByYearAndSeason preserves historical records, InProgress attempts, and identifiers', () => {
  const attempts = [
    { attemptId: 'att-1', examId: 'ex-1', status: 'Graded', academicYear: 2026, season: 'Fall' },
    { attemptId: 'att-2', examId: 'ex-2', status: 'InProgress', academicYear: 2025, season: 'Spring' },
    { attemptId: 'att-3', examId: 'ex-3', status: 'Submitted', academicYear: 2018, season: 'Winter' },
    { attemptId: 'att-4', examId: 'ex-4', status: 'Created', academicYear: null, season: null },
  ];

  // Clearing filters restores all records including retired years/seasons and undated attempts
  const all = filterAttemptsByYearAndSeason(attempts, '', '');
  assert.equal(all.length, 4);
  assert.deepEqual(
    all.map((a) => a.attemptId),
    ['att-1', 'att-2', 'att-3', 'att-4']
  );

  // Filtering by year preserves InProgress attempts in that year
  const year2025 = filterAttemptsByYearAndSeason(attempts, '2025', '');
  assert.deepEqual(
    year2025.map((a) => a.attemptId),
    ['att-2']
  );

  // Filtering by year + season matches case-insensitively
  const year2026Fall = filterAttemptsByYearAndSeason(attempts, '2026', 'fall');
  assert.deepEqual(
    year2026Fall.map((a) => a.attemptId),
    ['att-1']
  );
});

test('Assessment history and performance interfaces integrate backend-driven year/season filters without hardcoding', () => {
  const historyPage = readRel('src/app/learner/history/page.tsx');
  const perfPage = readRel('src/app/learner/performance/page.tsx');
  const filterComp = readRel('src/components/analytics/AttemptYearSeasonFilters.tsx');
  const filterHook = readRel('src/hooks/useAttemptYearSeasonFilters.ts');
  const historyRoute = readRel('src/app/api/attempts/history/route.ts');

  assert.ok(
    historyPage.includes('AttemptYearSeasonFilters') && historyPage.includes('useAttemptYearSeasonFilters'),
    'AttemptHistoryPage must use AttemptYearSeasonFilters and useAttemptYearSeasonFilters'
  );
  assert.ok(
    perfPage.includes('AttemptYearSeasonFilters') && perfPage.includes('useAttemptYearSeasonFilters'),
    'PerformancePage must use AttemptYearSeasonFilters and useAttemptYearSeasonFilters'
  );
  assert.ok(
    filterComp.includes('resolveAvailableYears') &&
      filterComp.includes('resolveAvailableSeasons') &&
      filterComp.includes('attempt-year-season-filters-error'),
    'AttemptYearSeasonFilters must derive options from backend helpers and render error state'
  );
  assert.ok(
    filterHook.includes('reconcileYearSeasonSelection') && filterHook.includes('getStudyLibraryFilters'),
    'useAttemptYearSeasonFilters must reconcile selections and support backend metadata retrieval'
  );
  assert.ok(
    historyRoute.includes('extractYearSeasonAvailabilityFromRecords') &&
      historyRoute.includes('filterAttemptsByYearAndSeason') &&
      historyRoute.includes('filterMetadata'),
    '/api/attempts/history must extract backend filterMetadata and filter attempts by year/season'
  );

  // Ensure no hardcoded year ranges or static season arrays exist in these files
  for (const [name, src] of [
    ['AttemptHistoryPage', historyPage],
    ['PerformancePage', perfPage],
    ['AttemptYearSeasonFilters', filterComp],
    ['useAttemptYearSeasonFilters', filterHook],
  ]) {
    assert.equal(/\b2019\b|\b2020\b|\b2021\b|\b2022\b|\b2023\b/.test(src), false, `${name} must not hardcode exam years`);
    assert.equal(/\['Fall'|"\Fall\"|'Spring'|"Spring"|'Summer'|"Summer"/.test(src), false, `${name} must not hardcode season lists`);
  }
});
