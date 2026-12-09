// tests/phase-e2a-renderers-and-two-col-cards.test.mjs
// QUIZNURSE — Phase E2-A: Question Renderer Responsiveness & Two-Column Card Grid Verification

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const repoRoot = process.cwd();
const readRel = (rel) => fs.readFileSync(path.join(repoRoot, rel), "utf8");

console.log("=== QUIZNURSE PHASE E2-A: QUESTION RENDERERS & TWO-COLUMN CARDS ===\n");

// 1. RichQuestionContent overflow & wrapping safeguards
const richSrc = readRel("src/components/exam/RichQuestionContent.tsx");
assert.ok(richSrc.includes("min-w-0 break-words leading-relaxed"), "RichQuestionContent must include min-w-0 break-words");
assert.ok(richSrc.includes("max-w-full overflow-x-auto"), "RichQuestionContent tables must wrap in max-w-full overflow-x-auto");
assert.ok(richSrc.includes("max-w-full rounded-lg"), "RichQuestionContent images must scale within max-w-full");
console.log("[PASS] 1. RichQuestionContent text wrapping, image scaling, and table scroll wrappers verified.");

// 2. SingleChoice & SATA (MultipleResponse) responsive option layout + review badge stacking
const singleSrc = readRel("src/components/exam/renderers/SingleChoiceRenderer.tsx");
assert.ok(singleSrc.includes("min-h-[48px]"), "SingleChoiceRenderer options must have >=48px touch height");
assert.ok(singleSrc.includes("flex-1 min-w-0 flex flex-col sm:flex-row"), "SingleChoiceRenderer must stack review badges on mobile");

const sataSrc = readRel("src/components/exam/renderers/MultipleResponseRenderer.tsx");
assert.ok(sataSrc.includes("min-h-[48px]"), "MultipleResponseRenderer options must have >=48px touch height");
assert.ok(sataSrc.includes("flex-1 min-w-0 flex flex-col sm:flex-row"), "MultipleResponseRenderer must stack review badges on mobile");
assert.ok(sataSrc.includes("validateSataSelection(question, value)"), "SATA validation contract must remain intact");
console.log("[PASS] 2. SingleChoice and SATA renderers preserve validation and stack review badges cleanly on mobile.");

// 3. Matching, BlankSelect, OrderedResponse, ShortAnswer, ExtendedResponse iOS-safe sizing & responsive controls
const matchingSrc = readRel("src/components/exam/renderers/MatchingRenderer.tsx");
assert.ok(matchingSrc.includes("w-full sm:w-auto sm:min-w-[200px]"), "MatchingRenderer select must be full-width on mobile and only min-w-[200px] on sm+");
assert.ok(matchingSrc.includes("text-base sm:text-xs"), "MatchingRenderer select must prevent iOS auto-zoom");

const blankSrc = readRel("src/components/exam/renderers/BlankSelectRenderer.tsx");
assert.ok(blankSrc.includes("w-full sm:w-auto sm:min-w-[220px]"), "BlankSelectRenderer select must be full-width on mobile");
assert.ok(blankSrc.includes("text-base sm:text-sm"), "BlankSelectRenderer select must prevent iOS auto-zoom");

const orderedSrc = readRel("src/components/exam/renderers/OrderedResponseRenderer.tsx");
assert.ok(orderedSrc.includes("h-10 w-10 sm:h-8 sm:w-8"), "OrderedResponseRenderer Up/Down controls must have >=40px mobile touch targets");
assert.ok(orderedSrc.includes("text-base sm:text-xs"), "OrderedResponseRenderer rank select must prevent iOS auto-zoom");

const shortSrc = readRel("src/components/exam/renderers/ShortAnswerRenderer.tsx");
assert.ok(shortSrc.includes("text-base sm:text-sm"), "ShortAnswerRenderer input must prevent iOS auto-zoom");

const extendedSrc = readRel("src/components/exam/renderers/ExtendedResponseRenderer.tsx");
assert.ok(extendedSrc.includes("text-base sm:text-sm"), "ExtendedResponseRenderer textarea must prevent iOS auto-zoom");
console.log("[PASS] 3. Matching, BlankSelect, OrderedResponse, ShortAnswer, and ExtendedResponse mobile sizing verified.");

