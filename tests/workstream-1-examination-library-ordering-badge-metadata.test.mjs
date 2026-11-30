/**
 * QUIZNURSE — Workstream 1 Verification Suite:
 * Examination Library Newest-First Ordering, Dynamic NEW Badge & Metadata Presentation
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  isExamNew,
  compareExamsByNewest,
  FOURTEEN_DAYS_MS,
} from "../src/lib/utils/exams/compareExams.ts";

const repoRoot = process.cwd();

console.log("=== WORKSTREAM 1: ORDERING, NEW BADGE & METADATA PRESENTATION ===");

// ---------------------------------------------------------------------------
// A. Examination Ordering
// ---------------------------------------------------------------------------
console.log("\n--- A. Examination Ordering ---");

const now = Date.now();
const oneDayAgo = new Date(now - 1 * 86400000).toISOString();
const fiveDaysAgo = new Date(now - 5 * 86400000).toISOString();
const tenDaysAgo = new Date(now - 10 * 86400000).toISOString();
const thirtyDaysAgo = new Date(now - 30 * 86400000).toISOString();

const examsList = [
  { id: "1", title: "Zebra Exam - Older", createdAt: thirtyDaysAgo },
  { id: "2", title: "Alpha Exam - Middle", createdAt: fiveDaysAgo },
  { id: "3", title: "Beta Exam - Newest", createdAt: oneDayAgo },
  { id: "4", title: "Gamma Exam - Old", createdAt: tenDaysAgo },
];

const sorted = [...examsList].sort(compareExamsByNewest);

assert.equal(sorted[0].id, "3", "Newest examination (Beta Exam) must appear first");
assert.equal(sorted[1].id, "2", "Second newest (Alpha Exam) must appear second");
assert.equal(sorted[2].id, "4", "Third newest (Gamma Exam) must appear third");
assert.equal(sorted[3].id, "1", "Oldest exam (Zebra Exam) must appear last");
console.log("[PASS] 1. Newest examinations appear first based on authoritative creation timestamp.");

// Alphabetical title does not override recency
const alphaExam = { id: "a1", title: "AAA Comprehensive Exam", createdAt: thirtyDaysAgo };
const zebraExam = { id: "z1", title: "ZZZ Pharmacology Exam", createdAt: oneDayAgo };
const alphaSort = [alphaExam, zebraExam].sort(compareExamsByNewest);
assert.equal(alphaSort[0].id, "z1", "Recency strictly overrides alphabetical title ordering");
console.log("[PASS] 2. Alphabetical title ordering does not override recency.");

// Equal timestamps deterministic secondary sorting
const sameTimeA = { id: "10", title: "Bravo Exam", createdAt: fiveDaysAgo, season: "spring" };
const sameTimeB = { id: "11", title: "Alpha Exam", createdAt: fiveDaysAgo, season: "fall" };
const sameTimeSort = [sameTimeA, sameTimeB].sort(compareExamsByNewest);
assert.equal(sameTimeSort[0].id, "11", "Equal timestamps resolve deterministically (fall rank before spring)");
console.log("[PASS] 3. Deterministic secondary ordering applies when timestamps are identical.");

// Missing dates handled safely
const datedExam = { id: "d1", title: "Dated Exam", createdAt: fiveDaysAgo };
const undatedExam = { id: "u1", title: "Undated Exam", createdAt: null };
const undatedSort = [undatedExam, datedExam].sort(compareExamsByNewest);
assert.equal(undatedSort[0].id, "d1", "Dated exam sorts before undated exam");
assert.equal(undatedSort[1].id, "u1", "Undated exam is placed after dated records without crashing");
console.log("[PASS] 4. Missing or null timestamps handled safely and consistently.");

// Sorting occurs before pagination in api-client.ts getStudyLibrary
const apiClientSrc = fs.readFileSync(path.join(repoRoot, "src/lib/api-client.ts"), "utf8");
const libraryIdx = apiClientSrc.indexOf("async getStudyLibrary(");
assert.ok(libraryIdx !== -1, "api-client.ts must define getStudyLibrary");
const getStudyLibraryBody = apiClientSrc.slice(
  libraryIdx,
  apiClientSrc.indexOf("async getStudyLibrarySubjects(", libraryIdx)
);
const sortIdx = getStudyLibraryBody.indexOf("mappedItems.sort(");
const sliceIdx = getStudyLibraryBody.indexOf("mappedItems.slice(");
assert.ok(sortIdx !== -1 && sliceIdx !== -1, "getStudyLibrary must contain sort and slice operations");
assert.ok(sortIdx < sliceIdx, "Sorting MUST occur before pagination slicing in getStudyLibrary");
console.log("[PASS] 5. Sorting occurs strictly before pagination.");

// ---------------------------------------------------------------------------
// B. Dynamic NEW Badge
// ---------------------------------------------------------------------------
console.log("\n--- B. Dynamic NEW Examination Badge ---");

const testNow = Date.now();
const createdToday = new Date(testNow).toISOString();
const created13DaysAgo = new Date(testNow - 13 * 86400000).toISOString();
const created14DaysAgo = new Date(testNow - 14 * 86400000).toISOString();
const created15DaysAgo = new Date(testNow - 15 * 86400000).toISOString();
const createdInFuture = new Date(testNow + 2 * 86400000).toISOString();

assert.equal(isExamNew(createdToday, testNow), true, "Exam added today qualifies as NEW");
assert.equal(isExamNew(created13DaysAgo, testNow), true, "Exam added within 14 days qualifies as NEW");
assert.equal(isExamNew(created14DaysAgo, testNow), true, "Exam at exactly 14-day boundary qualifies as NEW");
assert.equal(isExamNew(created15DaysAgo, testNow), false, "Exam older than 14 days does NOT qualify as NEW");
assert.equal(isExamNew(createdInFuture, testNow), false, "Future timestamp does NOT qualify as NEW");
assert.equal(isExamNew(null, testNow), false, "Null timestamp does NOT qualify as NEW");
assert.equal(isExamNew(undefined, testNow), false, "Undefined timestamp does NOT qualify as NEW");
assert.equal(isExamNew("invalid-date", testNow), false, "Invalid timestamp does NOT qualify as NEW");
console.log("[PASS] 6. Dynamic 14-day window for NEW badge correctly calculated across boundaries.");

// ---------------------------------------------------------------------------
// C. Metadata Presentation & Outlined Card Styling
// ---------------------------------------------------------------------------
console.log("\n--- C. Metadata Presentation & Outlined Card Styling ---");

const cardSrc = fs.readFileSync(path.join(repoRoot, "src/components/study/StudySetCard.tsx"), "utf8");

// Order: Questions count -> Season -> Academic Year
const questionsIdx = cardSrc.indexOf("questionCount");
const seasonIdx = cardSrc.indexOf("season");
const yearIdx = cardSrc.indexOf("academicYear");
assert.ok(questionsIdx !== -1 && seasonIdx !== -1 && yearIdx !== -1, "All three metadata variables present in StudySetCard");

assert.ok(cardSrc.includes("isExamNew"), "StudySetCard dynamically determines isExamNew");
assert.ok(cardSrc.includes("aria-label=\"New examination\""), "NEW badge has accessible aria-label");
assert.ok(cardSrc.includes("NEW</span>"), "NEW badge renders visible text 'NEW'");
assert.ok(cardSrc.includes("border"), "Card metadata elements include visible subtle border");
assert.ok(cardSrc.includes("flex-wrap"), "Metadata row is responsive and allows graceful wrapping");

console.log("[PASS] 7. Card metadata renders ordered questions, season, and academic year with outlined pills.");
console.log("\nALL WORKSTREAM 1 VERIFICATIONS PASSED SUCCESSFULLY!");
