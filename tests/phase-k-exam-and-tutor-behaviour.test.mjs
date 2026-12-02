import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { registerHooks } from "node:module";
import ts from "typescript";

const repoRoot = process.cwd();

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      const base = path.resolve(repoRoot, "src", specifier.slice(2));
      for (const ext of ["", ".ts", ".tsx", ".mjs", ".js"]) {
        const candidate = ext ? `${base}${ext}` : base;
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
          return { url: new URL(`file:///${candidate.replace(/\\/g, "/")}`).href, shortCircuit: true };
        }
      }
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url.endsWith(".ts") || url.endsWith(".tsx")) {
      const filePath = new URL(url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
      const source = fs.readFileSync(filePath, "utf8");
      const compiled = ts.transpileModule(source, {
        compilerOptions: {
          module: ts.ModuleKind.ESNext,
          target: ts.ScriptTarget.ES2022,
          jsx: ts.JsxEmit.Preserve,
          esModuleInterop: true,
        },
        fileName: filePath,
      });
      return { format: "module", source: compiled.outputText, shortCircuit: true };
    }
    return nextLoad(url, context);
  },
});

const { shouldSuppressDuplicateGeneralRationale } = await import(
  "../src/lib/attempts/rationale-deduplication.ts"
);
const { attemptStore } = await import("../src/lib/attempts/attempt-store.ts");

console.log("=== PHASE K: EXAM MODE INTEGRITY & TUTOR MODE BEHAVIOUR TEST SUITE ===");

// K.1 Tutor Mode fresh examination attempts preserve history & clear stale selections
{
  const examId = "exam-k1-test";
  const userId = "learner-k1";
  const historicalAttempt = {
    attemptId: `att-${examId}-1`,
    examId,
    examTitle: "Pharmacology Test",
    pathway: "RN",
    examCategory: "ATI",
    userId,
    deliveryMode: "Tutor",
    layoutMode: "Sequential",
    allowedLayouts: "Both",
    isTimed: false,
    timeLimitMinutes: 60,
    remainingSeconds: 3600,
    startedAtUtc: new Date().toISOString(),
    status: "Submitted",
    allowReview: true,
    configuredQuestionCount: 1,
    passingScorePercentage: 70,
    attemptNumber: 1,
    modePermissions: { canExam: true, canTutor: true, canReview: true, reviewReleased: true },
    isDurableBackendSynced: false,
    questions: [],
    savedResponses: { q1: { questionId: "q1", responseJson: '"opt-a"', isFlagged: false, updatedAtUtc: new Date().toISOString() } },
    tutorProgression: {},
    tutorConversations: {},
    tutorPracticeChecks: {},
  };

  attemptStore.setAttempt(historicalAttempt);
  const nextNum = attemptStore.allocateFreshAttemptNumber(userId, examId, 1);
  assert.equal(nextNum, 2, "Fresh attempt number must increment past existing historical attempt");
  assert.ok(attemptStore.getAttempt(userId, `att-${examId}-1`), "Historical attempt must remain preserved");

  const startRouteSrc = fs.readFileSync(
    path.join(repoRoot, "src/app/api/attempts/start/[examId]/route.ts"),
    "utf8"
  );
  assert.ok(
    startRouteSrc.includes("isFreshTutorAttempt") &&
      startRouteSrc.includes("allocateFreshAttemptNumber") &&
      startRouteSrc.includes("const initialSavedResponses = isFreshTutorAttempt ? {} : loaded.savedResponses;"),
    "Start attempt route must establish fresh Tutor attempts with clean responses while preserving historical attempts"
  );
  console.log("[PASS] K.1 Fresh Tutor attempts allocate distinct attempt IDs, clear stale selections, and preserve history");
}

// K.2 Tutor Mode duplicate rationale suppression
{
  // Exact / contained duplicate suppressed when detailed option breakdown exists
  assert.equal(
    shouldSuppressDuplicateGeneralRationale(
      "<p>Administer naloxone immediately to reverse opioid-induced respiratory depression.</p>",
      [
        { specificRationale: "Correct. Administer naloxone immediately to reverse opioid-induced respiratory depression." },
        { specificRationale: "Incorrect. Flumazenil reverses benzodiazepines, not opioids." },
      ]
    ),
    true,
    "Redundant general rationale duplicated in option breakdown must be suppressed"
  );

  // Distinct clinical context NOT duplicated in options is preserved
  assert.equal(
    shouldSuppressDuplicateGeneralRationale(
      "Always prioritize airway patency and oxygenation using the ABC framework before secondary assessments.",
      [
        { specificRationale: "Option A addresses hypotension." },
        { specificRationale: "Option B addresses blood glucose." },
      ]
    ),
    false,
    "Non-duplicate general rationale with distinct teaching must be preserved"
  );

  // When option rationales are empty, general rationale is NEVER suppressed
  assert.equal(
    shouldSuppressDuplicateGeneralRationale(
      "Potassium levels above 5.0 mEq/L require immediate cardiac monitoring.",
      [{ specificRationale: "" }, { specificRationale: "" }]
    ),
    false,
    "General rationale must be retained when per-option rationales are absent"
  );

  const tutorPanelSrc = fs.readFileSync(
    path.join(repoRoot, "src/components/exam/TutorModePanel.tsx"),
    "utf8"
  );
  assert.ok(
    tutorPanelSrc.includes("shouldSuppressDuplicateGeneralRationale") &&
      tutorPanelSrc.includes("Detailed Option Breakdown"),
    "TutorModePanel must deduplicate general rationale while preserving Detailed Option Breakdown"
  );
  console.log("[PASS] K.2 Tutor Mode removes duplicate rationales while retaining detailed option breakdown");
}

// K.3 Exam Mode strict integrity (NO immediate correctness/rationale leakage during active exam)
{
  const examSessionSrc = fs.readFileSync(
    path.join(repoRoot, "src/app/exam-session/page.tsx"),
    "utf8"
  );
  assert.ok(
    !examSessionSrc.includes("isAssessmentRevealed"),
    "Exam Mode must NEVER use isAssessmentRevealed to reveal correctness during active exam"
  );
  assert.ok(
    examSessionSrc.includes('const isActiveExamMode = deliveryMode === "Exam" && !isSubmitted && !isReviewContent;') &&
      examSessionSrc.includes("if (isActiveExamMode) return false;"),
    "reviewStateFor must strictly return false during active Exam Mode before submission"
  );
  assert.ok(
    examSessionSrc.includes('hideRationaleBox={deliveryMode === "Tutor" || !showReview}'),
    "Rationale box must remain hidden during active Exam Mode"
  );
  console.log("[PASS] K.3 Exam Mode strictly suppresses correctness, answer keys, and rationales until submission");
}

console.log("\nALL PHASE K EXAM & TUTOR BEHAVIOUR TESTS PASSED!");
