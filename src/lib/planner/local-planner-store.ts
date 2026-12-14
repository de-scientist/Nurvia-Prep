import type { ApiResponse } from "../api-types";
import type {
  StudyActivityStatus,
  StudyActivityType,
  StudyPlanActivity,
  StudyPlanRecord,
  WeekdayName,
} from "./study-plan-types";

export type {
  PracticeFrequency,
  RevisionFrequency,
  StudyActivityStatus,
  StudyActivityType,
  StudyPlanActivity,
  StudyPlanConfig,
  StudyPlanDay,
  StudyPlanProgramme,
  StudyPlanProgressSummary,
  StudyPlanRecord,
  StudyPlanStatus,
  StudyPlanWeek,
  WeekdayName,
} from "./study-plan-types";

const JS_DAY_NAMES: readonly WeekdayName[] = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

function addDaysToDateStr(dateStr: string, days: number): string {
  const base = new Date(`${dateStr}T00:00:00.000Z`);
  if (Number.isNaN(base.getTime())) {
    const fallback = new Date();
    fallback.setUTCDate(fallback.getUTCDate() + days);
    return fallback.toISOString().slice(0, 10);
  }
  base.setUTCDate(base.getUTCDate() + days);
  return base.toISOString().slice(0, 10);
}

function getWeekdayName(dateStr: string): WeekdayName {
  const dt = new Date(`${dateStr}T00:00:00.000Z`);
  if (Number.isNaN(dt.getTime())) return "Monday";
  return JS_DAY_NAMES[dt.getUTCDay()] ?? "Monday";
}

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
  plans?: StudyPlanRecord[];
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

function sanitizeStudyPlan(raw: unknown): StudyPlanRecord | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  if (
    typeof obj.id !== "string" ||
    !obj.id.trim() ||
    !obj.config ||
    typeof obj.config !== "object" ||
    !Array.isArray(obj.weeks)
  ) {
    return null;
  }
  return raw as StudyPlanRecord;
}

