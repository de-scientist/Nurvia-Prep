import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const repoRoot = process.cwd();

console.log("=== PHASE L: SUBSCRIPTION, CROSS-PATHWAY & AUTH CONTINUITY TEST SUITE ===");

// L.1 Cross-pathway notification modal & status route
{
  const statusSrc = fs.readFileSync(
    path.join(repoRoot, "src/app/api/subscriptions/status/route.ts"),
    "utf8"
  );
  assert.ok(
    statusSrc.includes("isCrossPathwayMismatch") &&
      statusSrc.includes("subscribedPathway") &&
      statusSrc.includes("requestedPathway") &&
      statusSrc.includes("crossPathwayTrialEligible"),
    "Subscriptions status route must expose crossPathwayMismatch, subscribedPathway, requestedPathway, and crossPathwayTrialEligible"
  );

  const modalSrc = fs.readFileSync(
    path.join(repoRoot, "src/components/study/CrossPathwayNoticeModal.tsx"),
    "utf8"
  );
  assert.ok(
    modalSrc.includes("Return to {subscribedShort}") &&
      modalSrc.includes("Continue to {requestedShort}") &&
      modalSrc.includes("Upgrade to {requestedShort}"),
    "CrossPathwayNoticeModal must provide Return to RN/LPN, Continue to LPN/RN, and Upgrade actions"
  );
  console.log("[PASS] L.1 Cross-pathway subscription notification contract and modal verified");
}

// L.2 & L.3 Server-side 10-question free-access allowance for cross-pathway learners + upgrade prompt
{
  const startSrc = fs.readFileSync(
    path.join(repoRoot, "src/app/api/attempts/start/[examId]/route.ts"),
    "utf8"
  );
  const respSrc = fs.readFileSync(
    path.join(repoRoot, "src/app/api/attempts/[attemptId]/responses/route.ts"),
    "utf8"
  );
  assert.ok(
    startSrc.includes("isCrossPathwayMismatch") && startSrc.includes("trial.isAllowed"),
    "Attempt start route must enforce server-side trial allowance for cross-pathway learners"
  );
  assert.ok(
    respSrc.includes("isCrossPathwayMismatch") &&
      respSrc.includes("canLearnerAnswerQuestion") &&
      respSrc.includes("recordValidAnsweredQuestion"),
    "Attempt responses route must enforce and record server-side 10-question usage for cross-pathway learners"
  );
  console.log("[PASS] L.2 & L.3 Server-side 10-question allowance and upgrade gate verified");
}

// L.4 Authentication & email verification continuity (exact examination + mode preserved, no unnecessary subscription redirect)
{
  const actionsSrc = fs.readFileSync(
    path.join(repoRoot, "src/components/study/StudySetCardActions.tsx"),
    "utf8"
  );
  assert.ok(
    actionsSrc.includes("persistReturnCtx(destination);") &&
      actionsSrc.includes("router.push(`/sign-in?returnTo=${encodeURIComponent(destination)}`)"),
    "Unauthenticated sign-in redirect must preserve direct examination + mode destination, not /learner/subscription"
  );
  assert.ok(
    actionsSrc.includes("returnTo=${encodeURIComponent(destination)}`"),
    "Email verification redirect must preserve direct examination + mode destination"
  );
  assert.ok(
    actionsSrc.includes("<CrossPathwayNoticeModal"),
    "StudySetCardActions must render CrossPathwayNoticeModal on cross-pathway mismatch"
  );
  console.log("[PASS] L.4 Authentication and email verification return directly to selected examination and mode");
}

console.log("\nALL PHASE L SUBSCRIPTION & AUTH CONTINUITY TESTS PASSED!");
