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
  console.log("=== PHASE Q: PRODUCTION READINESS & DEFECT REGRESSION SUITE ===");

  const trialService = await import("../src/lib/subscriptions/free-trial-service.ts");

  // Q.1 Fail-closed behavior on empty / unresolved learner identity
  {
    const emptyStatus = trialService.getLearnerTrialStatus("");
    assert.equal(emptyStatus.isAllowed, false, "Empty learner key must fail closed (isAllowed=false)");
    assert.equal(emptyStatus.isExhausted, true, "Empty learner key must report exhausted");
    assert.equal(emptyStatus.remaining, 0, "Empty learner key must report 0 remaining");

    const whitespaceCheck = trialService.canLearnerAnswerQuestion("   ", "q-1");
    assert.equal(whitespaceCheck.allowed, false, "Whitespace learner key must not be allowed to answer");

    const emptyRecord = trialService.recordValidAnsweredQuestion(
      "",
      "q-1",
      JSON.stringify({ selectedOptionId: "opt-1", kind: "single-choice" })
    );
    assert.equal(emptyRecord.isAllowed, false, "Empty learner key must fail closed on record");
    assert.equal(emptyRecord.newlyCounted, false, "Empty learner key must not record usage");
    console.log("[PASS] Q.1 Free-trial service fails closed on empty/unresolved learner identity");
  }

  // Q.2 Shared cross-pathway 10-question quota across RN and LPN questions
  {
    const learnerId = `phase-q-shared-quota-${Date.now()}`;
    const validPayload = JSON.stringify({ selectedOptionId: "opt-a", kind: "single-choice" });

    // 6 RN questions + 4 LPN questions = 10 total shared allowance
    for (let i = 1; i <= 6; i++) {
      const rec = trialService.recordValidAnsweredQuestion(learnerId, `rn-q-${i}`, validPayload);
      assert.equal(rec.newlyCounted, true);
      assert.equal(rec.totalAnswered, i);
    }
    for (let i = 1; i <= 4; i++) {
      const rec = trialService.recordValidAnsweredQuestion(learnerId, `lpn-q-${i}`, validPayload);
      assert.equal(rec.newlyCounted, true);
      assert.equal(rec.totalAnswered, 6 + i);
    }

    const statusAfter10 = trialService.getLearnerTrialStatus(learnerId);
    assert.equal(statusAfter10.totalAnswered, 10);
    assert.equal(statusAfter10.remaining, 0);
    assert.equal(statusAfter10.isExhausted, true);
    assert.equal(statusAfter10.isAllowed, false);

    // 11th distinct question on either pathway must be denied
    assert.equal(trialService.canLearnerAnswerQuestion(learnerId, "rn-q-7").allowed, false);
    assert.equal(trialService.canLearnerAnswerQuestion(learnerId, "lpn-q-5").allowed, false);

    // Updating an already-counted question remains idempotent and allowed
    assert.equal(trialService.canLearnerAnswerQuestion(learnerId, "rn-q-2").allowed, true);
    const reRecord = trialService.recordValidAnsweredQuestion(learnerId, "rn-q-2", validPayload);
    assert.equal(reRecord.newlyCounted, false);
    assert.equal(reRecord.totalAnswered, 10);

    // Cleanup test learner entry
    trialService.__resetLearnerTrialForTesting(learnerId);
    console.log("[PASS] Q.2 Shared RN/LPN 10-question free-trial quota and idempotency verified");
  }

  // Q.3 Responses route records trial usage ONLY AFTER backend persistence confirmation
  {
    const responsesSrc = fs.readFileSync(
      path.join(repoRoot, "src/app/api/attempts/[attemptId]/responses/route.ts"),
      "utf8"
    );
    const syncFailureIndex = responsesSrc.indexOf("BACKEND_SYNC_FAILED");
    const recordCallIndex = responsesSrc.indexOf("recordValidAnsweredQuestion(");
    assert.ok(syncFailureIndex > 0, "responses route must handle BACKEND_SYNC_FAILED");
    assert.ok(
      recordCallIndex > syncFailureIndex,
      "recordValidAnsweredQuestion must execute AFTER backend sync confirmation so failed 502/401/403 syncs never consume free-trial quota"
    );
    console.log("[PASS] Q.3 Responses route only consumes free-trial quota after backend sync succeeds");
  }

  // Q.4 CrossPathwayNoticeModal keyboard Escape and backdrop accessibility
  {
    const modalSrc = fs.readFileSync(
      path.join(repoRoot, "src/components/study/CrossPathwayNoticeModal.tsx"),
      "utf8"
    );
    assert.ok(
      modalSrc.includes('event.key === "Escape"') && modalSrc.includes("onClose()"),
      "CrossPathwayNoticeModal must support Escape-key dismissal"
    );
    assert.ok(
      modalSrc.includes("event.target === event.currentTarget"),
      "CrossPathwayNoticeModal must support backdrop click dismissal"
    );
    assert.ok(
      modalSrc.includes('role="dialog"') && modalSrc.includes('aria-modal="true"'),
      "CrossPathwayNoticeModal must expose dialog ARIA semantics"
    );
    console.log("[PASS] Q.4 CrossPathwayNoticeModal accessibility (Escape, backdrop, ARIA) verified");
  }

  console.log("\nALL PHASE Q PRODUCTION READINESS TESTS PASSED!");
}

runTests().catch((err) => {
  console.error("Phase Q test failed:", err);
  process.exit(1);
});