// 4. MatrixGrid & MultipleTrueFalse table scroll wrappers & 44px touch targets
const matrixSrc = readRel("src/components/exam/renderers/MatrixGridRenderer.tsx");
assert.ok(matrixSrc.includes("min-h-[44px] min-w-[44px]"), "MatrixGridRenderer must provide 44px mobile touch targets around inputs");
assert.ok(matrixSrc.includes("overflow-x-auto"), "MatrixGridRenderer must preserve horizontal table scrolling");

const mtfSrc = readRel("src/components/exam/renderers/MultipleTrueFalseRenderer.tsx");
assert.ok(mtfSrc.includes("overflow-x-auto"), "MultipleTrueFalseRenderer must wrap its table in overflow-x-auto");
assert.ok(mtfSrc.includes("min-h-[44px] min-w-[44px]"), "MultipleTrueFalseRenderer must provide 44px mobile touch targets around radios");
console.log("[PASS] 4. MatrixGrid and MultipleTrueFalse responsive tables and 44px touch targets verified.");

// 5. Clinical/NGN & Media renderers (CaseStudy, BowTie, DragAndDrop, HighlightText, ImageBased, MultipleImageSelection, Hotspot)
const caseSrc = readRel("src/components/exam/renderers/CaseStudyRenderer.tsx");
assert.ok(caseSrc.includes("min-h-[44px] sm:min-h-0"), "CaseStudyRenderer exhibit tabs must provide 44px mobile touch targets");

const bowTieSrc = readRel("src/components/exam/renderers/BowTieRenderer.tsx");
assert.ok(bowTieSrc.includes("flex flex-col sm:flex-row sm:items-center sm:justify-between"), "BowTieRenderer buttons must stack review badges on mobile");

const dndSrc = readRel("src/components/exam/renderers/DragAndDropRenderer.tsx");
assert.ok(dndSrc.includes("flex flex-col sm:flex-row sm:items-center sm:justify-between"), "DragAndDropRenderer items must stack review badges on mobile");

const highlightSrc = readRel("src/components/exam/renderers/HighlightTextRenderer.tsx");
assert.ok(highlightSrc.includes("min-h-[44px] max-w-full text-left"), "HighlightTextRenderer chips must wrap safely with 44px mobile height");

const imgSrc = readRel("src/components/exam/renderers/ImageBasedRenderer.tsx");
assert.ok(imgSrc.includes("flex-1 min-w-0 flex flex-col sm:flex-row"), "ImageBasedRenderer options must stack review badges on mobile");

const misSrc = readRel("src/components/exam/renderers/MultipleImageSelectionRenderer.tsx");
assert.ok(misSrc.includes("flex flex-col sm:flex-row sm:items-center sm:justify-between"), "MultipleImageSelectionRenderer cards must stack review badges on mobile");

const hotspotSrc = readRel("src/components/exam/renderers/HotspotRenderer.tsx");
assert.ok(hotspotSrc.includes("flex-1 min-w-0 flex flex-col sm:flex-row"), "HotspotRenderer options must stack review badges on mobile");
console.log("[PASS] 5. CaseStudy, BowTie, DragAndDrop, HighlightText, ImageBased, MultipleImageSelection, and Hotspot renderers verified.");

// 6. One-column mobile subject card grid (F-11) & Clinical Warmth card polish + preserved E1 horizontal filter scrollers
const studyViewSrc = readRel("src/components/study/study-library-view.tsx");
const subjectGrid1ColMatches = [...studyViewSrc.matchAll(/grid-cols-1 sm:grid-cols-2 xl:grid-cols-3/g)];
assert.ok(subjectGrid1ColMatches.length >= 2, "StudyLibraryView must render 1-column mobile / 2-column sm+ grids for Subjects and Examinations");
assert.ok(studyViewSrc.includes("grid-cols-1 sm:grid-cols-2 xl:grid-cols-3"), "StudyLibraryView must render 1-column mobile and 2-column sm+ grid for Examinations");
assert.ok(studyViewSrc.includes("flex-nowrap items-center gap-2 overflow-x-auto"), "E1 Subject filter horizontal scroller must remain intact");

const statesSrc = readRel("src/components/study/StudyLibraryStates.tsx");
assert.ok(statesSrc.includes("grid-cols-1 sm:grid-cols-2 xl:grid-cols-3"), "Loading skeleton grid must match 1-column mobile / 2-column sm+ exam card layout");
assert.ok(statesSrc.includes("h-[38px] sm:h-7.5"), "Loading skeleton CTA placeholders must match 38px mobile CTA height");

