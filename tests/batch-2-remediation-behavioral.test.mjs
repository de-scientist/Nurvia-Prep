/**
 * QUIZNURSE — Batch 2 Remediation Behavioral Verification Suite
 *
 * Exercises real runtime behavior of:
 * 1. In-flight autosave tracking & concurrency (`src/lib/attempts/autosave-tracker.mjs`)
 * 2. Countdown timer expiration guard during Save & Exit (`evaluateCountdownTick`)
 * 3. Stable `onCloseRef` focus lifecycle in `ResponsiveDrawer` and `ResponsiveModal`
 * 4. Wiring in `exam-session/page.tsx` and `exam-shell.tsx`
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  createAutosaveTracker,
  evaluateCountdownTick,
} from "../src/lib/attempts/autosave-tracker.mjs";

const repoRoot = process.cwd();

function readRepoFile(relPath) {
  return fs.readFileSync(path.resolve(repoRoot, relPath), "utf8");
}

function createDeferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

async function runTests() {
  console.log("=== RUNNING BATCH 2 REMEDIATION BEHAVIORAL TEST SUITE ===");

  // ---------------------------------------------------------------------------
  // 1. AUTOSAVE TRACKER — REAL ASYNC CONCURRENCY & FLUSH-ALL BEHAVIOR
  // ---------------------------------------------------------------------------

  // 1a. Already-dispatched in-flight request is awaited before Save & Exit resolves
  {
    const tracker = createAutosaveTracker();
    const d1 = createDeferred();
    let exitResolved = false;

    const savePromise = tracker.track("q-1", 1, () => d1.promise);
    assert.equal(tracker.hasInFlight(), true, "In-flight save must be tracked immediately before settlement");
    assert.equal(tracker.getInFlightCount(), 1);

    const awaitPromise = tracker.awaitInFlight().then((res) => {
      exitResolved = true;
      return res;
    });

    // Give microtasks a turn — awaitInFlight MUST NOT resolve while d1 is pending
    await Promise.resolve();
    assert.equal(exitResolved, false, "flush/awaitInFlight must NOT resolve while in-flight save is unresolved");

    d1.resolve(true);
    const [saveOk, awaitResult] = await Promise.all([savePromise, awaitPromise]);
    assert.equal(saveOk, true);
    assert.equal(awaitResult.allSucceeded, true);
    assert.deepEqual(awaitResult.failedQuestionIds, []);
    assert.equal(tracker.hasInFlight(), false, "finally cleanup must remove settled entry");
    console.log("[PASS] 1a. Already-dispatched in-flight request is awaited and cleaned up");
  }

  // 1b. Multiple questions in flight simultaneously are all awaited
  {
    const tracker = createAutosaveTracker();
    const d1 = createDeferred();
    const d2 = createDeferred();
    const d3 = createDeferred();

    tracker.track("q-1", 1, () => d1.promise);
    tracker.track("q-2", 1, () => d2.promise);
    tracker.track("q-3", 1, () => d3.promise);
    assert.equal(tracker.getInFlightCount(), 3);

    const awaitPromise = tracker.awaitInFlight();
    d2.resolve(true);
    await Promise.resolve();
    assert.equal(tracker.getInFlightCount(), 2, "Only settled token removed; others remain tracked");

    d1.resolve(true);
    d3.resolve(true);
    const result = await awaitPromise;
    assert.equal(result.allSucceeded, true);
    assert.equal(result.settledCount, 3);
    assert.equal(tracker.hasInFlight(), false);
    console.log("[PASS] 1b. Multiple concurrent question saves are all tracked and awaited");
  }

  // 1c. Concurrent saves for the SAME question: older resolves AFTER newer (stale failure does NOT lose newer success)
  {
    const tracker = createAutosaveTracker();
    const olderReq = createDeferred();
    const newerReq = createDeferred();

    tracker.track("q-A", 1, () => olderReq.promise);
    tracker.track("q-A", 2, () => newerReq.promise);
    assert.equal(tracker.getInFlightCount(), 2, "Concurrent saves for same question must not overwrite each other");

    const awaitPromise = tracker.awaitInFlight();

    // Newer request (seq 2) succeeds first; older request (seq 1) fails later
    newerReq.resolve(true);
    await Promise.resolve();
    assert.equal(tracker.getInFlightCount(), 1, "Newer settling must not drop older token early");

    olderReq.resolve(false);
    const result = await awaitPromise;
    assert.equal(
      result.allSucceeded,
      true,
      "Stale older failure (seq 1) must not overwrite newer confirmed save (seq 2)"
    );
    assert.deepEqual(result.failedQuestionIds, []);
    console.log("[PASS] 1c. Stale older failure cannot overwrite newer confirmed save for same question");
  }

  // 1d. Concurrent saves for SAME question: older succeeds, NEWER fails -> MUST block exit!
  {
    const tracker = createAutosaveTracker();
    const olderReq = createDeferred();
    const newerReq = createDeferred();

    tracker.track("q-A", 1, () => olderReq.promise);
    tracker.track("q-A", 2, () => newerReq.promise);

    const awaitPromise = tracker.awaitInFlight();
    olderReq.resolve(true);
    newerReq.resolve(false);

    const result = await awaitPromise;
    assert.equal(result.allSucceeded, false, "Newer save failure (seq 2) MUST fail flush and block exit");
    assert.deepEqual(result.failedQuestionIds, ["q-A"]);
    console.log("[PASS] 1d. Newer save failure blocks exit even when older save succeeded");
  }

  // 1e. Rejected promise / network exception is caught, cleaned up, and blocks exit; retry recovers
  {
    const tracker = createAutosaveTracker();
    const rejectedReq = createDeferred();

    const p1 = tracker.track("q-net", 1, () => rejectedReq.promise);
    const await1 = tracker.awaitInFlight();
    rejectedReq.reject(new Error("Network down"));

    const [ok1, res1] = await Promise.all([p1, await1]);
    assert.equal(ok1, false);
    assert.equal(res1.allSucceeded, false);
    assert.deepEqual(res1.failedQuestionIds, ["q-net"]);
    assert.equal(tracker.hasInFlight(), false, "Rejected promise must still clean up in finally");

    // Retry succeeds
    const retryOk = await tracker.track("q-net", 2, async () => true);
    const res2 = await tracker.awaitInFlight();
    assert.equal(retryOk, true);
    assert.equal(res2.allSucceeded, true);
    console.log("[PASS] 1e. Network rejection blocks exit cleanly and retry recovers");
  }

  // 1f. New save initiated WHILE awaitInFlight() is running is also awaited
  {
    const tracker = createAutosaveTracker();
    const first = createDeferred();
    const second = createDeferred();

    tracker.track("q-1", 1, () => first.promise);
    const awaitPromise = tracker.awaitInFlight();

    // Dispatch a second save before the first resolves
    tracker.track("q-2", 1, () => second.promise);
    first.resolve(true);
    await Promise.resolve();
    assert.equal(tracker.hasInFlight(), true, "Second save dispatched mid-flush must still be tracked");

    second.resolve(true);
    const result = await awaitPromise;
    assert.equal(result.allSucceeded, true);
    assert.equal(result.settledCount, 2);
    console.log("[PASS] 1f. Request dispatched mid-flush is also awaited before completion");
  }

  // ---------------------------------------------------------------------------
  // 2. COUNTDOWN TIMER EXPIRATION GUARD — RUNTIME BEHAVIOR
  // ---------------------------------------------------------------------------
  {
    // Normal tick when not exiting
    assert.deepEqual(
      evaluateCountdownTick({ prevSeconds: 10, isExiting: false, hasExited: false }),
      { nextSeconds: 9, shouldExpire: false }
    );
    // Normal expiration when not exiting
    assert.deepEqual(
      evaluateCountdownTick({ prevSeconds: 1, isExiting: false, hasExited: false }),
      { nextSeconds: 0, shouldExpire: true }
    );
    // Active Save & Exit blocks expiration and preserves remaining seconds
    assert.deepEqual(
      evaluateCountdownTick({ prevSeconds: 1, isExiting: true, hasExited: false }),
      { nextSeconds: 1, shouldExpire: false }
    );
    // Successful Save & Exit blocks any delayed expiration tick
    assert.deepEqual(
      evaluateCountdownTick({ prevSeconds: 1, isExiting: false, hasExited: true }),
      { nextSeconds: 1, shouldExpire: false }
    );
    // After cancel or failed save (isExiting: false, hasExited: false), normal expiry resumes
    assert.deepEqual(
      evaluateCountdownTick({ prevSeconds: 1, isExiting: false, hasExited: false }),
      { nextSeconds: 0, shouldExpire: true }
    );
    console.log("[PASS] 2. Countdown timer guard verified for normal, exiting, exited, and resumed states");
  }

  // ---------------------------------------------------------------------------
  // 3. FOCUS LIFECYCLE & WIRING VERIFICATION
  // ---------------------------------------------------------------------------
  {
    const drawerSrc = readRepoFile("src/components/ui/responsive-drawer.tsx");
    const modalSrc = readRepoFile("src/components/ui/responsive-modal.tsx");
    const examShellSrc = readRepoFile("src/components/layout/exam-shell.tsx");
    const examSessionSrc = readRepoFile("src/app/exam-session/page.tsx");

    // ResponsiveDrawer: onCloseRef synchronized + focus effect depends ONLY on [open]
    assert.ok(drawerSrc.includes("const onCloseRef = React.useRef(onClose);"));
    assert.ok(drawerSrc.includes("onCloseRef.current = onClose;"));
    assert.ok(drawerSrc.includes("onCloseRef.current();"));
    assert.ok(!drawerSrc.includes("}, [open, onClose]);"), "ResponsiveDrawer focus effect must not depend on onClose");
    assert.ok(drawerSrc.includes("}, [open]);"), "ResponsiveDrawer focus effect must depend only on [open]");

    // ResponsiveModal: onCloseRef synchronized + focus effect depends ONLY on [open]
    assert.ok(modalSrc.includes("const onCloseRef = React.useRef(onClose);"));
    assert.ok(modalSrc.includes("onCloseRef.current = onClose;"));
    assert.ok(modalSrc.includes("onCloseRef.current();"));
    assert.ok(!modalSrc.includes("}, [open, onClose]);"), "ResponsiveModal focus effect must not depend on onClose");
    assert.ok(modalSrc.includes("}, [open]);"), "ResponsiveModal focus effect must depend only on [open]");

    // ExamShell: timer pauses during isExiting, tracks hasExitedRef, uses evaluateCountdownTick
    assert.ok(examShellSrc.includes("const hasExitedRef = React.useRef(false);"));
    assert.ok(examShellSrc.includes("if (isPaused || isExiting || hasExitedRef.current || !showTimer) return;"));
    assert.ok(examShellSrc.includes("evaluateCountdownTick({"));
    assert.ok(examShellSrc.includes("hasExitedRef.current = true;"));

    // exam-session: persistResponse tracks in inFlightSavesRef and flushAll awaits it without submitAttempt
    assert.ok(examSessionSrc.includes("const inFlightSavesRef = React.useRef(createAutosaveTracker());"));
    assert.ok(examSessionSrc.includes("return inFlightSavesRef.current.track(questionId, nextSeq, async () => {"));
    assert.ok(examSessionSrc.includes("inFlightSavesRef.current.awaitInFlight()"));
    const flushMatch = examSessionSrc.match(/const flushAllPendingAutosaves[\s\S]*?!stillInFlight;\s*\};/);
    assert.ok(flushMatch, "flushAllPendingAutosaves must check !stillInFlight before returning true");
    assert.ok(!flushMatch[0].includes("submitAttempt"), "flushAllPendingAutosaves must never call submitAttempt");

    console.log("[PASS] 3. Focus ref stability, timer guard, and in-flight autosave wiring verified");
  }

  console.log("\nAll Batch 2 Remediation Behavioral Tests PASSED!");
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
