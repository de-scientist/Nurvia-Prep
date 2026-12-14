import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");

test("Phase B: Exam Mode SATA progression never blocks and hides correctness feedback", () => {
  const sessionSrc = read("src/app/exam-session/page.tsx");
  const sataRendererSrc = read("src/components/exam/renderers/MultipleResponseRenderer.tsx");

  assert.ok(
    sessionSrc.includes("const canAdvancePastCurrentQuestion = (_targetIndex: number): boolean =>"),
    "Exam Mode must allow advancing past SATA questions without blocking"
  );
  assert.ok(
    sessionSrc.includes('hideSataCount={deliveryMode === "Exam"}'),
    "Exam Mode must hide SATA count/hint banner"
  );
  assert.ok(
    sataRendererSrc.includes("const showSataGuidanceBanner = !hideSataCount || isReview;"),
    "SATA guidance banner must remain hidden in Exam Mode"
  );
  assert.ok(
    sataRendererSrc.includes("selectedIds.filter((id) => id !== optId)"),
    "SATA renderer must support deselecting previously selected options"
  );
});

test("Phase C: Multi-blank BlankSelect uses a shared BlankDropdown and stateless placeholder regex", () => {
  const blankSrc = read("src/components/exam/renderers/BlankSelectRenderer.tsx");

  assert.ok(blankSrc.includes("function BlankDropdown("), "Must use reusable BlankDropdown component");
  assert.ok(
    blankSrc.includes("const BLANK_PLACEHOLDER_TEST = new RegExp(BLANK_PLACEHOLDER_SOURCE, \"i\");"),
    "Must use non-global regex for .test() so Blank 2+ in HTML passages are never skipped"
  );
  assert.ok(
    blankSrc.includes("resolveBlankSelectedValue"),
    "Must resolve each blank independently without reverting cleared values to wasSelected"
  );
});

test("Phase D: First-ten popup triggers after Q10 and navigates to Results with Upgrade to continue CTA", () => {
  const sessionSrc = read("src/app/exam-session/page.tsx");
  const modalSrc = read("src/components/exam/TrialSubscriptionGateModal.tsx");
  const resultsSrc = read("src/components/exam/AssessmentResultsDashboard.tsx");

  assert.ok(
    sessionSrc.includes("!hasTriggeredTenthGateRef.current") &&
      sessionSrc.includes("answeredInSession >= gateThreshold"),
    "Popup must trigger immediately after 10th response is recorded and prevent duplicate triggers"
  );
  assert.ok(modalSrc.includes("Review Results"), "Modal must offer Review Results action");
  assert.ok(
    sessionSrc.includes("await handleSubmitExam()"),
    "Review Results must submit the 10-question session and navigate to Results without creating a new session"
  );
  assert.ok(
    resultsSrc.includes("Upgrade to continue") && resultsSrc.includes("isFreeLimited"),
    "Results page must display Upgrade to continue as primary CTA for restricted free-access sessions"
  );
});

test("Phase E & F: Independent Review Mode has zero Attempt ID or previous-attempt dependency", () => {
  const reviewRouteSrc = read("src/app/api/exams/[examId]/review-content/route.ts");
  const sessionSrc = read("src/app/exam-session/page.tsx");
  const workspaceSrc = read("src/components/exam/ReviewWorkspace.tsx");

  assert.ok(
    !reviewRouteSrc.includes("hasSavedResponses"),
    "Independent Review Mode must not require previous saved responses"
  );
  assert.ok(
    reviewRouteSrc.includes("learnerResponse: undefined") && reviewRouteSrc.includes("wasSelected: false"),
    "Independent Review Mode must never populate learnerResponse or wasSelected from previous attempts"
  );
  assert.ok(
    sessionSrc.includes("isIndependentReview={isReviewContent}"),
    "ReviewWorkspace must know when it is in independent Review Mode"
  );
  assert.ok(
    workspaceSrc.includes("Independent Review Mode"),
    "ReviewWorkspace must display independent Review Mode banner"
  );
});

