import type { ApiResponse } from "../api-types";

const STORAGE_PREFIX = "quiznurse:study-planner:v1:";

export interface LocalPlannerTask {
  id: string;
  title: string;
  scheduledForUtc: string;
  durationMinutes: number;
  examId: string | null;
  examTitle: string | null;
  subject?: string | null;
  pathway?: string | null;
  isCompleted: boolean;
  completedAtUtc: string | null;
  createdAtUtc: string;
  updatedAtUtc?: string;
}

export interface LocalPlannerTaskInput {
  title: string;
  scheduledForUtc: string;
  durationMinutes: number;
  examId?: string | null;
  examTitle?: string | null;
  subject?: string | null;
  pathway?: string | null;
}

export interface LocalPlannerTaskPatch {
  title?: string;
  scheduledForUtc?: string;
  durationMinutes?: number;
  examId?: string | null;
  examTitle?: string | null;
  subject?: string | null;
  pathway?: string | null;
  isCompleted?: boolean;
}

interface StoredPlannerData {
  version: 1;
  tasks: LocalPlannerTask[];
}

export type PlannerStorage = Pick<Storage, "getItem" | "setItem">;

export type LocalPlannerResult<T> =
  | { ok: true; data: T; warning?: string }
  | { ok: false; error: string };

/**
 * Activates ONLY when the backend explicitly indicates the Study Planner
 * feature is unprovisioned / unsupported (501 NOT_PROVISIONED).
 * Never treats auth, permission, validation, network, or 5xx server errors
 * as unprovisioned.
 */
export function isPlannerFeatureUnprovisioned(
  response: Pick<ApiResponse<unknown>, "success" | "statusCode" | "errorCode"> | null | undefined
): boolean {
  if (!response || response.success) return false;
  return response.statusCode === 501 || response.errorCode === "NOT_PROVISIONED";
}

function resolveStorage(storage?: PlannerStorage | null): PlannerStorage | null {
  if (storage) return storage;
  if (typeof window !== "undefined" && window.localStorage) {
    return window.localStorage;
  }
  return null;
}

function getStorageKey(accountKey: string): string {
  const safe = accountKey.trim();
  if (!safe) {
    throw new Error("A stable authenticated learner identifier is required for local planner storage.");
  }
  return `${STORAGE_PREFIX}${safe}`;
}

function sanitizeTask(raw: unknown): LocalPlannerTask | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === "string" && obj.id.trim() ? obj.id.trim() : null;
  const title = typeof obj.title === "string" && obj.title.trim() ? obj.title.trim() : null;
  const scheduledForUtc =
    typeof obj.scheduledForUtc === "string" && !Number.isNaN(new Date(obj.scheduledForUtc).getTime())
      ? obj.scheduledForUtc
      : null;
  const duration = Number(obj.durationMinutes);
  if (!id || !title || !scheduledForUtc || !Number.isFinite(duration)) {
    return null;
  }

  return {
    id,
    title,
    scheduledForUtc,
    durationMinutes: Math.max(5, Math.min(600, Math.round(duration))),
    examId: typeof obj.examId === "string" && obj.examId.trim() ? obj.examId.trim() : null,
    examTitle: typeof obj.examTitle === "string" && obj.examTitle.trim() ? obj.examTitle.trim() : null,
    subject: typeof obj.subject === "string" && obj.subject.trim() ? obj.subject.trim() : null,
    pathway: typeof obj.pathway === "string" && obj.pathway.trim() ? obj.pathway.trim() : null,
    isCompleted: Boolean(obj.isCompleted),
    completedAtUtc:
      typeof obj.completedAtUtc === "string" && obj.completedAtUtc.trim() ? obj.completedAtUtc : null,
    createdAtUtc:
      typeof obj.createdAtUtc === "string" && obj.createdAtUtc.trim()
        ? obj.createdAtUtc
        : new Date().toISOString(),
    updatedAtUtc:
      typeof obj.updatedAtUtc === "string" && obj.updatedAtUtc.trim() ? obj.updatedAtUtc : undefined,
  };
}

