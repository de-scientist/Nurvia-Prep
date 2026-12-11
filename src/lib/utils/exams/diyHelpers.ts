import type { ExamDto } from "@/lib/api-types";

export type DiyExamListItem = ExamDto & { isDiy?: boolean };

export function formatDiyPathwayLabel(pathway: string): string {
  switch (pathway) {
    case "PN_LPN":
      return "LPN";
    case "PN_Exit":
      return "LPN Exit";
    case "RN_Exit":
      return "RN Exit";
    case "RN":
      return "RN";
    default:
      return pathway.replace(/_/g, " ");
  }
}

export interface QuestionCountAllocationResult {
  effectiveCount: number;
  adjusted: boolean;
  availableCount: number;
  validationMessage: string | null;
}

/**
 * Authoritatively computes the effective question count for a Custom DIY configuration.
 * Supports entering question count before selecting exams AND selecting exams before entering question count,
 * while preventing submitting more questions than are available in the selected exams.
 */
export function resolveSelectedExamQuestionAllocation(params: {
  requestedCount: number;
  selectedExams: ReadonlyArray<Pick<ExamDto, "id" | "totalQuestions">>;
  hasOtherSources: boolean;
  minCount?: number;
  maxCount?: number;
}): QuestionCountAllocationResult {
  const minCount = params.minCount ?? 1;
  const maxCount = params.maxCount ?? 150;
  const parsed = Number.isFinite(params.requestedCount)
    ? Math.floor(params.requestedCount)
    : 25;
  const bounded = Math.max(minCount, Math.min(maxCount, parsed));

  const availableCount = params.selectedExams.reduce(
    (sum, ex) => sum + Math.max(0, Number(ex.totalQuestions || 0)),
    0
  );

  if (
    params.selectedExams.length > 0 &&
    !params.hasOtherSources &&
    availableCount > 0 &&
    bounded > availableCount
  ) {
    return {
      effectiveCount: availableCount,
      adjusted: true,
      availableCount,
      validationMessage: `Requested ${bounded} questions exceeds the ${availableCount} available in the selected exam${params.selectedExams.length === 1 ? "" : "s"}. Adjusted to ${availableCount}.`,
    };
  }

  return {
    effectiveCount: bounded,
    adjusted: false,
    availableCount,
    validationMessage: null,
  };
}

/**
 * Merges learner-created DIY exams with published exams, deduplicating by ID and
 * placing newest Custom DIY exams first.
 */
export function mergeAndSortDiyExams(
  diyExams: ReadonlyArray<ExamDto>,
  publishedExams: ReadonlyArray<ExamDto>
): DiyExamListItem[] {
  const byId = new Map<string, DiyExamListItem>();

  for (const exam of diyExams) {
    if (!exam.id) continue;
    byId.set(exam.id, { ...exam, isDiy: true });
  }

  for (const exam of publishedExams) {
    if (!exam.id || byId.has(exam.id)) continue;
    const isDiyTagged =
      /diy/i.test(String(exam.code ?? "")) ||
      /diy/i.test(String(exam.category ?? ""));
    byId.set(exam.id, { ...exam, isDiy: isDiyTagged });
  }

  return Array.from(byId.values()).sort((a, b) => {
    if (Boolean(a.isDiy) !== Boolean(b.isDiy)) {
      return a.isDiy ? -1 : 1;
    }
    const ta = a.createdAtUtc ? Date.parse(a.createdAtUtc) : Number.NaN;
    const tb = b.createdAtUtc ? Date.parse(b.createdAtUtc) : Number.NaN;
    const va = Number.isFinite(ta) ? ta : -Infinity;
    const vb = Number.isFinite(tb) ? tb : -Infinity;
    if (va !== vb) return vb - va;
    return String(a.title ?? "").localeCompare(String(b.title ?? ""));
  });
}
