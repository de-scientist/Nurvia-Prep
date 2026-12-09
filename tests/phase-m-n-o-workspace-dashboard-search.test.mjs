import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const repoRoot = process.cwd();

console.log("=== PHASE M, N, O: WORKSPACE, DASHBOARD, TRACK & SEARCH VERIFICATION SUITE ===");

// M.1 - M.5 Compact Examination Workspace
{
  const stageBarSrc = fs.readFileSync(path.join(repoRoot, "src/components/exam/StageProgressBar.tsx"), "utf8");
  const examShellSrc = fs.readFileSync(path.join(repoRoot, "src/components/layout/exam-shell.tsx"), "utf8");
  assert.ok(stageBarSrc.includes("max-w-3xl") && stageBarSrc.includes('data-testid="stage-progress-stepper"'), "StageProgressBar must use compact centered stepper");
  assert.ok(stageBarSrc.includes("Assessment") && stageBarSrc.includes("Results") && stageBarSrc.includes("Review") && stageBarSrc.includes("Tutor"), "All four stages preserved");
  assert.ok(examShellSrc.includes("min-h-12") && examShellSrc.includes("max-w-5xl"), "ExamShell uses compact header and workspace padding");
  console.log("[PASS] Phase M: Compact examination header, 4-stage stepper, and workspace layout verified");
}

// N.1 Learner Dashboard
{
  const dashSrc = fs.readFileSync(path.join(repoRoot, "src/app/learner/page.tsx"), "utf8");
  assert.ok(dashSrc.includes("<StudySetCard"), "Learner dashboard must reuse StudySetCard for Published Examinations");
  assert.ok(dashSrc.includes("<SubjectCard"), "Learner dashboard must reuse SubjectCard for subjects");
  assert.ok(dashSrc.includes("compareExamsChronologically"), "Learner dashboard must sort examinations chronologically (Year desc -> Season desc)");
  console.log("[PASS] Phase N.1: Learner dashboard uses reusable SubjectCard & StudySetCard with chronological sorting");
}

// N.2 Logo navigation to homepage /
{
  const shellSrc = fs.readFileSync(path.join(repoRoot, "src/components/layout/learner-shell.tsx"), "utf8");
  assert.ok(!shellSrc.includes('href="/learner"\n              onClick={() => setMobileOpen(false)}'), "Mobile drawer logo must not point to /learner");
  assert.ok(!shellSrc.includes('<Logo size="sm" variant="symbol" href="/learner" />'), "Mobile header logo must not point to /learner");
  assert.ok(shellSrc.includes('<Logo size="sm" variant="symbol" href="/" />'), "Mobile header logo must navigate to /");
  assert.ok(shellSrc.includes('<Link href="/" className="flex items-center gap-2 overflow-hidden">'), "Desktop sidebar logo must navigate to /");
  console.log("[PASS] Phase N.2: QuizNurse logo navigates to public homepage / on desktop and mobile");
}

// N.3 Mobile Home navigation to /learner
{
  const bottomNavSrc = fs.readFileSync(path.join(repoRoot, "src/components/layout/learner-bottom-nav.tsx"), "utf8");
  assert.ok(
    bottomNavSrc.includes('{ key: "home", label: "Home", href: "/learner", icon: LayoutDashboard }'),
    "Mobile bottom nav Home button must navigate to /learner"
  );
  console.log("[PASS] Phase N.3: Mobile Home bottom-nav button navigates to /learner");
}

// N.4 RN & LPN track pages compact upper layout with right-hand search
{
  const examsPageSrc = fs.readFileSync(path.join(repoRoot, "src/app/learner/exams/page.tsx"), "utf8");
  const headerSrc = fs.readFileSync(path.join(repoRoot, "src/components/study/StudyLibraryHeader.tsx"), "utf8");
  assert.ok(examsPageSrc.includes("trackHeader={{"), "LearnerExamsPage passes unified trackHeader to StudyLibraryView");
  assert.ok(
    headerSrc.includes('data-testid="pathway-track-header"') &&
      headerSrc.includes("lg:flex-row lg:items-center lg:justify-between") &&
      headerSrc.includes("lg:w-72 xl:w-80"),
    "Track header aligns track info on left and compact search on right on large screens"
  );
  console.log("[PASS] Phase N.4: RN & LPN track pages render compact unified header with right-hand search");
}

// O.1 - O.3 Search redesign & Clinical Warmth consistency
{
  const searchBarSrc = fs.readFileSync(path.join(repoRoot, "src/lib/utils/data/SearchBar.tsx"), "utf8");
  const studySearchSrc = fs.readFileSync(path.join(repoRoot, "src/components/study/StudyLibrarySearch.tsx"), "utf8");
  const globalSearchSrc = fs.readFileSync(path.join(repoRoot, "src/app/search/page.tsx"), "utf8");
  assert.ok(searchBarSrc.includes("h-9") && searchBarSrc.includes("brand-teal"), "SearchBar uses compact h-9 Clinical Warmth styling");
  assert.ok(studySearchSrc.includes("h-9") && studySearchSrc.includes("brand-teal"), "StudyLibrarySearch uses compact h-9 Clinical Warmth styling");
  assert.ok(globalSearchSrc.includes("h-10") && globalSearchSrc.includes("bg-brand-teal"), "Global search uses compact Clinical Warmth styling");
  console.log("[PASS] Phase O: Application-wide search controls refined with compact Clinical Warmth styling");
}

console.log("\nALL PHASE M, N, O VERIFICATION TESTS PASSED!");
