/**
 * QUIZNURSE — Free Learning Allowance & Persistent Trial Engine
 *
 * Implements an account-wide allowance of 10 answered questions before subscription
 * becomes mandatory. Enforced strictly server-side.
 *
 * Counting Rules:
 * 1. Counts an answered question ONLY when backend confirms a valid response has been submitted.
 * 2. Does NOT count merely viewing a question.
 * 3. Does NOT count opening an examination.
 * 4. Does NOT count navigating between questions without answering.
 * 5. Does NOT count refreshing a page, reopening a session, or signing out/in.
 * 6. Does NOT count invalid submissions or network failures.
 * 7. Idempotent: duplicate submissions or retries for the same question do NOT double-count.
 * 8. Persisted server-side across restarts, devices, and sessions.
 */

import fs from "node:fs";
import path from "node:path";
import { isResponseAnswered } from "../attempts/strata-answer-core.mjs";

export const FREE_QUESTION_ALLOWANCE = 10;

export interface LearnerTrialState {
  userId: string;
  answeredQuestions: Set<string>;
  lastUpdatedUtc: string;
}

interface PersistedTrialRecord {
  userId: string;
  answeredQuestionIds: string[];
  lastUpdatedUtc: string;
}

export interface TrialPersistenceAdapter {
  readonly kind: 'local-json' | 'custom';
  readonly multiInstanceSafe: boolean;
  loadAll(): Map<string, LearnerTrialState>;
  saveAll(map: Map<string, LearnerTrialState>): void;
}

const globalTrialScope = globalThis as typeof globalThis & {
  __quiznurseTrialRegistry?: Map<string, LearnerTrialState>;
  __quiznurseTrialAdapter?: TrialPersistenceAdapter;
  __quiznurseTrialProdWarned?: boolean;
};

function getStorageFilePath(): string {
  return path.resolve(process.cwd(), ".data", "quiznurse-trial-records.json");
}

function createLocalJsonTrialAdapter(): TrialPersistenceAdapter {
  return {
    kind: 'local-json',
    multiInstanceSafe: false,
    loadAll(): Map<string, LearnerTrialState> {
      const map = new Map<string, LearnerTrialState>();
      try {
        const filePath = getStorageFilePath();
        if (fs.existsSync(filePath)) {
          const content = fs.readFileSync(filePath, "utf8");
          const records: PersistedTrialRecord[] = JSON.parse(content);
          if (Array.isArray(records)) {
            for (const rec of records) {
              if (rec && typeof rec.userId === "string") {
                map.set(rec.userId.toLowerCase(), {
                  userId: rec.userId.toLowerCase(),
                  answeredQuestions: new Set(
                    Array.isArray(rec.answeredQuestionIds) ? rec.answeredQuestionIds : []
                  ),
                  lastUpdatedUtc: rec.lastUpdatedUtc || new Date().toISOString(),
                });
              }
            }
          }
        }
      } catch (err) {
        console.warn('[QuizNurse Trial] Failed to load local trial records:', err instanceof Error ? err.message : 'unknown error');
      }
      return map;
    },
    saveAll(map: Map<string, LearnerTrialState>): void {
      try {
        const filePath = getStorageFilePath();
        const dir = path.dirname(filePath);
        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
        const serializable: PersistedTrialRecord[] = Array.from(map.values()).map((state) => ({
          userId: state.userId,
          answeredQuestionIds: Array.from(state.answeredQuestions),
          lastUpdatedUtc: state.lastUpdatedUtc,
        }));
        const payload = JSON.stringify(serializable, null, 2);
        const tempPath = `${filePath}.tmp.${process.pid}`;
        try {
          fs.writeFileSync(tempPath, payload, "utf8");
          fs.renameSync(tempPath, filePath);
        } catch {
          try {
            if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
          } catch {
            // ignore cleanup error
          }
          fs.writeFileSync(filePath, payload, "utf8");
        }
      } catch (err) {
        console.warn('[QuizNurse Trial] Failed to persist local trial records:', err instanceof Error ? err.message : 'unknown error');
      }
    },
  };
}

