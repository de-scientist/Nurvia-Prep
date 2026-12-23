import {
  ADMISSION_PROGRAM_NAMES,
  admissionPathwayForProgramId,
  parseAdmissionProgramId,
  type AdmissionProgramId,
} from "../study-library/admission-programs";
import {
  isEligibleExamStatus,
  type RawRecord,
} from "../study-library/curriculum-consolidation";
import { buildStrataEndpointPath, type StrataResourceKey } from "./contracts";
import { lexmaCastoRequest, normalizeStrataEnvelope } from "./client";
import type { CastoSessionCredentials, OptionalSiteMetadata } from "./headers";

export interface AdmissionSourceSubject {
  subjectId: string;
  subjectGuidId: string | null;
  rawName: string;
  courseId: string | null;
  courseGuidId: string | null;
  courseName: string | null;
  programId: AdmissionProgramId;
  programName: string;
  pathway: "ATI_TEAS" | "HESI_A2";
  raw: RawRecord;
}

export interface AdmissionStudyLibraryIndex {
  complete: boolean;
  fetchedAt: number;
  programs: RawRecord[];
  courses: RawRecord[];
  subjects: RawRecord[];
  examsBySubjectGuid: Record<string, RawRecord[]>;
  allAdmissionExams: RawRecord[];
  failedSubjectIds: string[];
}

const INDEX_CACHE_TTL_MS = 5 * 60 * 1000;
const SUBJECT_BATCH_SIZE = 16;

let cachedAdmissionIndex: AdmissionStudyLibraryIndex | null = null;
let cachedAdmissionTimestamp = 0;
let inFlightAdmissionPromise: Promise<AdmissionStudyLibraryIndex> | null = null;

export function clearServerAdmissionLibraryIndexCache(): void {
  cachedAdmissionIndex = null;
  cachedAdmissionTimestamp = 0;
  inFlightAdmissionPromise = null;
}

async function fetchAllAbsoluteAdmissionResource(
  resource: Extract<StrataResourceKey, "programs" | "courses" | "subjects">,
  siteMeta?: OptionalSiteMetadata,
  session?: CastoSessionCredentials | null
): Promise<{ complete: boolean; items: RawRecord[] }> {
  const firstPath = buildStrataEndpointPath(resource, { page: 1, perPage: 250 }, "absolute");
  const firstRes = await lexmaCastoRequest(firstPath, { method: "GET", session, siteMeta });
  if (!firstRes.ok) {
    return { complete: false, items: [] };
  }

  const firstNorm = normalizeStrataEnvelope(firstRes.data);
  if (!firstNorm) {
    return { complete: false, items: [] };
  }

  const items: RawRecord[] = [...firstNorm.data.items];
  const totalPages = Math.max(1, Number(firstNorm.data.skewTotalPages || 1));
  let complete = true;

  if (totalPages > 1) {
    const restPromises = Array.from({ length: totalPages - 1 }, (_, idx) => {
      const page = idx + 2;
      const pagePath = buildStrataEndpointPath(resource, { page, perPage: 250 }, "absolute");
      return lexmaCastoRequest(pagePath, { method: "GET", session, siteMeta });
    });

    const restResults = await Promise.all(restPromises);
    for (const res of restResults) {
      if (!res.ok) {
        complete = false;
        continue;
      }
      const norm = normalizeStrataEnvelope(res.data);
      if (!norm) {
        complete = false;
        continue;
      }
      items.push(...norm.data.items);
    }
  }

  return { complete, items };
}

