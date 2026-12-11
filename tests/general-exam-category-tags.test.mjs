import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { resolveExamBodyLabel } from "../src/lib/utils/exams/compareExams.ts";

const repoRoot = process.cwd();

console.log("=== GENERAL EXAM CATEGORY TAGS REGRESSION TESTS ===");

// 1. General exams resolve from authoritative backend category metadata
assert.equal(resolveExamBodyLabel({ title: "Medical-Surgical Practice", category: "RegularCourse" }), "General");
assert.equal(resolveExamBodyLabel({ title: "Pharmacology Review", category: "Core" }), "General");
assert.equal(resolveExamBodyLabel({ title: "Fundamentals", category: "General" }), "General");
assert.equal(resolveExamBodyLabel({ title: "Pathophysiology", courseSeries: "GENERAL EXAMS" }), "General");

// 2. Do not infer General purely from exam title without category metadata
assert.equal(resolveExamBodyLabel({ title: "General Nursing Review" }), null);

// 3. Existing exam body tags remain intact
assert.equal(resolveExamBodyLabel({ title: "ATI Fundamentals", category: "ATI" }), "ATI");
assert.equal(resolveExamBodyLabel({ title: "HESI Med-Surg", category: "HESI" }), "HESI");
assert.equal(resolveExamBodyLabel({ title: "ATI Exit", category: "ATI", pathway: "RN_Exit" }), "ATI EXIT");
assert.equal(resolveExamBodyLabel({ title: "HESI Exit", category: "HESI", pathway: "PN_Exit" }), "HESI EXIT");
assert.equal(resolveExamBodyLabel({ title: "Examplify Pharmacology", courseName: "Rhemplify RN" }), "Examplify");
assert.equal(resolveExamBodyLabel({ title: "Kaplan Practice", courseName: "Kap-lan PN" }), "Kaplan");
assert.equal(resolveExamBodyLabel({ title: "Exit Predictor", pathway: "RN_Exit" }), "EXIT");

// 4. Shared card & detail components render the unified exam-body-badge
const cardSrc = fs.readFileSync(path.join(repoRoot, "src/components/study/StudySetCard.tsx"), "utf8");
const detailsSrc = fs.readFileSync(path.join(repoRoot, "src/components/study/StudySetDetails.tsx"), "utf8");

assert.ok(cardSrc.includes('case "General":'), "StudySetCard defines General badge style");
assert.ok(cardSrc.includes('data-testid="exam-body-badge"'), "StudySetCard renders exam-body-badge");
assert.ok(detailsSrc.includes("resolveExamBodyLabel"), "StudySetDetails resolves exam body label");
assert.ok(detailsSrc.includes("getExamBodyBadgeClasses"), "StudySetDetails shares StudySetCard badge styling");
assert.ok(detailsSrc.includes('data-testid="exam-body-badge"'), "StudySetDetails renders exam-body-badge");

console.log("[PASS] General exam category tags verified across resolver, card, and detail components.");