function getTrialAdapter(): TrialPersistenceAdapter {
  if (!globalTrialScope.__quiznurseTrialAdapter) {
    globalTrialScope.__quiznurseTrialAdapter = createLocalJsonTrialAdapter();
  }
  const adapter = globalTrialScope.__quiznurseTrialAdapter;
  if (
    process.env.NODE_ENV === 'production' &&
    !adapter.multiInstanceSafe &&
    !globalTrialScope.__quiznurseTrialProdWarned
  ) {
    globalTrialScope.__quiznurseTrialProdWarned = true;
    console.warn(
      '[QuizNurse Trial] Using local JSON-file trial persistence in production. This is not multi-instance/serverless safe; configure a shared persistent store when authorized.'
    );
  }
  return adapter;
}

export function setTrialPersistenceAdapter(adapter: TrialPersistenceAdapter): void {
  globalTrialScope.__quiznurseTrialAdapter = adapter;
  globalTrialScope.__quiznurseTrialRegistry = adapter.loadAll();
}

export function getTrialPersistenceInfo(): { kind: string; multiInstanceSafe: boolean } {
  const adapter = getTrialAdapter();
  return {
    kind: adapter.kind,
    multiInstanceSafe: adapter.multiInstanceSafe,
  };
}

function persistData(map: Map<string, LearnerTrialState>): void {
  getTrialAdapter().saveAll(map);
}

function getTrialRegistry(): Map<string, LearnerTrialState> {
  if (!globalTrialScope.__quiznurseTrialRegistry) {
    globalTrialScope.__quiznurseTrialRegistry = getTrialAdapter().loadAll();
  }
  return globalTrialScope.__quiznurseTrialRegistry;
}

export interface TrialAllowanceStatus {
  totalAnswered: number;
  remaining: number;
  limit: number;
  isExhausted: boolean;
  isAllowed: boolean;
  answeredQuestionIds: string[];
}

export function normalizeLearnerKey(userIdOrEmail: string): string {
  return String(userIdOrEmail || "").trim().toLowerCase();
}

export function normalizeTrialScopeKey(userIdOrEmail: string, examId?: string): string {
  const userKey = normalizeLearnerKey(userIdOrEmail);
  if (!userKey) return "";
  const normalizedExamId = typeof examId === "string" ? examId.trim().toLowerCase() : "";
  return normalizedExamId ? `${userKey}::exam::${normalizedExamId}` : userKey;
}

/**
 * Retrieves the authoritative trial allowance status for a learner (per exam when examId is provided).
 */
export function getLearnerTrialStatus(userIdOrEmail: string, examId?: string): TrialAllowanceStatus {
  const key = normalizeTrialScopeKey(userIdOrEmail, examId);
  if (!key) {
    // Fail-closed: an unresolved or empty learner identity must never be granted free allowance
    return {
      totalAnswered: FREE_QUESTION_ALLOWANCE,
      remaining: 0,
      limit: FREE_QUESTION_ALLOWANCE,
      isExhausted: true,
      isAllowed: false,
      answeredQuestionIds: [],
    };
  }

  const registry = getTrialRegistry();
  const state = registry.get(key);
  const totalAnswered = state ? state.answeredQuestions.size : 0;
  const remaining = Math.max(0, FREE_QUESTION_ALLOWANCE - totalAnswered);
  const isExhausted = totalAnswered >= FREE_QUESTION_ALLOWANCE;

  return {
    totalAnswered,
    remaining,
    limit: FREE_QUESTION_ALLOWANCE,
    isExhausted,
    isAllowed: !isExhausted,
    answeredQuestionIds: state ? Array.from(state.answeredQuestions) : [],
  };
}

/**
 * Checks whether a learner is allowed to answer a specific question under the trial policy.
 * - If the learner already answered this question, they can update/re-save without consuming quota.
 * - If it's a new question, they are allowed only if totalAnswered < FREE_QUESTION_ALLOWANCE.
 */
