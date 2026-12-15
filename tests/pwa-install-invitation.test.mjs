/**
 * QUIZNURSE — PWA Install Invitation Regression Suite
 *
 * Tests timed display (3s), 10-minute recurrence (600,000ms), permanent dismissal,
 * cross-tab storage sync, tab visibility handling, React lifecycle/StrictMode safety,
 * and PwaInstallProvider / InstallAppButton integration.
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  createPwaInstallScheduler,
  POPUP_VISIBLE_DURATION_MS,
  POPUP_RECURRENCE_INTERVAL_MS,
  PERMANENT_DISMISSAL_KEY,
  readPermanentDismissal,
} from "../src/components/pwa/pwa-install-scheduler.ts";

function createFakeClock() {
  let currentTime = 1_000_000;
  let nextId = 1;
  const timers = new Map();

  function setTimeoutFn(fn, ms) {
    const id = nextId++;
    timers.set(id, {
      id,
      fn,
      runAt: currentTime + ms,
    });
    return id;
  }

  function clearTimeoutFn(id) {
    timers.delete(id);
  }

  function advanceBy(ms) {
    const target = currentTime + ms;
    while (true) {
      let earliest = null;
      for (const entry of timers.values()) {
        if (entry.runAt <= target) {
          if (!earliest || entry.runAt < earliest.runAt) {
            earliest = entry;
          }
        }
      }
      if (!earliest) break;
      timers.delete(earliest.id);
      currentTime = earliest.runAt;
      earliest.fn();
    }
    currentTime = target;
  }

  function jumpTimeWithoutRunningTimers(ms) {
    currentTime += ms;
  }

  return {
    now: () => currentTime,
    setTimeoutFn,
    clearTimeoutFn,
    advanceBy,
    jumpTimeWithoutRunningTimers,
    activeTimerCount: () => timers.size,
  };
}

function createMemoryStorage(initial = {}) {
  const store = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(key, String(value));
    },
    clear() {
      store.clear();
    },
    dump() {
      return Object.fromEntries(store.entries());
    },
  };
}

describe("PWA Install Invitation — Scheduler & Persistence", () => {
  it("1. Initial display: eligible learner sees popup for 3s, then it hides automatically", () => {
    const clock = createFakeClock();
    const storage = createMemoryStorage();
    const events = [];

    const scheduler = createPwaInstallScheduler({
      storage,
      isInstalled: () => false,
      onVisibilityChange: (visible) => events.push({ t: clock.now(), visible }),
      now: clock.now,
      setTimeoutFn: clock.setTimeoutFn,
      clearTimeoutFn: clock.clearTimeoutFn,
    });

    scheduler.start();
    assert.equal(scheduler.getState().visible, true);
    assert.equal(clock.activeTimerCount(), 1);
    assert.deepEqual(events, [{ t: 1_000_000, visible: true }]);

    // Still visible at 2999ms
    clock.advanceBy(POPUP_VISIBLE_DURATION_MS - 1);
    assert.equal(scheduler.getState().visible, true);

    // Automatically hides at 3000ms
    clock.advanceBy(1);
    assert.equal(scheduler.getState().visible, false);
    assert.equal(readPermanentDismissal(storage), false);
    assert.equal(scheduler.getState().permanentlyDismissed, false);
    assert.equal(scheduler.getState().nextAppearanceAt, 1_000_000 + 3_000 + 600_000);
    assert.equal(clock.activeTimerCount(), 1);
    assert.deepEqual(events, [
      { t: 1_000_000, visible: true },
      { t: 1_003_000, visible: false },
    ]);

    scheduler.destroy();
  });

  it("2. Ineligible learner (installed, permanently dismissed, or platform ineligible) never sees popup", () => {
    const clock = createFakeClock();
    const storage = createMemoryStorage();

    // Case A: already installed
    let shown = false;
    const installedScheduler = createPwaInstallScheduler({
      storage,
      isInstalled: () => true,
      onVisibilityChange: () => {
        shown = true;
      },
      now: clock.now,
      setTimeoutFn: clock.setTimeoutFn,
      clearTimeoutFn: clock.clearTimeoutFn,
    });
    installedScheduler.start();
    clock.advanceBy(POPUP_RECURRENCE_INTERVAL_MS * 2);
    assert.equal(shown, false);
    assert.equal(clock.activeTimerCount(), 0);
    installedScheduler.destroy();

    // Case B: platform ineligible
    const ineligibleScheduler = createPwaInstallScheduler({
      storage,
      isInstalled: () => false,
      isPlatformEligible: () => false,
      onVisibilityChange: () => {
        shown = true;
      },
      now: clock.now,
      setTimeoutFn: clock.setTimeoutFn,
      clearTimeoutFn: clock.clearTimeoutFn,
    });
    ineligibleScheduler.start();
    clock.advanceBy(POPUP_RECURRENCE_INTERVAL_MS * 2);
    assert.equal(shown, false);
    assert.equal(clock.activeTimerCount(), 0);
    ineligibleScheduler.destroy();

    // Case C: already permanently dismissed in storage
    storage.setItem(
      PERMANENT_DISMISSAL_KEY,
      JSON.stringify({ dismissed: true, dismissedAt: clock.now() })
    );
    const dismissedScheduler = createPwaInstallScheduler({
      storage,
      isInstalled: () => false,
      onVisibilityChange: () => {
        shown = true;
      },
      now: clock.now,
      setTimeoutFn: clock.setTimeoutFn,
      clearTimeoutFn: clock.clearTimeoutFn,
    });
    dismissedScheduler.start();
    clock.advanceBy(POPUP_RECURRENCE_INTERVAL_MS * 2);
    assert.equal(shown, false);
    assert.equal(clock.activeTimerCount(), 0);
    dismissedScheduler.destroy();
  });

  it("3. Recurrence: reappears 10 minutes after auto-dismissal, stays 3s, and repeats without overlapping", () => {
    const clock = createFakeClock();
    const storage = createMemoryStorage();
    const events = [];

    const scheduler = createPwaInstallScheduler({
      storage,
      isInstalled: () => false,
      onVisibilityChange: (visible) => events.push({ t: clock.now(), visible }),
      now: clock.now,
      setTimeoutFn: clock.setTimeoutFn,
      clearTimeoutFn: clock.clearTimeoutFn,
    });

    scheduler.start(); // t = 1_000_000 (visible)
    clock.advanceBy(3_000); // t = 1_003_000 (hidden)

    // At 10 minutes from start (t = 1_600_000), it must NOT reappear yet because 10m is measured from dismissal
    clock.advanceBy(POPUP_RECURRENCE_INTERVAL_MS - 3_000);
    assert.equal(clock.now(), 1_600_000);
    assert.equal(scheduler.getState().visible, false);

    // At 10 minutes from dismissal (t = 1_603_000), it reappears
    clock.advanceBy(3_000);
    assert.equal(clock.now(), 1_603_000);
    assert.equal(scheduler.getState().visible, true);
    assert.equal(clock.activeTimerCount(), 1);

    // Stays visible for 3s, then auto-dismisses at 1_606_000
    clock.advanceBy(3_000);
    assert.equal(clock.now(), 1_606_000);
    assert.equal(scheduler.getState().visible, false);
    assert.equal(scheduler.getState().nextAppearanceAt, 2_206_000);

    // Cycle 3 at 2_206_000 -> 2_209_000
    clock.advanceBy(POPUP_RECURRENCE_INTERVAL_MS);
    assert.equal(scheduler.getState().visible, true);
    clock.advanceBy(POPUP_VISIBLE_DURATION_MS);
    assert.equal(scheduler.getState().visible, false);

    assert.deepEqual(events, [
      { t: 1_000_000, visible: true },
      { t: 1_003_000, visible: false },
      { t: 1_603_000, visible: true },
      { t: 1_606_000, visible: false },
      { t: 2_206_000, visible: true },
      { t: 2_209_000, visible: false },
    ]);

    scheduler.destroy();
  });

  it("4. Permanent dismissal: hides immediately, cancels all timers, persists, and survives refresh/reopen", () => {
    const clock = createFakeClock();
    const storage = createMemoryStorage();
    const events = [];

    const scheduler1 = createPwaInstallScheduler({
      storage,
      isInstalled: () => false,
      onVisibilityChange: (visible) => events.push(visible),
      now: clock.now,
      setTimeoutFn: clock.setTimeoutFn,
      clearTimeoutFn: clock.clearTimeoutFn,
    });

    scheduler1.start();
    assert.equal(scheduler1.getState().visible, true);
    assert.equal(clock.activeTimerCount(), 1);

    // Learner clicks Install App while popup is visible
    scheduler1.dismissPermanently();
    assert.equal(scheduler1.getState().visible, false);
    assert.equal(scheduler1.getState().permanentlyDismissed, true);
    assert.equal(clock.activeTimerCount(), 0);
    assert.equal(readPermanentDismissal(storage), true);

    // Advancing time does not reopen popup
    clock.advanceBy(POPUP_RECURRENCE_INTERVAL_MS * 5);
    assert.deepEqual(events, [true, false]);
    scheduler1.destroy();

    // Simulate page refresh / route navigation / browser reopen with persisted storage
    let reopenedVisible = false;
    const scheduler2 = createPwaInstallScheduler({
      storage,
      isInstalled: () => false,
      onVisibilityChange: (visible) => {
        if (visible) reopenedVisible = true;
      },
      now: clock.now,
      setTimeoutFn: clock.setTimeoutFn,
      clearTimeoutFn: clock.clearTimeoutFn,
    });

    scheduler2.start();
    clock.advanceBy(POPUP_RECURRENCE_INTERVAL_MS * 3);
    assert.equal(reopenedVisible, false);
    assert.equal(clock.activeTimerCount(), 0);
    scheduler2.destroy();
  });

  it("5. Cross-tab storage event immediately stops and hides popup in another open tab", () => {
    const clock = createFakeClock();
    const sharedStorage = createMemoryStorage();
    let tab2Visible = false;

    const tab1 = createPwaInstallScheduler({
      storage: sharedStorage,
      isInstalled: () => false,
      onVisibilityChange: () => {},
      now: clock.now,
      setTimeoutFn: clock.setTimeoutFn,
      clearTimeoutFn: clock.clearTimeoutFn,
    });

    const tab2 = createPwaInstallScheduler({
      storage: sharedStorage,
      isInstalled: () => false,
      onVisibilityChange: (v) => {
        tab2Visible = v;
      },
      now: clock.now,
      setTimeoutFn: clock.setTimeoutFn,
      clearTimeoutFn: clock.clearTimeoutFn,
    });

    tab1.start();
    tab2.start();
    assert.equal(tab2Visible, true);

    // Tab 1 clicks Install App -> writes storage -> Tab 2 receives storage event
    tab1.dismissPermanently();
    tab2.handleStorageChange(PERMANENT_DISMISSAL_KEY);

    assert.equal(tab2Visible, false);
    assert.equal(tab2.getState().permanentlyDismissed, true);
    assert.equal(clock.activeTimerCount(), 0);

    clock.advanceBy(POPUP_RECURRENCE_INTERVAL_MS * 2);
    assert.equal(tab2Visible, false);

    tab1.destroy();
    tab2.destroy();
  });

  it("6. Background tab throttling: multiple missed intervals trigger at most one appearance on return", () => {
    const clock = createFakeClock();
    const storage = createMemoryStorage();
    let showCount = 0;
    let isVisible = false;

    const scheduler = createPwaInstallScheduler({
      storage,
      isInstalled: () => false,
      onVisibilityChange: (v) => {
        isVisible = v;
        if (v) showCount += 1;
      },
      now: clock.now,
      setTimeoutFn: clock.setTimeoutFn,
      clearTimeoutFn: clock.clearTimeoutFn,
    });

    scheduler.start(); // show #1
    clock.advanceBy(POPUP_VISIBLE_DURATION_MS); // auto-dismissed at +3s
    assert.equal(isVisible, false);
    assert.equal(showCount, 1);

    // Simulate OS/browser suspending tab for 45 minutes without firing timers
    clock.jumpTimeWithoutRunningTimers(45 * 60 * 1000);
    scheduler.handleTabVisible();

    // Only ONE invitation appears (not 4 missed ones)
    assert.equal(showCount, 2);
    assert.equal(isVisible, true);

    // And it still auto-dismisses after 3 seconds
    clock.advanceBy(POPUP_VISIBLE_DURATION_MS);
    assert.equal(isVisible, false);

    scheduler.destroy();
  });

  it("7. Lifecycle & Strict Mode: destroy cleans up timers and stale callbacks cannot reopen", () => {
    const clock = createFakeClock();
    const storage = createMemoryStorage();
    let showCount = 0;

    // Simulate React 18 Strict Mode: mount 1 -> unmount 1 -> mount 2
    const mount1 = createPwaInstallScheduler({
      storage,
      isInstalled: () => false,
      onVisibilityChange: (v) => {
        if (v) showCount += 1;
      },
      now: clock.now,
      setTimeoutFn: clock.setTimeoutFn,
      clearTimeoutFn: clock.clearTimeoutFn,
    });
    mount1.start();
    mount1.destroy();
    assert.equal(clock.activeTimerCount(), 0);

    const mount2 = createPwaInstallScheduler({
      storage,
      isInstalled: () => false,
      onVisibilityChange: (v) => {
        if (v) showCount += 1;
      },
      now: clock.now,
      setTimeoutFn: clock.setTimeoutFn,
      clearTimeoutFn: clock.clearTimeoutFn,
    });
    mount2.start();
    assert.equal(clock.activeTimerCount(), 1);
    assert.equal(showCount, 2); // initial start of mount1 + mount2, no duplicate timers

    clock.advanceBy(POPUP_VISIBLE_DURATION_MS);
    assert.equal(mount2.getState().visible, false);
    assert.equal(clock.activeTimerCount(), 1);

    mount2.destroy();
    assert.equal(clock.activeTimerCount(), 0);
  });

  it("8. Storage failures are handled gracefully without crashing", () => {
    const clock = createFakeClock();
    const brokenStorage = {
      getItem() {
        throw new Error("SecurityError: localStorage disabled");
      },
      setItem() {
        throw new Error("QuotaExceededError");
      },
    };

    const scheduler = createPwaInstallScheduler({
      storage: brokenStorage,
      isInstalled: () => false,
      onVisibilityChange: () => {},
      now: clock.now,
      setTimeoutFn: clock.setTimeoutFn,
      clearTimeoutFn: clock.clearTimeoutFn,
    });

    assert.doesNotThrow(() => {
      scheduler.start();
      clock.advanceBy(POPUP_VISIBLE_DURATION_MS);
      scheduler.dismissPermanently();
    });
    assert.equal(scheduler.getState().permanentlyDismissed, true);
    assert.equal(scheduler.getState().visible, false);
    scheduler.destroy();
  });

  it("9. Installed event stops recurrence immediately", () => {
    const clock = createFakeClock();
    const storage = createMemoryStorage();
    let visible = false;

    const scheduler = createPwaInstallScheduler({
      storage,
      isInstalled: () => false,
      onVisibilityChange: (v) => {
        visible = v;
      },
      now: clock.now,
      setTimeoutFn: clock.setTimeoutFn,
      clearTimeoutFn: clock.clearTimeoutFn,
    });

    scheduler.start();
    assert.equal(visible, true);
    scheduler.handleInstalled();
    assert.equal(visible, false);
    assert.equal(clock.activeTimerCount(), 0);
    scheduler.destroy();
  });
});

describe("PWA Install Invitation — Provider & Homepage Button Integration", () => {
  const providerSrc = fs.readFileSync(
    path.resolve("src/components/pwa/PwaInstallProvider.tsx"),
    "utf8"
  );
  const buttonSrc = fs.readFileSync(
    path.resolve("src/components/pwa/InstallAppButton.tsx"),
    "utf8"
  );

  it("PwaInstallProvider wires permanent dismissal at click time before promptInstall()", () => {
    assert.match(providerSrc, /createPwaInstallScheduler/);
    assert.match(providerSrc, /handleContextualInstall/);
    assert.match(providerSrc, /schedulerRef\.current\?\.dismissPermanently\(\)/);
    assert.match(providerSrc, /data-testid="pwa-contextual-install-btn"/);
    assert.match(providerSrc, /visibilitychange/);
    assert.match(providerSrc, /addEventListener\("storage"/);
    assert.match(providerSrc, /left-1\/2\s+-translate-x-1\/2/);
  });

  it("Homepage InstallAppButton remains independent of contextual popup dismissal", () => {
    assert.doesNotMatch(buttonSrc, /quiznurse:pwa-install-invitation-dismissed/);
    assert.doesNotMatch(buttonSrc, /dismissPermanently/);
    assert.match(buttonSrc, /if\s*\(\s*isInstalled\s*\)\s*\{\s*return null;\s*\}/);
    assert.match(buttonSrc, /promptInstall/);
  });
});
