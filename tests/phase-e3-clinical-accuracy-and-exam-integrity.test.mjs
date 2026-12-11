import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  isOptionAuthoritativelyCorrect,
  evaluateCanonicalQuestion,
  scoreCanonicalQuestion,
  isResponseAnswered,
} from '../src/lib/attempts/strata-answer-core.mjs';
import {
  normalizeExamModeParam,
  resolveInitialDeliveryMode,
} from '../src/lib/attempts/exam-mode-utils.mjs';
import {
  normalizeExhibits,
} from '../src/lib/content/case-study-normalizer-core.mjs';
import {
  formatReferenceKeyLabel,
  parseReferenceNote,
} from '../src/lib/content/reference-note-formatter.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readRel = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

describe('Phase E3 — Priority 1: Clinical Answer Classification', () => {
  it('1.1 classifies options via isOptionAuthoritativelyCorrect when opt.isCorrect is false but correctAnswerMeta identifies the key', () => {
    const meta = { correctOptionIds: ['102', '104'] };
    const optA = { id: '101', numericId: 101, isCorrect: false };
    const optB = { id: '102', numericId: 102, isCorrect: false };
    const optC = { id: 'opt-c', numericId: 104, isCorrect: false };
    const optD = { id: '105', numericId: 105, isCorrect: true };

    assert.equal(isOptionAuthoritativelyCorrect(optA, meta), false);
    assert.equal(isOptionAuthoritativelyCorrect(optB, meta), true);
    assert.equal(isOptionAuthoritativelyCorrect(optC, meta), true);
    assert.equal(isOptionAuthoritativelyCorrect(optD, null), true);
    assert.equal(isOptionAuthoritativelyCorrect(null, meta), false);
  });

  it('1.2 html-normalizer extractQuestionOptions does not short-circuit matchingCorrectRecord?.isCorrect via boolean ??', () => {
    const src = readRel('src/lib/content/html-normalizer.ts');
    assert.ok(
      !src.includes("opt.state === 'correct' ??"),
      'Dead-code boolean nullish coalescing must be removed from extractQuestionOptions'
    );
    assert.ok(
      src.includes('isTruthyFlag(matchingCorrectRecord?.isCorrect)'),
      'extractQuestionOptions must honor matchingCorrectRecord.isCorrect even when opt.isCorrect is false'
    );
  });

  it('1.3 live-exam-loader, ReviewRationaleBox, TutorModePanel, and exam-session all share canonical option classification', () => {
    for (const rel of [
      'src/lib/attempts/live-exam-loader.ts',
      'src/components/exam/renderers/ReviewRationaleBox.tsx',
      'src/components/exam/TutorModePanel.tsx',
      'src/app/exam-session/page.tsx',
    ]) {
      const src = readRel(rel);
      assert.ok(
        src.includes('isOptionAuthoritativelyCorrect'),
        `${rel} must use isOptionAuthoritativelyCorrect for consistent answer classification`
      );
    }
  });
});

