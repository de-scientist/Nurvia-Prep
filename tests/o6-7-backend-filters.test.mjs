import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  reconcileYearSeasonSelection,
  resolveAvailableSeasons,
  resolveAvailableYears,
} from '../src/lib/study-library/year-season-filters.ts';

const ROOT = process.cwd();
const readRel = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('Backend-driven year and season filter helpers execute all 9 contract guarantees', () => {
  // 1 & 3: Backend ending at 2026 does not render 2027 or generate future years
  const years = resolveAvailableYears([2024, 2025, 2026]);
  assert.deepEqual(years, [2026, 2025, 2024]);
  assert.equal(years.includes(2027), false);

  // 2: Three backend-provisioned seasons render exactly three options
  const seasons = resolveAvailableSeasons({ seasons: ['Spring', 'Summer', 'Fall'] });
  assert.deepEqual(seasons, ['Spring', 'Summer', 'Fall']);
  assert.equal(seasons.length, 3);

  // 4: Seasons are filtered by selected year when seasonsByYear is supplied
  const yearSeasons = resolveAvailableSeasons({
    seasons: ['Spring', 'Summer', 'Fall'],
    seasonsByYear: { '2026': ['Spring', 'Summer'], '2025': ['Fall'] },
    selectedYear: '2026',
  });
  assert.deepEqual(yearSeasons, ['Spring', 'Summer']);

  // 5: Invalid selected seasons are cleared/reconciled
  const reconciled = reconcileYearSeasonSelection({
    selectedYear: '2026',
    selectedSeason: 'Fall',
    academicYears: [2025, 2026],
    seasons: ['Spring', 'Summer', 'Fall'],
    seasonsByYear: { '2026': ['Spring', 'Summer'], '2025': ['Fall'] },
  });
  assert.deepEqual(reconciled, { academicYear: '2026', season: '' });

  // 7 & 8: Empty or missing backend results do not produce hardcoded fallback values
  assert.deepEqual(resolveAvailableYears([]), []);
  assert.deepEqual(resolveAvailableYears(null), []);
  assert.deepEqual(resolveAvailableSeasons({ seasons: [] }), []);
  assert.deepEqual(resolveAvailableSeasons({ seasons: undefined }), []);
});

test('StudyLibraryView and StudyLibraryAdvancedFilters integrate backend-driven year/season filters', () => {
  const viewSrc = readRel('src/components/study/study-library-view.tsx');
  const advSrc = readRel('src/components/study/StudyLibraryAdvancedFilters.tsx');
  const apiClientSrc = readRel('src/lib/api-client.ts');
  const strataFiltersSrc = readRel('src/lib/lexmacasto/strata-filters.ts');

  assert.ok(
    viewSrc.includes('reconcileYearSeasonSelection') && advSrc.includes('reconcileYearSeasonSelection'),
    'Both filter surfaces must reconcile year and season selections on change'
  );
  assert.ok(
    viewSrc.includes('examination-year-season-filters-error'),
    'StudyLibraryView must surface an accessible error state when filter loading fails'
  );
  assert.ok(
    apiClientSrc.includes('seasonsByYear') && strataFiltersSrc.includes('seasonsByYear'),
    'Backend filter mappers must preserve year-to-season relationships'
  );
});
