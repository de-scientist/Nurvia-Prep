export const POPUP_VISIBLE_DURATION_MS = 3_000;
export const POPUP_RECURRENCE_INTERVAL_MS = 10 * 60 * 1000; // 600,000 ms (10 minutes)

export const PERMANENT_DISMISSAL_KEY =
  "quiznurse:pwa-install-invitation-dismissed:v1";
export const PROMPT_STATE_KEY = "quiznurse:pwa-install-prompt:v1";
export const SNOOZE_MS = 3 * 24 * 60 * 60 * 1000;
export const DISMISS_MS = 30 * 24 * 60 * 60 * 1000;

export interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

export interface StoredPromptState {
  dismissedUntil?: number;
  visitCount?: number;
}

type TimeoutHandle = ReturnType<typeof setTimeout>;

export interface PwaInstallSchedulerOptions {
  storage?: StorageLike | null;
  isInstalled: () => boolean;
  isPlatformEligible?: () => boolean;
  onVisibilityChange: (visible: boolean) => void;
  now?: () => number;
  setTimeoutFn?: (fn: () => void, ms: number) => TimeoutHandle;
  clearTimeoutFn?: (id: TimeoutHandle) => void;
  visibleDurationMs?: number;
  recurrenceIntervalMs?: number;
}

export interface PwaInstallSchedulerState {
  destroyed: boolean;
  visible: boolean;
  permanentlyDismissed: boolean;
  visibleUntil: number | null;
  nextAppearanceAt: number | null;
  hasVisibilityTimer: boolean;
  hasRecurrenceTimer: boolean;
}

export interface PwaInstallScheduler {
  start: () => void;
  dismissPermanently: () => void;
  snooze: (durationMs: number) => void;
  handleInstalled: () => void;
  handleTabVisible: () => void;
  handleStorageChange: (key: string | null) => void;
  destroy: () => void;
  getState: () => PwaInstallSchedulerState;
}

/**
 * Safely reads whether the contextual PWA install invitation was permanently dismissed.
 */
export function readPermanentDismissal(
  storage: StorageLike | null | undefined
): boolean {
  if (!storage) return false;
  try {
    const raw = storage.getItem(PERMANENT_DISMISSAL_KEY);
    if (!raw) return false;
    if (raw === "true" || raw === "1") return true;
    const parsed = JSON.parse(raw) as { dismissed?: unknown } | null;
    return Boolean(parsed && parsed.dismissed === true);
  } catch {
    return false;
  }
}

/**
 * Safely persists permanent dismissal of the contextual PWA install invitation.
 */
export function writePermanentDismissal(
  storage: StorageLike | null | undefined,
  nowMs: number = Date.now()
): void {
  if (!storage) return;
  try {
    storage.setItem(
      PERMANENT_DISMISSAL_KEY,
      JSON.stringify({ dismissed: true, dismissedAt: nowMs })
    );
  } catch {
    // Ignore storage quota or security errors so the app never crashes.
  }
}

/**
 * Safely reads legacy snooze/dismiss state from storage.
 */
export function readPromptState(
  storage: StorageLike | null | undefined
): StoredPromptState {
  if (!storage) return {};
  try {
    const raw = storage.getItem(PROMPT_STATE_KEY);
    if (!raw) return {};
    return (JSON.parse(raw) as StoredPromptState) || {};
  } catch {
    return {};
  }
}

/**
 * Safely writes snooze/dismiss state to storage.
 */