test("Phase G: Attempt History analytics builds accurate metrics from backend attempts", async () => {
  const { buildAttemptHistorySeries } = await import("../src/lib/analytics/attempt-history-series.ts");
  const result = buildAttemptHistorySeries([
    {
      attemptId: "a1",
      examId: "e1",
      examTitle: "RN Fundamentals",
      status: "Graded",
      startedAtUtc: "2026-12-10T10:00:00Z",
      submittedAtUtc: "2026-12-10T10:30:00Z",
      totalQuestions: 50,
      totalAnswered: 40,
      totalCorrect: 30,
      totalWrong: 10,
      scorePercentage: 75,
    },
    // Duplicate attemptId (reopened) must not be double-counted
    {
      attemptId: "a1",
      examId: "e1",
      examTitle: "RN Fundamentals",
      status: "Graded",
      startedAtUtc: "2026-12-10T10:00:00Z",
      submittedAtUtc: "2026-12-10T10:30:00Z",
      totalQuestions: 50,
      totalAnswered: 40,
      totalCorrect: 30,
      totalWrong: 10,
      scorePercentage: 75,
    },
  ]);

  assert.equal(result.totals.examinationsAttempted, 1);
  assert.equal(result.totals.questionsAnswered, 40);
  assert.equal(result.totals.totalQuestionsAvailable, 50);
  assert.equal(result.totals.correctAnswers, 30);
  assert.equal(result.totals.incorrectAnswers, 10);
  assert.equal(result.points[0].unansweredQuestions, 10);
});

test("Phase H: Exam Session calculator is restricted to Standard Calculator only", () => {
  const examShellSrc = read("src/components/layout/exam-shell.tsx");
  assert.ok(examShellSrc.includes("<CustomMiniCalculator />"), "Standard Calculator must be present");
  assert.ok(!examShellSrc.includes("Dosage (D/H"), "Dosage Calculator must not be accessible in Exam Session");
  assert.ok(!examShellSrc.includes("IV Drip Rate"), "IV Drip Calculator must not be accessible in Exam Session");
});

test("Phase I: Responsive Exam Session UI/UX, font controls, and case-based tabular layout", () => {
  const examShellSrc = read("src/components/layout/exam-shell.tsx");
  const sessionSrc = read("src/app/exam-session/page.tsx");

  assert.ok(examShellSrc.includes('data-testid="exam-secondary-toolbar"'));
  assert.ok(examShellSrc.includes('data-testid="exam-bottom-navigation"'));
  assert.ok(sessionSrc.includes("A-") && sessionSrc.includes("A+") && sessionSrc.includes("Reset Font"));
  assert.ok(sessionSrc.includes("← Choose Different Exam"));
  assert.ok(sessionSrc.includes("Clear"));
});

test("Phase J: Email verification page removes duplicate navbar/PublicShell", () => {
  const authShellSrc = read("src/components/auth/auth-shell.tsx");
  const validateSrc = read("src/app/(web)/auth/validate/ValidateClient.tsx");

  assert.ok(authShellSrc.includes("includeShell = true"));
  assert.ok(validateSrc.includes('<AuthShell mode="verify" includeShell={false}>'));
});

test("Phase K: Exam card CTA ordering is Tutor Mode -> Exam Mode -> Review Mode", () => {
  const actionsSrc = read("src/components/study/StudySetCardActions.tsx");
  const tutorIdx = actionsSrc.indexOf('"Tutor Mode"');
  const examIdx = actionsSrc.indexOf('"Exam Mode"');
  const reviewIdx = actionsSrc.indexOf('"Review Mode"');

  assert.ok(tutorIdx > -1 && examIdx > tutorIdx && reviewIdx > examIdx, "CTAs must be ordered Tutor Mode, Exam Mode, Review Mode");
});

test("Phase L: Exam-body filters are sourced dynamically from backend", () => {
  const tabsSrc = read("src/components/study/StudyLibraryCategoryTabs.tsx");
  assert.ok(
    !tabsSrc.includes('getPathwayExamBodyCategories(selectedPathway)].map'),
    "Must not render hardcoded pathway exam-body list instead of backend filters"
  );
  assert.ok(tabsSrc.includes("examBodyOptions.map"), "Must render dynamic backend examBodyOptions");
});

test("Phase M: ATI TEAS and HESI A2 2026 pages fetch verified 2026 backend exams", () => {
  const teasSrc = read("src/app/teas/page.tsx");
  const hesiSrc = read("src/app/(web)/pages/exams/hesi-a2/page.tsx");
  const sectionSrc = read("src/components/study/Verified2026ExamsSection.tsx");

  assert.ok(teasSrc.includes('<Verified2026ExamsSection examFamily="ATI_TEAS" />'));
  assert.ok(hesiSrc.includes('<Verified2026ExamsSection examFamily="HESI_A2" />'));
  assert.ok(sectionSrc.includes("isVerified2026Exam"));
});