export function canLearnerAnswerQuestion(
  userIdOrEmail: string,
  questionId: string,
  examId?: string
): {
  allowed: boolean;
  isExistingQuestion: boolean;
  totalAnswered: number;
  remaining: number;
  isExhausted: boolean;
} {
  const key = normalizeTrialScopeKey(userIdOrEmail, examId);
  const status = getLearnerTrialStatus(userIdOrEmail, examId);
  const registry = getTrialRegistry();
  const state = registry.get(key);
  const isExisting = Boolean(state && state.answeredQuestions.has(String(questionId).trim()));

  if (isExisting) {
    return {
      allowed: true,
      isExistingQuestion: true,
      totalAnswered: status.totalAnswered,
      remaining: status.remaining,
      isExhausted: status.isExhausted,
    };
  }

  return {
    allowed: !status.isExhausted,
    isExistingQuestion: false,
    totalAnswered: status.totalAnswered,
    remaining: status.remaining,
    isExhausted: status.isExhausted,
  };
}

/**
 * Records an answered question response for a learner.
 * Idempotent: duplicate submissions for the same question do not increment the count.
 * Returns the updated allowance status and whether the question was newly counted.
 */
export function recordValidAnsweredQuestion(
  userIdOrEmail: string,
  questionId: string,
  responseJson: string | null | undefined,
  examId?: string
): {
  newlyCounted: boolean;
  totalAnswered: number;
  remaining: number;
  isExhausted: boolean;
  isAllowed: boolean;
} {
  const key = normalizeTrialScopeKey(userIdOrEmail, examId);
  if (!key) {
    // Fail-closed: unresolved learner identity must not be granted trial access
    return {
      newlyCounted: false,
      totalAnswered: FREE_QUESTION_ALLOWANCE,
      remaining: 0,
      isExhausted: true,
      isAllowed: false,
    };
  }
  if (!questionId || !String(questionId).trim()) {
    const current = getLearnerTrialStatus(key);
    return {
      newlyCounted: false,
      totalAnswered: current.totalAnswered,
      remaining: current.remaining,
      isExhausted: current.isExhausted,
      isAllowed: current.isAllowed,
    };
  }

  // Validate that a genuine answered response is present
  if (!isResponseAnswered(responseJson)) {
    const current = getLearnerTrialStatus(key);
    return {
      newlyCounted: false,
      totalAnswered: current.totalAnswered,
      remaining: current.remaining,
      isExhausted: current.isExhausted,
      isAllowed: current.isAllowed,
    };
  }

  const registry = getTrialRegistry();
  let state = registry.get(key);
  if (!state) {
    state = {
      userId: key,
      answeredQuestions: new Set<string>(),
      lastUpdatedUtc: new Date().toISOString(),
    };
    registry.set(key, state);
  }

  const qId = String(questionId).trim();
  const wasAlreadyCounted = state.answeredQuestions.has(qId);

  if (!wasAlreadyCounted) {
    // If the trial limit is already exhausted, do not add another question
    if (state.answeredQuestions.size >= FREE_QUESTION_ALLOWANCE) {
      return {
        newlyCounted: false,
        totalAnswered: state.answeredQuestions.size,
        remaining: 0,
        isExhausted: true,
        isAllowed: false,
      };
    }

    state.answeredQuestions.add(qId);
    state.lastUpdatedUtc = new Date().toISOString();
    persistData(registry);
  }

  const totalAnswered = state.answeredQuestions.size;
  const remaining = Math.max(0, FREE_QUESTION_ALLOWANCE - totalAnswered);
  const isExhausted = totalAnswered >= FREE_QUESTION_ALLOWANCE;

  return {
    newlyCounted: !wasAlreadyCounted,
    totalAnswered,
    remaining,
    isExhausted,
    isAllowed: !isExhausted,
  };
}

/**
 * Resets a learner's trial data (for testing purposes only).
 */
export function __resetLearnerTrialForTesting(userIdOrEmail?: string, examId?: string): void {
  const registry = getTrialRegistry();
  if (userIdOrEmail) {
    registry.delete(normalizeTrialScopeKey(userIdOrEmail, examId));
  } else {
    registry.clear();
  }
  persistData(registry);
}
