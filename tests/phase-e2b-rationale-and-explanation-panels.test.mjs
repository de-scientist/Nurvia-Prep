// tests/phase-e2b-rationale-and-explanation-panels.test.mjs
// QUIZNURSE — Phase E2-B: Rationale & Explanation Panels Verification Suite

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const repoRoot = process.cwd();
const readRel = (rel) => fs.readFileSync(path.join(repoRoot, rel), "utf8");

console.log("=== QUIZNURSE PHASE E2-B: RATIONALE & EXPLANATION PANELS ===\n");

// 1. RichQuestionContent clinical readability & preserved E2-A overflow contracts
const richSrc = readRel("src/components/exam/RichQuestionContent.tsx");
assert.ok(richSrc.includes("min-w-0 break-words leading-relaxed"), "RichQuestionContent must retain E2-A wrapping contract");
assert.ok(richSrc.includes("max-w-full overflow-x-auto"), "RichQuestionContent must retain table horizontal scroll wrapper");
assert.ok(richSrc.includes('domNode.name === "ul"') && richSrc.includes("list-disc pl-5"), "RichQuestionContent must style unordered lists for clinical explanations");
assert.ok(richSrc.includes('domNode.name === "ol"') && richSrc.includes("list-decimal pl-5"), "RichQuestionContent must style ordered lists for priority sequences");
assert.ok(richSrc.includes('domNode.name === "blockquote"'), "RichQuestionContent must style clinical callout blockquotes");
assert.ok(richSrc.includes('domNode.name === "strong" || domNode.name === "b"'), "RichQuestionContent must style emphasized clinical terminology");
console.log("[PASS] 1. RichQuestionContent clinical typography (lists, blockquotes, emphasis) and E2-A overflow safeguards verified.");

// 2. ReviewRationaleBox visual hierarchy, Clinical Warmth tokens, distractor clarity & accessibility
const rationaleSrc = readRel("src/components/exam/renderers/ReviewRationaleBox.tsx");
assert.ok(rationaleSrc.includes('data-review-rationale="true"'), "ReviewRationaleBox must keep data-review-rationale attribute");
assert.ok(rationaleSrc.includes("<section") && rationaleSrc.includes("aria-labelledby={headingId}"), "ReviewRationaleBox must expose semantic section landmark with heading linkage");
assert.ok(rationaleSrc.includes("bg-clinical-mist/75") && rationaleSrc.includes("border-clinical-sage/90"), "ReviewRationaleBox must use Clinical Warmth surface tokens");
assert.ok(rationaleSrc.includes("bg-clinical-sand/75") && rationaleSrc.includes("border-clinical-amber/35"), "ReviewRationaleBox learning objectives must use Clinical Warmth Sand/Amber tokens");
assert.ok(rationaleSrc.includes("max-w-[72ch]"), "ReviewRationaleBox must constrain clinical prose width for desktop readability");
assert.ok(rationaleSrc.includes("optionLetterById"), "ReviewRationaleBox must link distractor cards to answer choice letters");
assert.ok(rationaleSrc.includes("Correct Key") && rationaleSrc.includes("Distractor") && rationaleSrc.includes("Your Choice"), "ReviewRationaleBox must distinguish Correct Key, Distractor, and Your Choice");
assert.ok(rationaleSrc.includes("min-h-[44px] sm:min-h-[36px]"), "ReviewRationaleBox Ask Tutor CTA must preserve >=44px mobile touch targets");
assert.ok(rationaleSrc.includes("focus-visible:ring-2"), "ReviewRationaleBox Ask Tutor CTA must provide visible keyboard focus indicators");
console.log("[PASS] 2. ReviewRationaleBox Clinical Warmth hierarchy, distractor cards, readable measure, and touch/focus accessibility verified.");

