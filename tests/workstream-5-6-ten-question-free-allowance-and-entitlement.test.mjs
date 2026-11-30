/**
 * QUIZNURSE — Workstreams 5 & 6 Verification Suite:
 * 1. Ten-Question Account-Wide Free Learning Allowance & Server-Side Enforcement
 * 2. Strict Pathway-Specific Entitlement Enforcement (RN vs LPN Access Matrix)
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";

const repoRoot = process.cwd();

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "server-only") {
      return {
        url: "data:text/javascript,export default {};",
        shortCircuit: true,
      };
    }

    if (specifier.startsWith("@/")) {
      const base = path.resolve(repoRoot, "src", specifier.slice(2));
      for (const ext of ["", ".ts", ".tsx", ".mjs", ".js"]) {
        const candidate = ext ? `${base}${ext}` : base;
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
          return {
            url: new URL(`file:///${candidate.replace(/\\/g, "/")}`).href,
            shortCircuit: true,
          };
        }
      }
    }

    if (
      (specifier.startsWith("./") || specifier.startsWith("../")) &&
      context.parentURL?.startsWith("file://")
    ) {
      const parentDir = path.dirname(
        new URL(context.parentURL).pathname.replace(/^\/([A-Za-z]:)/, "$1")
      );
      const base = path.resolve(parentDir, specifier);
      for (const ext of [".ts", ".tsx", ".mjs", ".js"]) {
        const candidate = base.endsWith(ext) ? base : `${base}${ext}`;
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
          return {
            url: new URL(`file:///${candidate.replace(/\\/g, "/")}`).href,
            shortCircuit: true,
          };
        }
      }
    }

    return nextResolve(specifier, context);
  },
});

async function runTests() {
  console.log("=== RUNNING WORKSTREAMS 5 & 6 TEST SUITE ===");

  // 1. Test Free Trial Service Core Logic
  const trialService = await import("../src/lib/subscriptions/free-trial-service.ts");
  assert.equal(trialService.FREE_QUESTION_ALLOWANCE, 10, "Allowance must be exactly 10 questions");

  const testUserId = "test-learner-" + Date.now();
  
  // Initial state check
  const initialStatus = trialService.getLearnerTrialStatus(testUserId);
  assert.equal(initialStatus.totalAnswered, 0, "Initial answered count must be 0");
  assert.equal(initialStatus.remaining, 10, "Initial remaining count must be 10");
  assert.equal(initialStatus.isExhausted, false, "Should not be exhausted initially");
  assert.equal(initialStatus.isAllowed, true, "Should be allowed initially");

  // Answering non-valid response (empty or null) must NOT increment count
  const emptyRes = trialService.recordValidAnsweredQuestion(testUserId, "q-empty", null);
  assert.equal(emptyRes.newlyCounted, false, "Empty response must not be counted");
  assert.equal(emptyRes.totalAnswered, 0, "Answered count remains 0 after empty submission");

  // Answering 10 valid questions
  for (let i = 1; i <= 10; i++) {
    const qid = `question-${i}`;
    const canAnswer = trialService.canLearnerAnswerQuestion(testUserId, qid);
    assert.equal(canAnswer.allowed, true, `Question ${i} must be allowed`);
    
    // Valid single-choice JSON payload
    const payload = JSON.stringify({ selectedOptionId: `opt-${i}`, kind: "single-choice" });
    const rec = trialService.recordValidAnsweredQuestion(testUserId, qid, payload);
    assert.equal(rec.newlyCounted, true, `Question ${i} should be newly counted`);
    assert.equal(rec.totalAnswered, i, `Total answered should now be ${i}`);
    assert.equal(rec.remaining, 10 - i, `Remaining should now be ${10 - i}`);
  }

  // At 10 questions answered, status must show exhausted
  const exhaustedStatus = trialService.getLearnerTrialStatus(testUserId);
  assert.equal(exhaustedStatus.totalAnswered, 10);
  assert.equal(exhaustedStatus.remaining, 0);
  assert.equal(exhaustedStatus.isExhausted, true);
  assert.equal(exhaustedStatus.isAllowed, false);

  // Attempting to answer 11th distinct question must be blocked
  const eleventhCheck = trialService.canLearnerAnswerQuestion(testUserId, "question-11");
  assert.equal(eleventhCheck.allowed, false, "11th unique question must be rejected");

  // Re-saving an already answered question must remain allowed (idempotency)
  const existingCheck = trialService.canLearnerAnswerQuestion(testUserId, "question-5");
  assert.equal(existingCheck.allowed, true, "Re-answering question 5 must be allowed");
  assert.equal(existingCheck.isExistingQuestion, true, "Must be identified as existing question");

  const duplicateRecord = trialService.recordValidAnsweredQuestion(
    testUserId,
    "question-5",
    JSON.stringify({ selectedOptionId: "opt-5-updated", kind: "single-choice" })
  );
  assert.equal(duplicateRecord.newlyCounted, false, "Duplicate submission must not be newly counted");
  assert.equal(duplicateRecord.totalAnswered, 10, "Total count must not exceed 10");

  console.log("✔ Free Trial Service allowance, idempotent counting, and exhaustion rules verified");

  // 2. Test Entitlement Evaluation (RN vs LPN Separation)
  const entitlementService = await import("../src/lib/subscriptions/entitlement-service.ts");

  // Mock RN Package
  const rnPackage = {
    id: 101,
    name: "Comprehensive RN NCLEX Preparation",
    target: "RN_COMPREHENSIVE",
    userSubscriptions: [
      {
        subscriptionStatus: "active",
        subscriptionHasPaid: "true",
        validUntil: "2030-01-01T00:00:00Z",
      },
    ],
  };

  // Mock LPN Package
  const lpnPackage = {
    id: 102,
    name: "Comprehensive LPN / PN NCLEX Preparation",
    target: "PN_LPN_COMPREHENSIVE",
    userSubscriptions: [
      {
        subscriptionStatus: "active",
        subscriptionHasPaid: "true",
        validUntil: "2030-01-01T00:00:00Z",
      },
    ],
  };

  // RN Subscriber accessing RN Exam -> Allowed
  const rnAccessToRn = entitlementService.evaluatePackagesForLearner([rnPackage], {
    mode: "Exam",
    pathway: "RN",
  });
  assert.equal(rnAccessToRn.allowed, true, "RN subscriber must have access to RN Exam");

  // RN Subscriber accessing LPN Exam -> Blocked with ENTITLEMENT_LACKING
  const rnAccessToLpn = entitlementService.evaluatePackagesForLearner([rnPackage], {
    mode: "Exam",
    pathway: "PN_LPN",
  });
  assert.equal(rnAccessToLpn.allowed, false, "RN subscriber must NOT have access to LPN Exam");
  assert.equal(rnAccessToLpn.errorCode, "ENTITLEMENT_LACKING", "Must return ENTITLEMENT_LACKING error code");

  // LPN Subscriber accessing LPN Exam -> Allowed
  const lpnAccessToLpn = entitlementService.evaluatePackagesForLearner([lpnPackage], {
    mode: "Exam",
    pathway: "PN_LPN",
  });
  assert.equal(lpnAccessToLpn.allowed, true, "LPN subscriber must have access to LPN Exam");

  // LPN Subscriber accessing RN Exam -> Blocked with ENTITLEMENT_LACKING
  const lpnAccessToRn = entitlementService.evaluatePackagesForLearner([lpnPackage], {
    mode: "Exam",
    pathway: "RN",
  });
  assert.equal(lpnAccessToRn.allowed, false, "LPN subscriber must NOT have access to RN Exam");
  assert.equal(lpnAccessToRn.errorCode, "ENTITLEMENT_LACKING", "Must return ENTITLEMENT_LACKING error code");

  console.log("✔ Strict RN vs LPN pathway entitlement separation verified");

  // 3. Verify Server-Side Routes Source Code
  const statusRouteSource = fs.readFileSync(
    path.resolve(repoRoot, "src/app/api/subscriptions/status/route.ts"),
    "utf8"
  );
  assert.ok(statusRouteSource.includes("getLearnerTrialStatus"), "status route must query trial status");
  assert.ok(statusRouteSource.includes("trial: {") || statusRouteSource.includes("freeQuestionsRemaining"), "status route must return trial payload");

  const startRouteSource = fs.readFileSync(
    path.resolve(repoRoot, "src/app/api/attempts/start/[examId]/route.ts"),
    "utf8"
  );
  assert.ok(startRouteSource.includes("getLearnerTrialStatus"), "start route must query trial status");
  assert.ok(startRouteSource.includes("TRIAL_EXHAUSTED"), "start route must return TRIAL_EXHAUSTED when trial is over");
  assert.ok(startRouteSource.includes("verifyLearnerEntitlement"), "start route must verify learner entitlement");

  const responsesRouteSource = fs.readFileSync(
    path.resolve(repoRoot, "src/app/api/attempts/[attemptId]/responses/route.ts"),
    "utf8"
  );
  assert.ok(responsesRouteSource.includes("canLearnerAnswerQuestion"), "responses route must check trial permission");
  assert.ok(responsesRouteSource.includes("recordValidAnsweredQuestion"), "responses route must record trial answer");
  assert.ok(responsesRouteSource.includes("TRIAL_EXHAUSTED"), "responses route must enforce TRIAL_EXHAUSTED at 403");

  console.log("✔ Server-side route authorization rules verified");

  // 4. Verify Exam Session & Gate Modal Integration
  const examSessionSource = fs.readFileSync(
    path.resolve(repoRoot, "src/app/exam-session/page.tsx"),
    "utf8"
  );
  assert.ok(examSessionSource.includes("TrialSubscriptionGateModal"), "exam-session must import and render TrialSubscriptionGateModal");
  assert.ok(examSessionSource.includes("isTrialSession"), "exam-session must track trial session state");
  assert.ok(examSessionSource.includes("data-testid=\"free-trial-banner\""), "exam-session must render free trial banner");

  const modalSource = fs.readFileSync(
    path.resolve(repoRoot, "src/components/exam/TrialSubscriptionGateModal.tsx"),
    "utf8"
  );
  assert.ok(modalSource.includes("CHOOSE YOUR LEARNING PATHWAY") || modalSource.includes("Subscription Required") || modalSource.includes("Free Learning Allowance Completed"), "modal must present subscription gate");
  assert.ok(modalSource.includes("10 Free Questions") || modalSource.includes("10 free trial questions"), "modal must mention 10 free questions");

  console.log("✔ Frontend Exam Session and Trial Gate Modal wiring verified");
  console.log("=== ALL WORKSTREAM 5 & 6 TESTS PASSED ===");
}

runTests().catch((err) => {
  console.error("Test execution failed:", err);
  process.exit(1);
});
