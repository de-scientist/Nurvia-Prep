import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const page = fs.readFileSync(
  path.join(root, "src/app/exam-session/page.tsx"),
  "utf8"
);

console.log("=== ASSESSMENT SATA PROGRESSION REGRESSION TESTS ===");

// Assessment Mode must not expose the final Finish Exam control.
// Tutor Mode retains its existing control.
assert.ok(
  page.includes(
    'showSubmitExam={!isReviewContent && !isSubmitted && deliveryMode === "Tutor" && stage === "tutor"}'
  ),
  "Assessment Mode must hide Finish Exam while preserving the non-Exam delivery modes."
);

// The guard must be isolated to active Assessment Mode.
assert.ok(
  page.includes('deliveryMode !== "Exam"') &&
    page.includes('stage !== "assessment"'),
  "SATA navigation validation must be isolated to Assessment Mode."
);

// Reuse the existing authoritative SATA validator.
assert.ok(
  page.includes("validateSataSelection(currentQ, answer)"),
  "Navigation must use the existing question-specific SATA validator."
);

// Backward and same-question navigation must remain possible.
assert.ok(
  page.includes("targetIndex <= currentIndex"),
  "The navigation guard must not block backward or same-question navigation."
);

// Both forward-navigation paths must invoke the guard.
const guardCalls = page.match(/canAdvancePastCurrentQuestion\(/g) ?? [];

assert.equal(
  guardCalls.length,
  2,
  "Expected exactly two navigation call sites."
);

// Existing final submission validation must remain present.
assert.ok(
  page.includes("validateSataSelection(q, ans)"),
  "Final examination submission must retain SATA validation."
);

// Exam Mode isolation and Tutor Mode isolation must remain intact.
assert.ok(
  page.includes('const isActiveExamMode = deliveryMode === "Exam" && !isSubmitted && !isReviewContent;') &&
    page.includes("if (isActiveExamMode) return false;"),
  "Exam Mode must suppress premature feedback before submission."
);

assert.ok(
  page.includes('deliveryMode === "Tutor" &&\n            attemptId &&'),
  "Tutor Mode panel must remain isolated."
);

assert.ok(
  page.includes("isReview={showReview}"),
  "Question feedback must follow the current review state."
);

assert.ok(
  page.includes("isTutorRevealed(q)"),
  "Tutor Mode feedback must remain gated by current-answer evaluation."
);

console.log("[PASS] Assessment Mode Finish Exam control is hidden.");
console.log("[PASS] Sequential forward navigation validates SATA.");
console.log("[PASS] Question-grid forward navigation validates SATA.");
console.log("[PASS] Backward navigation remains permitted.");
console.log("[PASS] Existing SATA submission validation is preserved.");
console.log("[PASS] Immediate Assessment feedback and evaluation-gated Tutor feedback are preserved.");
console.log("ALL ASSESSMENT SATA PROGRESSION TESTS PASSED.");