function readStore(
  accountKey: string,
  storage?: PlannerStorage | null
): { data: StoredPlannerData; warning?: string } {
  const store = resolveStorage(storage);
  if (!store) {
    return { data: { version: 1, tasks: [] } };
  }

  const key = getStorageKey(accountKey);
  let raw: string | null = null;
  try {
    raw = store.getItem(key);
  } catch {
    return {
      data: { version: 1, tasks: [] },
      warning: "Browser storage is restricted; planner changes cannot be persisted.",
    };
  }

  if (!raw) {
    return { data: { version: 1, tasks: [] } };
  }

  try {
    const parsed = JSON.parse(raw) as Partial<StoredPlannerData> | unknown[];
    if (Array.isArray(parsed)) {
      const tasks = parsed.map(sanitizeTask).filter((t): t is LocalPlannerTask => t !== null);
      return { data: { version: 1, tasks } };
    }
    if (!parsed || typeof parsed !== "object") {
      return {
        data: { version: 1, tasks: [] },
        warning: "Stored planner data was unreadable and has been safely reset in memory.",
      };
    }
    if (parsed.version !== undefined && parsed.version !== 1) {
      // Unknown future/legacy version: preserve any valid tasks if present, avoid destructive overwrite
      const rawTasks = Array.isArray((parsed as { tasks?: unknown[] }).tasks)
        ? (parsed as { tasks: unknown[] }).tasks
        : [];
      const tasks = rawTasks.map(sanitizeTask).filter((t): t is LocalPlannerTask => t !== null);
      return { data: { version: 1, tasks } };
    }
    const tasks = Array.isArray(parsed.tasks)
      ? parsed.tasks.map(sanitizeTask).filter((t): t is LocalPlannerTask => t !== null)
      : [];
    return { data: { version: 1, tasks } };
  } catch {
    return {
      data: { version: 1, tasks: [] },
      warning: "Stored planner data was corrupted and could not be parsed.",
    };
  }
}

function writeStore(
  accountKey: string,
  data: StoredPlannerData,
  storage?: PlannerStorage | null
): { ok: true } | { ok: false; error: string } {
  const store = resolveStorage(storage);
  if (!store) {
    return { ok: false, error: "Browser storage is unavailable in this environment." };
  }
  const key = getStorageKey(accountKey);
  try {
    store.setItem(key, JSON.stringify(data));
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: "Unable to save study plan to browser storage (storage quota exceeded or blocked).",
    };
  }
}

export function classifyPlannerTask(
  task: Pick<LocalPlannerTask, "isCompleted" | "scheduledForUtc">,
  now: Date = new Date()
): "completed" | "overdue" | "upcoming" {
  if (task.isCompleted) return "completed";
  const scheduled = new Date(task.scheduledForUtc).getTime();
  if (!Number.isNaN(scheduled) && scheduled < now.getTime()) {
    return "overdue";
  }
  return "upcoming";
}

export function sortPlannerTasks(tasks: LocalPlannerTask[]): LocalPlannerTask[] {
  return [...tasks].sort((a, b) => {
    if (a.isCompleted !== b.isCompleted) {
      return a.isCompleted ? 1 : -1;
    }
    const ta = new Date(a.scheduledForUtc).getTime();
    const tb = new Date(b.scheduledForUtc).getTime();
    return ta - tb;
  });
}

export function listLocalPlannerTasks(
  accountKey: string,
  storage?: PlannerStorage | null
): LocalPlannerResult<LocalPlannerTask[]> {
  if (!accountKey.trim()) {
    return { ok: false, error: "Authenticated learner account is required." };
  }
  const { data, warning } = readStore(accountKey, storage);
  return {
    ok: true,
    data: sortPlannerTasks(data.tasks),
    ...(warning ? { warning } : {}),
  };
}

