import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { extractCanonicalCorrectAnswers } from "../src/lib/attempts/correct-answers-extractor.ts";

const repoRoot = process.cwd();
const read = (relPath) => fs.readFileSync(path.join(repoRoot, relPath), "utf8");

describe("QuizNurse Exam Session Refinement & Platform-Wide UX Improvements", () => {
  it("1. Question controls & hints: removes duplicate calculator, navbar flag, and standalone Show Hint; adds Tutor auto-hint", () => {
    const examShell = read("src/components/layout/exam-shell.tsx");
    const examSession = read("src/app/exam-session/page.tsx");
    const tutorPanel = read("src/components/exam/TutorModePanel.tsx");

    // Duplicate calculator & navbar flag removed from ExamShell
    assert.ok(!examShell.includes('data-testid="desktop-flag-button"'), "Navbar flag button must be removed");
    assert.ok(!examShell.includes("Open Clinical Dosage and IV Calculator"), "Duplicate Calc button must be removed");
    assert.equal(
      (examShell.match(/data-testid="exam-calculator-button"/g) || []).length,
      1,
      "Exactly one navbar calculator button should remain in ExamShell"
    );

    // Standalone Show Hint button removed before Star question; question-level Star & Flag preserved
    assert.ok(!examSession.includes("<span>Show Hint</span>"), "Standalone Show Hint button must be removed");
    assert.ok(examSession.includes('aria-label="Star question"'), "Question-level Star button preserved");
    assert.ok(examSession.includes('aria-label="Flag question"'), "Question-level Flag button preserved");

    // TutorModePanel auto-reveals FirstHint once per question without duplicating
    assert.ok(tutorPanel.includes("autoHintAttemptedRef"), "TutorModePanel deduplicates auto-hint per question");
    assert.ok(tutorPanel.includes('stage: "FirstHint"'), "TutorModePanel requests FirstHint on answer selection");
    // Exam Mode never mounts TutorModePanel
    assert.ok(examSession.includes('deliveryMode === "Tutor"'), "TutorModePanel remains strictly gated to Tutor Mode");
  });

  it("2. Multi-blank CASE questions: supports independent multi-blank selection and positional/label parsing", () => {
    const blankSelect = read("src/components/exam/renderers/BlankSelectRenderer.tsx");
    assert.ok(blankSelect.includes("extractBlankKeyFromOption"), "Parses blank keys across label/data/link formats");
    assert.ok(blankSelect.includes("resolveGroupKeyForPlaceholder"), "Resolves positional fallback when labels are descriptive");
    assert.ok(blankSelect.includes("state.nodeIdx++"), "Generates unique keys per text node in HTML passages");
    assert.ok(blankSelect.includes("JSON.stringify({ BlankSelections: updated })"), "Submits complete BlankSelections payload");
  });

  it("3. Question position, 4 examination metrics, and redesigned navbar without active-session Results/Review buttons", () => {
    const examShell = read("src/components/layout/exam-shell.tsx");
    const examSession = read("src/app/exam-session/page.tsx");

    assert.ok(examShell.includes('data-testid="exam-navbar-metrics-desktop"'), "Desktop navbar middle metrics present");
    assert.ok(examShell.includes('data-testid="exam-navbar-metrics-mobile"'), "Mobile responsive metrics strip present");
    assert.ok(examShell.includes("Question {currentPos} of {provisionedCount}"), "Current position uses current question index");
    assert.ok(examShell.includes("Total:"), "Total Questions metric rendered");
    assert.ok(examShell.includes("Free:"), "Free Questions metric rendered");
    assert.ok(examShell.includes("Left:"), "Questions Left metric rendered");
    assert.ok(examShell.includes("Done:"), "Questions Done metric rendered");

    // Active assessment hides StageProgressBar (Results/Review) from navbar
    assert.ok(examSession.includes('stage !== "assessment" ? ('), "StageProgressBar omitted from active assessment navbar");
  });

  it("4. Settings icon opens Reference-B Exam Instructions & Help popup", () => {
    const examShell = read("src/components/layout/exam-shell.tsx");
    const instructionsModal = read("src/components/exam/ExamInstructionsModal.tsx");

    assert.ok(examShell.includes("setShowInstructions(true)"), "Settings icon opens ExamInstructionsModal");
    assert.ok(examShell.includes("<ExamInstructionsModal"), "ExamInstructionsModal rendered in ExamShell");
    assert.ok(instructionsModal.includes("Exam Instructions &amp; Help"), "Modal header matches Reference B");
    assert.ok(instructionsModal.includes("Got it, Resume Exam"), "Modal CTA matches Reference B");
    assert.ok(instructionsModal.includes('data-testid="backend-exam-instructions"'), "Renders backend-supplied instructions when present");
  });

  it("5. Backend-authoritative timer: stable interval, recovery elapsed calculation, and duplicate-submit guard", () => {
    const examShell = read("src/components/layout/exam-shell.tsx");
    const attemptStore = read("src/lib/attempts/attempt-store.ts");
    const examSession = read("src/app/exam-session/page.tsx");

    assert.ok(examShell.includes("onTimerExpiredRef"), "Uses ref for onTimerExpired to avoid interval teardown drift");
    assert.ok(examShell.includes("hasExpiredRef"), "Prevents duplicate timeout expiry callbacks");
    assert.ok(attemptStore.includes("computedRemaining"), "Recomputes remainingSeconds from startedAtUtc on recovery");
    assert.ok(examSession.includes("isSubmittingRef"), "Prevents duplicate submission calls");
  });

  it("6. Correct answers extraction covers all QuizNurse question types", () => {
    // Multi-blank BlankSelect
    const blankSelectAns = extractCanonicalCorrectAnswers(
      {
        questionType: "CaseBasedBlankSelect",
        options: [
          { id: "o1", label: "Blank 1", optionText: "Hypovolemia", isCorrect: true },
          { id: "o2", label: "Blank 1", optionText: "Hyperglycemia", isCorrect: false },
          { id: "o3", label: "Blank 2", optionText: "BP 84/52 mmHg", isCorrect: true },
        ],
      },
      null
    );
    assert.deepEqual(
      blankSelectAns.map((a) => `${a.label}: ${a.text}`),
      ["Blank 1: Hypovolemia", "Blank 2: BP 84/52 mmHg"]
    );

    // SATA (Multiple Response)
    const sataAns = extractCanonicalCorrectAnswers(
      {
        questionType: "MultipleSelect",
        options: [
          { id: "a", optionText: "Check airway", isCorrect: true },
          { id: "b", optionText: "Give oral fluids", isCorrect: false },
          { id: "c", optionText: "Monitor SpO2", isCorrect: true },
        ],
      },
      null
    );
    assert.deepEqual(sataAns.map((a) => a.text), ["Check airway", "Monitor SpO2"]);

    // Numeric Calculation
    const numericAns = extractCanonicalCorrectAnswers(
      {
        questionType: "NumericCalculation",
        correctAnswerMeta: { expectedNumeric: "125" },
      },
      null
    );
    assert.equal(numericAns[0].text, "125");

    // Matching
    const matchingAns = extractCanonicalCorrectAnswers(
      {
        questionType: "Matching",
        options: [{ id: "m1", optionText: "Furosemide" }],
        correctAnswerMeta: { correctMatches: { m1: "Loop diuretic" } },
      },
      null
    );
    assert.equal(matchingAns[0].label, "Furosemide");
    assert.equal(matchingAns[0].text, "Loop diuretic");

    // Ordered Response
    const orderedAns = extractCanonicalCorrectAnswers(
      {
        questionType: "OrderedResponse",
        options: [
          { id: "s1", optionText: "Wash hands" },
          { id: "s2", optionText: "Apply gloves" },
        ],
        correctAnswerMeta: { correctOrderIds: ["s1", "s2"] },
      },
      null
    );
    assert.deepEqual(orderedAns.map((a) => `${a.label}: ${a.text}`), [
      "Step 1: Wash hands",
      "Step 2: Apply gloves",
    ]);

    // Matrix Grid
    const matrixAns = extractCanonicalCorrectAnswers(
      {
        questionType: "MatrixMultipleSelect",
        matrix: {
          id: "mx1",
          rowCount: 1,
          columnCount: 2,
          rowHeaders: ["Fever"],
          columnHeaders: ["Indicated", "Contraindicated"],
          responseType: "multipleChoice",
          cells: [{ id: "c1", rowIndex: 0, columnIndex: 0, isCorrect: true }],
        },
      },
      null
    );
    assert.equal(matrixAns[0].label, "Fever");
    assert.equal(matrixAns[0].text, "Indicated");
  });

  it("7. Results display the most recent attempt regardless of API response order", () => {
    const attemptPage = read("src/app/learner/attempt/page.tsx");
    const historyRoute = read("src/app/api/attempts/history/route.ts");
    const loader = read("src/lib/attempts/live-exam-loader.ts");

    assert.ok(attemptPage.includes("latestCompleted"), "Learner attempt page sorts completed attempts newest-first");
    assert.ok(historyRoute.includes("b.submittedAtUtc ?? b.startedAtUtc"), "History API sorts by submittedAtUtc/startedAtUtc descending");
    assert.ok(loader.includes("sortedItems"), "Live exam loader sorts result records newest-first");
  });

  it("8. Logo visibility and backend-driven pathway/exam-body filters", () => {
    const logoSrc = read("src/components/brand/QuizNurseLogo.tsx");
    const examShell = read("src/components/layout/exam-shell.tsx");
    const tabsSrc = read("src/components/study/StudyLibraryCategoryTabs.tsx");

    assert.ok(logoSrc.includes("symbol: 34") && logoSrc.includes("symbol: 42"), "QuizNurseLogo sizes increased for QN monogram visibility");
    assert.ok(examShell.includes('<Logo size="md" variant="symbol"'), "ExamShell uses larger md symbol logo");
    assert.ok(tabsSrc.includes("APPROVED_PATHWAY_IDS"), "Pathways restricted to the 4 approved backend pathways");
    assert.ok(tabsSrc.includes("RN_ALLOWED_EXAM_BODY_SLOTS"), "RN exam bodies restricted to approved list");
    assert.ok(tabsSrc.includes("LPN_ALLOWED_EXAM_BODY_SLOTS"), "LPN exam bodies restricted to approved list");
    assert.ok(tabsSrc.includes('"ATI EXIT": 6') && tabsSrc.includes('"HESI EXIT": 7'), "ATI EXIT precedes HESI EXIT");
  });
});