describe('Phase E3 — Priority 2: Examination Scoring Integrity', () => {
  it('2.1 SingleChoice scores accurately when opt.isCorrect is false but correctAnswerMeta.correctOptionIds holds the authoritative key (RN Comfort Rest & Sleep 24-item reconciliation)', () => {
    const questions = Array.from({ length: 24 }, (_, idx) => ({
      id: `q-${idx + 1}`,
      questionType: 'SingleChoice',
      options: [
        { id: `${idx * 4 + 1}`, numericId: idx * 4 + 1, optionText: 'Option A', isCorrect: false },
        { id: `${idx * 4 + 2}`, numericId: idx * 4 + 2, optionText: 'Option B', isCorrect: false },
        { id: `${idx * 4 + 3}`, numericId: idx * 4 + 3, optionText: 'Option C', isCorrect: false },
        { id: `${idx * 4 + 4}`, numericId: idx * 4 + 4, optionText: 'Option D', isCorrect: false },
      ],
      correctAnswerMeta: {
        correctOptionIds: [`${idx * 4 + 2}`],
      },
    }));

    // Simulate 11 correct and 13 incorrect learner responses (11/24 = 45.8%)
    let correct = 0;
    let incorrect = 0;
    let unanswered = 0;

    questions.forEach((q, idx) => {
      const chosenId = idx < 11 ? `${idx * 4 + 2}` : `${idx * 4 + 1}`;
      const res = scoreCanonicalQuestion(q, JSON.stringify({ SelectedOptionId: chosenId }));
      if (!res.isAnswered) unanswered += 1;
      else if (res.isCorrect) correct += 1;
      else incorrect += 1;
    });

    assert.equal(correct, 11);
    assert.equal(incorrect, 13);
    assert.equal(unanswered, 0);
    assert.equal(Math.round((correct / questions.length) * 100), 46);
  });

  it('2.2 handles all correct, all incorrect, mixed, unanswered, and empty/missing answer data', () => {
    const q = {
      id: 'q-sc-1',
      questionType: 'SingleChoice',
      options: [
        { id: '1', numericId: 1, optionText: 'A', isCorrect: false },
        { id: '2', numericId: 2, optionText: 'B', isCorrect: true },
      ],
      correctAnswerMeta: { correctOptionIds: ['2'] },
    };

    const right = scoreCanonicalQuestion(q, JSON.stringify({ SelectedOptionId: '2' }));
    assert.equal(right.isAnswered, true);
    assert.equal(right.isCorrect, true);
    assert.equal(right.pointsAwarded, 1);

    const wrong = scoreCanonicalQuestion(q, JSON.stringify({ SelectedOptionId: '1' }));
    assert.equal(wrong.isAnswered, true);
    assert.equal(wrong.isCorrect, false);
    assert.equal(wrong.pointsAwarded, 0);

    for (const empty of [null, undefined, '', '{}', '[]', 'null']) {
      const unans = scoreCanonicalQuestion(q, empty);
      assert.equal(unans.isAnswered, false);
      assert.equal(unans.isCorrect, false);
      assert.equal(isResponseAnswered(empty), false);
    }
  });

  it('2.3 preserves SATA exact-match and plus/minus partial-credit scoring', () => {
    const sataQ = {
      id: 'q-sata-1',
      questionType: 'MultipleSelect',
      options: [
        { id: 'a', optionText: 'A', isCorrect: true },
        { id: 'b', optionText: 'B', isCorrect: true },
        { id: 'c', optionText: 'C', isCorrect: true },
        { id: 'd', optionText: 'D', isCorrect: false },
      ],
      correctAnswerMeta: {
        correctOptionIds: ['a', 'b', 'c'],
        allowPartialCredit: true,
      },
    };

    const full = scoreCanonicalQuestion(sataQ, JSON.stringify({ SelectedOptionIds: ['a', 'b', 'c'] }));
    assert.equal(full.isCorrect, true);
    assert.equal(full.pointsAwarded, 3);
    assert.equal(full.maxPoints, 3);

    const partial = scoreCanonicalQuestion(sataQ, JSON.stringify({ SelectedOptionIds: ['a', 'b', 'd'] }));
    assert.equal(partial.isCorrect, false);
    assert.equal(partial.isPartiallyCorrect, true);
    assert.equal(partial.pointsAwarded, 1); // +1 +1 -1 = 1
    assert.equal(partial.maxPoints, 3);
  });

  it('2.4 preserves MatrixSingleChoice and MatrixMultipleSelect scoring (including partial credit)', () => {
    const matrixMulti = {
      id: 'q-mat-1',
      questionType: 'CaseBasedMatrixMultipleSelect',
      options: [],
      matrix: {
        allowPartialCredit: true,
        cells: [
          { id: 'c1', rowIndex: 0, columnIndex: 0, isCorrect: true },
          { id: 'c2', rowIndex: 0, columnIndex: 1, isCorrect: false },
          { id: 'c3', rowIndex: 1, columnIndex: 0, isCorrect: true },
          { id: 'c4', rowIndex: 1, columnIndex: 1, isCorrect: false },
        ],
      },
      correctAnswerMeta: {
        correctCellIds: ['c1', 'c3'],
        allowPartialCredit: true,
      },
    };

    const exact = scoreCanonicalQuestion(matrixMulti, JSON.stringify({ SelectedCellIds: ['c1', 'c3'] }));
    assert.equal(exact.isCorrect, true);
    assert.equal(exact.pointsAwarded, 2);

    const partial = scoreCanonicalQuestion(matrixMulti, JSON.stringify({ SelectedCellIds: ['c1'] }));
    assert.equal(partial.isCorrect, false);
    assert.equal(partial.isPartiallyCorrect, true);
    assert.equal(partial.pointsAwarded, 1);
    assert.equal(partial.maxPoints, 2);

    assert.equal(
      evaluateCanonicalQuestion(
        {
          id: 'q-mat-sc',
          questionType: 'MatrixSingleChoice',
          options: [],
          matrix: {
            cells: [
              { id: 'm1', rowIndex: 0, columnIndex: 0, isCorrect: false },
              { id: 'm2', rowIndex: 0, columnIndex: 1, isCorrect: true },
            ],
          },
        },
        JSON.stringify({ SelectedCellId: 'm2' })
      ),
      true
    );
  });
});