const subjectCardSrc = readRel("src/components/study/SubjectCard.tsx");
assert.ok(subjectCardSrc.includes("flex h-full min-w-0 flex-col"), "SubjectCard must include min-w-0 for 2-column grid safety");
assert.ok(subjectCardSrc.includes('showBothButtons ? "grid-cols-2" : "grid-cols-1"'), "SubjectCard must keep RN and LPN CTAs side by side when both are shown and single-column otherwise");
assert.ok(subjectCardSrc.includes("max-w-[220px] justify-self-center"), "SubjectCard must preserve centered single-pathway CTA");
assert.ok(subjectCardSrc.includes("min-h-[38px] sm:min-h-0 sm:h-7.5"), "SubjectCard mobile pathway CTAs must use 38px mobile height and retain compact desktop height");
assert.ok(subjectCardSrc.includes("px-1 sm:px-2 py-1 whitespace-normal sm:whitespace-nowrap"), "SubjectCard CTAs must use compact mobile padding and safe wrapping");
assert.ok(!subjectCardSrc.includes("min-h-[44px]"), "SubjectCard must not retain previous 44px mobile CTA height");
assert.ok(!subjectCardSrc.includes("line-clamp-2"), "SubjectCard title must wrap naturally without hiding subject text on touch devices");

const studySetCardSrc = readRel("src/components/study/StudySetCard.tsx");
assert.ok(studySetCardSrc.includes("flex h-full min-w-0 flex-col"), "StudySetCard must include min-w-0 for 2-column grid safety");
assert.ok(studySetCardSrc.includes('<div className="w-full min-w-0">'), "StudySetCard CTA wrapper must enforce min-w-0");
assert.ok(!studySetCardSrc.includes("line-clamp-2"), "StudySetCard title must wrap naturally without truncating distinguishing exam suffixes");
assert.ok(studySetCardSrc.includes("dark:border-brand-teal/25"), "StudySetCard must preserve dark-mode Clinical Warmth classes");

const actionsSrc = readRel("src/components/study/StudySetCardActions.tsx");
assert.ok(actionsSrc.includes("Tutor Mode") && actionsSrc.includes("Exam Mode"), "Exam cards must preserve exactly Exam Mode and Tutor Mode");
assert.ok(!actionsSrc.includes("Practice Mode") && !actionsSrc.includes("Review Mode"), "Exam cards must not add Practice or Review buttons");
assert.ok(actionsSrc.includes("grid grid-cols-2 gap-1 sm:gap-1.5"), "Exam Mode and Tutor Mode must remain side by side in a 2-column CTA grid on mobile");
assert.ok(!actionsSrc.includes("grid-cols-1 sm:grid-cols-2"), "Exam card CTAs must not stack vertically on mobile");
assert.ok(actionsSrc.includes("w-full min-w-0 h-auto min-h-[38px] sm:min-h-0 sm:h-7.5"), "Exam card CTAs must use 38px mobile height and retain compact desktop height");
assert.ok(!actionsSrc.includes("min-h-[44px]"), "Exam card CTAs must not retain previous 44px mobile height");
assert.ok(actionsSrc.includes("px-1 sm:px-2.5 py-1"), "Exam card CTAs must use compact mobile horizontal padding");
assert.ok(actionsSrc.includes("leading-tight text-center rounded-md whitespace-normal sm:whitespace-nowrap"), "Exam card CTAs must center labels and prevent 320px horizontal clipping");
assert.ok(actionsSrc.includes("bg-brand-teal hover:bg-brand-tealDark text-white"), "Exam Mode must retain primary teal visual hierarchy");
assert.ok(actionsSrc.includes("border border-brand-teal/40 bg-brand-teal/15 text-brand-tealDark shadow-2xs"), "Tutor Mode must retain secondary translucent teal visual hierarchy");
assert.ok(actionsSrc.includes("dark:border-brand-teal/40 dark:bg-brand-teal/15 dark:text-teal-200"), "Tutor Mode must preserve dark-mode styling");
assert.ok(actionsSrc.includes('handleLaunchMode("Tutor"') && actionsSrc.includes('handleLaunchMode("Exam"'), "Existing Tutor and Exam launch handlers must remain intact");
assert.ok(actionsSrc.includes("isModeEnabled(studySet.modeAllowed"), "Existing mode eligibility checks must remain intact");
console.log("[PASS] 6. Two-column mobile card grids, compact side-by-side 38px CTAs, natural title wrapping, Clinical Warmth surfaces, and E1 horizontal scrollers verified.");

console.log("\nALL PHASE E2-A VERIFICATION TESTS PASSED (6/6)!");
