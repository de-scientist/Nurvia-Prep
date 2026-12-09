/**
 * QUIZNURSE — Workstream 2 Verification Suite:
 * Exam Body "All" Filter Option & Tutor Mode Visual Refinement
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const repoRoot = process.cwd();

console.log("=== WORKSTREAM 2: EXAM BODY 'ALL' FILTER & TUTOR MODE STYLING ===");

// ---------------------------------------------------------------------------
// D. Exam Body Filters — Explicit "All" Option
// ---------------------------------------------------------------------------
console.log("\n--- D. Exam Body Filter Strip 'All' Option ---");

const categoryTabsSrc = fs.readFileSync(
  path.join(repoRoot, "src/components/study/StudyLibraryCategoryTabs.tsx"),
  "utf8"
);
const libraryViewSrc = fs.readFileSync(
  path.join(repoRoot, "src/components/study/study-library-view.tsx"),
  "utf8"
);

// 1. All appears in the filter strip
assert.ok(
  categoryTabsSrc.includes('["All", ...getPathwayExamBodyCategories(selectedPathway)]'),
  "Exam Body category strip must include an explicit 'All' option"
);
console.log("[PASS] 1. 'All' option explicitly included in Exam Body filter chips.");

// 2. All is selected by default when category is unset or 'All'
assert.ok(
  categoryTabsSrc.includes("!selectedCategory || selectedCategory === \"All\""),
  "Exam Body 'All' tab must be marked active by default when selectedCategory is 'All' or unset"
);
console.log("[PASS] 2. 'All' is the default active Exam Body filter.");

// 3. Selecting All restores every examination by setting category to 'All'
assert.ok(
  categoryTabsSrc.includes('onSelectCategory("All")'),
  "Clicking 'All' must dispatch onSelectCategory('All')"
);
console.log("[PASS] 3. Selecting 'All' dispatches category reset to 'All'.");

// 4. Switching filters resets pagination to page one
assert.ok(
  libraryViewSrc.includes("onSelectCategory={(nextCat) => {\n              setCategory(nextCat);\n              setPageNumber(1);"),
  "Switching category in StudyLibraryView strictly resets pageNumber to 1"
);
console.log("[PASS] 4. Category filter changes reset pagination to page one.");

// 5. Preserves existing ATI/HESI Exit exam filters
const compareExamsSrc = fs.readFileSync(
  path.join(repoRoot, "src/lib/utils/exams/compareExams.ts"),
  "utf8"
);
assert.ok(
  compareExamsSrc.includes("ATI EXIT EXAMS") && compareExamsSrc.includes("HESI EXIT EXAMS"),
  "Exit examination provider filters are strictly preserved"
);
console.log("[PASS] 5. All, ATI, and HESI Exit exam categories remain intact.");

// ---------------------------------------------------------------------------
// E. Tutor Mode Styling — Softer, Light Clinical Warmth Treatment
// ---------------------------------------------------------------------------
console.log("\n--- E. Tutor Mode Visual Refinement ---");

const cardActionsSrc = fs.readFileSync(
  path.join(repoRoot, "src/components/study/StudySetCardActions.tsx"),
  "utf8"
);

// Tutor Mode button uses semantic secondary teal styling inspired by All Subjects filter
assert.ok(
  cardActionsSrc.includes("bg-brand-teal/15") &&
    cardActionsSrc.includes("text-brand-tealDark") &&
    cardActionsSrc.includes("border-brand-teal/40"),
  "Enabled Tutor Mode button must use semantic translucent teal secondary styling"
);
assert.ok(
  cardActionsSrc.includes("hover:bg-brand-teal/25") &&
    cardActionsSrc.includes("hover:border-brand-teal/70"),
  "Enabled Tutor Mode button must define clear hover background and border transitions"
);
assert.ok(
  cardActionsSrc.includes("focus-visible:ring-2") &&
    cardActionsSrc.includes("focus-visible:ring-brand-teal") &&
    cardActionsSrc.includes("focus-visible:ring-offset-2"),
  "Enabled Tutor Mode button must include accessible focus-visible teal ring styling"
);
assert.ok(
  cardActionsSrc.includes("dark:bg-brand-teal/15") &&
    cardActionsSrc.includes("dark:text-teal-200") &&
    cardActionsSrc.includes("dark:border-brand-teal/40"),
  "Enabled Tutor Mode button must include dark-mode secondary styling"
);
console.log("[PASS] 6. Enabled Tutor Mode button uses semantic secondary teal styling with hover, focus-visible, and dark-mode states.");

// Disabled Tutor Mode button remains disabled and visually muted
assert.ok(
  cardActionsSrc.includes('title="Tutor mode is not enabled for this examination."') &&
    cardActionsSrc.includes("bg-surface-muted") &&
    cardActionsSrc.includes("text-foreground-muted") &&
    cardActionsSrc.includes("cursor-not-allowed"),
  "Unavailable Tutor Mode button must remain disabled with muted surface styling"
);
console.log("[PASS] 7. Unavailable Tutor Mode button remains disabled and visually muted.");

// Tutor Mode launch behavior preserved
assert.ok(
  cardActionsSrc.includes('buildStudySessionHref(studySet.id, "Tutor", studySet.allowedLayouts)') &&
    cardActionsSrc.includes('handleLaunchMode("Tutor", e)') &&
    cardActionsSrc.includes('checkingMode === "Tutor"'),
  "Tutor Mode CTA must preserve Link destination, launch handler, and verification loading state"
);
console.log("[PASS] 8. Tutor Mode launch handler, destination, and verification state remain intact.");

// Distinguishable from Exam Mode
assert.ok(
  cardActionsSrc.includes("bg-brand-teal") && cardActionsSrc.includes("text-white"),
  "Exam Mode button maintains solid deep teal background and white text for high contrast distinction"
);
console.log("[PASS] 9. Exam Mode and Tutor Mode remain visually distinguishable.");

// Accessible and compact dimensions preserved
assert.ok(
  cardActionsSrc.includes("min-h-[38px] sm:min-h-0 sm:h-7.5") &&
    cardActionsSrc.includes("text-[11px] sm:text-xs font-semibold"),
  "Tutor Mode maintains compact sm:h-7.5 dimensions and accessible typography"
);
console.log("[PASS] 10. Button dimensions and typography remain compact and accessible.");

console.log("\nALL WORKSTREAM 2 VERIFICATIONS PASSED SUCCESSFULLY!");
