import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';
import { registerHooks } from 'node:module';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('@/')) {
      const targetBase = path.resolve(ROOT, 'src', specifier.slice(2));
      for (const ext of ['', '.ts', '.tsx', '.mjs', '.js']) {
        const candidate = `${targetBase}${ext}`;
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
          return { url: pathToFileURL(candidate).href, shortCircuit: true };
        }
      }
    }
    if (specifier.startsWith('./') || specifier.startsWith('../')) {
      const parentPath = context.parentURL ? fileURLToPath(context.parentURL) : __filename;
      const baseDir = path.dirname(parentPath);
      const targetBase = path.resolve(baseDir, specifier);
      for (const ext of ['', '.ts', '.tsx', '.mjs', '.js']) {
        const candidate = `${targetBase}${ext}`;
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
          return { url: pathToFileURL(candidate).href, shortCircuit: true };
        }
      }
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url.endsWith('.ts') || url.endsWith('.tsx')) {
      const source = fs.readFileSync(fileURLToPath(url), 'utf8');
      const { outputText } = ts.transpileModule(source, {
        compilerOptions: {
          module: ts.ModuleKind.ESNext,
          target: ts.ScriptTarget.ES2022,
          jsx: ts.JsxEmit.ReactJSX,
          esModuleInterop: true,
        },
        fileName: fileURLToPath(url),
      });
      return { format: 'module', shortCircuit: true, source: outputText };
    }
    return nextLoad(url, context);
  },
});

const {
  AUTHORITATIVE_PASS_THRESHOLD,
  classifyAttemptPass,
  computePerformanceSummary,
  normalizeTrackLabel,
  resolvePassThreshold,
} = await import('../src/lib/analytics/performance-analytics.ts');

const {
  classifyAuthoritativePathway,
  inferExamPathway,
} = await import('../src/lib/api-client.ts');

const {
  extractQuestionOptions,
  sanitizeNullableText,
} = await import('../src/lib/content/html-normalizer.ts');

const { parseReferenceNote } = await import('../src/lib/content/reference-note-formatter.mjs');

// 1. Performance threshold classification tests
test('1. Performance threshold classification enforces >=75% without rounding inflation', () => {
  assert.equal(AUTHORITATIVE_PASS_THRESHOLD, 75);
  assert.equal(resolvePassThreshold(null), 75);
  assert.equal(resolvePassThreshold(0), 75);
  assert.equal(resolvePassThreshold(50), 75);
  assert.equal(resolvePassThreshold(80), 80);

  const failingScores = [0, 49, 50, 74, 74.9];
  for (const score of failingScores) {
    assert.equal(
      classifyAttemptPass({ status: 'Graded', scorePercentage: score, passingScorePercentage: null }),
      false,
      `Score ${score}% must be classified as Failed (false)`
    );
    // Even if backend erroneously returns passed: true on <75%, authoritative classifier rejects it
    assert.equal(
      classifyAttemptPass({
        status: 'Graded',
        scorePercentage: score,
        passingScorePercentage: 50,
        backendPassed: true,
      }),
      false,
      `Score ${score}% must never pass even if backendPassed=true`
    );
  }

  const passingScores = [75, 76, 100];
  for (const score of passingScores) {
    assert.equal(
      classifyAttemptPass({ status: 'Graded', scorePercentage: score, passingScorePercentage: null }),
      true,
      `Score ${score}% must be classified as Passed (true)`
    );
  }

  // Missing scores and in-progress attempts must return null
  assert.equal(classifyAttemptPass({ status: 'InProgress', scorePercentage: 90 }), null);
  assert.equal(classifyAttemptPass({ status: 'Graded', scorePercentage: null }), null);
  assert.equal(classifyAttemptPass({ status: 'Graded', scorePercentage: Number.NaN }), null);
});

