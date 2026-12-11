import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const repoRoot = process.cwd();
const caseStudySrc = fs.readFileSync(
  path.join(repoRoot, "src/components/exam/renderers/CaseStudyRenderer.tsx"),
  "utf8"
);
const blankSelectSrc = fs.readFileSync(
  path.join(repoRoot, "src/components/exam/renderers/BlankSelectRenderer.tsx"),
  "utf8"
);
const matrixSrc = fs.readFileSync(
  path.join(repoRoot, "src/components/exam/renderers/MatrixGridRenderer.tsx"),
  "utf8"
);
const examSessionSrc = fs.readFileSync(
  path.join(repoRoot, "src/app/exam-session/page.tsx"),
  "utf8"
);

console.log("=== CASE-BASED QUESTION & EXHIBIT REDESIGN TESTS ===");

// 1. Clinical Case Exhibits use restrained radius & accessible tabs
assert.ok(caseStudySrc.includes('role="tablist"'), "Exhibits have accessible tablist");
assert.ok(caseStudySrc.includes('role="tab"'), "Exhibit tabs have role=tab");
assert.ok(caseStudySrc.includes('role="tabpanel"'), "Exhibit panel has role=tabpanel");
assert.ok(caseStudySrc.includes("rounded-md"), "CaseStudyRenderer uses reduced corner radius");

// 2. Meta Question is OUTSIDE Clinical Case Exhibits and immediately before innerContent
const exhibitsIdx = caseStudySrc.indexOf('data-testid="clinical-case-exhibits"');
const tabpanelEndIdx = caseStudySrc.indexOf('role="tabpanel"');
const metaIdx = caseStudySrc.indexOf('data-testid="meta-question-instruction"');
const innerIdx = caseStudySrc.indexOf("{innerContent}");
assert.ok(
  exhibitsIdx !== -1 && tabpanelEndIdx !== -1 && metaIdx > tabpanelEndIdx && metaIdx < innerIdx,
  "Meta Question renders outside Clinical Case Exhibits and immediately before answer controls"
);
assert.ok(caseStudySrc.includes("italic") && caseStudySrc.includes("#1D4ED8"), "Meta Question uses blue italic styling");

// 3. In exam-session/page.tsx, metaStem appears after q.stem and q.exhibits for non-case-study questions
const stemIdx = examSessionSrc.indexOf("content={q.stem}");
const nonCaseMetaIdx = examSessionSrc.indexOf('data-testid="meta-question-instruction"');
assert.ok(stemIdx !== -1 && nonCaseMetaIdx > stemIdx, "Non-case-study Meta Question appears after stem");

// 4. BlankSelect inline sentence rendering & restrained radius
assert.ok(blankSelectSrc.includes("renderInlinePassage"), "BlankSelect renders inline passage");
assert.ok(blankSelectSrc.includes("rounded-md"), "BlankSelect uses reduced corner radius");

// 5. MatrixGrid compact tabular layout & mobile cards
assert.ok(matrixSrc.includes("px-3 py-2"), "MatrixGrid uses compact table cell padding");
assert.ok(matrixSrc.includes("data-matrix-mobile-cards"), "MatrixGrid preserves mobile card layout");
assert.ok(matrixSrc.includes("rounded-md"), "MatrixGrid uses reduced corner radius");

console.log("[PASS] All Case-Based Question & Exhibit redesign checks passed.");