describe('Phase E3 — Priority 3: Exam Mode Initialization', () => {
  it('3.1 normalizes ?mode query values case-insensitively and rejects invalid values cleanly', () => {
    assert.equal(normalizeExamModeParam('Exam'), 'Exam');
    assert.equal(normalizeExamModeParam('exam'), 'Exam');
    assert.equal(normalizeExamModeParam('EXAM'), 'Exam');
    assert.equal(normalizeExamModeParam('Tutor'), 'Tutor');
    assert.equal(normalizeExamModeParam('tutor'), 'Tutor');
    assert.equal(normalizeExamModeParam('Review'), 'Review');
    assert.equal(normalizeExamModeParam('review'), 'Review');
    assert.equal(normalizeExamModeParam('Preview'), 'Preview');
    assert.equal(normalizeExamModeParam(''), null);
    assert.equal(normalizeExamModeParam(null), null);
    assert.equal(normalizeExamModeParam(undefined), null);
    assert.equal(normalizeExamModeParam('invalid-mode'), null);
  });

  it('3.2 explicit ?mode=Exam initializes in Exam mode even when backend persistedModeToken or inferredDelivery is Tutor', () => {
    const mode = resolveInitialDeliveryMode({
      preferredMode: 'Exam',
      persistedModeToken: 'tutor',
      inferredDelivery: 'Tutor',
      modePermissions: { canExam: true, canTutor: true },
    });
    assert.equal(mode, 'Exam');

    const lowerMode = resolveInitialDeliveryMode({
      preferredMode: 'exam',
      persistedModeToken: 'tutor',
      inferredDelivery: 'Tutor',
      modePermissions: { canExam: true, canTutor: true },
    });
    assert.equal(lowerMode, 'Exam');
  });

  it('3.3 explicit ?mode=Tutor initializes in Tutor mode when permitted and falls back deterministically when unspecified', () => {
    assert.equal(
      resolveInitialDeliveryMode({
        preferredMode: 'tutor',
        persistedModeToken: 'exam',
        modePermissions: { canExam: true, canTutor: true },
      }),
      'Tutor'
    );

    assert.equal(
      resolveInitialDeliveryMode({
        preferredMode: null,
        persistedModeToken: '',
        inferredDelivery: 'All',
        modePermissions: { canExam: true, canTutor: true },
      }),
      'Exam'
    );

    assert.equal(
      resolveInitialDeliveryMode({
        preferredMode: 'bogus',
        persistedModeToken: '',
        inferredDelivery: 'All',
        modePermissions: { canExam: true, canTutor: true },
      }),
      'Exam'
    );
  });
});

describe('Phase E3 — Priority 5: Duplicate Exhibit Tabs & Sentinel Filtering', () => {
  it('5.1 collapses repeated API exhibit rows with distinct join IDs but identical title and content, and strips CaseBasedData sentinel', () => {
    const raw = [
      {
        id: 'join-1',
        guidId: 'guid-join-1',
        title: "Nurses' Notes",
        description: '<p>0800: Client reports shortness of breath.</p>',
        prerequisites: 'CaseBasedData',
      },
      {
        id: 'join-2',
        guidId: 'guid-join-2',
        title: "Nurses' Notes",
        description: '<p>0800: Client reports shortness of breath.</p>',
        prerequisites: 'CaseBasedData',
      },
      {
        id: 'join-3',
        guidId: 'guid-join-3',
        title: 'Vital Signs',
        description: '<p>BP 142/88, HR 104, SpO2 90%</p>',
        prerequisites: 'CaseBasedData',
      },
    ];

    const normalized = normalizeExhibits(raw);
    assert.equal(normalized.length, 2);
    assert.deepEqual(normalized.map((e) => e.title), ["Nurses' Notes", 'Vital Signs']);
    assert.ok(!normalized[0].content.includes('CaseBasedData'));
    assert.ok(!normalized[1].content.includes('CaseBasedData'));

    // Also drop backend stub rows whose only payload is CaseStudyData
    const withStubs = normalizeExhibits([
      { id: 'exh-real-1', title: 'Health History', description: '<p>64-year-old male with COPD.</p>' },
      { id: 'exh-stub-1', title: 'Health History', description: 'CaseStudyData' },
      { id: 'exh-real-2', title: 'Vital Signs', description: '<p>SpO2 89% on RA.</p>' },
      { id: 'exh-stub-2', title: 'Vital Signs', content: 'CaseStudyData' },
    ]);
    assert.equal(withStubs.length, 2);
    assert.deepEqual(withStubs.map((e) => e.title), ['Health History', 'Vital Signs']);
    assert.ok(!withStubs.some((e) => /casestudydata/i.test(e.content)));
  });

  it('5.2 preserves distinct exhibits with identical titles when their clinical content differs', () => {
    const raw = [
      {
        id: 'exh-1',
        guidId: 'guid-1',
        title: "Nurses' Notes",
        content: '0800: Initial admission assessment.',
      },
      {
        id: 'exh-2',
        guidId: 'guid-2',
        title: "Nurses' Notes",
        content: '1200: Follow-up respiratory reassessment.',
      },
    ];

    const normalized = normalizeExhibits(raw);
    assert.equal(normalized.length, 2);
    assert.equal(normalized[0].id, 'guid-1');
    assert.equal(normalized[1].id, 'guid-2');
  });
});