// 2. Pass-rate aggregation tests
test('2. Pass-rate aggregation handles empty, mixed, in-progress, missing-score, and duplicate attempts', () => {
  // No attempts
  const empty = computePerformanceSummary([]);
  assert.equal(empty.scoredAttempts, 0);
  assert.equal(empty.passRate, null);
  assert.equal(empty.passedCount, 0);

  // Single 50% attempt (even with stale backend passed: true) -> 0% pass rate
  const singleFailed = computePerformanceSummary([
    {
      attemptId: 'att-1',
      examId: 'ex-1',
      examTitle: 'SCIENCE 2025-Free',
      pathway: 'ATI_TEAS',
      status: 'Graded',
      startedAtUtc: '2026-12-23T10:00:00Z',
      submittedAtUtc: '2026-12-23T10:01:00Z',
      scorePercentage: 50,
      passed: true,
      totalQuestions: 10,
    },
  ]);
  assert.equal(singleFailed.scoredAttempts, 1);
  assert.equal(singleFailed.passedCount, 0);
  assert.equal(singleFailed.passRate, 0);
  assert.equal(singleFailed.progression[0].passed, false);
  assert.equal(singleFailed.byTrack[0].passRate, 0);

  // Mixed + in-progress + missing score + duplicate attemptId
  const mixed = computePerformanceSummary([
    {
      attemptId: 'att-pass',
      examId: 'ex-1',
      examTitle: 'Attempt Pass',
      pathway: 'ATI_TEAS',
      status: 'Graded',
      startedAtUtc: '2026-12-23T10:00:00Z',
      submittedAtUtc: '2026-12-23T10:01:00Z',
      scorePercentage: 75,
      totalQuestions: 10,
    },
    {
      attemptId: 'att-pass', // duplicate attemptId
      examId: 'ex-1',
      examTitle: 'Attempt Pass',
      pathway: 'ATI_TEAS',
      status: 'Graded',
      startedAtUtc: '2026-12-23T10:00:00Z',
      submittedAtUtc: '2026-12-23T10:01:00Z',
      scorePercentage: 75,
      totalQuestions: 10,
    },
    {
      attemptId: 'att-fail',
      examId: 'ex-2',
      examTitle: 'Attempt Fail',
      pathway: 'HESI_A2',
      status: 'Graded',
      startedAtUtc: '2026-12-23T11:00:00Z',
      submittedAtUtc: '2026-12-23T11:01:00Z',
      scorePercentage: 74,
      totalQuestions: 10,
    },
    {
      attemptId: 'att-inprogress',
      examId: 'ex-3',
      examTitle: 'Attempt InProgress',
      pathway: 'RN',
      status: 'InProgress',
      startedAtUtc: '2026-12-23T12:00:00Z',
      scorePercentage: 100,
      totalQuestions: 10,
    },
    {
      attemptId: 'att-missing-score',
      examId: 'ex-4',
      examTitle: 'Attempt Missing Score',
      pathway: 'PN_LPN',
      status: 'Submitted',
      startedAtUtc: '2026-12-23T13:00:00Z',
      totalQuestions: 10,
    },
  ]);

  assert.equal(mixed.scoredAttempts, 2);
  assert.equal(mixed.inProgressAttempts, 1);
  assert.equal(mixed.passedCount, 1);
  assert.equal(mixed.passRate, 50);
});

