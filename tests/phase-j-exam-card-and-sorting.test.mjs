import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  compareExamsChronologically,
  compareExamsByNewest,
  compareExitExams,
  extractExamSeasonRank,
  resolveExamBodyLabel,
} from "../src/lib/utils/exams/compareExams.ts";

const repoRoot = process.cwd();

console.log("=== PHASE J: EXAMINATION CARD STANDARDISATION & SORTING TEST SUITE ===");

// J.3 Chronological sorting: Year descending, then Season chronological descending
{
  const exams = [
    { id: "1", title: "Med-Surg Exam", academicYear: 2019, season: "November" },
    { id: "2", title: "Med-Surg Exam", academicYear: 2024, season: "May" },
    { id: "3", title: "Med-Surg Exam", academicYear: 2026, season: "May" },
    { id: "4", title: "Med-Surg Exam", academicYear: 2025, season: "November" },
    { id: "5", title: "Med-Surg Exam", academicYear: 2026, season: "November" },
    { id: "6", title: "Med-Surg Exam", academicYear: 2024, season: "November" },
    { id: "7", title: "Med-Surg Exam", academicYear: 2025, season: "May" },
    { id: "8", title: "Med-Surg Exam Missing Year", academicYear: null, season: null },
    { id: "9", title: "Med-Surg Exam Malformed", academicYear: "invalid", season: "???" },
  ];

  const sorted = [...exams].sort(compareExamsChronologically);
  assert.deepEqual(
    sorted.slice(0, 7).map((e) => `${e.season} ${e.academicYear}`),
    [
      "November 2026",
      "May 2026",
      "November 2025",
      "May 2025",
      "November 2024",
      "May 2024",
      "November 2019",
    ],
    "Exams must sort strictly by Year descending then Season chronological descending"
  );
  // Missing and malformed years must sort AFTER all valid years (never before 2026 or 2019)
  assert.ok(["8", "9"].includes(sorted[7].id) && ["8", "9"].includes(sorted[8].id));

  // Verify 2019 never precedes 2026 even if 2019 has a newer createdAt timestamp
  const recent2019 = {
    id: "old-year",
    title: "Legacy 2019 Exam",
    academicYear: 2019,
    season: "November",
    createdAt: "2026-12-01T00:00:00Z",
  };
  const olderCreated2026 = {
    id: "new-year",
    title: "Current 2026 Exam",
    academicYear: 2026,
    season: "May",
    createdAt: "2025-01-01T00:00:00Z",
  };
  const pairSorted = [recent2019, olderCreated2026].sort(compareExamsByNewest);
  assert.equal(pairSorted[0].id, "new-year", "A 2019 examination must NEVER appear before a 2026 examination");

  // Season rank checks
  assert.ok(extractExamSeasonRank("November") > extractExamSeasonRank("May"));
  assert.ok(extractExamSeasonRank("Fall") > extractExamSeasonRank("Summer"));
  assert.ok(extractExamSeasonRank("Summer") > extractExamSeasonRank("Spring"));
  assert.ok(extractExamSeasonRank("Spring") > extractExamSeasonRank("Winter"));
  assert.equal(extractExamSeasonRank(null), 0);
  assert.equal(extractExamSeasonRank("not-a-season"), 0);

  // Exit exams season ordering within same provider & year
  const exits = [
    { id: "e1", title: "ATI RN Exit", category: "ATI", academicYear: 2026, season: "May" },
    { id: "e2", title: "ATI RN Exit", category: "ATI", academicYear: 2026, season: "November" },
  ];
  const sortedExits = [...exits].sort(compareExitExams);
  assert.equal(sortedExits[0].id, "e2", "Exit exams must also order November before May within the same year");
  console.log("[PASS] J.3 Chronological Year-desc -> Season-desc sorting verified across standard and exit exams");
}

// J.2 Examination-body badge resolution
{
  assert.equal(resolveExamBodyLabel({ title: "ATI Fundamentals 2026", category: "ATI" }), "ATI");
  assert.equal(resolveExamBodyLabel({ title: "HESI Med-Surg 2026", category: "HESI" }), "HESI");
  assert.equal(resolveExamBodyLabel({ title: "Examplify Pharmacology", courseName: "Rhemplify RN" }), "Examplify");
  assert.equal(resolveExamBodyLabel({ title: "Kaplan LPN Practice", courseName: "Kap-lan PN" }), "Kaplan");
  assert.equal(resolveExamBodyLabel({ title: "Clinical Foundations", category: "RegularCourse" }), "General");
  assert.equal(resolveExamBodyLabel({ title: "Clinical Foundations" }), null);
  console.log("[PASS] J.2 Examination-body badge resolution verified");
}

// J.1 & J.2 StudySetCard hierarchy: Top row (questions left, season+year right), Middle (title + centred body badge), Bottom (Exam + Tutor Mode)
{
  const cardSrc = fs.readFileSync(
    path.join(repoRoot, "src/components/study/StudySetCard.tsx"),
    "utf8"
  );
  const topRowIdx = cardSrc.indexOf("Top Row:");
  const middleIdx = cardSrc.indexOf("Middle Section:");
  const actionIdx = cardSrc.indexOf("Action Section:");
  assert.ok(topRowIdx !== -1 && middleIdx !== -1 && actionIdx !== -1);
  assert.ok(topRowIdx < middleIdx && middleIdx < actionIdx, "Card hierarchy must be Top Row -> Middle Section -> Action Section");
  assert.ok(cardSrc.includes("justify-between"), "Top row must align question count left and season+year right");
  assert.ok(cardSrc.includes("resolveExamBodyLabel"), "Card must resolve and display centred exam-body badge");
  assert.ok(cardSrc.includes('data-testid="exam-body-badge"'), "Exam body badge testid present");
  assert.ok(cardSrc.includes("<StudySetCardActions"), "Action section must reuse StudySetCardActions");
  console.log("[PASS] J.1 & J.2 StudySetCard hierarchy and reusable structure verified");
}

console.log("\nALL PHASE J EXAMINATION CARD & SORTING TESTS PASSED!");
