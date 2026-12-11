import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import {
  normalizeSearchText,
  matchesNormalizedQuery,
  scoreSeekItemMatch,
  extractSeekItems,
} from '../src/lib/search/search-normalization.ts';
import {
  resolveArrowKeyDirection,
  computeBoundedQuestionIndex,
  shouldIgnoreQuestionArrowKey,
} from '../src/lib/attempts/keyboard-navigation.ts';

const ROOT = process.cwd();
const readSrc = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('1. Authentication terminology uses Log In and Register while preserving routes', () => {
  const publicShell = readSrc('src/components/layout/public-shell.tsx');
  const webNavbar = readSrc('src/app/(web)/includes/navbar/index.tsx');
  const signInPage = readSrc('src/app/sign-in/page.tsx');
  const signUpPage = readSrc('src/app/sign-up/page.tsx');
  const homePage = readSrc('src/app/page.tsx');

  assert.match(publicShell, />[\s\n]*Log In[\s\n]*</);
  assert.match(publicShell, />[\s\n]*Register[\s\n]*</);
  assert.doesNotMatch(publicShell, />[\s\n]*Sign In[\s\n]*</);
  assert.doesNotMatch(publicShell, />[\s\n]*Sign Up[\s\n]*</);

  assert.match(webNavbar, />[\s\n]*Log In[\s\n]*</);
  assert.match(webNavbar, />[\s\n]*Register[\s\n]*</);
  assert.doesNotMatch(webNavbar, />[\s\n]*Sign In[\s\n]*</);
  assert.doesNotMatch(webNavbar, />[\s\n]*Sign Up[\s\n]*</);

  assert.match(signInPage, /Log In to Study Workspace/);
  assert.match(signUpPage, /Continue to Log In/);
  assert.match(homePage, /Register/);

  // Routes preserved
  assert.match(publicShell, /ROUTES\.signIn/);
  assert.match(publicShell, /ROUTES\.signUp/);
  assert.match(webNavbar, /\/auth\/login/);
  assert.match(webNavbar, /\/auth\/register/);
});

test('2. Mobile homepage navbar exposes Search immediately after Log In and removes duplicate drawer search', () => {
  const publicShell = readSrc('src/components/layout/public-shell.tsx');

  const logInIdx = publicShell.indexOf('ROUTES.signIn');
  const searchBtnIdx = publicShell.indexOf('aria-label="Search exams and study resources (Ctrl+K)"');
  assert.ok(logInIdx > 0 && searchBtnIdx > logInIdx, 'Search button must appear immediately after Log In');

  const searchBtnSnippet = publicShell.slice(searchBtnIdx - 120, searchBtnIdx + 260);
  assert.doesNotMatch(searchBtnSnippet, /hidden\s+sm:inline-flex/, 'Search button must be visible on mobile');
  assert.match(searchBtnSnippet, /inline-flex\s+h-9\s+w-9/);

  // No duplicate search trigger inside mobile drawer
  assert.doesNotMatch(publicShell, /Search exams, subjects &amp; guides/);
});