export function writePromptState(
  storage: StorageLike | null | undefined,
  state: StoredPromptState
): void {
  if (!storage) return;
  try {
    storage.setItem(PROMPT_STATE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage errors.
  }
}

/**
 * Checks whether the contextual invitation is currently snoozed via manual Dismiss/Install Later.
 */
export function isPromptSnoozed(
  storage: StorageLike | null | undefined,
  nowMs: number
): boolean {
  const state = readPromptState(storage);
  return Boolean(state.dismissedUntil && nowMs < state.dismissedUntil);
}

/**
 * Creates a lifecycle-safe, timestamp-aware scheduler for the contextual PWA install popup.
 */
export function createPwaInstallScheduler(
  options: PwaInstallSchedulerOptions
): PwaInstallScheduler {
  const {
    storage = null,
    isInstalled,
    isPlatformEligible = () => true,
    onVisibilityChange,
    now = () => Date.now(),
    setTimeoutFn = (fn, ms) => setTimeout(fn, ms),
    clearTimeoutFn = (id) => clearTimeout(id),
    visibleDurationMs = POPUP_VISIBLE_DURATION_MS,
    recurrenceIntervalMs = POPUP_RECURRENCE_INTERVAL_MS,
  } = options;

  let destroyed = false;
  let visible = false;
  let permanentlyDismissed = readPermanentDismissal(storage);
  let visibilityTimerId: TimeoutHandle | null = null;
  let recurrenceTimerId: TimeoutHandle | null = null;
  let visibleUntil: number | null = null;
  let nextAppearanceAt: number | null = null;

  function clearVisibilityTimer() {
    if (visibilityTimerId !== null) {
      clearTimeoutFn(visibilityTimerId);
      visibilityTimerId = null;
    }
  }

  function clearRecurrenceTimer() {
    if (recurrenceTimerId !== null) {
      clearTimeoutFn(recurrenceTimerId);
      recurrenceTimerId = null;
    }
  }

  function clearAllTimers() {
    clearVisibilityTimer();
    clearRecurrenceTimer();
  }

  function setVisible(nextVisible: boolean) {
    if (destroyed) return;
    if (visible === nextVisible) return;
    visible = nextVisible;
    onVisibilityChange(nextVisible);
  }

  function isEligible(nowMs: number): boolean {
    if (permanentlyDismissed || readPermanentDismissal(storage)) {
      permanentlyDismissed = true;
      return false;
    }
    if (isInstalled()) {
      return false;
    }
    if (!isPlatformEligible()) {
      return false;
    }
    if (isPromptSnoozed(storage, nowMs)) {
      return false;
    }
    return true;
  }

  function scheduleRecurrenceTimer(delayMs: number) {
    clearRecurrenceTimer();
    recurrenceTimerId = setTimeoutFn(() => {
      recurrenceTimerId = null;
      if (destroyed) return;
      const currentNow = now();
      if (!isEligible(currentNow)) {
        clearAllTimers();
        visibleUntil = null;
        nextAppearanceAt = null;
        setVisible(false);
        return;
      }
      showNow(currentNow);
    }, Math.max(0, delayMs));
  }

  function scheduleNextRecurrence(fromTimeMs: number) {
    if (destroyed || !isEligible(fromTimeMs)) return;
    nextAppearanceAt = fromTimeMs + recurrenceIntervalMs;
    scheduleRecurrenceTimer(recurrenceIntervalMs);
  }

  function scheduleVisibilityTimer(delayMs: number) {
    clearVisibilityTimer();
    visibilityTimerId = setTimeoutFn(() => {
      visibilityTimerId = null;
      if (destroyed) return;
      handleAutoDismiss(now());
    }, Math.max(0, delayMs));
  }

  function handleAutoDismiss(nowMs: number) {
    visibleUntil = null;
    setVisible(false);
    // Automatic timeout is never persisted as a permanent dismissal.
    if (!destroyed && isEligible(nowMs)) {
      scheduleNextRecurrence(nowMs);
    }
  }

  function showNow(nowMs: number) {
    if (destroyed || visible || !isEligible(nowMs)) return;
    clearAllTimers();
    nextAppearanceAt = null;
    visibleUntil = nowMs + visibleDurationMs;
    setVisible(true);
    scheduleVisibilityTimer(visibleDurationMs);
  }

  function start() {
    if (destroyed) return;
    const currentNow = now();
    if (!isEligible(currentNow)) {
      clearAllTimers();
      visibleUntil = null;
      nextAppearanceAt = null;
      setVisible(false);
      return;
    }
    showNow(currentNow);
  }

  function dismissPermanently() {
    permanentlyDismissed = true;
    visibleUntil = null;
    nextAppearanceAt = null;
    clearAllTimers();
    writePermanentDismissal(storage, now());
    setVisible(false);
  }

  function snooze(durationMs: number) {
    visibleUntil = null;
    nextAppearanceAt = null;
    clearAllTimers();
    const currentNow = now();
    const state = readPromptState(storage);
    writePromptState(storage, {
      ...state,
      dismissedUntil: currentNow + durationMs,
    });
    setVisible(false);
  }

  function handleInstalled() {
    visibleUntil = null;
    nextAppearanceAt = null;
    clearAllTimers();
    setVisible(false);
  }

  function handleTabVisible() {
    if (destroyed) return;
    const currentNow = now();
    if (!isEligible(currentNow)) {
      clearAllTimers();
      visibleUntil = null;
      nextAppearanceAt = null;
      setVisible(false);
      return;
    }

    if (visible) {
      if (visibleUntil !== null && currentNow >= visibleUntil) {
        clearAllTimers();
        handleAutoDismiss(currentNow);
      } else if (visibleUntil !== null) {
        scheduleVisibilityTimer(visibleUntil - currentNow);
      }
      return;
    }

    if (nextAppearanceAt !== null) {
      if (currentNow >= nextAppearanceAt) {
        // Show at most one eligible invitation after returning from background.
        showNow(currentNow);
      } else {
        scheduleRecurrenceTimer(nextAppearanceAt - currentNow);
      }
    }
  }

  function handleStorageChange(key: string | null) {
    if (destroyed) return;
    if (key === null || key === PERMANENT_DISMISSAL_KEY) {
      if (readPermanentDismissal(storage)) {
        permanentlyDismissed = true;
        visibleUntil = null;
        nextAppearanceAt = null;
        clearAllTimers();
        setVisible(false);
      }
    }
  }

  function destroy() {
    destroyed = true;
    clearAllTimers();
    visibleUntil = null;
    nextAppearanceAt = null;
  }

  function getState(): PwaInstallSchedulerState {
    return {
      destroyed,
      visible,
      permanentlyDismissed,
      visibleUntil,
      nextAppearanceAt,
      hasVisibilityTimer: visibilityTimerId !== null,
      hasRecurrenceTimer: recurrenceTimerId !== null,
    };
  }

  return {
    start,
    dismissPermanently,
    snooze,
    handleInstalled,
    handleTabVisible,
    handleStorageChange,
    destroy,
    getState,
  };
}
