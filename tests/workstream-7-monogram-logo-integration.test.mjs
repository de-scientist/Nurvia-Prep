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
    fs.existsSync(path.resolve(repoRoot, "public/logo/QuizNurse-logo.jpg")),
    "Master source logo public/logo/QuizNurse-logo.jpg must exist"
  );

  const logoSource = fs.readFileSync(
    path.resolve(repoRoot, "src/components/brand/QuizNurseLogo.tsx"),
    "utf8"
  );
  assert.ok(logoSource.includes("export function QuizNurseSymbol"), "Must export QuizNurseSymbol component");
  assert.ok(logoSource.includes("export function QuizNurseLogo"), "Must export QuizNurseLogo component");
  assert.ok(logoSource.includes("/brand/quiznurse-symbol.png"), "QuizNurseLogo must reference authoritative symbol PNG");
  assert.ok(logoSource.includes("/icons/icon-192.png"), "QuizNurseLogo must reference authoritative app icon PNG");
  assert.ok(!logoSource.includes("qnTealGradComp"), "QuizNurseLogo must not retain legacy competing hand-drawn SVG");
  console.log("✔ QuizNurse official logo and shared brand component verified");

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
  assert.ok(layoutSource.includes("/icons/favicon.svg"), "Root layout must link to /icons/favicon.svg");
  assert.ok(layoutSource.includes("/icons/apple-touch-icon.png"), "Root layout must link to /icons/apple-touch-icon.png");
  assert.ok(layoutSource.includes("/favicon.ico"), "Root layout must link to /favicon.ico");
  assert.ok(layoutSource.includes("QuizNurse"), "Root layout must have QuizNurse in metadata title");

  // 4. Verification of Brand, Icon & Social Assets on Disk
  const expectedFiles = [
    "public/logo/QuizNurse-logo.jpg",
    "public/brand/quiznurse-logo-full.png",
    "public/brand/quiznurse-logo-transparent.png",
    "public/brand/quiznurse-logo-light-bg.png",
    "public/brand/quiznurse-logo-dark-bg.png",
    "public/brand/quiznurse-logo-horizontal.png",
    "public/brand/quiznurse-logo-compact.png",
    "public/brand/quiznurse-symbol.png",
    "public/brand/quiznurse-symbol.svg",
    "public/icons/favicon.ico",
    "public/icons/favicon.svg",
    "public/icons/favicon-16x16.png",
    "public/icons/favicon-32x32.png",
    "public/icons/favicon-48x48.png",
    "public/icons/apple-touch-icon.png",
    "public/icons/icon-192.png",
    "public/icons/icon-512.png",
    "public/icons/icon-maskable-192.png",
    "public/icons/icon-maskable-512.png",
    "public/social/quiznurse-og-image.png",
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
