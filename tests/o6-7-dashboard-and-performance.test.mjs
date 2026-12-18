import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  isIncompleteAttempt,
  selectLatestIncompleteAttempt,
} from '../src/lib/attempts/attempt-selection.ts';

const ROOT = process.cwd();
const readRel = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('selectLatestIncompleteAttempt picks newest incomplete attempt and ignores completed ones', () => {
  const attempts = [
    {
      attemptId: 'att-completed-newest',
      examId: 'exam-1',
      examTitle: 'Completed Exam',
      status: 'Graded',
      startedAtUtc: '2026-12-18T04:00:00Z',
      submittedAtUtc: '2026-12-18T04:30:00Z',
      totalQuestions: 50,
    },
    {
      attemptId: 'att-old-incomplete',
      examId: 'exam-2',
      examTitle: 'Older Incomplete',
      status: 'InProgress',
      startedAtUtc: '2026-12-16T10:00:00Z',
      lastActivityAtUtc: '2026-12-16T10:15:00Z',
      totalQuestions: 50,
    },
    {
      attemptId: 'att-latest-incomplete',
      examId: 'exam-3',
      examTitle: 'Newest Incomplete',
      status: 'InProgress',
      deliveryMode: 'Tutor',
      startedAtUtc: '2026-12-17T10:00:00Z',
      lastActivityAtUtc: '2026-12-17T12:00:00Z',
      totalQuestions: 75,
      totalAnswered: 12,
    },
  ];

  assert.equal(isIncompleteAttempt(attempts[0]), false);
  assert.equal(isIncompleteAttempt(attempts[2]), true);
  const selected = selectLatestIncompleteAttempt(attempts);
  assert.equal(selected?.attemptId, 'att-latest-incomplete');
  assert.equal(selected?.examId, 'exam-3');
  assert.equal(selectLatestIncompleteAttempt([attempts[0]]), null);
});

test('Dashboard incomplete attempt persistence and resume contract', () => {
  const selectionSrc = readRel('src/lib/attempts/attempt-selection.ts');
  assert.ok(
    selectionSrc.includes("attempt.status === 'InProgress' || attempt.status === 'Created'"),
    'isIncompleteAttempt must check authoritative InProgress/Created status'
  );
  assert.ok(
    selectionSrc.includes('attempt.lastActivityAtUtc ?? attempt.startedAtUtc'),
    'selectLatestIncompleteAttempt must order by authoritative lastActivityAtUtc / startedAtUtc'
  );

  const dashboardSrc = readRel('src/app/learner/page.tsx');
  assert.ok(
    dashboardSrc.includes('selectLatestIncompleteAttempt(attempts)'),
    'Learner dashboard must use selectLatestIncompleteAttempt'
  );
  assert.ok(
    dashboardSrc.includes('data-testid="dashboard-active-attempt-card"'),
    'Learner dashboard must render dashboard-active-attempt-card'
  );
  assert.ok(
    dashboardSrc.includes('attemptId=${encodeURIComponent(latestIncompleteAttempt.attemptId)}&examId=${encodeURIComponent(latestIncompleteAttempt.examId)}'),
    'Continue link must preserve both attemptId and examId'
  );

  const historyRouteSrc = readRel('src/app/api/attempts/history/route.ts');
  assert.ok(
    historyRouteSrc.includes("in[\\s_-]?progress") && historyRouteSrc.includes('lastActivityAtUtc'),
    'History API route must normalize incomplete status variants and supply lastActivityAtUtc'
  );
});

test('Performance page places All Attempted Exams immediately before charts without fixed cap', () => {
  const perfSrc = readRel('src/app/learner/performance/page.tsx');
  const historyIdx = perfSrc.indexOf('All Attempted Exams');
  const chartsIdx = perfSrc.indexOf('<ScoreProgressionChart');
  assert.ok(historyIdx !== -1, 'Performance page must have All Attempted Exams heading');
  assert.ok(chartsIdx !== -1, 'Performance page must render ScoreProgressionChart');
  assert.ok(
    historyIdx < chartsIdx,
    'All Attempted Exams section must appear before performance charts'
  );
  assert.ok(
    !perfSrc.includes('attemptHistoryList.slice(0, historyVisibleCount)'),
    'All Attempted Exams must not cap displayed attempts to a fixed page slice'
  );
  assert.ok(
    perfSrc.includes('{isResumable && (') && perfSrc.includes('Resume'),
    'Incomplete attempts must expose Resume action'
  );
  assert.ok(
    perfSrc.includes('{isCompleted && attempt.canReview && ('),
    'Review action must be restricted to completed review-eligible attempts'
  );
});
