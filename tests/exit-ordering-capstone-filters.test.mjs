/**
 * Exit Examination Classification, Capstone, and Exam Body Filters Test Suite
 * Covers:
 * 1. Capstone classification: Capstone is an ordinary subject, NOT an Exit examination
 * 2. Exit examination ordering: ATI Exit first, then HESI Exit
 * 3. Descending chronological ordering: 2026 before 2025 before 2024 before 2023
 * 4. Exact 6 Exam Body filter categories per pathway (RN vs LPN)
 * 5. Strict mutual exclusivity: RN has GENERAL (no KAP-LAN), LPN has KAP-LAN (no GENERAL)
 * 6. Responsive non-scrolling wrapping layout
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const repoRoot = process.cwd();

console.log("=== EXIT EXAMINATIONS, CAPSTONE & EXAM BODY FILTERS TEST SUITE ===");

// 1. Capstone Subject Classification Verification
console.log("\n--- 1. Capstone Subject Classification ---");
const currConsolSrc = fs.readFileSync(
  path.join(repoRoot, "src/lib/study-library/curriculum-consolidation.ts"),
  "utf8"
);
const apiClientSrc = fs.readFileSync(
  path.join(repoRoot, "src/lib/api-client.ts"),
  "utf8"
);

assert.ok(
  currConsolSrc.includes("EXIT_NAME_PATTERN = /\\b(exit|predictor)\\b/i"),
  "EXIT_NAME_PATTERN must not include capstone"
);
assert.ok(
  apiClientSrc.includes("titleExit = /\\b(exit|predictor)\\b/i.test(rawTitle) && !/\\bcapstone\\b/i.test(rawTitle)"),
  "api-client titleExit must not match capstone"
);
assert.ok(
  apiClientSrc.includes("!/\\bcapstone\\b/i.test"),
  "api-client isExit must explicitly exclude capstone"
);
console.log("[PASS] Capstone is strictly classified as an ordinary subject, never an Exit examination.");

// 2. Exit Examination Classification & Ordering Verification
console.log("\n--- 2. Exit Examination Ordering (ATI First, Then HESI, Descending Year) ---");
const {
  compareExitExams,
  isExitExam,
  isAtiBody,
  isHesiBody,
  extractExamYear,
  getLatestSourceYear,
  getLatestExamYear,
} = await import("../src/lib/utils/exams/compareExams.ts");

// Verify Year Extraction
assert.strictEqual(extractExamYear({ title: "ATI RN Comprehensive Exit 2026" }), 2026);
assert.strictEqual(extractExamYear({ title: "HESI PN Exit Exam Fall 2025" }), 2025);
assert.strictEqual(extractExamYear({ academicYear: "2024", title: "ATI Exit" }), 2024);
assert.strictEqual(extractExamYear({ title: "Regular Exam with No Year" }), 0);
// Verify latest-year aggregation across consolidated source records.
assert.strictEqual(
  getLatestSourceYear([
    { year: 2024 },
    { year: 2026 },
    { year: 2025 },
  ]),
  2026,
  "Consolidated subjects must use the newest available source year"
);

assert.strictEqual(
  getLatestSourceYear([
    { year: null },
    { year: 2023 },
    { year: null },
  ]),
  2023,
  "Null source years must not override a valid year"
);

assert.strictEqual(
  getLatestSourceYear([
    { year: null },
    { year: null },
  ]),
  null,
  "A subject without source years must retain a null academic year"
);

assert.strictEqual(
  getLatestSourceYear([
    { year: 2024 },
    { year: Number.NaN },
    { year: 2026 },
  ]),
  2026,
  "Invalid numeric years must not override valid source years"
);

console.log("[PASS] Consolidated source year always uses the latest valid year.");

// Verify academic year is aggregated from individual RN and LPN exams.
assert.strictEqual(
  getLatestExamYear([
    { academicYear: 2024 },
    { academicYear: 2026 },
    { academicYear: 2025 },
  ]),
  2026,
  "Consolidated cards must use the latest academic year among individual exams"
);

assert.strictEqual(
  getLatestExamYear([
    { academicYear: "2024" },
    { academicYear: "2025/2026" },
    { year: 2025 },
  ]),
  2026,
  "Exam-year aggregation must support numeric strings and academic-year ranges"
);

assert.strictEqual(
  getLatestExamYear([
    { academicYear: null },
    { academicYear: "invalid" },
    { academicYear: 2023 },
  ]),
  2023,
  "Missing and invalid exam years must not override a valid exam year"
);

assert.strictEqual(
  getLatestExamYear([
    { academicYear: null, title: "ATI Exit 2026" },
    { year: "invalid" },
    { createdAt: "2026-11-30T08:00:00.000Z" },
  ]),
  null,
  "Creation dates and titles must not override explicitly missing or invalid academic-year fields"
);

assert.strictEqual(
  getLatestExamYear([
    { title: "ATI RN Exit Exam 2025" },
    { title: "HESI RN Exit Exam 2026" },
  ]),
  2026,
  "Title-year fallback must work when no dedicated academic-year field exists"
);

console.log("[PASS] Consolidated card year is derived from the latest valid individual exam year.");

// Verify Capstone is never an Exit exam
assert.strictEqual(isExitExam({ title: "RN Nursing Capstone Senior Practicum" }), false);
assert.strictEqual(isExitExam({ title: "ATI Exit Predictor Exam 2026" }), true);
assert.strictEqual(isExitExam({ title: "HESI Exit Exam 2025" }), true);

// Verify Sorting Order: ATI first, then HESI, then descending year
const sampleExitExams = [
  { id: "hesi-2024", title: "HESI RN Exit Exam 2024", category: "HESI" },
  { id: "ati-2024", title: "ATI RN Comprehensive Predictor 2024", category: "ATI" },
  { id: "hesi-2026", title: "HESI RN Exit Exam 2026", category: "HESI" },
  { id: "ati-2026", title: "ATI RN Comprehensive Predictor 2026", category: "ATI" },
  { id: "ati-2025", title: "ATI RN Comprehensive Predictor 2025", category: "ATI" },
  { id: "hesi-2025", title: "HESI RN Exit Exam 2025", category: "HESI" },
  { id: "ati-2023", title: "ATI RN Comprehensive Predictor 2023", category: "ATI" },
  { id: "hesi-2023", title: "HESI RN Exit Exam 2023", category: "HESI" },
];

const sorted = [...sampleExitExams].sort(compareExitExams);
const sortedTitles = sorted.map((e) => e.title);

assert.deepStrictEqual(sortedTitles, [
  "ATI RN Comprehensive Predictor 2026",
  "ATI RN Comprehensive Predictor 2025",
  "ATI RN Comprehensive Predictor 2024",
  "ATI RN Comprehensive Predictor 2023",
  "HESI RN Exit Exam 2026",
  "HESI RN Exit Exam 2025",
  "HESI RN Exit Exam 2024",
  "HESI RN Exit Exam 2023",
]);
console.log("[PASS] Exit examinations correctly sort ATI first, then HESI, in descending chronological order.");

// Verify creation-date ordering within providers while preserving ATI priority.
const recencyExitExams = [
  {
    id: "hesi-newest",
    title: "HESI RN Exit Exam 2026",
    category: "HESI",
    academicYear: 2026,
    createdAt: "2026-11-30T08:00:00.000Z",
  },
  {
    id: "ati-older-date",
    title: "ATI RN Exit Exam 2026",
    category: "ATI",
    academicYear: 2026,
    createdAt: "2026-11-20T08:00:00.000Z",
  },
  {
    id: "ati-recent",
    title: "ATI RN Exit Exam 2023",
    category: "ATI",
    academicYear: 2023,
    createdAt: "2026-11-29T08:00:00.000Z",
  },
  {
    id: "ati-same-date-newer-year",
    title: "ATI RN Exit Exam 2025",
    category: "ATI",
    academicYear: 2025,
    createdAt: "2026-11-29T08:00:00.000Z",
  },
  {
    id: "ati-undated",
    title: "ATI RN Exit Exam 2024",
    category: "ATI",
    academicYear: 2024,
    createdAt: null,
  },
];

const recencySorted = [...recencyExitExams].sort(compareExitExams);

assert.deepStrictEqual(
  recencySorted.map((exam) => exam.id),
  [
    "ati-same-date-newer-year",
    "ati-recent",
    "ati-older-date",
    "ati-undated",
    "hesi-newest",
  ],
  "ATI must always precede HESI; within each provider, newest creation date must come first, with academic year as the tie-breaker"
);

console.log("[PASS] Newest-first creation ordering respects ATI-before-HESI provider priority.");
// 3. Exam Body Filters Verification
console.log("\n--- 3. Pathway-Specific Exam Body Filters ---");
const {
  RN_EXAM_BODY_CATEGORIES,
  LPN_EXAM_BODY_CATEGORIES,
  getPathwayExamBodyCategories,
} = await import("../src/lib/utils/exams/compareExams.ts");

// RN Expected Array
const expectedRn = [
  "ATI EXAMS",
  "HESI EXAMS",
  "EXAMPLIFY EXAMS",
  "GENERAL EXAMS",
  "ATI EXIT EXAMS",
  "HESI EXIT EXAMS",
];

// LPN Expected Array
const expectedLpn = [
  "ATI EXAMS",
  "HESI EXAMS",
  "EXAMPLIFY EXAMS",
  "KAP-LAN EXAMS",
  "ATI EXIT EXAMS",
  "HESI EXIT EXAMS",
];

assert.deepStrictEqual([...RN_EXAM_BODY_CATEGORIES], expectedRn, "RN categories must match exact specification");
assert.deepStrictEqual([...LPN_EXAM_BODY_CATEGORIES], expectedLpn, "LPN categories must match exact specification");
assert.strictEqual(RN_EXAM_BODY_CATEGORIES.length, 6, "RN must have exactly six categories");
assert.strictEqual(LPN_EXAM_BODY_CATEGORIES.length, 6, "LPN must have exactly six categories");

// Pathway exclusivity
assert.ok(!RN_EXAM_BODY_CATEGORIES.includes("KAP-LAN EXAMS"), "RN must NEVER display KAP-LAN EXAMS");
assert.ok(RN_EXAM_BODY_CATEGORIES.includes("GENERAL EXAMS"), "RN must display GENERAL EXAMS");
assert.ok(!LPN_EXAM_BODY_CATEGORIES.includes("GENERAL EXAMS"), "LPN must NEVER display GENERAL EXAMS");
assert.ok(LPN_EXAM_BODY_CATEGORIES.includes("KAP-LAN EXAMS"), "LPN must display KAP-LAN EXAMS");

// Dynamic resolver
assert.deepStrictEqual(getPathwayExamBodyCategories("RN"), expectedRn);
assert.deepStrictEqual(getPathwayExamBodyCategories("PN_LPN"), expectedLpn);
assert.deepStrictEqual(getPathwayExamBodyCategories("LPN"), expectedLpn);

// 4. Verify Horizontal Scroller in CategoryTabs for Exam Body Filters (Section 5.1)
console.log("\n--- 4. Horizontal Scrolling Filter Strip Layout ---");
const categoryTabsSrc = fs.readFileSync(
  path.join(repoRoot, "src/components/study/StudyLibraryCategoryTabs.tsx"),
  "utf8"
);

assert.ok(
  categoryTabsSrc.includes("overflow-x-auto"),
  "Exam Body filters must contain a horizontal scroller (overflow-x-auto)"
);
assert.ok(
  categoryTabsSrc.includes("whitespace-nowrap shrink-0"),
  "Exam Body filter chips must not wrap individually (whitespace-nowrap shrink-0)"
);
console.log("[PASS] Exam Body filters use a compact horizontal scroller with smooth scrolling and unobtrusive scrollbar.");

console.log("\nALL EXIT, CAPSTONE & EXAM BODY FILTER TESTS PASSED!");
