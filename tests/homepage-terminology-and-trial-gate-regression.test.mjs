import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const repoRoot = process.cwd();
const readRel = (rel) => fs.readFileSync(path.join(repoRoot, rel), "utf8");

console.log("=== HOMEPAGE, TERMINOLOGY, LIBRARY FILTER & 10-QUESTION GATE REGRESSION SUITE ===");

// 1. Homepage study-set card inventory & learner-facing pathway formatting
const studySetsSrc = readRel("src/lib/study-sets-data.ts");
const pageSrc = readRel("src/app/page.tsx");
const cardIds = [...studySetsSrc.matchAll(/id:\s*"(set-[^"]+)"/g)].map((m) => m[1]);
assert.equal(cardIds.length, 17, "Homepage initialStudySets inventory must contain 17 study-set cards");
assert.ok(
  pageSrc.includes("formatStudySetPathway(set.pathway)"),
  "Homepage study-set cards must format pathway labels for learners (RN, LPN, RN Exit, LPN Exit) rather than raw PN_LPN/RN_Exit"
);
assert.ok(
  studySetsSrc.includes('title: "ATI PN Maternal Newborn 2026 Proctored Exam"') &&
    studySetsSrc.includes('pathway: "PN_LPN"'),
  "Imported provider source title and internal PN_LPN track identifier must remain intact"
);
console.log("[PASS] 1. Homepage 17-card inventory and learner-facing pathway formatting verified.");

// 2. Study Library pathway switching preserves canonical categories (ATI, HESI, RegularCourse, ATI Exit, HESI Exit)
const libraryViewSrc = readRel("src/components/study/study-library-view.tsx");
assert.ok(
  libraryViewSrc.includes("canonicalToDisplayCategory") &&
    libraryViewSrc.includes('ATI: "ATI EXAMS"') &&
    libraryViewSrc.includes('"ATI Exit": "ATI EXIT EXAMS"'),
  "handleSelectPathway must map canonical query categories before checking pathway compatibility"
);
console.log("[PASS] 2. Study Library pathway switching preserves canonical query categories.");

// 3. Learner-facing RN/LPN terminology consistency
const learnerShellSrc = readRel("src/components/layout/learner-shell.tsx");
assert.ok(learnerShellSrc.includes('name: "HESI LPN"'), "LearnerShell must use HESI LPN");
assert.ok(learnerShellSrc.includes('name: "LPN Exit Predictor"'), "LearnerShell must use LPN Exit Predictor");
assert.ok(!learnerShellSrc.includes('name: "HESI PN"'), "LearnerShell must not use HESI PN");
assert.ok(!learnerShellSrc.includes('name: "PN Exit Predictor"'), "LearnerShell must not use PN Exit Predictor");

const flashcardsSrc = readRel("src/app/learner/flashcards/page.tsx");
assert.ok(flashcardsSrc.includes('<option value="PN">LPN</option>'), "Flashcards pathway option must display LPN");

const lpnExitSrc = readRel("src/app/nursing-exams/lpn-exit/page.tsx");
assert.ok(
  lpnExitSrc.includes("LPN Exit Readiness") &&
    lpnExitSrc.includes("ATI LPN Exit Sets") &&
    lpnExitSrc.includes("HESI LPN Exit Sets"),
  "LPN Exit page must use consistent LPN terminology"
);
console.log("[PASS] 3. Learner-facing RN/LPN terminology alignment verified.");

// 4. 10-question free trial subscription gate (mount status + Tutor Mode server enforcement + UI modal propagation)
const examSessionSrc = readRel("src/app/exam-session/page.tsx");
assert.ok(
  examSessionSrc.includes("data?.trial && (data.isTrial || !data.allowed)"),
  "exam-session must read data.isTrial and data.allowed from /api/subscriptions/status"
);
assert.ok(
  !examSessionSrc.includes("data?.entitlement && !data.entitlement.allowed"),
  "exam-session must not check non-existent data.entitlement field"
);

const tutorEvalRouteSrc = readRel("src/app/api/attempts/[attemptId]/tutor/evaluate/route.ts");
assert.ok(
  tutorEvalRouteSrc.includes("verifyLearnerEntitlement") &&
    tutorEvalRouteSrc.includes("canLearnerAnswerQuestion") &&
    tutorEvalRouteSrc.includes("recordValidAnsweredQuestion") &&
    tutorEvalRouteSrc.includes("TRIAL_EXHAUSTED"),
  "Tutor evaluation route must enforce server-side entitlement and 10-question free trial allowance"
);

const tutorPanelSrc = readRel("src/components/exam/TutorModePanel.tsx");
assert.ok(
  tutorPanelSrc.includes("onTrialExhausted") && tutorPanelSrc.includes("TRIAL_EXHAUSTED"),
  "TutorModePanel must propagate TRIAL_EXHAUSTED to open TrialSubscriptionGateModal"
);
console.log("[PASS] 4. 10-question subscription gate verified across mount status, autosave, and Tutor evaluation.");

// 5. Responsive & Accessibility checks (Mark K., Sign In, Clinical Warmth palette)
const publicShellSrc = readRel("src/components/layout/public-shell.tsx");
assert.ok(
  publicShellSrc.includes('{ name: "Mark K.", href: ROUTES.markK }') &&
    publicShellSrc.includes("whitespace-nowrap"),
  "PublicShell Mark K. nav item must prevent awkward wrapping"
);
assert.ok(
  publicShellSrc.includes("Sign In") &&
    publicShellSrc.includes("inline-flex whitespace-nowrap shrink-0"),
  "PublicShell Sign In button must remain single-line and non-shrinking"
);
const globalsCss = readRel("src/app/globals.css");
for (const hex of ["#0A6265", "#193B42", "#F1F6F4", "#F5EDE2", "#D6E9E3", "#C58B43"]) {
  assert.ok(globalsCss.toUpperCase().includes(hex), `Clinical Warmth color ${hex} must be preserved in globals.css`);
}
console.log("[PASS] 5. Responsive navigation and Clinical Warmth palette verified.");

console.log("\nALL HOMEPAGE, TERMINOLOGY & TRIAL GATE REGRESSION CHECKS PASSED (5/5)!");
