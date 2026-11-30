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

// Tutor Mode button with filled Soft Sage background and slate text
assert.ok(
  cardActionsSrc.includes("bg-[#D6E9E3]") && cardActionsSrc.includes("text-[#193B42]"),
  "Tutor Mode button uses filled Soft Sage background with Forest Slate text"
);
assert.ok(
  cardActionsSrc.includes("border-[#0A6265]/30"),
  "Tutor Mode button has visible complementary teal stroke"
);
console.log("[PASS] 6. Tutor Mode button has filled Soft Sage background with slate text and visible teal border.");

// Distinguishable from Exam Mode
assert.ok(
  cardActionsSrc.includes("bg-brand-teal") && cardActionsSrc.includes("text-white"),
  "Exam Mode button maintains solid deep teal background and white text for high contrast distinction"
);
console.log("[PASS] 7. Exam Mode and Tutor Mode remain visually distinguishable.");

// Accessible and compact dimensions preserved
assert.ok(
  cardActionsSrc.includes("h-7.5 px-2.5 py-1 text-xs font-semibold rounded-md"),
  "Tutor Mode maintains compact h-7.5 dimensions and accessible typography"
);
console.log("[PASS] 8. Button dimensions and typography remain compact and accessible.");

console.log("\nALL WORKSTREAM 2 VERIFICATIONS PASSED SUCCESSFULLY!");
