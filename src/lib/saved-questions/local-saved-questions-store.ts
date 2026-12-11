import type { ApiResponse } from "../api-types";

const STORAGE_PREFIX = "quiznurse:saved-questions:v1:";
const MAX_STEM_PREVIEW_LENGTH = 220;

export interface LocalSavedQuestionItem {
  id: string;
  questionId: string;
  examId: string | null;
  stem: string;
  subject: string;
  topic: string;
  questionType: string;
  pathway?: string | null;
  notes: string | null;
  savedAtUtc: string;
}

export interface LocalSaveQuestionInput {
  questionId: string;
  examId?: string | null;
  stem?: string | null;
  subject?: string | null;
  topic?: string | null;
  questionType?: string | null;
  pathway?: string | null;
  notes?: string | null;
}

interface StoredSavedQuestionsData {
  version: 1;
  items: LocalSavedQuestionItem[];
}

export type SavedQuestionsStorage = Pick<Storage, "getItem" | "setItem">;

export type LocalSavedQuestionsResult<T> =
  | { ok: true; data: T; warning?: string }
  | { ok: false; error: string };

/**
 * Activates ONLY when the backend explicitly indicates Saved Questions
 * is unprovisioned / unsupported (501 NOT_PROVISIONED).
 */
export function isSavedQuestionsFeatureUnprovisioned(
  response: Pick<ApiResponse<unknown>, "success" | "statusCode" | "errorCode"> | null | undefined
): boolean {
  if (!response || response.success) return false;
  return response.statusCode === 501 || response.errorCode === "NOT_PROVISIONED";
}

function resolveStorage(storage?: SavedQuestionsStorage | null): SavedQuestionsStorage | null {
  if (storage) return storage;
  if (typeof window !== "undefined" && window.localStorage) {
    return window.localStorage;
  }
  return null;
}

function getStorageKey(accountKey: string): string {
  const safe = accountKey.trim();
  if (!safe) {
    throw new Error("A stable authenticated learner identifier is required for local saved questions.");
  }
  return `${STORAGE_PREFIX}${safe}`;
}

function toSafeStemPreview(raw: unknown): string {
  const plain = String(raw ?? "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!plain) return "Saved examination question";
  if (plain.length <= MAX_STEM_PREVIEW_LENGTH) return plain;
  return `${plain.slice(0, MAX_STEM_PREVIEW_LENGTH - 1).trimEnd()}…`;
}

function sanitizeSavedItem(raw: unknown): LocalSavedQuestionItem | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const questionId =
    typeof obj.questionId === "string" && obj.questionId.trim() ? obj.questionId.trim() : null;
  if (!questionId) return null;

  return {
    id:
      typeof obj.id === "string" && obj.id.trim()
        ? obj.id.trim()
        : `local-saved-${questionId}`,
    questionId,
    examId: typeof obj.examId === "string" && obj.examId.trim() ? obj.examId.trim() : null,
    stem: toSafeStemPreview(obj.stem),
    subject: typeof obj.subject === "string" && obj.subject.trim() ? obj.subject.trim() : "Nursing",
    topic: typeof obj.topic === "string" && obj.topic.trim() ? obj.topic.trim() : "General",
    questionType:
      typeof obj.questionType === "string" && obj.questionType.trim()
        ? obj.questionType.trim()
        : "Question",
    pathway: typeof obj.pathway === "string" && obj.pathway.trim() ? obj.pathway.trim() : null,
    notes: typeof obj.notes === "string" && obj.notes.trim() ? obj.notes.trim() : null,
    savedAtUtc:
      typeof obj.savedAtUtc === "string" && !Number.isNaN(new Date(obj.savedAtUtc).getTime())
        ? obj.savedAtUtc
        : new Date().toISOString(),
  };
}

function readStore(
  accountKey: string,
  storage?: SavedQuestionsStorage | null
): { data: StoredSavedQuestionsData; warning?: string } {
  const store = resolveStorage(storage);
  if (!store) {
    return { data: { version: 1, items: [] } };
  }
  const key = getStorageKey(accountKey);
  let raw: string | null = null;
  try {
    raw = store.getItem(key);
  } catch {
    return {
      data: { version: 1, items: [] },
      warning: "Browser storage is restricted; saved questions cannot be persisted.",
    };
  }

  if (!raw) {
    return { data: { version: 1, items: [] } };
  }

  try {
    const parsed = JSON.parse(raw) as Partial<StoredSavedQuestionsData> | unknown[];
    if (Array.isArray(parsed)) {
      const items = parsed
        .map(sanitizeSavedItem)
        .filter((i): i is LocalSavedQuestionItem => i !== null);
      return { data: { version: 1, items } };
    }
    if (!parsed || typeof parsed !== "object") {
      return {
        data: { version: 1, items: [] },
        warning: "Stored saved-questions data was unreadable.",
      };
    }
    const rawItems = Array.isArray(parsed.items) ? parsed.items : [];
    const items = rawItems
      .map(sanitizeSavedItem)
      .filter((i): i is LocalSavedQuestionItem => i !== null);
    return { data: { version: 1, items } };
  } catch {
    return {
      data: { version: 1, items: [] },
      warning: "Stored saved-questions data was corrupted and could not be parsed.",
    };
  }
}

