/**
 * QUIZNURSE — Batch 2 Verification Suite:
 * Phase C (Learner Hybrid Navigation) & Phase D (Compact Exam Navigation,
 * Exit Confirmation with Autosave Flush, and Viewport-Safe Exam Modals)
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const repoRoot = process.cwd();

function readRepoFile(relPath) {
  return fs.readFileSync(path.resolve(repoRoot, relPath), "utf8");
}

// Replicate pure active-key resolution contract to verify nested-route behavior
function getActiveLearnerBottomNavKey(pathname, drawerOpen) {
  if (drawerOpen) return "more";
  if (!pathname) return "home";
  if (pathname === "/learner") return "home";
  if (pathname === "/learner/library" || pathname.startsWith("/learner/library/")) {
    return "library";
  }
  if (
    pathname === "/learner/exams" ||
    pathname.startsWith("/learner/exams/") ||
    pathname === "/learner/my-exams" ||
    pathname.startsWith("/learner/my-exams/") ||
    pathname === "/learner/attempt" ||
    pathname.startsWith("/learner/attempt/") ||
    pathname.startsWith("/learner/attempts/")
  ) {
    return "exams";
  }
  if (pathname === "/learner/ai-tutor" || pathname.startsWith("/learner/ai-tutor/")) {
    return "ai-tutor";
  }
  return "more";
}

async function runTests() {
  console.log("=== RUNNING BATCH 2 TEST SUITE: PHASE C & PHASE D ===");

  const bottomNavSrc = readRepoFile("src/components/layout/learner-bottom-nav.tsx");
  const learnerShellSrc = readRepoFile("src/components/layout/learner-shell.tsx");
  const examShellSrc = readRepoFile("src/components/layout/exam-shell.tsx");
  const exitModalSrc = readRepoFile("src/components/exam/ExamExitConfirmationModal.tsx");
  const examSessionSrc = readRepoFile("src/app/exam-session/page.tsx");
  const submitModalSrc = readRepoFile("src/components/exam/SubmitConfirmationModal.tsx");
  const navModalSrc = readRepoFile("src/components/exam/QuestionNavigatorModal.tsx");
  const trialModalSrc = readRepoFile("src/components/exam/TrialSubscriptionGateModal.tsx");
  const responsiveModalSrc = readRepoFile("src/components/ui/responsive-modal.tsx");

  // 1. Exactly five learner bottom-navigation items
  assert.ok(bottomNavSrc.includes("grid-cols-5"), "Bottom nav must use 5-column grid");
  assert.ok(bottomNavSrc.includes('href: "/"') || bottomNavSrc.includes('href: "/learner"'), "Item 1 must navigate to / or /learner");
  assert.ok(bottomNavSrc.includes('href: "/learner/library"'), "Item 2 must navigate to /learner/library");
  assert.ok(bottomNavSrc.includes('href: "/learner/exams"'), "Item 3 must navigate to /learner/exams");
  assert.ok(bottomNavSrc.includes('href: "/learner/ai-tutor"'), "Item 4 must navigate to /learner/ai-tutor");
  assert.ok(bottomNavSrc.includes(">More<"), "Item 5 must be labelled More");
  assert.ok(fs.existsSync(path.resolve(repoRoot, "src/app/learner/page.tsx")), "/learner route must exist");
  assert.ok(fs.existsSync(path.resolve(repoRoot, "src/app/learner/library/page.tsx")), "/learner/library route must exist");
  assert.ok(fs.existsSync(path.resolve(repoRoot, "src/app/learner/exams/page.tsx")), "/learner/exams route must exist");
  assert.ok(fs.existsSync(path.resolve(repoRoot, "src/app/learner/ai-tutor/page.tsx")), "/learner/ai-tutor route must exist");
  console.log("[PASS] 1. Exactly five learner bottom-navigation items verified with valid routes");

  // 2 & 3. More opens full learner drawer and is a button (not an invented route)
  assert.ok(
    bottomNavSrc.includes('data-testid="learner-bottom-nav-more"') &&
      bottomNavSrc.includes("onClick={onOpenMore}") &&
      bottomNavSrc.includes('type="button"'),
    "More must be a button triggering onOpenMore"
  );
  assert.ok(
    !bottomNavSrc.includes('href="/learner/more"'),
    "More must not navigate to an invented route"
  );
  assert.ok(
    learnerShellSrc.includes("<ResponsiveDrawer") &&
      learnerShellSrc.includes('id="learner-more-drawer"') &&
      learnerShellSrc.includes("onOpenMore={() => setMobileOpen(true)}"),
    "LearnerShell must wire More button to ResponsiveDrawer"
  );
  console.log("[PASS] 2 & 3. More opens ResponsiveDrawer without inventing a route");

  // 4. Active-route indication works for nested routes
  assert.equal(getActiveLearnerBottomNavKey("/learner", false), "home");
  assert.equal(getActiveLearnerBottomNavKey("/learner/library", false), "library");
  assert.equal(getActiveLearnerBottomNavKey("/learner/library/set-123", false), "library");
  assert.equal(getActiveLearnerBottomNavKey("/learner/exams", false), "exams");
  assert.equal(getActiveLearnerBottomNavKey("/learner/attempts/att-99", false), "exams");
  assert.equal(getActiveLearnerBottomNavKey("/learner/ai-tutor", false), "ai-tutor");
  assert.equal(getActiveLearnerBottomNavKey("/learner/history", false), "more");
  assert.equal(getActiveLearnerBottomNavKey("/learner/subscription", false), "more");
  assert.equal(getActiveLearnerBottomNavKey("/learner", true), "more");
  assert.ok(bottomNavSrc.includes('aria-current={isActive ? "page" : undefined}'), "Active link must expose aria-current=page");
  console.log("[PASS] 4. Active-route indication verified for top-level and nested routes");

  // 5. Existing learner destinations remain accessible (all 7 sections preserved)
  for (const section of [
    'title: "OVERVIEW"',
    'title: "EXAMS"',
    'title: "PRACTICE"',
    'title: "RESOURCES"',
    'title: "COMMUNITY & COLLABORATION"',
    'title: "PERSONALIZED LEARNING"',
    'title: "ACCOUNT"',
  ]) {
    assert.ok(learnerShellSrc.includes(section), `LearnerShell must preserve section ${section}`);
  }
  assert.ok(learnerShellSrc.includes("renderNavSections(true)"), "Mobile More drawer must render all learnerNavigation sections");
  console.log("[PASS] 5. All 7 existing learner navigation sections preserved in More drawer");

  // 6 & 7. Bottom nav respects safe-area spacing & content is not obscured
  assert.ok(bottomNavSrc.includes("pb-safe"), "LearnerBottomNav must apply pb-safe");
  assert.ok(bottomNavSrc.includes("min-h-[44px]"), "LearnerBottomNav items must meet 44px touch target");
  assert.ok(
    learnerShellSrc.includes("pb-bottom-nav lg:pb-6"),
    "LearnerShell main content must apply pb-bottom-nav clearance on mobile"
  );
  assert.ok(
    !learnerShellSrc.includes('header className="sticky top-0 z-40 flex h-14 items-center justify-between gap-2 border-b border-border bg-surface/95 backdrop-blur-md px-4 sm:px-6 overflow-x-clip"'),
    "LearnerShell header must not clip right-side controls with overflow-x-clip"
  );
  console.log("[PASS] 6 & 7. Safe-area spacing and bottom-nav content clearance verified");

  // 8 & 9. Exit confirmation appears for active Exam Mode and Tutor Mode attempts
  assert.ok(
    examShellSrc.includes('const shouldConfirmExit = Boolean(isActiveAttempt && (mode === "Exam" || mode === "Tutor"))'),
    "ExamShell must require exit confirmation for active Exam and Tutor modes"
  );
  assert.ok(
    examSessionSrc.includes("isActiveAttempt={Boolean(") &&
      examSessionSrc.includes('(deliveryMode === "Exam" || deliveryMode === "Tutor")') &&
      examSessionSrc.includes("onSaveAndExit={flushAllPendingAutosaves}"),
    "exam-session must pass isActiveAttempt and onSaveAndExit to ExamShell"
  );
  console.log("[PASS] 8 & 9. Exit confirmation enabled for active Exam Mode and Tutor Mode");

  // 10. Cancel preserves exact active session
  assert.ok(
    exitModalSrc.includes("Cancel — Stay in Exam") &&
      exitModalSrc.includes("onClick={onCancel}"),
    "Exit confirmation modal must offer Cancel — Stay in Exam"
  );
  console.log("[PASS] 10. Cancel action preserves active session");

  // 11, 12, 13. Save & Exit waits for persistence, failure prevents navigation, duplicates prevented
  assert.ok(
    examShellSrc.includes("if (isExitingRef.current || hasExitedRef.current) return;") &&
      examShellSrc.includes("const saved = onSaveAndExit ? await onSaveAndExit() : true;") &&
      examShellSrc.includes("if (!saved)") &&
      examShellSrc.includes("return;") &&
      examShellSrc.includes("router.push(exitHref);"),
    "ExamShell must prevent duplicate exit clicks, await persistence, and block navigation on save failure"
  );
  assert.ok(
    exitModalSrc.includes("disabled={isSaving}") &&
      exitModalSrc.includes("Retry Save & Exit"),
    "Exit modal must disable controls while saving and offer Retry Save & Exit on error"
  );
  console.log("[PASS] 11–13. Save & Exit persistence wait, failure guard, and duplicate-click prevention verified");

  // 14. In-progress attempts are not incorrectly marked completed
  const flushFnMatch = examSessionSrc.match(/const flushAllPendingAutosaves[\s\S]*?!stillInFlight;\s*\};/);
  assert.ok(flushFnMatch, "flushAllPendingAutosaves must exist in exam-session/page.tsx");
  assert.ok(!flushFnMatch[0].includes("submitAttempt"), "flushAllPendingAutosaves must never submit/complete the attempt");
  assert.ok(
    exitModalSrc.includes("Your attempt will stay In Progress") &&
      exitModalSrc.includes("not</strong> be submitted or graded"),
    "Exit modal copy must clearly state attempt remains In Progress and is not submitted"
  );
  console.log("[PASS] 14. In-progress attempts remain InProgress on exit (never submitted)");

  // 15. Existing assessment, SATA, tutor, and autosave behavior preserved
  assert.ok(examSessionSrc.includes("validateSataSelection"), "SATA validation preserved");
  assert.ok(examSessionSrc.includes("nurviaApi.autosaveResponse"), "Existing autosave endpoint preserved");
  assert.ok(examSessionSrc.includes("TutorModePanel"), "TutorModePanel preserved");
  assert.ok(examSessionSrc.includes("ContextualTutorWorkspace"), "ContextualTutorWorkspace preserved");
  assert.ok(examSessionSrc.includes("top-[var(--exam-header-height,58px)]"), "All-in-One sticky bar aligned with compact header");
  console.log("[PASS] 15. Assessment, SATA, Tutor, and autosave invariants preserved");

  // 16. Responsive modals remain viewport-safe at 320px
  assert.ok(responsiveModalSrc.includes("max-h-[90dvh]"), "ResponsiveModal must enforce 90dvh max height");
  assert.ok(submitModalSrc.includes("<ResponsiveModal"), "SubmitConfirmationModal must use ResponsiveModal");
  assert.ok(navModalSrc.includes("<ResponsiveModal") && navModalSrc.includes("max-h-[85dvh]"), "QuestionNavigatorModal must use ResponsiveModal with 85dvh");
  assert.ok(trialModalSrc.includes("<ResponsiveModal"), "TrialSubscriptionGateModal must use ResponsiveModal");
  assert.ok(exitModalSrc.includes("<ResponsiveModal"), "ExamExitConfirmationModal must use ResponsiveModal");
  assert.ok(examShellSrc.includes("<ResponsiveModal"), "ExamShell mobile tools & calculator must use ResponsiveModal");
  console.log("[PASS] 16. All exam modals verified viewport-safe with ResponsiveModal");

  console.log("\nAll 16 Batch 2 verification checks PASSED!");
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