// 3. Admission-program attribution tests
test('3. Admission-program attribution preserves ATI_TEAS, HESI_A2, RN, LPN and never defaults unknown to RN', () => {
  assert.equal(inferExamPathway({ id: 'e1', programId: 3, title: 'SCIENCE 2025-Free' }), 'ATI_TEAS');
  assert.equal(inferExamPathway({ id: 'e2', programId: 5, title: 'Anatomy & Physiology Module 2 Test' }), 'HESI_A2');
  assert.equal(inferExamPathway({ id: 'e3', programId: 9, title: 'Adult Health' }), 'RN');
  assert.equal(inferExamPathway({ id: 'e4', programId: 6, title: 'Fundamentals' }), 'PN_LPN');
  assert.equal(inferExamPathway({ id: 'e5', title: 'Unclassified Exam' }), 'Unknown');

  // Preserve RN/LPN {6, 9} allowlist on classifyAuthoritativePathway
  assert.equal(classifyAuthoritativePathway({ id: 'e1', programId: 3 }).eligible, false);
  assert.equal(classifyAuthoritativePathway({ id: 'e2', programId: 5 }).eligible, false);
  assert.equal(classifyAuthoritativePathway({ id: 'e3', programId: 9 }).eligible, true);
  assert.equal(classifyAuthoritativePathway({ id: 'e4', programId: 6 }).eligible, true);

  assert.equal(normalizeTrackLabel('ATI_TEAS', 'SCIENCE 2025-Free'), 'ATI TEAS');
  assert.equal(normalizeTrackLabel('HESI_A2', 'A&P Module 2'), 'HESI A2');
  assert.equal(normalizeTrackLabel('RN', 'Med Surg'), 'RN Track');
  assert.equal(normalizeTrackLabel('PN_LPN', 'Fundamentals'), 'PN / LPN Track');
  assert.equal(normalizeTrackLabel('Unknown', 'Some Exam'), 'General Track');

  const gateModalSrc = fs.readFileSync(
    path.join(ROOT, 'src/components/exam/TrialSubscriptionGateModal.tsx'),
    'utf8'
  );
  assert.match(gateModalSrc, /ATI_TEAS/);
  assert.match(gateModalSrc, /HESI_A2/);
});

