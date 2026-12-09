/**
 * QUIZNURSE — Workstream 7 Verification Suite:
 * Official QN Monogram Logo Integration & Brand Consistency
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const repoRoot = process.cwd();

async function runTests() {
  console.log("=== RUNNING WORKSTREAM 7 TEST SUITE: OFFICIAL QN MONOGRAM & BRAND CONSISTENCY ===");

  // 1. Authoritative QN Monogram Source & Shared Brand Component
  const masterSvg = fs.readFileSync(
    path.resolve(repoRoot, "public/brand/quiznurse-qn-monogram.svg"),
    "utf8"
  );
  assert.ok(masterSvg.includes('viewBox="0 0 1024 1024"'), "Master monogram must preserve 1024x1024 viewBox");
  assert.ok(masterSvg.includes('fill="#0A6265"'), "Master monogram must use Clinical Teal #0A6265");
  assert.ok(masterSvg.includes('stroke="#C58B43"'), "Master monogram must use Warm Amber #C58B43 border");
  assert.ok(masterSvg.includes('fill="#FFFFFF"'), "Master monogram must use Pure White #FFFFFF lettering");

  const logoSource = fs.readFileSync(
    path.resolve(repoRoot, "src/components/brand/QuizNurseLogo.tsx"),
    "utf8"
  );
  assert.ok(logoSource.includes("export function QuizNurseSymbol"), "Must export QuizNurseSymbol component");
  assert.ok(logoSource.includes("export function QuizNurseLogo"), "Must export QuizNurseLogo component");
  assert.ok(logoSource.includes("/brand/quiznurse-symbol.svg"), "QuizNurseLogo must reference authoritative symbol SVG");
  assert.ok(logoSource.includes("/brand/quiznurse-app-icon.svg"), "QuizNurseLogo must reference authoritative app icon SVG");
  assert.ok(!logoSource.includes("qnTealGradComp"), "QuizNurseLogo must not retain legacy competing hand-drawn SVG");
  console.log("✔ QuizNurse official QN monogram and shared brand component verified");

  // 2. Integration in Shells & Workspaces
  const publicShellSource = fs.readFileSync(
    path.resolve(repoRoot, "src/components/layout/public-shell.tsx"),
    "utf8"
  );
  assert.ok(publicShellSource.includes('<Logo size="md" variant="full"'), "PublicShell must mount full logo in desktop header");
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
  assert.ok(examShellSource.includes('<Logo size="sm" variant="symbol"'), "ExamShell must mount monogram symbol in examination session header");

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
  const seoSource = fs.readFileSync(
    path.resolve(repoRoot, "src/lib/seo/quiznurse-seo.ts"),
    "utf8"
  );
  assert.ok(
    layoutSource.includes("QUIZNURSE_SITE_URL") && seoSource.includes("https://www.quiznurse.com"),
    "Root layout must target https://www.quiznurse.com via QUIZNURSE_SITE_URL"
  );
  assert.ok(layoutSource.includes("/brand/favicon.svg"), "Root layout must link to /brand/favicon.svg");
  assert.ok(layoutSource.includes("/brand/apple-touch-icon.png"), "Root layout must link to /brand/apple-touch-icon.png");
  assert.ok(layoutSource.includes("/brand/quiznurse-app-icon.svg"), "Root layout must link to /brand/quiznurse-app-icon.svg");
  assert.ok(layoutSource.includes("QuizNurse"), "Root layout must have QuizNurse in metadata title");

  // 4. Verification of SVG & PNG Brand Assets on Disk
  const expectedBrandFiles = [
    "quiznurse-qn-monogram.svg",
    "quiznurse-qn-monogram.png",
    "favicon.svg",
    "quiznurse-symbol.svg",
    "quiznurse-logo-light.svg",
    "quiznurse-logo-dark.svg",
    "quiznurse-logo-stacked.svg",
    "quiznurse-app-icon.svg",
    "quiznurse-social-preview.svg",
    "apple-touch-icon.png",
    "icon-192.png",
    "icon-512.png",
  ];
  for (const file of expectedBrandFiles) {
    const fullPath = path.resolve(repoRoot, "public/brand", file);
    assert.ok(fs.existsSync(fullPath), `Asset public/brand/${file} must exist`);
    assert.ok(fs.statSync(fullPath).size > 50, `Asset ${file} must have valid content`);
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
