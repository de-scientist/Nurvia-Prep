import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const repoRoot = process.cwd();
const tutorSrc = fs.readFileSync(
  path.join(repoRoot, "src/components/exam/ContextualTutorWorkspace.tsx"),
  "utf8"
);

console.log("=== TUTOR BACK TO ASSESSMENT POSITION & STYLING TESTS ===");

const matches = tutorSrc.match(/onReturnToReview/g) || [];
assert.equal(matches.length, 3, "onReturnToReview appears only in interface, destructuring, and the single bottom button (no duplicates)");

const coachingIdx = tutorSrc.indexOf("Coaching Conversation");
const buttonIdx = tutorSrc.indexOf('data-testid="tutor-back-to-assessment"');
assert.ok(coachingIdx !== -1 && buttonIdx !== -1 && buttonIdx > coachingIdx, "Back to Assessment button appears at the bottom after Coaching Conversation");
assert.ok(tutorSrc.includes("#C58B43"), "Back to Assessment uses QuizNurse orange #C58B43");

console.log("[PASS] Tutor Mode Back to Assessment button verified.");