function writeStore(
  accountKey: string,
  data: StoredSavedQuestionsData,
  storage?: SavedQuestionsStorage | null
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
      error: "Unable to save question to browser storage (storage quota exceeded or blocked).",
    };
  }
}

export function listLocalSavedQuestions(
  accountKey: string,
  storage?: SavedQuestionsStorage | null
): LocalSavedQuestionsResult<LocalSavedQuestionItem[]> {
  if (!accountKey.trim()) {
    return { ok: false, error: "Authenticated learner account is required." };
  }
  const { data, warning } = readStore(accountKey, storage);
  const sorted = [...data.items].sort(
    (a, b) => new Date(b.savedAtUtc).getTime() - new Date(a.savedAtUtc).getTime()
  );
  return {
    ok: true,
    data: sorted,
    ...(warning ? { warning } : {}),
  };
}

export function saveLocalQuestion(
  accountKey: string,
  input: LocalSaveQuestionInput,
  storage?: SavedQuestionsStorage | null
): LocalSavedQuestionsResult<LocalSavedQuestionItem> {
  if (!accountKey.trim()) {
    return { ok: false, error: "Authenticated learner account is required." };
  }
  const questionId = input.questionId.trim();
  if (!questionId) {
    return { ok: false, error: "Question identifier is required." };
  }

  const { data } = readStore(accountKey, storage);
  const existingIdx = data.items.findIndex((item) => item.questionId === questionId);
  const item: LocalSavedQuestionItem = {
    id: existingIdx >= 0 ? data.items[existingIdx].id : `local-saved-${questionId}`,
    questionId,
    examId: input.examId?.trim() || null,
    stem: toSafeStemPreview(input.stem),
    subject: input.subject?.trim() || "Nursing",
    topic: input.topic?.trim() || "General",
    questionType: input.questionType?.trim() || "Question",
    pathway: input.pathway?.trim() || null,
    notes: input.notes?.trim() || null,
    savedAtUtc: new Date().toISOString(),
  };

  const nextItems =
    existingIdx >= 0
      ? data.items.map((existing, idx) => (idx === existingIdx ? item : existing))
      : [item, ...data.items];

  const persisted = writeStore(accountKey, { version: 1, items: nextItems }, storage);
  if (!persisted.ok) {
    return { ok: false, error: persisted.error };
  }
  return { ok: true, data: item };
}

export function removeLocalQuestion(
  accountKey: string,
  questionId: string,
  storage?: SavedQuestionsStorage | null
): LocalSavedQuestionsResult<string> {
  if (!accountKey.trim()) {
    return { ok: false, error: "Authenticated learner account is required." };
  }
  const target = questionId.trim();
  const { data } = readStore(accountKey, storage);
  const nextItems = data.items.filter((item) => item.questionId !== target);
  if (nextItems.length === data.items.length) {
    return { ok: false, error: "Saved question not found." };
  }
  const persisted = writeStore(accountKey, { version: 1, items: nextItems }, storage);
  if (!persisted.ok) {
    return { ok: false, error: persisted.error };
  }
  return { ok: true, data: target };
}

export function isLocalQuestionSaved(
  accountKey: string,
  questionId: string,
  storage?: SavedQuestionsStorage | null
): boolean {
  if (!accountKey.trim() || !questionId.trim()) return false;
  const { data } = readStore(accountKey, storage);
  return data.items.some((item) => item.questionId === questionId.trim());
}

export function filterLocalSavedQuestions(
  items: LocalSavedQuestionItem[],
  filters: { query?: string; subject?: string }
): LocalSavedQuestionItem[] {
  const q = (filters.query || "").trim().toLowerCase();
  const subject = (filters.subject || "").trim();
  return items.filter((item) => {
    const matchesSubject = !subject || subject === "All" || item.subject === subject;
    if (!matchesSubject) return false;
    if (!q) return true;
    return (
      item.stem.toLowerCase().includes(q) ||
      item.subject.toLowerCase().includes(q) ||
      item.topic.toLowerCase().includes(q) ||
      (item.notes ? item.notes.toLowerCase().includes(q) : false)
    );
  });
}