function readStore(
  accountKey: string,
  storage?: PlannerStorage | null
): { data: StoredPlannerData; warning?: string } {
  const store = resolveStorage(storage);
  if (!store) {
    return { data: { version: 1, tasks: [], plans: [] } };
  }

  const key = getStorageKey(accountKey);
  let raw: string | null = null;
  try {
    raw = store.getItem(key);
  } catch {
    return {
      data: { version: 1, tasks: [], plans: [] },
      warning: "Browser storage is restricted; planner changes cannot be persisted.",
    };
  }

  if (!raw) {
    return { data: { version: 1, tasks: [], plans: [] } };
  }

  try {
    const parsed = JSON.parse(raw) as Partial<StoredPlannerData> | unknown[];
    if (Array.isArray(parsed)) {
      const tasks = parsed.map(sanitizeTask).filter((t): t is LocalPlannerTask => t !== null);
      return { data: { version: 1, tasks, plans: [] } };
    }
    if (!parsed || typeof parsed !== "object") {
      return {
        data: { version: 1, tasks: [], plans: [] },
        warning: "Stored planner data was unreadable and has been safely reset in memory.",
      };
    }
    if (parsed.version !== undefined && parsed.version !== 1) {
      // Unknown future/legacy version: preserve any valid tasks if present, avoid destructive overwrite
      const rawTasks = Array.isArray((parsed as { tasks?: unknown[] }).tasks)
        ? (parsed as { tasks: unknown[] }).tasks
        : [];
      const tasks = rawTasks.map(sanitizeTask).filter((t): t is LocalPlannerTask => t !== null);
      const rawPlans = Array.isArray((parsed as { plans?: unknown[] }).plans)
        ? (parsed as { plans: unknown[] }).plans
        : [];
      const plans = rawPlans.map(sanitizeStudyPlan).filter((p): p is StudyPlanRecord => p !== null);
      return { data: { version: 1, tasks, plans } };
    }
    const tasks = Array.isArray(parsed.tasks)
      ? parsed.tasks.map(sanitizeTask).filter((t): t is LocalPlannerTask => t !== null)
      : [];
    const plans = Array.isArray(parsed.plans)
      ? parsed.plans.map(sanitizeStudyPlan).filter((p): p is StudyPlanRecord => p !== null)
      : [];
    return { data: { version: 1, tasks, plans } };
  } catch {
    return {
      data: { version: 1, tasks: [], plans: [] },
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
    plans: data.plans ?? [],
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
  const persisted = writeStore(
    accountKey,
    { version: 1, tasks: nextTasks, plans: data.plans ?? [] },
    storage
  );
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
  const persisted = writeStore(
    accountKey,
    { version: 1, tasks: nextTasks, plans: data.plans ?? [] },
    storage
  );
  if (!persisted.ok) {
    return { ok: false, error: persisted.error };
  }
  return { ok: true, data: taskId };
}

/* -------------------------------------------------------------------------- */
/* Structured Study Plans Persistence (v1-compatible extension)                */
/* -------------------------------------------------------------------------- */

function createActivityId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `act-${crypto.randomUUID()}`;
  }
  return `act-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function listLocalStudyPlans(
  accountKey: string,
  storage?: PlannerStorage | null
): LocalPlannerResult<StudyPlanRecord[]> {
  if (!accountKey.trim()) {
    return { ok: false, error: "Authenticated learner account is required." };
  }
  const { data, warning } = readStore(accountKey, storage);
  const plans = [...(data.plans ?? [])].sort(
    (a, b) => new Date(b.updatedAtUtc).getTime() - new Date(a.updatedAtUtc).getTime()
  );
  return {
    ok: true,
    data: plans,
    ...(warning ? { warning } : {}),
  };
}

export function saveLocalStudyPlan(
  accountKey: string,
  plan: StudyPlanRecord,
  storage?: PlannerStorage | null
): LocalPlannerResult<StudyPlanRecord> {
  if (!accountKey.trim()) {
    return { ok: false, error: "Authenticated learner account is required." };
  }
  const { data } = readStore(accountKey, storage);
  const nowIso = new Date().toISOString();
  const normalizedPlan: StudyPlanRecord = {
    ...plan,
    ownerKey: accountKey,
    updatedAtUtc: nowIso,
    createdAtUtc: plan.createdAtUtc || nowIso,
  };
  const existingPlans = data.plans ?? [];
  const idx = existingPlans.findIndex((p) => p.id === normalizedPlan.id);
  const nextPlans =
    idx >= 0
      ? existingPlans.map((p, i) => (i === idx ? normalizedPlan : p))
      : [normalizedPlan, ...existingPlans];

  const persisted = writeStore(
    accountKey,
    { version: 1, tasks: data.tasks, plans: nextPlans },
    storage
  );
  if (!persisted.ok) {
    return { ok: false, error: persisted.error };
  }
  return { ok: true, data: normalizedPlan };
}

export function deleteLocalStudyPlan(
  accountKey: string,
  planId: string,
  storage?: PlannerStorage | null
): LocalPlannerResult<string> {
  if (!accountKey.trim()) {
    return { ok: false, error: "Authenticated learner account is required." };
  }
  const { data } = readStore(accountKey, storage);
  const existingPlans = data.plans ?? [];
  const nextPlans = existingPlans.filter((p) => p.id !== planId);
  if (nextPlans.length === existingPlans.length) {
    return { ok: false, error: "Study plan not found." };
  }
  const persisted = writeStore(
    accountKey,
    { version: 1, tasks: data.tasks, plans: nextPlans },
    storage
  );
  if (!persisted.ok) {
    return { ok: false, error: persisted.error };
  }
  return { ok: true, data: planId };
}

export function toggleStudyPlanPause(
  accountKey: string,
  planId: string,
  storage?: PlannerStorage | null
): LocalPlannerResult<StudyPlanRecord> {
  if (!accountKey.trim()) {
    return { ok: false, error: "Authenticated learner account is required." };
  }
  const { data } = readStore(accountKey, storage);
  const existingPlans = data.plans ?? [];
  const target = existingPlans.find((p) => p.id === planId);
  if (!target) {
    return { ok: false, error: "Study plan not found." };
  }
  const nextStatus = target.status === "paused" ? "active" : "paused";
  const updated: StudyPlanRecord = {
    ...target,
    status: nextStatus,
    updatedAtUtc: new Date().toISOString(),
  };
  return saveLocalStudyPlan(accountKey, updated, storage);
}

export function updateStudyPlanActivityStatus(
  accountKey: string,
  planId: string,
  dayId: string,
  activityId: string,
  status: StudyActivityStatus,
  storage?: PlannerStorage | null
): LocalPlannerResult<StudyPlanRecord> {
  if (!accountKey.trim()) {
    return { ok: false, error: "Authenticated learner account is required." };
  }
  const { data } = readStore(accountKey, storage);
  const target = (data.plans ?? []).find((p) => p.id === planId);
  if (!target) {
    return { ok: false, error: "Study plan not found." };
  }

  const nowIso = new Date().toISOString();
  let found = false;
  const nextWeeks = target.weeks.map((week) => ({
    ...week,
    days: week.days.map((day) => {
      if (day.id !== dayId) return day;
      return {
        ...day,
        activities: day.activities.map((act) => {
          if (act.id !== activityId) return act;
          found = true;
          return {
            ...act,
            status,
            completedAtUtc: status === "completed" ? nowIso : null,
          };
        }),
      };
    }),
  }));

  if (!found) {
    return { ok: false, error: "Study activity not found." };
  }

  return saveLocalStudyPlan(
    accountKey,
    { ...target, weeks: nextWeeks, updatedAtUtc: nowIso },
    storage
  );
}

export function addStudyPlanActivity(
  accountKey: string,
  planId: string,
  dayId: string,
  input: {
    title: string;
    activityType: StudyActivityType;
    subject: string;
    topics?: string[];
    durationMinutes: number;
    scheduledTime?: string | null;
    notes?: string | null;
  },
  storage?: PlannerStorage | null
): LocalPlannerResult<StudyPlanRecord> {
  if (!accountKey.trim()) {
    return { ok: false, error: "Authenticated learner account is required." };
  }
  const title = input.title.trim();
  if (!title) {
    return { ok: false, error: "Activity title is required." };
  }
  const { data } = readStore(accountKey, storage);
  const target = (data.plans ?? []).find((p) => p.id === planId);
  if (!target) {
    return { ok: false, error: "Study plan not found." };
  }

  const newActivity: StudyPlanActivity = {
    id: createActivityId(),
    title,
    activityType: input.activityType,
    subject: input.subject.trim() || target.config.subjects[0] || "Nursing",
    topics: input.topics ?? [],
    durationMinutes: Math.max(5, Math.min(480, Math.round(input.durationMinutes || 30))),
    scheduledTime: input.scheduledTime ?? null,
    status: "pending",
    notes: input.notes ?? null,
  };

  let added = false;
  const nextWeeks = target.weeks.map((week) => ({
    ...week,
    days: week.days.map((day) => {
      if (day.id !== dayId) return day;
      added = true;
      return {
        ...day,
        isRestDay: input.activityType === "rest" ? day.isRestDay : false,
        activities: [...day.activities, newActivity],
      };
    }),
  }));

  if (!added) {
    return { ok: false, error: "Target study day not found." };
  }

  return saveLocalStudyPlan(
    accountKey,
    { ...target, weeks: nextWeeks, updatedAtUtc: new Date().toISOString() },
    storage
  );
}

export function removeStudyPlanActivity(
  accountKey: string,
  planId: string,
  dayId: string,
  activityId: string,
  storage?: PlannerStorage | null
): LocalPlannerResult<StudyPlanRecord> {
  if (!accountKey.trim()) {
    return { ok: false, error: "Authenticated learner account is required." };
  }
  const { data } = readStore(accountKey, storage);
  const target = (data.plans ?? []).find((p) => p.id === planId);
  if (!target) {
    return { ok: false, error: "Study plan not found." };
  }

  let removed = false;
  const nextWeeks = target.weeks.map((week) => ({
    ...week,
    days: week.days.map((day) => {
      if (day.id !== dayId) return day;
      const filtered = day.activities.filter((a) => a.id !== activityId);
      if (filtered.length !== day.activities.length) removed = true;
      return { ...day, activities: filtered };
    }),
  }));

  if (!removed) {
    return { ok: false, error: "Study activity not found." };
  }

  return saveLocalStudyPlan(
    accountKey,
    { ...target, weeks: nextWeeks, updatedAtUtc: new Date().toISOString() },
    storage
  );
}

export function rescheduleStudyPlanActivity(
  accountKey: string,
  planId: string,
  fromDayId: string,
  activityId: string,
  toDateStr?: string,
  storage?: PlannerStorage | null
): LocalPlannerResult<StudyPlanRecord> {
  if (!accountKey.trim()) {
    return { ok: false, error: "Authenticated learner account is required." };
  }
  const { data } = readStore(accountKey, storage);
  const target = (data.plans ?? []).find((p) => p.id === planId);
  if (!target) {
    return { ok: false, error: "Study plan not found." };
  }

  let movedActivity: StudyPlanActivity | null = null;
  let fromDateStr = "";

  const weeksWithoutActivity = target.weeks.map((week) => ({
    ...week,
    days: week.days.map((day) => {
      if (day.id !== fromDayId) return day;
      fromDateStr = day.dateStr;
      const found = day.activities.find((a) => a.id === activityId);
      if (found) movedActivity = found;
      return {
        ...day,
        activities: day.activities.filter((a) => a.id !== activityId),
      };
    }),
  }));

  if (!movedActivity) {
    return { ok: false, error: "Study activity not found." };
  }

  // Pick explicit target date or next non-rest day after fromDateStr (or tomorrow)
  let destinationDate = toDateStr?.trim();
  if (!destinationDate) {
    const allDays = weeksWithoutActivity.flatMap((w) => w.days);
    const nextStudyDay = allDays.find((d) => !d.isRestDay && d.dateStr > fromDateStr);
    destinationDate = nextStudyDay?.dateStr ?? addDaysToDateStr(fromDateStr || new Date().toISOString().slice(0, 10), 1);
  }

  const rescheduledAct: StudyPlanActivity = {
    ...(movedActivity as StudyPlanActivity),
    status: "pending",
    notes: `Rescheduled from ${fromDateStr || "previous day"}.`,
  };

  let placed = false;
  const nextWeeks = weeksWithoutActivity.map((week) => ({
    ...week,
    days: week.days.map((day) => {
      if (day.dateStr !== destinationDate) return day;
      placed = true;
      return {
        ...day,
        activities: [...day.activities, rescheduledAct],
      };
    }),
  }));

  if (!placed && nextWeeks.length > 0) {
    const lastWeek = nextWeeks[nextWeeks.length - 1];
    lastWeek.days.push({
      id: `day-ext-${Date.now()}`,
      dateStr: destinationDate,
      dayOfWeek: getWeekdayName(destinationDate),
      weekNumber: lastWeek.weekNumber,
      isRestDay: false,
      studyFocus: rescheduledAct.subject,
      activities: [rescheduledAct],
    });
  }

  return saveLocalStudyPlan(
    accountKey,
    { ...target, weeks: nextWeeks, updatedAtUtc: new Date().toISOString() },
    storage
  );
}
