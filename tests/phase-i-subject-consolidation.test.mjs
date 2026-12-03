import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { registerHooks } from "node:module";
import ts from "typescript";

const repoRoot = process.cwd();

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      const base = path.resolve(repoRoot, "src", specifier.slice(2));
      for (const ext of ["", ".ts", ".tsx", ".mjs", ".js"]) {
        const candidate = ext ? `${base}${ext}` : base;
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
          return { url: new URL(`file:///${candidate.replace(/\\/g, "/")}`).href, shortCircuit: true };
        }
      }
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url.endsWith(".ts") || url.endsWith(".tsx")) {
      const filePath = new URL(url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
      const source = fs.readFileSync(filePath, "utf8");
      const compiled = ts.transpileModule(source, {
        compilerOptions: {
          module: ts.ModuleKind.ESNext,
          target: ts.ScriptTarget.ES2022,
          jsx: ts.JsxEmit.Preserve,
          esModuleInterop: true,
        },
        fileName: filePath,
      });
      return { format: "module", source: compiled.outputText, shortCircuit: true };
    }
    return nextLoad(url, context);
  },
});

const {
  isExcludedSubjectFilterEntry,
  simplifySubjectName,
  normalizeSubjectFilterEntries,
  matchesSubjectFilter,
} = await import("../src/lib/study-library/subject-filters.ts");

console.log("=== PHASE I: STUDY LIBRARY SUBJECT CONSOLIDATION TEST SUITE ===");

// I.1 Remove duplicate subject filters (Health Assessment appears once; Concept-Based Assessment preserved distinctly)
{
  const rawList = [
    "Health Assessment",
    "Health Assessment (RN)",
    "Physical Assessment",
    "Concept-Based Assessment",
    "Pharmacology",
    "Capstone",
    "Custom Practice Collection",
  ];
  const normalized = normalizeSubjectFilterEntries(rawList);
  const labels = normalized.map((x) => x.label);

  assert.equal(
    labels.filter((l) => l === "Health Assessment").length,
    1,
    "Health Assessment must appear exactly once in normalized subject filters"
  );
  assert.ok(
    labels.includes("Concept-Based Assessment"),
    "Concept-Based Assessment must be preserved distinctly and not collapsed into Health Assessment"
  );
  assert.ok(labels.includes("Capstone"), "Capstone must be preserved");
  assert.ok(labels.includes("Custom Practice Collection"), "Custom collections must be preserved");
  assert.equal(simplifySubjectName("Concept-Based Assessment"), "Concept-Based Assessment");
  assert.equal(simplifySubjectName("Health Assessment"), "Health Assessment");
  assert.equal(matchesSubjectFilter("Health Assessment", "Health Assessment"), true);
  assert.equal(matchesSubjectFilter("Physical Assessment", "Health Assessment"), true);
  assert.equal(matchesSubjectFilter("Concept-Based Assessment", "Health Assessment"), false);
  console.log("[PASS] I.1 Duplicate Health Assessment removed and Concept-Based Assessment preserved");
}

// I.2 Remove inappropriate search/filter entries (updated for Phase R: EXIT-EXAMS excluded; single adaptive Predictor allowed)
{
  const excluded = [
    "Maternity",
    "Maternal & Newborn Nursing (OB)",
    "Gastrointestinal System",
    "Gastrointestinal",
    "Endocrinology",
    "All Exits",
    "EXIT-EXAMS",
  ];
  for (const item of excluded) {
    assert.equal(isExcludedSubjectFilterEntry(item), true, `Expected '${item}' to be excluded from filters`);
  }

  const normalized = normalizeSubjectFilterEntries([
    "Medical-Surgical Nursing",
    ...excluded,
    "Pediatrics",
    "Capstone",
    "Concept-Based Assessment",
    "Custom",
    "Predictor",
  ]);
  const labels = normalized.map((x) => x.label);
  for (const forbidden of ["Maternity", "Gastrointestinal System", "Endocrinology", "All Exits", "EXIT-EXAMS"]) {
    assert.ok(!labels.includes(forbidden), `Forbidden filter entry '${forbidden}' must not appear`);
  }
  assert.ok(labels.includes("Medical-Surgical"));
  assert.ok(labels.includes("Pediatrics"));
  assert.ok(labels.includes("Capstone"));
  assert.ok(labels.includes("Concept-Based Assessment"));
  assert.ok(labels.includes("Custom Exams"));
  assert.ok(labels.includes("Predictor"));
  console.log("[PASS] I.2 Inappropriate filter entries excluded while preserving legitimate subjects and single adaptive Predictor");
}

// I.3 & I.4 Subject grid and dedicated ALL EXIT EXAMS section (restored in Phase R)
{
  const viewSrc = fs.readFileSync(
    path.join(repoRoot, "src/components/study/study-library-view.tsx"),
    "utf8"
  );
  assert.ok(
    viewSrc.includes('data-testid="all-exit-exams-section"') &&
      viewSrc.includes('data-testid="regular-subjects-grid"'),
    "Phase R restores the dedicated ALL EXIT EXAMS section separate from the regular subjects grid"
  );
  assert.ok(
    viewSrc.includes("visibleRegularSubjects.map((subject)"),
    "Regular subjects grid must render consolidated subjects via SubjectCard"
  );
  assert.ok(
    viewSrc.includes("normalizeSubjectFilterEntries"),
    "StudyLibraryView must use normalizeSubjectFilterEntries for deduplicated, cleaned filter chips"
  );
  console.log("[PASS] I.3 & I.4 Consolidated subjects grid and dedicated ALL EXIT EXAMS section verified");
}

// I.5 All Pathways hides empty/non-functional pathway CTA
{
  const cardSrc = fs.readFileSync(
    path.join(repoRoot, "src/components/study/SubjectCard.tsx"),
    "utf8"
  );
  assert.ok(
    cardSrc.includes("const showRnButton = isAllPathways") &&
      cardSrc.includes("metrics.rnExamCount > 0") &&
      cardSrc.includes("const showLpnButton = isAllPathways") &&
      cardSrc.includes("metrics.pnExamCount > 0"),
    "All Pathways view must only render CTAs for pathways that have available examinations"
  );
  assert.ok(
    cardSrc.includes('showBothButtons ? "grid-cols-2" : "grid-cols-1"'),
    "Grid must collapse to single column when only one pathway CTA is shown"
  );
  console.log("[PASS] I.5 All Pathways suppresses empty/non-functional CTAs");
}

// I.6 Mobile subject-library controls side-by-side
{
  const headerSrc = fs.readFileSync(
    path.join(repoRoot, "src/components/study/StudyLibraryHeader.tsx"),
    "utf8"
  );
  assert.ok(
    headerSrc.includes("flex flex-row items-center") &&
      headerSrc.includes("Back to Subject Catalogue") &&
      headerSrc.includes("h-9"),
    "Mobile Back to Subject Catalogue (left) and Search (right) must sit side-by-side with consistent h-9 height"
  );
  console.log("[PASS] I.6 Mobile Back to Subject Catalogue and Search arranged side-by-side");
}

console.log("\nALL PHASE I SUBJECT CONSOLIDATION TESTS PASSED!");