describe('Phase E3 — Priority 6: Reference Note Presentation', () => {
  it('6.1 parses structured JSON reference objects into human-readable labeled entries', () => {
    const rawJson = JSON.stringify({
      assessment_id: 'RN-2026-042',
      source_title: 'Potter & Perry Fundamentals of Nursing',
      edition: '11th Edition',
      reference_url: 'https://quiznurse.com/guidelines/sleep',
      empty_field: '',
      null_field: null,
    });

    const parsed = parseReferenceNote(rawJson);
    assert.equal(parsed.kind, 'structured');
    assert.equal(parsed.entries.length, 4);
    assert.deepEqual(
      parsed.entries.map((e) => e.label),
      ['Assessment ID', 'Source Title', 'Edition', 'Reference URL']
    );
    assert.equal(parsed.entries[3].isUrl, true);
  });

  it('6.2 preserves plain text, handles malformed JSON safely, and never marks javascript: URLs as safe links', () => {
    assert.equal(parseReferenceNote('ATI RN Fundamentals, Ch. 38').kind, 'text');
    assert.equal(parseReferenceNote('{malformed json').kind, 'text');
    assert.equal(parseReferenceNote('   ').kind, 'empty');
    assert.equal(parseReferenceNote('{}').kind, 'empty');

    const unsafe = parseReferenceNote(JSON.stringify({ url: 'javascript:alert(1)' }));
    assert.equal(unsafe.kind, 'structured');
    assert.equal(unsafe.entries[0].isUrl, false);
    assert.equal(formatReferenceKeyLabel('nclex_rn_topic_id'), 'NCLEX RN Topic ID');
  });
});

describe('Phase E3 — Priorities 4, 7 & 8: Responsive Matrix, Desktop Header & Accessibility Contracts', () => {
  it('4/7/8 verifies Matrix mobile card layout, sentinel filtering, Desktop ExamShell toolbar, and A11y attributes', () => {
    const matrixSrc = readRel('src/components/exam/renderers/MatrixGridRenderer.tsx');
    assert.ok(matrixSrc.includes('data-matrix-mobile-cards="true"'), 'Matrix must render mobile stacked cards');
    assert.ok(matrixSrc.includes('celldataabsent'), 'Matrix must suppress CellDataAbsent sentinel');
    assert.ok(matrixSrc.includes('scope="col"') && matrixSrc.includes('scope="row"'), 'Matrix table must include scope attributes');

    const caseStudySrc = readRel('src/components/exam/renderers/CaseStudyRenderer.tsx');
    assert.ok(caseStudySrc.includes('flex-col') && caseStudySrc.includes('min-w-0') && !caseStudySrc.includes('lg:grid-cols-12'), 'CaseStudyRenderer must stack exhibits above questions with min-w-0');

    const shellSrc = readRel('src/components/layout/exam-shell.tsx');
    assert.ok(shellSrc.includes('<h1 '), 'ExamShell must render examTitle as semantic h1');
    assert.ok(shellSrc.includes('data-testid="desktop-exam-toolbar"'), 'ExamShell must render collision-free desktop secondary toolbar');

    const reviewWorkspaceSrc = readRel('src/components/exam/ReviewWorkspace.tsx');
    assert.ok(reviewWorkspaceSrc.includes('<h2 '), 'ReviewWorkspace question cards must use semantic h2');

    const tutorWorkspaceSrc = readRel('src/components/exam/ContextualTutorWorkspace.tsx');
    assert.ok(
      tutorWorkspaceSrc.includes('aria-controls={`tutor-official-rationale-${question.questionId}`}'),
      'ContextualTutorWorkspace Official Rationale toggle must include aria-controls'
    );

    const themeToggleSrc = readRel('src/components/ui/theme-toggle.tsx');
    assert.ok(
      themeToggleSrc.includes('MutationObserver'),
      'ThemeToggle must synchronize isDark state across mounted instances via MutationObserver'
    );
  });
});
