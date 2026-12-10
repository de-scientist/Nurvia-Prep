export interface NormalizedSeekItem {
  guidId: string;
  name: string;
  description?: string | null;
  code?: string | null;
  scope?: string | null;
  examGuidId?: string | null;
  examTitle?: string | null;
  programName?: string | null;
  courseName?: string | null;
  subjectName?: string | null;
  segment?: string | null;
  score?: number;
}

/**
 * Normalizes search queries and searchable fields for case-insensitive,
 * whitespace-trimmed, Unicode-consistent matching without mutating display values.
 */
export function normalizeSearchText(value: unknown): string {
  if (typeof value !== 'string') {
    if (value === null || value === undefined) return '';
    return String(value).normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
  }
  return value.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
}

/**
 * Returns true if any candidate field contains the normalized search query.
 */
export function matchesNormalizedQuery(
  fields: Array<unknown>,
  rawQuery: string
): boolean {
  const q = normalizeSearchText(rawQuery);
  if (!q) return false;
  for (const field of fields) {
    const norm = normalizeSearchText(field);
    if (norm && norm.includes(q)) {
      return true;
    }
  }
  return false;
}

/**
 * Computes a relevance score prioritizing exact exam-code matches over partial
 * code matches, title matches, and broader metadata/question text matches.
 */
export function scoreSeekItemMatch(
  item: NormalizedSeekItem,
  rawQuery: string
): number {
  const q = normalizeSearchText(rawQuery);
  if (!q) return 0;

  const code = normalizeSearchText(item.code);
  const guidId = normalizeSearchText(item.guidId);
  const name = normalizeSearchText(item.name);
  const examTitle = normalizeSearchText(item.examTitle);
  const subject = normalizeSearchText(item.subjectName);
  const course = normalizeSearchText(item.courseName);
  const program = normalizeSearchText(item.programName);
  const desc = normalizeSearchText(item.description);

  let score = 0;

  if (code && code === q) score += 1000;
  else if (code && code.startsWith(q)) score += 800;
  else if (code && code.includes(q)) score += 600;

  if (guidId && guidId === q) score += 900;

  if (name === q) score += 750;
  else if (name.startsWith(q)) score += 550;
  else if (name.includes(q)) score += 400;

  if (examTitle && examTitle.includes(q)) score += 300;
  if (subject && subject.includes(q)) score += 200;
  if (course && course.includes(q)) score += 150;
  if (program && program.includes(q)) score += 120;
  if (desc && desc.includes(q)) score += 100;

  return score + (typeof item.score === 'number' ? item.score : 0);
}

const SCOPE_ARRAY_KEYS: Array<{ key: string; scope: string }> = [
  { key: 'exams', scope: 'exam' },
  { key: 'questions', scope: 'question' },
  { key: 'subjects', scope: 'subject' },
  { key: 'courses', scope: 'course' },
  { key: 'items', scope: 'program' },
  { key: 'assessments', scope: 'assessment' },
  { key: 'sections', scope: 'section' },
  { key: 'units', scope: 'unit' },
  { key: 'topics', scope: 'topic' },
  { key: 'lessons', scope: 'lesson' },
  { key: 'concepts', scope: 'concept' },
  { key: 'facts', scope: 'fact' },
];

function coerceSeekItem(raw: unknown, fallbackScope: string): NormalizedSeekItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const guidId = String(r.guidId ?? r.id ?? '').trim();
  const name = String(r.name ?? r.title ?? r.stem ?? r.code ?? '').trim();
  if (!guidId && !name) return null;

  return {
    guidId: guidId || name,
    name: name || guidId,
    description: typeof r.description === 'string' ? r.description : null,
    code: typeof r.code === 'string' ? r.code : typeof r.examCode === 'string' ? r.examCode : null,
    scope: typeof r.scope === 'string' && r.scope.trim() ? r.scope.trim() : fallbackScope,
    examGuidId: typeof r.examGuidId === 'string' ? r.examGuidId : null,
    examTitle: typeof r.examTitle === 'string' ? r.examTitle : null,
    programName: typeof r.programName === 'string' ? r.programName : null,
    courseName: typeof r.courseName === 'string' ? r.courseName : null,
    subjectName: typeof r.subjectName === 'string' ? r.subjectName : null,
    segment: typeof r.segment === 'string' ? r.segment : null,
    score: typeof r.score === 'number' ? r.score : undefined,
  };
}

/**
 * Extracts, deduplicates, and ranks SeekItem records across all backend
 * `/seek/absolute` and `/seek/distinct` response shapes.
 */
export function extractSeekItems(
  payload: unknown,
  requestedScope?: string,
  rawQuery = ''
): NormalizedSeekItem[] {
  if (!payload || typeof payload !== 'object') return [];
  const root = payload as Record<string, unknown>;
  const data =
    root.data && typeof root.data === 'object' && !Array.isArray(root.data)
      ? (root.data as Record<string, unknown>)
      : root;

  const collected: NormalizedSeekItem[] = [];
  const seen = new Set<string>();

  const pushItems = (arr: unknown, fallbackScope: string) => {
    if (!Array.isArray(arr)) return;
    for (const raw of arr) {
      const item = coerceSeekItem(raw, fallbackScope);
      if (!item) continue;
      const dedupeKey = `${item.scope || fallbackScope}:${item.guidId.toLowerCase()}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);
      collected.push(item);
    }
  };

  if (Array.isArray(root.data)) {
    pushItems(root.data, requestedScope && requestedScope !== 'all' ? requestedScope : 'exam');
  }

  for (const { key, scope } of SCOPE_ARRAY_KEYS) {
    if (requestedScope && requestedScope !== 'all' && requestedScope !== scope && key !== 'items') {
      continue;
    }
    const fallback =
      key === 'items' && requestedScope && requestedScope !== 'all' ? requestedScope : scope;
    pushItems(data[key], fallback);
  }

  if (data.groups && typeof data.groups === 'object' && !Array.isArray(data.groups)) {
    for (const [groupScope, arr] of Object.entries(data.groups as Record<string, unknown>)) {
      if (requestedScope && requestedScope !== 'all' && requestedScope !== groupScope) {
        continue;
      }
      pushItems(arr, groupScope);
    }
  }

  if (rawQuery.trim()) {
    collected.sort((a, b) => scoreSeekItemMatch(b, rawQuery) - scoreSeekItemMatch(a, rawQuery));
  }

  return collected;
}
