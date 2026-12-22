import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

import {
  buildSeekHref,
  resolveSeekExamMode,
  SEEK_EXAM_MODES,
} from "../src/components/search/seekBrandConfig.ts";
import {
  matchesNormalizedQuery,
  normalizeSearchText,
  scoreSeekItemMatch,
} from "../src/lib/search/search-normalization.ts";
import {
  HIGHLIGHT_DARK_YELLOW_CLASS,
  HIGHLIGHT_LIGHT_YELLOW_CLASS,
  resolveOptionHighlightClass,
} from "../src/components/exam/renderers/highlight-styles.ts";

const ROOT = process.cwd();
const readSrc = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

test("Workstream A: Global search routes exams and questions to QuizNurse-native /exam-session", () => {
  assert.equal(resolveSeekExamMode("Assessment"), "Review");
  assert.equal(resolveSeekExamMode("Tutor"), "Tutor");
  assert.equal(resolveSeekExamMode("Exam"), "Exam");

  const examHref = buildSeekHref(
    "exam",
    { guidId: "exam-d444", name: "D444 Adult Health", code: "D444", programName: "RN Nursing" },
    "Exam"
  );
  assert.equal(examHref, "/exam-session?examId=exam-d444&mode=Exam");
  assert.ok(!examHref.includes("/vista/exam/"), "Must not route to Qlex Vista Exam Session Page");

  const questionHref = buildSeekHref(
    "question",
    { guidId: "q-101", examGuidId: "exam-d444", name: "Hyperkalemia ECG", programName: "RN Nursing" },
    "Tutor"
  );
  assert.equal(questionHref, "/exam-session?examId=exam-d444&mode=Tutor&target=q-101");

  // Search normalization: D444 vs d444
  assert.equal(normalizeSearchText("D444"), normalizeSearchText("d444"));
  assert.ok(matchesNormalizedQuery(["D444 Adult Health"], "d444"));
  assert.ok(
    scoreSeekItemMatch({ guidId: "1", name: "Adult Health", code: "D444" }, "d444") >
      scoreSeekItemMatch({ guidId: "2", name: "Adult Health", code: "D4440" }, "d444")
  );

  // Live catalog search-service uses /exam-session
  const searchServiceSrc = readSrc("src/lib/search/search-service.ts");
  assert.match(searchServiceSrc, /\/exam-session\?examId=/);

  // exam-session supports target question jump
  const examSessionSrc = readSrc("src/app/exam-session/page.tsx");
  assert.match(examSessionSrc, /targetParam/);
  assert.match(examSessionSrc, /setCurrentIndex\(idx\)/);
});

test("Workstream B: Three exam modes standardized across SeekResultCard, StudySetCardActions, and StudySetDetails", () => {
  assert.deepEqual([...SEEK_EXAM_MODES], ["Assessment", "Tutor", "Exam"]);

  const seekCardSrc = readSrc("src/components/search/SeekResultCard.tsx");
  assert.ok(!seekCardSrc.includes('hidden rounded-md border border-slate-300'), "Mode selector must be visible on mobile too");

  const detailsSrc = readSrc("src/components/study/StudySetDetails.tsx");
  assert.match(detailsSrc, /"Exam" \| "Review" \| "Tutor"/);
  assert.match(detailsSrc, /handleLaunchMode\("Review"/);

  const actionsSrc = readSrc("src/components/study/StudySetCardActions.tsx");
  assert.match(actionsSrc, /Tutor Mode/);
  assert.match(actionsSrc, /Exam Mode/);
  assert.match(actionsSrc, /Review Mode/);

  // Exam mode hides SATA count instruction
  const examSessionSrc = readSrc("src/app/exam-session/page.tsx");
  assert.match(examSessionSrc, /hideSataCount=\{deliveryMode === "Exam"\}/);
  const multiRespSrc = readSrc("src/components/exam/renderers/MultipleResponseRenderer.tsx");
  assert.match(multiRespSrc, /const showSataGuidanceBanner = !hideSataCount \|\| isReview;/);
});

test("Workstream C: Unsubscribed learners retain access to Completed Attempts and Performance charts", () => {
  const perfSrc = readSrc("src/app/learner/performance/page.tsx");
  assert.match(perfSrc, /free-allowance-performance-banner/);
  assert.match(perfSrc, /ScoreProgressionChart/);
  assert.match(perfSrc, /CategoryPerformanceChart/);
  assert.match(perfSrc, /AnswerBreakdownChart/);
  assert.match(perfSrc, /AttemptHistoryChart/);

  const chartSrc = readSrc("src/components/analytics/ScoreProgressionChart.tsx");
  assert.match(chartSrc, /dot=\{\{ r: 4/, "Single-attempt state must render a visible dot");

  const seriesSrc = readSrc("src/lib/analytics/attempt-history-series.ts");
  assert.match(seriesSrc, /approxCorrect/, "Scored attempts without explicit counts derive correct/incorrect counts");

  const historyRouteSrc = readSrc("src/app/api/attempts/history/route.ts");
  assert.match(historyRouteSrc, /filterAttemptsByEntitlements/);
});

test("Workstream D: Click-to-Highlight light/dark yellow distinction and independent state across renderers", () => {
  assert.equal(resolveOptionHighlightClass(false, false), null);
  assert.equal(resolveOptionHighlightClass(false, true), null);
  assert.equal(resolveOptionHighlightClass(true, false), HIGHLIGHT_LIGHT_YELLOW_CLASS);
  assert.equal(resolveOptionHighlightClass(true, true), HIGHLIGHT_DARK_YELLOW_CLASS);
  assert.ok(HIGHLIGHT_LIGHT_YELLOW_CLASS.includes("bg-yellow-100"));
  assert.ok(HIGHLIGHT_DARK_YELLOW_CLASS.includes("bg-yellow-300"));

  for (const file of [
    "src/components/exam/renderers/SingleChoiceRenderer.tsx",
    "src/components/exam/renderers/MultipleResponseRenderer.tsx",
    "src/components/exam/renderers/TrueFalseRenderer.tsx",
  ]) {
    const src = readSrc(file);
    assert.match(src, /resolveOptionHighlightClass/, `${file} must use shared highlight styling`);
    assert.match(src, /highlightMode/, `${file} must support highlightMode`);
    assert.match(src, /onToggleHighlightOption/, `${file} must toggle highlight independently`);
    assert.match(src, /data-highlighted/, `${file} must expose data-highlighted attribute`);
  }

  const hlRendererSrc = readSrc("src/components/exam/renderers/HighlightTextRenderer.tsx");
  assert.match(hlRendererSrc, /parseHighlightPassage/);
  assert.match(hlRendererSrc, /HIGHLIGHT_LIGHT_YELLOW_CLASS/);
  assert.match(hlRendererSrc, /HIGHLIGHT_DARK_YELLOW_CLASS/);

  const examSessionSrc = readSrc("src/app/exam-session/page.tsx");
  assert.match(examSessionSrc, /toggle-click-to-highlight/);
  assert.match(examSessionSrc, /qn_highlights_/);
});

test("Workstream F: Homepage second hero CTA reads Go to Learner Dashboard and links to /learner", () => {
  const homeSrc = readSrc("src/app/page.tsx");
  assert.match(homeSrc, /Go to Learner Dashboard/);
  assert.match(homeSrc, /ROUTES\.learner\.dashboard/);
  assert.ok(!homeSrc.includes("Explore the Exam Library"), "Old CTA label must be replaced");
});
