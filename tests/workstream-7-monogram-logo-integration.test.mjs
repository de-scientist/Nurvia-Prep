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

  // 1. Authoritative Master Source Logo & Shared Brand Component
  assert.ok(
    fs.existsSync(path.resolve(repoRoot, "public/logo/new-logo.jpg")),
    "Master source logo public/logo/new-logo.jpg must exist"
  );

  const logoSource = fs.readFileSync(
    path.resolve(repoRoot, "src/components/brand/QuizNurseLogo.tsx"),
    "utf8"
  );
  assert.ok(logoSource.includes("export function QuizNurseSymbol"), "Must export QuizNurseSymbol component");
  assert.ok(logoSource.includes("export function QuizNurseLogo"), "Must export QuizNurseLogo component");
  assert.ok(logoSource.includes("/brand/quiznurse/quiznurse-logo-symbol.svg"), "QuizNurseLogo must reference authoritative symbol SVG");
  assert.ok(logoSource.includes("/brand/quiznurse/icon-192.png"), "QuizNurseLogo must reference authoritative app icon PNG");
  assert.ok(!logoSource.includes("qnTealGradComp"), "QuizNurseLogo must not retain legacy competing hand-drawn SVG");
  console.log("✔ QuizNurse official logo and shared brand component verified");

  // 2. Integration in Shells & Workspaces
  const publicShellSource = fs.readFileSync(
    path.resolve(repoRoot, "src/components/layout/public-shell.tsx"),
    "utf8"
  );
  assert.ok(publicShellSource.includes("<Navbar />"), "PublicShell must mount Navbar");
  assert.ok(publicShellSource.includes("QuizNurse"), "PublicShell must reference QuizNurse brand");
  const webNavbarSource = fs.readFileSync(
    path.resolve(repoRoot, "src/app/(web)/includes/navbar/index.tsx"),
    "utf8"
  );
  assert.ok(webNavbarSource.includes("QuizNurseLogo"), "Public Navbar must mount QuizNurseLogo");

  const learnerShellSource = fs.readFileSync(
    path.resolve(repoRoot, "src/components/layout/learner-shell.tsx"),
    "utf8"
  );
  assert.ok(learnerShellSource.includes("<Logo"), "LearnerShell must mount Logo");

  const examShellSource = fs.readFileSync(
    path.resolve(repoRoot, "src/components/layout/exam-shell.tsx"),
    "utf8"
  );
  assert.ok(examShellSource.includes('variant="symbol"'), "ExamShell must mount symbol variant in examination session header");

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
  assert.ok(layoutSource.includes("/brand/quiznurse/favicon.svg"), "Root layout must link to /brand/quiznurse/favicon.svg");
  assert.ok(layoutSource.includes("/brand/quiznurse/apple-touch-icon.png"), "Root layout must link to /brand/quiznurse/apple-touch-icon.png");
  assert.ok(layoutSource.includes("/brand/quiznurse/favicon.ico"), "Root layout must link to /brand/quiznurse/favicon.ico");
  assert.ok(layoutSource.includes("QuizNurse"), "Root layout must have QuizNurse in metadata title");

  // 4. Verification of Brand, Icon & Social Assets on Disk
  const expectedFiles = [
    "public/logo/new-logo.jpg",
    "public/brand/quiznurse/quiznurse-logo-horizontal.svg",
    "public/brand/quiznurse/quiznurse-logo-horizontal.png",
    "public/brand/quiznurse/quiznurse-logo-light.svg",
    "public/brand/quiznurse/quiznurse-logo-light.png",
    "public/brand/quiznurse/quiznurse-logo-dark.svg",
    "public/brand/quiznurse/quiznurse-logo-dark.png",
    "public/brand/quiznurse/quiznurse-logo-stacked.svg",
    "public/brand/quiznurse/quiznurse-logo-stacked.png",
    "public/brand/quiznurse/quiznurse-logo-symbol.png",
    "public/brand/quiznurse/quiznurse-logo-symbol.svg",
    "public/brand/quiznurse/favicon.ico",
    "public/brand/quiznurse/favicon.svg",
    "public/brand/quiznurse/favicon-16x16.png",
    "public/brand/quiznurse/favicon-32x32.png",
    "public/brand/quiznurse/favicon-48x48.png",
    "public/brand/quiznurse/apple-touch-icon.png",
    "public/brand/quiznurse/icon-192.png",
    "public/brand/quiznurse/icon-512.png",
    "public/brand/quiznurse/icon-maskable-192.png",
    "public/brand/quiznurse/icon-maskable-512.png",
    "public/brand/quiznurse/quiznurse-og-image.png",
  ];
  for (const file of expectedFiles) {
    const fullPath = path.resolve(repoRoot, file);
    assert.ok(fs.existsSync(fullPath), `Asset ${file} must exist`);
    assert.ok(fs.statSync(fullPath).size > 50, `Asset ${file} must have valid content`);
  }
  console.log("✔ Brand, icon, and social assets verified on disk");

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
