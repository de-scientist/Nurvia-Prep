import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import {
  buildSeekHref,
  QUIZNURSE_SEEK_THEME,
  resolveSeekDashboard,
  SEEK_EXAM_MODES,
  SEEK_LATEST_WORDS,
} from '../src/components/search/seekBrandConfig.ts';

const ROOT = process.cwd();
const readSrc = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('1. QuizNurse seekBrandConfig resolves RN and LPN/PN pathway-aware routes', () => {
  assert.equal(
    resolveSeekDashboard({ guidId: '1', name: 'Cardiology', programName: 'RN Nursing' }),
    'rn-nursing'
  );
  assert.equal(
    resolveSeekDashboard({ guidId: '2', name: 'Fundamentals', programName: 'LPN Nursing' }),
    'lpn-nursing'
  );
  assert.equal(
    resolveSeekDashboard({ guidId: '3', name: 'Pharmacology', segment: 'NCLEX_PN' }),
    'lpn-nursing'
  );
  assert.equal(
    buildSeekHref('program', { guidId: 'prog-1', name: 'HESI A2', segment: 'HESI_A2' }, 'Exam'),
    '/learner'
  );
  assert.equal(
    buildSeekHref('subject', { guidId: 'sub-1', name: 'Pharmacology', programName: 'RN Nursing' }, 'Exam'),
    '/learner/library?subject=Pharmacology'
  );
  assert.equal(
    buildSeekHref('exam', { guidId: 'ex-1', name: 'MedSurg', segment: 'LPN' }, 'Exam'),
    '/exam-session?examId=ex-1&mode=Exam'
  );
  assert.equal(
    buildSeekHref(
      'question',
      { guidId: 'q-1', examGuidId: 'ex-1', name: 'Q1', programName: 'RN Nursing' },
      'Assessment'
    ),
    '/exam-session?examId=ex-1&mode=Review&target=q-1'
  );
  assert.ok(SEEK_EXAM_MODES.includes('Assessment'));
  assert.ok(SEEK_EXAM_MODES.includes('Tutor'));
  assert.ok(SEEK_EXAM_MODES.includes('Exam'));
  assert.ok(SEEK_LATEST_WORDS.has('new exam'));
});

test('2. QuizNurse Seek theme preserves QuizNurse branding with zero PrepFord leakage', () => {
  assert.equal(QUIZNURSE_SEEK_THEME.brandName, 'QuizNurse');
  assert.ok(QUIZNURSE_SEEK_THEME.primaryButtonClass.includes('#0A6265'));
  assert.ok(QUIZNURSE_SEEK_THEME.headerBgClass.includes('#193B42'));

  const filesToCheck = [
    'src/components/search/seekBrandConfig.ts',
    'src/components/search/SeekResultCard.tsx',
    'src/components/common/modals/seek/SeekModal.tsx',
    'src/app/(web)/pages/seek/page.tsx',
  ];
  for (const file of filesToCheck) {
    const content = readSrc(file);
    assert.doesNotMatch(content, /PrepFord/i, `${file} must not contain PrepFord branding`);
  }
});

test('3. SeekModal and pages/seek share SeekResultCard and full PrepFord-parity capabilities', () => {
  const modal = readSrc('src/components/common/modals/seek/SeekModal.tsx');
  const page = readSrc('src/app/(web)/pages/seek/page.tsx');
  const card = readSrc('src/components/search/SeekResultCard.tsx');

  // Shared card & config
  assert.match(modal, /<SeekResultCard/);
  assert.match(modal, /QUIZNURSE_SEEK_THEME/);
  assert.match(page, /<SeekResultCard/);
  assert.match(page, /QUIZNURSE_SEEK_THEME/);

  // Exports & props compatibility
  assert.match(modal, /export function SeekModal/);
  assert.match(modal, /export default SeekModal/);
  assert.match(modal, /isOpenProp \?\? rawOpen/);

  // Core parity capabilities in SeekModal
  assert.match(modal, /seekService\.search/);
  assert.match(modal, /seekService\.suggest/);
  assert.match(modal, /seekService\.history/);
  assert.match(modal, /seekService\.clearHistory/);
  assert.match(modal, /AbortController/);
  assert.match(modal, /requestSeqRef/);
  assert.match(modal, /SEEK_GROUPS/);
  assert.match(modal, /Sort search results/);
  assert.match(modal, /Featured/);
  assert.match(modal, /Free Only/);
  assert.match(modal, /didYouMean/);
  assert.match(modal, /totalPages/);
  assert.match(modal, /role="alert"/);
  assert.match(modal, /No matching/);

  // ResultCard actions
  assert.match(card, /Open/);
  assert.match(card, /Share/);
  assert.match(card, /Copy/);
  assert.match(card, /Exam mode/);
  assert.match(card, /totalQuestions/);
});

test('4. /api/seek preserves authorization guards and supports seekService parameters', () => {
  const seekRoute = readSrc('src/app/api/seek/route.ts');

  assert.match(seekRoute, /getServerCastoSession/);
  assert.match(seekRoute, /validateSameOriginRequest/);
  assert.match(seekRoute, /segment === 'suggest' \|\| segment === 'history'/);
  assert.match(seekRoute, /reqScope !== 'question'/);
  assert.match(seekRoute, /getAuthorizedStudyLibraryIndex/);

  // Case-insensitive canonical mapping for seekService params
  assert.match(seekRoute, /CANONICAL_PARAM_MAP/);
  assert.match(seekRoute, /'sortBy'/);
  assert.match(seekRoute, /'isFeatured'/);
  assert.match(seekRoute, /'isFree'/);
  assert.match(seekRoute, /'record'/);
});

test('5. Existing /search page and GlobalSearchAutocomplete remain intact', () => {
  const searchPage = readSrc('src/app/search/page.tsx');
  const autocomplete = readSrc('src/components/search/GlobalSearchAutocomplete.tsx');
  assert.match(searchPage, /nurviaApi\.searchGlobal/);
  assert.match(autocomplete, /\/api\/search\/suggestions/);
});