test('3. Navbar Log In button uses official QuizNurse logo orange (#C58B43) with accessible contrast', () => {
  const logoSvg = readSrc('public/brand/quiznurse-symbol.svg');
  assert.match(logoSvg, /#C58B43/i);

  const publicShell = readSrc('src/components/layout/public-shell.tsx');
  const webNavbar = readSrc('src/app/(web)/includes/navbar/index.tsx');

  assert.match(publicShell, /bg-\[#C58B43\].*hover:bg-\[#A67232\].*text-\[#10262B\]/s);
  assert.match(webNavbar, /bg-\[#C58B43\].*hover:bg-\[#A67232\].*text-\[#10262B\]/s);
});

test('4. Global search normalization, case-insensitive code matching, and ranking', async () => {
  assert.equal(normalizeSearchText('  D444  '), 'd444');
  assert.equal(normalizeSearchText('d444'), 'd444');
  assert.equal(normalizeSearchText('D444 '), 'd444');
  assert.equal(normalizeSearchText(' d444'), 'd444');

  const examFields = ['D444', 'Pharmacology Exam D444', 'RN Nursing', 'Pharmacology'];
  assert.equal(matchesNormalizedQuery(examFields, 'D444'), true);
  assert.equal(matchesNormalizedQuery(examFields, 'd444'), true);
  assert.equal(matchesNormalizedQuery(examFields, 'D444 '), true);
  assert.equal(matchesNormalizedQuery(examFields, ' d444'), true);
  assert.equal(matchesNormalizedQuery(examFields, 'd44'), true);
  assert.equal(matchesNormalizedQuery(examFields, 'Z999'), false);

  const exactCodeItem = { guidId: '1', name: 'Pharmacology Readiness', code: 'D444', scope: 'exam' };
  const textMatchItem = { guidId: '2', name: 'General Review mentioning d444', scope: 'exam' };
  assert.ok(
    scoreSeekItemMatch(exactCodeItem, 'd444') > scoreSeekItemMatch(textMatchItem, 'd444'),
    'Exact exam-code match must rank above weaker text match'
  );

  // Extract across exams, questions, subjects, RN & LPN
  const payload = {
    data: {
      exams: [
        { guidId: 'ex-1', name: 'Med-Surg Practice', code: 'D444', programName: 'RN Nursing', subjectName: 'Medical-Surgical' },
        { guidId: 'ex-2', name: 'LPN Fundamentals', code: 'LPN-101', programName: 'LPN Nursing', subjectName: 'Fundamentals' },
      ],
      questions: [
        { guidId: 'q-1', name: 'A nurse is caring for a client receiving furosemide...', examGuidId: 'ex-1', examTitle: 'Med-Surg Practice' },
      ],
    },
  };

  const allItems = extractSeekItems(payload, 'all', 'd444');
  assert.equal(allItems.length, 3);
  assert.equal(allItems[0].guidId, 'ex-1');

  const questionItems = extractSeekItems(payload, 'question', 'furosemide');
  assert.equal(questionItems.length, 1);
  assert.equal(questionItems[0].guidId, 'q-1');

  // Empty search normalization
  assert.equal(normalizeSearchText('   '), '');

  // Verify searchGlobalContent uses normalized matching and live authorized index
  const searchService = readSrc('src/lib/search/search-service.ts');
  assert.match(searchService, /normalizeSearchText\(query\)/);
  assert.match(searchService, /getAuthorizedStudyLibraryIndex/);
  assert.match(searchService, /matchesNormalizedQuery/);
});

test('5. SeekModal and /api/seek handle stale requests, error vs empty states, and protected question access control', () => {
  const seekModal = readSrc('src/components/common/modals/seek/SeekModal.tsx');
  const seekRoute = readSrc('src/app/api/seek/route.ts');

  assert.match(seekModal, /AbortController/);
  assert.match(seekModal, /requestSeqRef/);
  assert.match(seekModal, /No matching/);
  assert.match(seekModal, /role="alert"/);
  assert.match(seekModal, /item\.scope === 'question' && item\.examGuidId/);

  // Ensure protected question scope is never supplemented outside backend /seek
  assert.match(seekRoute, /reqScope !== 'question'/);
});

test('6. Exam Mode & Tutor Mode arrow-key navigation rules and integrity', () => {
  assert.equal(resolveArrowKeyDirection('ArrowDown'), null);
  assert.equal(resolveArrowKeyDirection('ArrowRight'), 'next');
  assert.equal(resolveArrowKeyDirection('ArrowUp'), null);
  assert.equal(resolveArrowKeyDirection('ArrowLeft'), 'prev');
  assert.equal(resolveArrowKeyDirection('Enter'), null);

  // Boundaries without wrapping
  assert.equal(computeBoundedQuestionIndex(0, 5, 'prev'), 0);
  assert.equal(computeBoundedQuestionIndex(4, 5, 'next'), 4);
  assert.equal(computeBoundedQuestionIndex(1, 5, 'next'), 2);
  assert.equal(computeBoundedQuestionIndex(2, 5, 'prev'), 1);

  // Input/textarea/search/dialog guards
  assert.equal(shouldIgnoreQuestionArrowKey({ tagName: 'INPUT' }), true);
  assert.equal(shouldIgnoreQuestionArrowKey({ tagName: 'TEXTAREA' }), true);
  assert.equal(shouldIgnoreQuestionArrowKey({ tagName: 'SELECT' }), true);
  assert.equal(shouldIgnoreQuestionArrowKey({ tagName: 'DIV', isContentEditable: true }), true);
  assert.equal(
    shouldIgnoreQuestionArrowKey({ tagName: 'DIV', getAttribute: (a) => (a === 'role' ? 'searchbox' : null) }),
    true
  );
  assert.equal(
    shouldIgnoreQuestionArrowKey({
      tagName: 'BUTTON',
      getAttribute: () => null,
      closest: (sel) => (sel.includes('data-quiznurse-calculator') ? {} : null),
    }),
    true
  );
  assert.equal(
    shouldIgnoreQuestionArrowKey({ tagName: 'BUTTON', getAttribute: () => null, closest: () => null }),
    false
  );

  // Verify exam-session wiring
  const examSession = readSrc('src/app/exam-session/page.tsx');
  assert.match(examSession, /deliveryMode !== "Exam" && deliveryMode !== "Tutor"/);
  assert.match(examSession, /window\.addEventListener\("keydown", handleQuestionArrowKey\)/);
  assert.match(examSession, /window\.removeEventListener\("keydown", handleQuestionArrowKey\)/);
  assert.match(examSession, /isQuestionNavInFlightRef/);
  assert.match(examSession, /event\.repeat/);
  assert.match(examSession, /navigateToPreviousQuestion/);
  assert.match(examSession, /navigateToNextQuestion/);
  assert.match(examSession, /aria-keyshortcuts="ArrowLeft"/);
  assert.match(examSession, /aria-keyshortcuts="ArrowRight"/);
});
