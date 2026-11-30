/**
 * QUIZNURSE — Workstream 7 Verification Suite:
 * Monogram Logo Integration & Brand Consistency
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const repoRoot = process.cwd();

async function runTests() {
  console.log("=== RUNNING WORKSTREAM 7 TEST SUITE: MONOGRAM & BRAND CONSISTENCY ===");

  // 1. Authoritative Monogram Definition in QuizNurseLogo.tsx
  const logoSource = fs.readFileSync(
    path.resolve(repoRoot, "src/components/brand/QuizNurseLogo.tsx"),
    "utf8"
  );
  assert.ok(logoSource.includes("export function QuizNurseSymbol"), "Must export QuizNurseSymbol component");
  assert.ok(logoSource.includes("export function QuizNurseLogo"), "Must export QuizNurseLogo component");
  assert.ok(logoSource.includes("qnTealGradComp"), "Must define qnTealGradComp linear gradient");
  assert.ok(logoSource.includes("qnAmberGradComp"), "Must define qnAmberGradComp linear gradient");
  assert.ok(logoSource.includes("M 67 65 A 32 32 0 1 0 76 46"), "Must contain Outer Q-Ring path");
  assert.ok(logoSource.includes("M 37 59 L 37 41"), "Must contain Inner Nursing N & pulse path");
  assert.ok(logoSource.includes("M 52 52 L 77 77"), "Must contain Dynamic Q-Tail path");
  assert.ok(logoSource.includes("cx=\"50\" cy=\"22\""), "Must contain Zenith clinical beacon circle");
  console.log("✔ QuizNurse approved SVG monogram precision paths verified");

  // 2. Integration in Shells & Workspaces
  const publicShellSource = fs.readFileSync(
    path.resolve(repoRoot, "src/components/layout/public-shell.tsx"),
    "utf8"
  );
  assert.ok(publicShellSource.includes("<Logo size=\"md\" variant=\"full\""), "PublicShell must mount full logo in desktop header");
  assert.ok(publicShellSource.includes("QuizNurse"), "PublicShell must reference QuizNurse brand");

  const learnerShellSource = fs.readFileSync(
    path.resolve(repoRoot, "src/components/layout/learner-shell.tsx"),
    "utf8"
  );
  assert.ok(learnerShellSource.includes("<Logo"), "LearnerShell must mount Logo");

  const examShellSource = fs.readFileSync(
    path.resolve(repoRoot, "src/components/layout/exam-shell.tsx"),
    "utf8"
  );
  assert.ok(examShellSource.includes("<Logo size=\"sm\" variant=\"symbol\""), "ExamShell must mount monogram symbol in examination session header");

  const authShellSource = fs.readFileSync(
    path.resolve(repoRoot, "src/components/auth/auth-shell.tsx"),
    "utf8"
  );
  assert.ok(authShellSource.includes("QuizNurseLogo"), "AuthShell must render QuizNurseLogo");
  console.log("✔ Logo integration verified across PublicShell, LearnerShell, ExamShell, and AuthShell");

  // 3. Root Layout & Metadata Assets
  const layoutSource = fs.readFileSync(
    path.resolve(repoRoot, "src/app/layout.tsx"),
    "utf8"
  );
  assert.ok(layoutSource.includes("https://quiznurse.com"), "Root layout must target https://quiznurse.com");
  assert.ok(layoutSource.includes("/brand/favicon.svg"), "Root layout must link to /brand/favicon.svg");
  assert.ok(layoutSource.includes("/brand/quiznurse-app-icon.svg"), "Root layout must link to /brand/quiznurse-app-icon.svg");
  assert.ok(layoutSource.includes("QuizNurse"), "Root layout must have QuizNurse in metadata title");

  // 4. Verification of SVG Brand Assets on Disk
  const expectedBrandFiles = [
    "favicon.svg",
    "quiznurse-symbol.svg",
    "quiznurse-logo-light.svg",
    "quiznurse-logo-dark.svg",
    "quiznurse-app-icon.svg",
    "quiznurse-social-preview.svg",
  ];
  for (const file of expectedBrandFiles) {
    const fullPath = path.resolve(repoRoot, "public/brand", file);
    assert.ok(fs.existsSync(fullPath), `Asset public/brand/${file} must exist`);
    const content = fs.readFileSync(fullPath, "utf8");
    assert.ok(content.length > 50, `Asset ${file} must have valid content`);
  }
  console.log("✔ Brand assets verified on disk in public/brand/");

  // 5. Learner Dashboard Brand Alignment
  const learnerPageSource = fs.readFileSync(
    path.resolve(repoRoot, "src/app/learner/page.tsx"),
    "utf8"
  );
  assert.ok(!learnerPageSource.includes("Welcome to Nurvia"), "Learner dashboard must not have legacy Welcome to Nurvia string");
  assert.ok(learnerPageSource.includes("Welcome to QuizNurse"), "Learner dashboard must greet with QuizNurse");

  console.log("=== ALL WORKSTREAM 7 TESTS PASSED ===");
}

runTests().catch((err) => {
  console.error("Test execution failed:", err);
  process.exit(1);
});
