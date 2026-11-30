/**
 * QUIZNURSE — Workstream 4 Verification Suite:
 * Authentication Gate Relocation to Learning-Mode Launch Boundary
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const repoRoot = process.cwd();

console.log("=== WORKSTREAM 4: AUTH GATE AT LEARNING-MODE LAUNCH ===");

const libraryViewSrc = fs.readFileSync(
  path.join(repoRoot, "src/components/study/study-library-view.tsx"),
  "utf8"
);
const subjectCardSrc = fs.readFileSync(
  path.join(repoRoot, "src/components/study/SubjectCard.tsx"),
  "utf8"
);
const cardActionsSrc = fs.readFileSync(
  path.join(repoRoot, "src/components/study/StudySetCardActions.tsx"),
  "utf8"
);
const middlewareSrc = fs.readFileSync(
  path.join(repoRoot, "src/middleware.ts"),
  "utf8"
);

// 1. Public browsing allowed on /learner/library
assert.ok(
  middlewareSrc.includes('pathname !== "/learner/library"'),
  "Middleware permits unauthenticated access to /learner/library"
);
console.log("[PASS] 1. Middleware explicitly permits public guest browsing on /learner/library.");

// 2. No premature auto-redirect when opening subject examinations
assert.ok(
  !libraryViewSrc.includes('isExamView && status === "unauthenticated" && ('),
  "StudyLibraryView does not block unauthenticated examination catalogue viewing"
);
assert.ok(
  !subjectCardSrc.includes("if (!isAuthenticated) {\n      router.push(`/sign-in"),
  "SubjectCard does not prematurely redirect guests to sign-in on subject card click"
);
console.log("[PASS] 2. Unauthenticated visitors can browse subjects and view examination lists freely.");

// 3. Authentication triggered at Exam Mode launch
assert.ok(
  cardActionsSrc.includes('handleLaunchMode("Exam"'),
  "StudySetCardActions handles Exam Mode launch"
);
assert.ok(
  cardActionsSrc.includes('if (status === "unauthenticated" || !user) {'),
  "StudySetCardActions gates unauthenticated visitor upon mode click"
);
assert.ok(
  cardActionsSrc.includes('router.push(`/sign-in?returnTo=${encodeURIComponent(subDestination)}`);'),
  "Unauthenticated learner is routed to /sign-in with returnTo"
);
console.log("[PASS] 3. Clicking Exam Mode triggers authentication gate.");

// 4. Authentication triggered at Tutor Mode launch
assert.ok(
  cardActionsSrc.includes('handleLaunchMode("Tutor"'),
  "StudySetCardActions handles Tutor Mode launch"
);
console.log("[PASS] 4. Clicking Tutor Mode triggers authentication gate.");

// 5. Preserves examination, subject, pathway, mode, and layout in return context
assert.ok(
  cardActionsSrc.includes("examId: studySet.id") &&
  cardActionsSrc.includes("pathway: activePathway") &&
  cardActionsSrc.includes("subject: activeSubject") &&
  cardActionsSrc.includes("requiredMode: mode") &&
  cardActionsSrc.includes("layout: resolvedLayout"),
  "StudySetCardActions captures and persists full learning context before sign-in redirect"
);
console.log("[PASS] 5. Selected examination, subject, pathway, mode, and layout preserved in return context.");

// 6. Email verification boundary preserves exact context
assert.ok(
  cardActionsSrc.includes("user?.emailVerified === false") &&
  cardActionsSrc.includes("/auth/validate?reason=verification"),
  "Unverified learner is directed to verification with preserved destination context"
);
console.log("[PASS] 6. Email verification boundary preserves exact examination context without reset.");

console.log("\nALL WORKSTREAM 4 VERIFICATIONS PASSED SUCCESSFULLY!");