// 4. QOTD dark-mode contrast/token tests
test('4. QOTD banner clears light gradient in dark mode and meets >= 4.5:1 WCAG AA contrast', () => {
  const learnerPageSrc = fs.readFileSync(path.join(ROOT, 'src/app/learner/page.tsx'), 'utf8');
  assert.match(learnerPageSrc, /data-testid="qotd-banner"[^>]*dark:bg-surface[^>]*dark:bg-none/);
  assert.match(learnerPageSrc, /data-testid="qotd-subtitle"[^>]*text-foreground-secondary/);

  const css = fs.readFileSync(path.join(ROOT, 'src/app/globals.css'), 'utf8');
  const darkBlockMatch = css.match(/\.dark\s*\{([\s\S]*?)\}/);
  assert.ok(darkBlockMatch, 'Expected .dark token block in globals.css');
  const darkBlock = darkBlockMatch[1];

  const surfaceMatch = darkBlock.match(/--surface:\s*(#[0-9a-fA-F]{6})/);
  const textSecMatch = darkBlock.match(/--text-secondary:\s*(#[0-9a-fA-F]{6})/);
  assert.ok(surfaceMatch && textSecMatch, 'Expected --surface and --text-secondary hex tokens in .dark');

  const luminance = (hex) => {
    const rgb = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  };
  const l1 = luminance(textSecMatch[1]);
  const l2 = luminance(surfaceMatch[1]);
  const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  assert.ok(ratio >= 4.5, `Expected dark-mode QOTD contrast >= 4.5:1, got ${ratio.toFixed(2)}:1`);
});

// 5 & 6. Exam Mode Tutor-request suppression and Tutor Mode initialization tests
test('5 & 6. Exam Mode suppresses getTutorSessionState while Tutor Mode preserves initialization', () => {
  const examSessionSrc = fs.readFileSync(path.join(ROOT, 'src/app/exam-session/page.tsx'), 'utf8');
  assert.match(
    examSessionSrc,
    /if\s*\(\s*data\.deliveryMode\s*===\s*"Tutor"\s*&&\s*data\.modePermissions\?\.canTutor\s*\)/,
    'In-progress hydration must guard getTutorSessionState with deliveryMode === "Tutor"'
  );
  assert.match(
    examSessionSrc,
    /shouldHydrateTutorSession\s*=\s*[\s\S]*data\.reviewReleased\s*&&\s*\(preferredStage\s*===\s*"tutor"\s*\|\|\s*modeParam\s*===\s*"Tutor"/,
    'Completed hydration must only prefetch Tutor session when Tutor stage/mode is active'
  );
});

// 7. Review null-normalization tests
test('7. Review null-normalization strips literal NULL values without fabricating details', () => {
  assert.equal(sanitizeNullableText('NULL'), '');
  assert.equal(sanitizeNullableText('<p>NULL</p>'), '');
  assert.equal(sanitizeNullableText('  null  '), '');
  assert.equal(sanitizeNullableText('Valid clinical note'), 'Valid clinical note');

  assert.deepEqual(parseReferenceNote('NULL'), { kind: 'empty', entries: [], text: '' });
  assert.deepEqual(parseReferenceNote('<p>NULL</p>'), { kind: 'empty', entries: [], text: '' });

  const parsed = parseReferenceNote(
    JSON.stringify({
      source: 'NULL',
      edition: null,
      notes: ['NULL', 'Chapter 4'],
      textbook: 'Lewis Medical-Surgical Nursing',
    })
  );
  assert.equal(parsed.kind, 'structured');
  assert.deepEqual(parsed.entries, [
    { label: 'Notes', value: 'Chapter 4', isUrl: false },
    { label: 'Textbook', value: 'Lewis Medical-Surgical Nursing', isUrl: false },
  ]);
});

// 8. Review duplicate-option handling tests
test('8. Review option extraction removes genuine duplicates while preserving distinct identities', () => {
  const deduped = extractQuestionOptions({
    questionOptions: [
      { id: 101, answerContent: 'Endochondral ossification', isCorrect: true },
      { id: 101, answerContent: 'Endochondral ossification', isCorrect: true },
      { id: 102, answerContent: 'Intramembranous ossification', isCorrect: false },
      { id: 103, answerContent: 'Endochondral ossification', isCorrect: false }, // distinct id, same text -> preserved
    ],
  });
  assert.equal(deduped.length, 3);
  assert.deepEqual(
    deduped.map((o) => o.id),
    ['101', '102', '103']
  );
});

// 9. Review zero-question handling tests
test('9. Zero-question cards and details display clear empty state and disable launch', () => {
  const cardSrc = fs.readFileSync(path.join(ROOT, 'src/components/study/StudySetCard.tsx'), 'utf8');
  const actionsSrc = fs.readFileSync(path.join(ROOT, 'src/components/study/StudySetCardActions.tsx'), 'utf8');
  const detailsSrc = fs.readFileSync(path.join(ROOT, 'src/components/study/StudySetDetails.tsx'), 'utf8');

  assert.match(cardSrc, /No Questions Available/);
  assert.match(actionsSrc, /hasZeroQuestions\s*=\s*typeof studySet\.totalQuestions === "number" && studySet\.totalQuestions <= 0/);
  assert.match(detailsSrc, /No questions available yet/);
});

// 10. Review internal-ID presentation tests
test('10. Review reference formatter removes internal MySQL IDs while keeping educational references', () => {
  const parsed = parseReferenceNote(
    JSON.stringify({
      mysqlExamId: 1204,
      mysqlQuestionId: 88321,
      mysql_option_id: 441,
      textbook: 'Brunner & Suddarth',
      chapter: 'Fluid and Electrolytes',
      url: 'https://www.quiznurse.com/guides/fluids',
    })
  );
  assert.equal(parsed.kind, 'structured');
  assert.deepEqual(parsed.entries, [
    { label: 'Textbook', value: 'Brunner & Suddarth', isUrl: false },
    { label: 'Chapter', value: 'Fluid and Electrolytes', isUrl: false },
    { label: 'URL', value: 'https://www.quiznurse.com/guides/fluids', isUrl: true },
  ]);
});