export function createLocalPlannerTask(
  accountKey: string,
  input: LocalPlannerTaskInput,
  storage?: PlannerStorage | null
): LocalPlannerResult<LocalPlannerTask> {
  if (!accountKey.trim()) {
    return { ok: false, error: "Authenticated learner account is required." };
  }
  const title = input.title.trim();
  if (!title) {
    return { ok: false, error: "Please enter a study task title." };
  }
  const duration = Number(input.durationMinutes);
  if (!Number.isFinite(duration) || duration < 5 || duration > 600) {
    return { ok: false, error: "Duration must be between 5 and 600 minutes." };
  }
  const parsedDate = new Date(input.scheduledForUtc);
  if (Number.isNaN(parsedDate.getTime())) {
    return { ok: false, error: "Please choose a valid date and time." };
  }

  const nowIso = new Date().toISOString();
  const id =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? `local-task-${crypto.randomUUID()}`
      : `local-task-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  const task: LocalPlannerTask = {
    id,
    title,
    scheduledForUtc: parsedDate.toISOString(),
    durationMinutes: Math.round(duration),
    examId: input.examId?.trim() || null,
    examTitle: input.examTitle?.trim() || null,
    subject: input.subject?.trim() || null,
    pathway: input.pathway?.trim() || null,
    isCompleted: false,
    completedAtUtc: null,
    createdAtUtc: nowIso,
    updatedAtUtc: nowIso,
  };

  const { data } = readStore(accountKey, storage);
  const nextData: StoredPlannerData = {
    version: 1,
    tasks: [task, ...data.tasks],
  };
  const persisted = writeStore(accountKey, nextData, storage);
  if (!persisted.ok) {
    return { ok: false, error: persisted.error };
  }
  return { ok: true, data: task };
}

export function updateLocalPlannerTask(
  accountKey: string,
  taskId: string,
  patch: LocalPlannerTaskPatch,
  storage?: PlannerStorage | null
): LocalPlannerResult<LocalPlannerTask> {
  if (!accountKey.trim()) {
    return { ok: false, error: "Authenticated learner account is required." };
  }
  const { data } = readStore(accountKey, storage);
  const index = data.tasks.findIndex((t) => t.id === taskId);
  if (index < 0) {
    return { ok: false, error: "Study task not found." };
  }

  const existing = data.tasks[index];
  const nextTitle = patch.title !== undefined ? patch.title.trim() : existing.title;
  if (!nextTitle) {
    return { ok: false, error: "Please enter a study task title." };
  }

  const nextDuration =
    patch.durationMinutes !== undefined ? Number(patch.durationMinutes) : existing.durationMinutes;
  if (!Number.isFinite(nextDuration) || nextDuration < 5 || nextDuration > 600) {
    return { ok: false, error: "Duration must be between 5 and 600 minutes." };
  }

  let nextScheduled = existing.scheduledForUtc;
  if (patch.scheduledForUtc !== undefined) {
    const parsed = new Date(patch.scheduledForUtc);
    if (Number.isNaN(parsed.getTime())) {
      return { ok: false, error: "Please choose a valid date and time." };
    }
    nextScheduled = parsed.toISOString();
  }

  const nextCompleted =
    patch.isCompleted !== undefined ? Boolean(patch.isCompleted) : existing.isCompleted;
  const nowIso = new Date().toISOString();

  const updated: LocalPlannerTask = {
    ...existing,
    title: nextTitle,
    scheduledForUtc: nextScheduled,
    durationMinutes: Math.round(nextDuration),
    examId: patch.examId !== undefined ? patch.examId?.trim() || null : existing.examId,
    examTitle:
      patch.examTitle !== undefined ? patch.examTitle?.trim() || null : existing.examTitle,
    subject: patch.subject !== undefined ? patch.subject?.trim() || null : existing.subject,
    pathway: patch.pathway !== undefined ? patch.pathway?.trim() || null : existing.pathway,
    isCompleted: nextCompleted,
    completedAtUtc:
      patch.isCompleted !== undefined
        ? nextCompleted
          ? nowIso
          : null
        : existing.completedAtUtc,
    updatedAtUtc: nowIso,
  };

  const nextTasks = [...data.tasks];
  nextTasks[index] = updated;
  const persisted = writeStore(accountKey, { version: 1, tasks: nextTasks }, storage);
  if (!persisted.ok) {
    return { ok: false, error: persisted.error };
  }
  return { ok: true, data: updated };
}

export function deleteLocalPlannerTask(
  accountKey: string,
  taskId: string,
  storage?: PlannerStorage | null
): LocalPlannerResult<string> {
  if (!accountKey.trim()) {
    return { ok: false, error: "Authenticated learner account is required." };
  }
  const { data } = readStore(accountKey, storage);
  const nextTasks = data.tasks.filter((t) => t.id !== taskId);
  if (nextTasks.length === data.tasks.length) {
    return { ok: false, error: "Study task not found." };
  }
  const persisted = writeStore(accountKey, { version: 1, tasks: nextTasks }, storage);
  if (!persisted.ok) {
    return { ok: false, error: persisted.error };
  }
  return { ok: true, data: taskId };
}