async function fetchNominalAdmissionExamsForSubject(
  subject: AdmissionSourceSubject,
  siteMeta?: OptionalSiteMetadata,
  session?: CastoSessionCredentials | null
): Promise<{ complete: boolean; exams: RawRecord[] }> {
  const identifier = subject.subjectGuidId ?? subject.subjectId;
  const firstPath = buildStrataEndpointPath(
    "exams",
    { identifier, dynamicLearningStrataName: "subject", page: 1, perPage: 250 },
    "nominal"
  );
  const firstRes = await lexmaCastoRequest(firstPath, { method: "GET", session, siteMeta });
  if (!firstRes.ok) {
    return { complete: false, exams: [] };
  }

  const firstNorm = normalizeStrataEnvelope(firstRes.data);
  if (!firstNorm) {
    return { complete: false, exams: [] };
  }

  const rawItems: RawRecord[] = [...firstNorm.data.items];
  const totalPages = Math.max(1, Number(firstNorm.data.skewTotalPages || 1));
  let complete = true;

  if (totalPages > 1) {
    const pageResults = await Promise.all(
      Array.from({ length: totalPages - 1 }, (_, idx) => {
        const page = idx + 2;
        const pagePath = buildStrataEndpointPath(
          "exams",
          { identifier, dynamicLearningStrataName: "subject", page, perPage: 250 },
          "nominal"
        );
        return lexmaCastoRequest(pagePath, { method: "GET", session, siteMeta });
      })
    );

    for (const res of pageResults) {
      if (!res.ok) {
        complete = false;
        continue;
      }
      const norm = normalizeStrataEnvelope(res.data);
      if (!norm) {
        complete = false;
        continue;
      }
      rawItems.push(...norm.data.items);
    }
  }

  const seen = new Set<string>();
  const verified: RawRecord[] = [];
  for (const item of rawItems) {
    if (!isEligibleExamStatus(item.status)) continue;

    const itemProgramId = parseAdmissionProgramId(item.programId);
    if (itemProgramId !== null && itemProgramId !== subject.programId) {
      continue;
    }

    const dedupeKey = String(item.guidId ?? item.id ?? "").trim();
    if (!dedupeKey || seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    verified.push({
      ...item,
      programId: subject.programId,
      programName: subject.programName,
      courseId: item.courseId ?? subject.courseId,
      courseGuidId: item.courseGuidId ?? subject.courseGuidId,
      courseName: item.courseName ?? subject.courseName,
      subjectId: item.subjectId ?? subject.subjectId,
      subjectGuidId: item.subjectGuidId ?? subject.subjectGuidId,
      subjectName: item.subjectName ?? subject.rawName,
      pathway: subject.pathway,
    });
  }

  return { complete, exams: verified };
}

/**
 * Loads, verifies, and caches the authoritative {3 (ATI TEAS), 5 (HESI A2)}
 * admission-program index using exact subject-parent nominal examination queries.
 */
export async function getAdmissionStudyLibraryIndex(
  siteMeta?: OptionalSiteMetadata,
  session?: CastoSessionCredentials | null
): Promise<AdmissionStudyLibraryIndex> {
  const now = Date.now();
  if (
    cachedAdmissionIndex &&
    cachedAdmissionIndex.complete &&
    now - cachedAdmissionTimestamp < INDEX_CACHE_TTL_MS
  ) {
    return cachedAdmissionIndex;
  }

  if (inFlightAdmissionPromise) {
    return inFlightAdmissionPromise;
  }

  inFlightAdmissionPromise = (async () => {
    try {
      const [progsRes, coursesRes, subsRes] = await Promise.all([
        fetchAllAbsoluteAdmissionResource("programs", siteMeta, session),
        fetchAllAbsoluteAdmissionResource("courses", siteMeta, session),
        fetchAllAbsoluteAdmissionResource("subjects", siteMeta, session),
      ]);

      const admissionPrograms = progsRes.items.filter(
        (p) => parseAdmissionProgramId(p.id) !== null
      );

      const admissionCoursesById = new Map<string, { record: RawRecord; programId: AdmissionProgramId }>();
      const admissionCourses: RawRecord[] = [];
      for (const course of coursesRes.items) {
        const pid = parseAdmissionProgramId(course.programId ?? course.program_id);
        if (pid === null) continue;
        admissionCourses.push({
          ...course,
          programId: pid,
          programName: ADMISSION_PROGRAM_NAMES[pid],
        });
        const idStr = course.id !== undefined && course.id !== null ? String(course.id).trim() : "";
        const guidStr = typeof course.guidId === "string" ? course.guidId.trim().toLowerCase() : "";
        if (idStr) admissionCoursesById.set(idStr, { record: course, programId: pid });
        if (guidStr) admissionCoursesById.set(guidStr, { record: course, programId: pid });
      }

      const admissionSubjects: AdmissionSourceSubject[] = [];
      const enrichedSubjectRecords: RawRecord[] = [];

      for (const sub of subsRes.items) {
        const courseKey =
          sub.courseId !== undefined && sub.courseId !== null
            ? String(sub.courseId).trim()
            : typeof sub.courseGuidId === "string"
              ? sub.courseGuidId.trim().toLowerCase()
              : "";
        const courseEntry = courseKey ? admissionCoursesById.get(courseKey) : undefined;
        const directPid = parseAdmissionProgramId(sub.programId);
        const resolvedPid = courseEntry?.programId ?? directPid;
        if (resolvedPid === null) continue;
        if (directPid !== null && courseEntry && directPid !== courseEntry.programId) continue;

        const subjectId = String(sub.id ?? sub.guidId ?? "").trim();
        if (!subjectId) continue;
        const subjectGuidId =
          typeof sub.guidId === "string" && sub.guidId.trim() ? sub.guidId.trim() : null;
        const rawName = String(sub.name ?? sub.title ?? "").trim();
        const courseName =
          typeof courseEntry?.record?.name === "string"
            ? courseEntry.record.name.trim()
            : typeof sub.courseName === "string"
              ? sub.courseName.trim()
              : null;

        const sourceSub: AdmissionSourceSubject = {
          subjectId,
          subjectGuidId,
          rawName,
          courseId:
            sub.courseId !== undefined && sub.courseId !== null
              ? String(sub.courseId).trim()
              : courseEntry?.record?.id !== undefined
                ? String(courseEntry.record.id).trim()
                : null,
          courseGuidId:
            typeof sub.courseGuidId === "string" && sub.courseGuidId.trim()
              ? sub.courseGuidId.trim()
              : typeof courseEntry?.record?.guidId === "string"
                ? courseEntry.record.guidId.trim()
                : null,
          courseName,
          programId: resolvedPid,
          programName: ADMISSION_PROGRAM_NAMES[resolvedPid],
          pathway: admissionPathwayForProgramId(resolvedPid),
          raw: sub,
        };

        admissionSubjects.push(sourceSub);
        enrichedSubjectRecords.push({
          ...sub,
          programId: resolvedPid,
          programName: sourceSub.programName,
          courseId: sourceSub.courseId,
          courseGuidId: sourceSub.courseGuidId,
          courseName: sourceSub.courseName,
          pathway: sourceSub.pathway,
        });
      }

      const examsBySubjectGuid: Record<string, RawRecord[]> = {};
      const allAdmissionExams: RawRecord[] = [];
      const globalSeenExamIds = new Set<string>();
      const failedSubjectIds: string[] = [];

      for (let i = 0; i < admissionSubjects.length; i += SUBJECT_BATCH_SIZE) {
        const batch = admissionSubjects.slice(i, i + SUBJECT_BATCH_SIZE);
        const batchResults = await Promise.all(
          batch.map(async (sub) => {
            const res = await fetchNominalAdmissionExamsForSubject(sub, siteMeta, session);
            return { sub, res };
          })
        );

        for (const { sub, res } of batchResults) {
          const key = (sub.subjectGuidId ?? sub.subjectId).toLowerCase();
          if (!res.complete) {
            failedSubjectIds.push(key);
          }
          examsBySubjectGuid[key] = res.exams;
          for (const ex of res.exams) {
            const exGuid = typeof ex.guidId === "string" ? ex.guidId.trim() : "";
            const exId = ex.id !== undefined && ex.id !== null ? String(ex.id).trim() : "";
            const dedupeKey = exGuid || exId;
            if (dedupeKey && !globalSeenExamIds.has(dedupeKey)) {
              globalSeenExamIds.add(dedupeKey);
              allAdmissionExams.push(ex);
            }
          }
        }
      }

      const complete =
        progsRes.complete &&
        coursesRes.complete &&
        subsRes.complete &&
        failedSubjectIds.length === 0;

      const index: AdmissionStudyLibraryIndex = {
        complete,
        fetchedAt: Date.now(),
        programs: admissionPrograms,
        courses: admissionCourses,
        subjects: enrichedSubjectRecords,
        examsBySubjectGuid,
        allAdmissionExams,
        failedSubjectIds,
      };

      if (complete) {
        cachedAdmissionIndex = index;
        cachedAdmissionTimestamp = Date.now();
      }

      return index;
    } finally {
      inFlightAdmissionPromise = null;
    }
  })();

  return inFlightAdmissionPromise;
}
