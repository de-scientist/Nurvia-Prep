/**
 * Concurrent-safe in-flight autosave tracker for QuizNurse active exam sessions.
 *
 * Guarantees:
 * - Every persistResponse() invocation is registered with a unique Symbol token
 *   BEFORE the network call is dispatched.
 * - Cleanup runs reliably in finally and only deletes its own token, so concurrent
 *   or stale requests can never overwrite or remove a newer request's entry.
 * - awaitInFlight() waits until all active requests (including those started while
 *   awaiting) settle, evaluating each question's outcome by highest sequence number
 *   so a stale response resolving late cannot overwrite a newer save's outcome.
 */

export function createAutosaveTracker() {
  /** @type {Map<symbol, { questionId: string; seq: number; promise: Promise<boolean> }>} */
  const inFlight = new Map();
  /** @type {Set<(item: { questionId: string; seq: number; ok: boolean }) => void>} */
  const settlementListeners = new Set();

  /**
   * Track an async persistence operation from before dispatch until settlement.
   * @param {string} questionId
   * @param {number} seq
   * @param {() => Promise<boolean>} operation
   * @returns {Promise<boolean>}
   */
  function track(questionId, seq, operation) {
    const token = Symbol(`autosave:${questionId}:${seq}`);

    /** @type {Promise<boolean>} */
    const trackedPromise = (async () => {
      let ok = false;
      try {
        ok = Boolean(await operation());
        return ok;
      } catch {
        ok = false;
        return false;
      } finally {
        for (const listener of settlementListeners) {
          listener({ questionId, seq, ok });
        }
        inFlight.delete(token);
      }
    })();

    // Register immediately (synchronously) before returning so callers see it as in-flight
    inFlight.set(token, { questionId, seq, promise: trackedPromise });
    return trackedPromise;
  }

  /**
   * Await all currently in-flight persistence operations (and any new ones
   * dispatched while awaiting) until quiescent.
   * @returns {Promise<{ allSucceeded: boolean; failedQuestionIds: string[]; settledCount: number }>}
   */
  async function awaitInFlight() {
    /** @type {Map<string, { seq: number; ok: boolean }>} */
    const latestOutcomeByQuestion = new Map();
    let settledCount = 0;

    const recordSettlement = (item) => {
      settledCount += 1;
      const prev = latestOutcomeByQuestion.get(item.questionId);
      if (!prev || item.seq >= prev.seq) {
        latestOutcomeByQuestion.set(item.questionId, { seq: item.seq, ok: item.ok });
      }
    };

    settlementListeners.add(recordSettlement);
    try {
      let guardPasses = 0;
      while (inFlight.size > 0 && guardPasses < 10) {
        guardPasses += 1;
        const snapshot = Array.from(inFlight.values());
        await Promise.all(snapshot.map((entry) => entry.promise));
      }
    } finally {
      settlementListeners.delete(recordSettlement);
    }

    const failedQuestionIds = [];
    for (const [questionId, outcome] of latestOutcomeByQuestion.entries()) {
      if (!outcome.ok) {
        failedQuestionIds.push(questionId);
      }
    }

    return {
      allSucceeded: failedQuestionIds.length === 0 && inFlight.size === 0,
      failedQuestionIds,
      settledCount,
    };
  }

  function hasInFlight() {
    return inFlight.size > 0;
  }

  function getInFlightCount() {
    return inFlight.size;
  }

  function clear() {
    inFlight.clear();
  }

  return {
    track,
    awaitInFlight,
    hasInFlight,
    getInFlightCount,
    clear,
  };
}

/**
 * Pure countdown-expiration guard used by ExamShell to prevent timer expiry
 * from racing with an active or completed Save & Exit operation.
 *
 * @param {{ prevSeconds: number; isExiting: boolean; hasExited: boolean }} state
 * @returns {{ nextSeconds: number; shouldExpire: boolean }}
 */
export function evaluateCountdownTick({ prevSeconds, isExiting, hasExited }) {
  if (isExiting || hasExited) {
    return { nextSeconds: prevSeconds, shouldExpire: false };
  }
  if (prevSeconds <= 1) {
    return { nextSeconds: 0, shouldExpire: true };
  }
  return { nextSeconds: prevSeconds - 1, shouldExpire: false };
}