// 3. TutorModePanel pedagogical preservation & clinical readability enhancements
const tutorPanelSrc = readRel("src/components/exam/TutorModePanel.tsx");
const hintIdx = tutorPanelSrc.indexOf("1. Hint");
const correctIdx = tutorPanelSrc.indexOf("2. Correct Answers");
const rationaleIdx = tutorPanelSrc.indexOf("3. Rationale");
assert.ok(hintIdx > 0 && hintIdx < correctIdx && correctIdx < rationaleIdx, "TutorModePanel must preserve exact 1. Hint -> 2. Correct Answers -> 3. Rationale order");
assert.ok(tutorPanelSrc.includes("Select your answer before viewing the learning guidance."), "TutorModePanel must preserve locked guidance warning");
assert.ok(tutorPanelSrc.includes("blur-[5px]"), "TutorModePanel must preserve blurred locked states");
assert.ok(tutorPanelSrc.includes("Evaluating your answer…"), "TutorModePanel must render clean evaluating status copy");
assert.ok(tutorPanelSrc.includes("bg-clinical-mist/70") && tutorPanelSrc.includes("bg-clinical-sand/75"), "TutorModePanel must use Clinical Warmth surfaces");
assert.ok(tutorPanelSrc.includes("max-w-[72ch]"), "TutorModePanel must constrain explanation reading measure");
assert.ok(tutorPanelSrc.includes("Correct Key") && tutorPanelSrc.includes("Distractor") && tutorPanelSrc.includes("Your Choice"), "TutorModePanel option breakdown must clearly identify Correct Key, Distractor, and Your Choice");
assert.ok(tutorPanelSrc.includes("min-h-[48px]"), "TutorModePanel locked panels must maintain accessible touch height");
console.log("[PASS] 3. TutorModePanel 3-section pedagogy, locked states, Clinical Warmth hierarchy, and distractor breakdown verified.");

// 4. ContextualTutorWorkspace (Deep Tutor Workspace) expandable/collapsible accessibility & mobile ergonomics
const contextualSrc = readRel("src/components/exam/ContextualTutorWorkspace.tsx");
assert.ok(contextualSrc.includes("aria-expanded={showContextPanel}"), "Clinical Context toggle must expose aria-expanded state");
assert.ok(contextualSrc.includes("aria-controls={`tutor-context-panel-${question.questionId}`}"), "Clinical Context toggle must link via aria-controls");
assert.ok(contextualSrc.includes('showContextPanel ? "Hide" : "Show"'), "Clinical Context toggle must clearly indicate expanded/collapsed state");
assert.ok(contextualSrc.includes("aria-expanded={showOfficialRationale}"), "Official Rationale toggle must expose aria-expanded state");
assert.ok(contextualSrc.includes("text-base sm:text-sm"), "Deep Tutor follow-up textarea must use >=16px mobile text to prevent iOS auto-zoom");
assert.ok(contextualSrc.includes('data-testid="tutor-answer-state-banner"'), "Deep Tutor Workspace must preserve answer-state banner contract");
assert.ok(contextualSrc.includes("max-w-[72ch]"), "Deep Tutor coaching conversation must constrain prose measure");
console.log("[PASS] 4. ContextualTutorWorkspace accessible expandable triggers, coaching readability, and iOS-safe input verified.");

// 5. ReviewWorkspace responsive prev/next bar & mobile card safety
const reviewWsSrc = readRel("src/components/exam/ReviewWorkspace.tsx");
assert.ok(reviewWsSrc.includes("flex flex-col sm:flex-row sm:items-center sm:justify-between"), "ReviewWorkspace sequential prev/next bar must stack cleanly on mobile");
assert.ok(reviewWsSrc.includes("grid grid-cols-2 sm:contents gap-2"), "ReviewWorkspace mobile prev/next buttons must fit side-by-side without 320px overflow");
assert.ok(reviewWsSrc.includes("min-h-[44px] sm:min-h-[38px]"), "ReviewWorkspace prev/next buttons must provide >=44px mobile touch targets");
console.log("[PASS] 5. ReviewWorkspace responsive sequential navigation bar and touch targets verified.");

// 6. Assessment Mode & Tutor Mode isolation preserved in exam-session
const examSessionSrc = readRel("src/app/exam-session/page.tsx");
assert.ok(
  examSessionSrc.includes('const isActiveExamMode = deliveryMode === "Exam" && !isSubmitted && !isReviewContent;') &&
    examSessionSrc.includes("if (isActiveExamMode) return false;"),
  "Exam Mode must suppress premature feedback before submission"
);
assert.ok(examSessionSrc.includes('hideRationaleBox={deliveryMode === "Tutor" || !showReview}'), "Tutor Mode must keep ReviewRationaleBox hidden in favor of TutorModePanel");
assert.ok(!examSessionSrc.includes("Submit Question") && !examSessionSrc.includes("Submit Answer"), "Assessment Mode must not reintroduce an individual question Submit button");
console.log("[PASS] 6. Assessment Mode and Tutor Mode behavioral isolation verified.");

console.log("\nALL PHASE E2-B VERIFICATION TESTS PASSED (6/6)!");
