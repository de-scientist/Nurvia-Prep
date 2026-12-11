import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  formatDiyPathwayLabel,
  mergeAndSortDiyExams,
  resolveSelectedExamQuestionAllocation,
} from "../src/lib/utils/exams/diyHelpers.ts";

const repoRoot = process.cwd();

console.log("=== CUSTOM PRACTICE & DIY ORDERING REGRESSION TESTS ===");

// 1. Pathway labels use LPN (not PN)
assert.equal(formatDiyPathwayLabel("RN"), "RN");
assert.equal(formatDiyPathwayLabel("PN_LPN"), "LPN");
assert.equal(formatDiyPathwayLabel("RN_Exit"), "RN Exit");
assert.equal(formatDiyPathwayLabel("PN_Exit"), "LPN Exit");

// 2. Question-count preselection: enter 25 first, then select exam with 50 questions -> 25
const allocBefore = resolveSelectedExamQuestionAllocation({
  requestedCount: 25,
  selectedExams: [{ id: "e1", totalQuestions: 50 }],
  hasOtherSources: false,
});
assert.equal(allocBefore.effectiveCount, 25);
assert.equal(allocBefore.adjusted, false);
assert.equal(allocBefore.validationMessage, null);

// 3. Reverse order: select exam first, then enter 25 -> updates to 25
const allocAfter = resolveSelectedExamQuestionAllocation({
  requestedCount: 25,
  selectedExams: [
    { id: "e1", totalQuestions: 20 },
    { id: "e2", totalQuestions: 30 },
  ],
  hasOtherSources: false,
});
assert.equal(allocAfter.effectiveCount, 25);
assert.equal(allocAfter.availableCount, 50);
assert.equal(allocAfter.adjusted, false);

// 4. Exceeding available questions adjusts and surfaces clear validation message
const allocExceeded = resolveSelectedExamQuestionAllocation({
  requestedCount: 40,
  selectedExams: [{ id: "e1", totalQuestions: 15 }],
  hasOtherSources: false,
});
assert.equal(allocExceeded.effectiveCount, 15);
assert.equal(allocExceeded.adjusted, true);
assert.ok(allocExceeded.validationMessage?.includes("15"));

// 5. Newly created Custom DIY exams appear first (sorted newest first, deduplicated)
const merged = mergeAndSortDiyExams(
  [
    {
      id: "diy-old",
      code: "DIY-1",
      title: "Older DIY",
      description: "",
      pathway: "RN",
      category: "RegularCourse",
      modeAllowed: "All",
      timeLimitMinutes: 30,
      passingScorePercentage: 75,
      status: "Published",
      totalQuestions: 20,
      concurrencyToken: "",
      createdAtUtc: "2026-12-01T10:00:00Z",
      createdBy: "learner",
    },
    {
      id: "diy-new",
      code: "DIY-2",
      title: "Newest DIY",
      description: "",
      pathway: "RN",
      category: "RegularCourse",
      modeAllowed: "All",
      timeLimitMinutes: 30,
      passingScorePercentage: 75,
      status: "Published",
      totalQuestions: 25,
      concurrencyToken: "",
      createdAtUtc: "2026-12-11T08:00:00Z",
      createdBy: "learner",
    },
  ],
  [
    {
      id: "diy-new", // duplicate should be deduplicated
      code: "DIY-2",
      title: "Newest DIY",
      description: "",
      pathway: "RN",
      category: "RegularCourse",
      modeAllowed: "All",
      timeLimitMinutes: 30,
      passingScorePercentage: 75,
      status: "Published",
      totalQuestions: 25,
      concurrencyToken: "",
      createdAtUtc: "2026-12-11T08:00:00Z",
      createdBy: "learner",
    },
    {
      id: "pub-1",
      code: "PUB-1",
      title: "Published Exam",
      description: "",
      pathway: "RN",
      category: "ATI",
      modeAllowed: "All",
      timeLimitMinutes: 60,
      passingScorePercentage: 75,
      status: "Published",
      totalQuestions: 50,
      concurrencyToken: "",
      createdAtUtc: "2026-12-11T09:00:00Z",
      createdBy: "admin",
    },
  ]
);

assert.equal(merged.length, 3, "Duplicate DIY exam ID must be deduplicated");
assert.equal(merged[0].id, "diy-new", "Newest DIY exam must appear first");
assert.equal(merged[1].id, "diy-old", "Older DIY exam must appear before published exams");
assert.equal(merged[2].id, "pub-1", "Published exam follows DIY exams");

// 6. Verify page & api-client contracts
const pageSrc = fs.readFileSync(path.join(repoRoot, "src/app/learner/custom-practice/page.tsx"), "utf8");
assert.ok(pageSrc.includes("ExamIds"), "Preserves ExamIds");
assert.ok(pageSrc.includes("SubjectIds"), "Preserves SubjectIds");
assert.ok(pageSrc.includes("SectionIds"), "Preserves SectionIds");
assert.ok(pageSrc.includes("QuestionIds"), "Preserves QuestionIds");
assert.ok(pageSrc.includes("getDiyExams"), "Loads DIY exams from backend");
assert.ok(pageSrc.includes("overflow-x-auto"), "Source tabs scroll cleanly on mobile");

const apiSrc = fs.readFileSync(path.join(repoRoot, "src/lib/api-client.ts"), "utf8");
assert.ok(apiSrc.includes("clearStudyLibraryCaches()"), "createDiyExam invalidates study library caches");

console.log("[PASS] All Custom Practice & DIY ordering tests passed.");
