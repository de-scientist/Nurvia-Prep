const LPN_PROGRAM_ID = 6;
const RN_PROGRAM_ID = 9;
const ATI_TEAS_PROGRAM_ID = 3;
const HESI_A2_PROGRAM_ID = 5;

export interface StudyCourseOption {
  id: string;
  name: string;
  code?: string;
  programId?: string;
  order?: string | number | null;
}

const EXIT_COURSE_PATTERN = /\b(exit|predictor)\b/i;

function parseNumericOrder(order: string | number | null | undefined): number | null {
  if (typeof order === "number") {
    return Number.isFinite(order) ? order : null;
  }
  if (typeof order === "string") {
    const trimmed = order.trim();
    if (!trimmed || !/^-?\d+(?:\.\d+)?$/.test(trimmed)) return null;
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

/**
 * Sorts backend courses by their explicit numeric `order` field while preserving
 * the backend's original array order for ties or non-numeric/missing values.
 * Never sorts alphabetically.
 */
export function sortCoursesByBackendOrder<T extends { order?: string | number | null }>(
  courses: readonly T[]
): T[] {
  return courses
    .map((course, index) => ({
      course,
      index,
      numericOrder: parseNumericOrder(course.order),
    }))
    .sort((a, b) => {
      if (a.numericOrder !== null && b.numericOrder !== null) {
        if (a.numericOrder !== b.numericOrder) {
          return a.numericOrder - b.numericOrder;
        }
        return a.index - b.index;
      }
      if (a.numericOrder !== null) return -1;
      if (b.numericOrder !== null) return 1;
      return a.index - b.index;
    })
    .map((entry) => entry.course);
}

export function isExitCourseName(name: string): boolean {
  return EXIT_COURSE_PATTERN.test(String(name ?? ""));
}

function resolveCourseProgramId(course: StudyCourseOption): number | null {
  const raw = course.programId;
  if (raw !== undefined && raw !== null && String(raw).trim() !== "") {
    const num = Number(String(raw).trim());
    if (
      num === RN_PROGRAM_ID ||
      num === LPN_PROGRAM_ID ||
      num === ATI_TEAS_PROGRAM_ID ||
      num === HESI_A2_PROGRAM_ID
    ) {
      return num;
    }
    return null;
  }
  return null;
}

/**
 * Filters and orders authoritative backend courses for the selected pathway
 * without renaming, abbreviating, or overriding backend order.
 */
export function filterCoursesForPathway(
  courses: readonly StudyCourseOption[],
  pathway: string
): StudyCourseOption[] {
  const normPathway = (pathway || "All").trim();
  const isRn = normPathway === "RN" || normPathway === "RN_Exit";
  const isLpn = normPathway === "PN_LPN" || normPathway === "PN_Exit" || normPathway === "LPN";
  const isTeas = normPathway === "ATI_TEAS";
  const isHesiA2 = normPathway === "HESI_A2";
  const isExitOnly = normPathway === "RN_Exit" || normPathway === "PN_Exit";

  const targetProgramId = isRn
    ? RN_PROGRAM_ID
    : isLpn
      ? LPN_PROGRAM_ID
      : isTeas
        ? ATI_TEAS_PROGRAM_ID
        : isHesiA2
          ? HESI_A2_PROGRAM_ID
          : null;

  const filtered = courses.filter((course) => {
    const name = (course.name || "").trim();
    if (!name) return false;

    const pid = resolveCourseProgramId(course);
    if (targetProgramId !== null) {
      if (pid !== null && pid !== targetProgramId) {
        return false;
      }
    } else if (pid !== null && pid !== RN_PROGRAM_ID && pid !== LPN_PROGRAM_ID) {
      return false;
    }

    if (isExitOnly && !isExitCourseName(name)) {
      return false;
    }

    return true;
  });

  const ordered = sortCoursesByBackendOrder(filtered);

  const seenIds = new Set<string>();
  const seenNamesByProgram = new Set<string>();
  const deduped: StudyCourseOption[] = [];

  for (const course of ordered) {
    const idKey = (course.id || "").trim().toLowerCase();
    const nameKey = `${course.programId ?? ""}:${course.name.trim().toLowerCase()}`;
    if (idKey && seenIds.has(idKey)) continue;
    if (seenNamesByProgram.has(nameKey)) continue;
    if (idKey) seenIds.add(idKey);
    seenNamesByProgram.add(nameKey);
    deduped.push(course);
  }

  return deduped;
}

/**
 * Verifies whether a currently selected course filter remains valid when switching pathways.
 */
export function isCourseValidForPathway(
  selectedCourse: string,
  pathway: string,
  courses?: readonly StudyCourseOption[]
): boolean {
  const trimmed = (selectedCourse || "").trim();
  if (!trimmed) return true;
  if (!courses || courses.length === 0) return false;

  const validCourses = filterCoursesForPathway(courses, pathway);
  const needle = trimmed.toLowerCase();
  return validCourses.some(
    (c) => c.name.trim().toLowerCase() === needle || c.id.trim().toLowerCase() === needle
  );
}
