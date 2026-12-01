export interface AutosaveAwaitResult {
  allSucceeded: boolean;
  failedQuestionIds: string[];
  settledCount: number;
}

export interface AutosaveTracker {
  track: (questionId: string, seq: number, operation: () => Promise<boolean>) => Promise<boolean>;
  awaitInFlight: () => Promise<AutosaveAwaitResult>;
  hasInFlight: () => boolean;
  getInFlightCount: () => number;
  clear: () => void;
}

export function createAutosaveTracker(): AutosaveTracker;

export function evaluateCountdownTick(state: {
  prevSeconds: number;
  isExiting: boolean;
  hasExited: boolean;
}): { nextSeconds: number; shouldExpire: boolean };
