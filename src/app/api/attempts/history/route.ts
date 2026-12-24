import { NextRequest, NextResponse } from 'next/server';
import type { ExamAttemptSummaryDto } from '@/lib/api-types';
import {
  inferExamCategory,
  inferExamDeliveryMode,
  inferExamPathway,
} from '@/lib/api-client';
import { attemptStore } from '@/lib/attempts/attempt-store';
import { NO_STORE_HEADERS, resolveAttemptLearner } from '@/lib/attempts/auth-helper';
import { buildDurableAttemptId } from '@/lib/attempts/live-exam-loader';
import {
  extractSiteMetadataFromRequestHeaders,
  lexmaCastoRequest,
} from '@/lib/lexmacasto/client';
import { buildStrataEndpointPath } from '@/lib/lexmacasto/contracts';
import { getAuthorizedStudyLibraryIndex } from '@/lib/lexmacasto/study-library-index';
import { getAuthorizedAdmissionLibraryIndex } from '@/lib/lexmacasto/admission-library-index';
import {
  extractYearSeasonAvailabilityFromRecords,
  filterAttemptsByYearAndSeason,
} from '@/lib/study-library/year-season-filters';
import { verifyLearnerEntitlement } from '@/lib/subscriptions/entitlement-service';
import {
  extractEntitledPathwaysFromStatus,
  filterAttemptsByEntitlements,
} from '@/lib/analytics/performance-visibility';
import { classifyAttemptPass } from '@/lib/analytics/performance-analytics';

interface LexmaCastoExamResultRaw {
  id?: string | number;
  guidId?: string;
  examId?: string | number;
  examGuidId?: string;
  attemptNumber?: number;
  title?: string;
  assessmentName?: string;
  programName?: string;
  courseName?: string;
  subjectName?: string;
  topicName?: string;
  type?: string;
  tag?: string;
  status?: string;
  isAttempted?: boolean;
  attemptedAt?: string;
  reviewedAt?: string;
  createdAt?: string;
  updatedAt?: string;
  score?: number;
  totalMarks?: number;
  passMark?: number;
  percentageScore?: number;
  grade?: string;
  passed?: boolean;
  timeTaken?: number;
  questionsCount?: number;
  totalAnswered?: number;
  totalCorrect?: number;
  totalWrong?: number;
  academicYear?: string | number;
  year?: string | number;
  season?: string;
  term?: string;
  examDetail?: {
    allowReview?: boolean;
    academicYear?: string | number;
    year?: string | number;
    season?: string;
    term?: string;
    [key: string]: unknown;
  } | null;
  [key: string]: unknown;
}

function parseAcademicYearValue(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw >= 1900 && raw <= 2100) {
    return raw;
  }
  if (typeof raw === 'string' && /^\d{4}$/.test(raw.trim())) {
    const num = Number(raw.trim());
    if (num >= 1900 && num <= 2100) return num;
  }
  return null;
}

function parseSeasonValue(raw: unknown): string | null {
  return typeof raw === 'string' && raw.trim() ? raw.trim() : null;
}

function mapLexmaCastoResultToAttemptSummary(
  item: LexmaCastoExamResultRaw
): ExamAttemptSummaryDto | null {
  if (!item || typeof item !== 'object') {
    return null;
  }
  const examId = String(item.examGuidId ?? item.examId ?? item.guidId ?? item.id ?? '').trim();
  if (!examId) {
    return null;
  }

  const attemptNumber =
    typeof item.attemptNumber === 'number' && item.attemptNumber > 0
      ? item.attemptNumber
      : 1;

  // Format canonical durable ID when examGuidId is available so clicking Review/Resume always rehydrates cleanly
  const attemptId = item.examGuidId
    ? buildDurableAttemptId(String(item.examGuidId).trim(), attemptNumber)
    : String(item.guidId ?? item.id ?? buildDurableAttemptId(examId, attemptNumber)).trim();

  let status = 'Submitted';
  const rawStatus = typeof item.status === 'string' ? item.status.trim() : '';
  if (/^in[\s_-]?progress$/i.test(rawStatus) || /^(created|started|active|incomplete|pending)$/i.test(rawStatus)) {
    status = 'InProgress';
  } else if (/^submitted$/i.test(rawStatus)) {
    status = 'Submitted';
  } else if (/^graded$/i.test(rawStatus)) {
    status = 'Graded';
  } else if (/^expired$/i.test(rawStatus)) {
    status = 'Expired';
  } else if (item.reviewedAt || /complet|grad|finish/i.test(rawStatus)) {
    status = 'Graded';
  } else if (item.isAttempted === false || item.isSubmitted === false || item.isCompleted === false) {
    status = 'InProgress';
  }

  const sanitizeDate = (val: unknown): string | undefined => {
    if (typeof val === 'string' && val.trim() && !val.trim().startsWith('0001')) {
      return val.trim();
    }
    return undefined;
  };

  const startedAtUtc =
    sanitizeDate(item.attemptedAt) ||
    sanitizeDate(item.createdAt) ||
    new Date().toISOString();

  const lastActivityAtUtc =
    sanitizeDate(item.updatedAt) ||
    sanitizeDate(item.attemptedAt) ||
    startedAtUtc;

  const submittedAtUtc =
    status === 'InProgress'
      ? undefined
      : sanitizeDate(item.reviewedAt) ||
        sanitizeDate(item.attemptedAt) ||
        sanitizeDate(item.updatedAt) ||
        undefined;

  const scorePercentage =
    typeof item.percentageScore === 'number'
      ? Math.round(item.percentageScore * 10) / 10
      : typeof item.score === 'number' && typeof item.totalMarks === 'number' && item.totalMarks > 0
        ? Math.round((item.score / item.totalMarks) * 1000) / 10
        : typeof item.score === 'number'
          ? Math.round(item.score * 10) / 10
          : undefined;

  const passingScorePercentage =
    typeof item.passMark === 'number' && item.passMark > 0 && item.passMark <= 100
      ? item.passMark
      : null;

  const totalQuestions =
    typeof item.questionsCount === 'number' && item.questionsCount > 0
      ? item.questionsCount
      : typeof item.totalAnswered === 'number'
        ? item.totalAnswered
        : 0;

  // Strata defaults examDetail.allowReview to false on published exams; completed
  // attempts always release post-submission Review & Contextual Tutor unless
  // review is explicitly withheld by policy (`withholdReview: true` or `reviewReleased: false`).
  const isPostSubmissionWithheld =
    item.examDetail?.withholdReview === true ||
    item.examDetail?.reviewReleased === false;
  const allowReview = isPostSubmissionWithheld ? false : true;

  const inferredDelivery = inferExamDeliveryMode(item as Record<string, unknown>);
  const canTutor =
    status !== 'InProgress'
      ? allowReview !== false
      : inferredDelivery === 'Tutor' ||
        inferredDelivery === 'Both' ||
        inferredDelivery === 'All';

  const academicYear =
    parseAcademicYearValue(item.academicYear) ??
    parseAcademicYearValue(item.year) ??
    parseAcademicYearValue(item.examDetail?.academicYear) ??
    parseAcademicYearValue(item.examDetail?.year);
  const season =
    parseSeasonValue(item.season) ??
    parseSeasonValue(item.term) ??
    parseSeasonValue(item.examDetail?.season) ??
    parseSeasonValue(item.examDetail?.term);

  const computedPassed = classifyAttemptPass({
    status,
    scorePercentage,
    passingScorePercentage,
    backendPassed: typeof item.passed === 'boolean' ? item.passed : null,
  });

  return {
    attemptId,
    examId,
    examTitle: String(item.title ?? item.assessmentName ?? 'Exam Attempt'),
    examCategory: inferExamCategory(item as Record<string, unknown>),
    pathway: inferExamPathway(item as Record<string, unknown>),
    ...(inferredDelivery === 'Tutor' || inferredDelivery === 'Exam'
      ? { deliveryMode: inferredDelivery }
      : {}),
    status,
    startedAtUtc,
    lastActivityAtUtc,
    ...(submittedAtUtc ? { submittedAtUtc } : {}),
    ...(scorePercentage !== undefined ? { scorePercentage } : {}),
    ...(passingScorePercentage !== null ? { passingScorePercentage } : {}),
    ...(computedPassed !== null ? { passed: computedPassed } : {}),
    totalQuestions,
    ...(typeof item.totalCorrect === 'number' ? { totalCorrect: item.totalCorrect } : {}),
    ...(typeof item.totalWrong === 'number' ? { totalWrong: item.totalWrong } : {}),
    ...(typeof item.totalAnswered === 'number' ? { totalAnswered: item.totalAnswered } : {}),
    ...(typeof item.timeTaken === 'number' ? { timeSpentSeconds: item.timeTaken } : {}),
    attemptNumber,
    allowReview: allowReview ?? true,
    canReview: status !== 'InProgress' ? allowReview !== false : false,
    canTutor,
    ...(typeof item.subjectName === 'string' && item.subjectName ? { subjectName: item.subjectName } : {}),
    ...(typeof item.topicName === 'string' && item.topicName ? { topicName: item.topicName } : {}),
    ...(typeof item.grade === 'string' && item.grade ? { grade: item.grade } : {}),
    ...(academicYear !== null ? { academicYear } : {}),
    ...(season ? { season } : {}),
  };
}

export async function GET(request: NextRequest) {
  try {
    const learner = await resolveAttemptLearner(request);
    if (!learner) {
      return NextResponse.json(
        { success: false, message: 'Authentication is required.', errorCode: 'UNAUTHORIZED' },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }

    const pageParam = Number(request.nextUrl.searchParams.get('page') || '1');
    const perPageParam = Number(request.nextUrl.searchParams.get('perPage') || '50');
    const fetchAll = request.nextUrl.searchParams.get('fetchAll') === 'true';
    const academicYearParam = (
      request.nextUrl.searchParams.get('academicYear') ??
      request.nextUrl.searchParams.get('year') ??
      ''
    ).trim();
    const seasonParam = (request.nextUrl.searchParams.get('season') ?? '').trim();

    const startPage = Number.isInteger(pageParam) && pageParam >= 1 && pageParam <= 10_000 ? pageParam : 1;
    const perPage = Number.isInteger(perPageParam) && perPageParam >= 1 && perPageParam <= 100 ? perPageParam : 50;

    const siteMeta = extractSiteMetadataFromRequestHeaders(
      request.headers,
      '/api/attempts/history'
    );

    const collectedRaw: LexmaCastoExamResultRaw[] = [];
    let page = startPage;
    const maxPages = fetchAll ? 20 : startPage;
    let totalPages = startPage;

    while (page <= maxPages && page <= totalPages) {
      const backendPath = buildStrataEndpointPath(
        'examResults',
        {
          dynamicPage: page,
          dynamicPerPage: fetchAll ? 100 : perPage,
          page,
          perPage: fetchAll ? 100 : perPage,
        },
        'relative'
      );

      const result = await lexmaCastoRequest<{
        data?: {
          results?: LexmaCastoExamResultRaw[];
          items?: LexmaCastoExamResultRaw[];
          totalPages?: number;
          skewTotalPages?: number;
        };
        results?: LexmaCastoExamResultRaw[];
        items?: LexmaCastoExamResultRaw[];
        totalPages?: number;
        skewTotalPages?: number;
      }>(backendPath, {
        method: 'GET',
        session: learner.session,
        siteMeta,
      });

      if (!result.ok) {
        if (page === startPage) {
          if (result.status === 401) {
            return NextResponse.json(
              {
                success: false,
                message: result.message,
                errorCode: result.errorCode,
                errors: result.errors,
              },
              { status: 401, headers: NO_STORE_HEADERS }
            );
          }
          const localAttempts = attemptStore.getHistory(learner.userId);
          if (localAttempts.length > 0) {
            return NextResponse.json(
              {
                success: true,
                message: 'OK',
                data: localAttempts,
              },
              { headers: NO_STORE_HEADERS }
            );
          }
          if (result.status === 404) {
            return NextResponse.json(
              {
                success: true,
                message: 'OK',
                data: [],
              },
              { headers: NO_STORE_HEADERS }
            );
          }
          return NextResponse.json(
            {
              success: false,
              message: result.message,
              errorCode: result.errorCode,
              errors: result.errors,
            },
            { status: result.status, headers: NO_STORE_HEADERS }
          );
        }
        break;
      }

      const rawList: unknown =
        (Array.isArray(result.data) ? result.data : undefined) ??
        result.data?.data?.results ??
        result.data?.data?.items ??
        result.data?.results ??
        result.data?.items ??
        [];

      if (Array.isArray(rawList) && rawList.length > 0) {
        collectedRaw.push(...(rawList as LexmaCastoExamResultRaw[]));
      }

      const reportedTotalPages = Number(
        result.data?.data?.totalPages ??
          result.data?.data?.skewTotalPages ??
          result.data?.totalPages ??
          result.data?.skewTotalPages ??
          1
      );
      if (fetchAll && Number.isFinite(reportedTotalPages) && reportedTotalPages >= 1) {
        totalPages = reportedTotalPages;
      }

      if (!fetchAll || !Array.isArray(rawList) || rawList.length === 0) {
        break;
      }
      page++;
    }

    const backendMapped = collectedRaw
      .map(mapLexmaCastoResultToAttemptSummary)
      .filter((item): item is ExamAttemptSummaryDto => item !== null);

    // Merge active in-session attempts not yet finalized in backend results, deduplicating by attemptId
    const localAttempts = attemptStore.getHistory(learner.userId);
    const byId = new Map<string, ExamAttemptSummaryDto>();
    for (const item of backendMapped) {
      byId.set(item.attemptId, item);
    }
    for (const local of localAttempts) {
      const existing = byId.get(local.attemptId);
      if (!existing) {
        byId.set(local.attemptId, local);
      } else if (existing.status === 'InProgress' && local.status === 'Graded') {
        // Preserve freshly graded local result until backend replication catches up
        byId.set(local.attemptId, local);
      }
    }

    const merged = Array.from(byId.values()).sort((a, b) => {
      const timeB = new Date(b.submittedAtUtc ?? b.lastActivityAtUtc ?? b.startedAtUtc ?? 0).getTime();
      const timeA = new Date(a.submittedAtUtc ?? a.lastActivityAtUtc ?? a.startedAtUtc ?? 0).getTime();
      const safeB = Number.isFinite(timeB) ? timeB : 0;
      const safeA = Number.isFinite(timeA) ? timeA : 0;
      if (safeB !== safeA) return safeB - safeA;
      return (b.attemptNumber ?? 0) - (a.attemptNumber ?? 0);
    });

    const entitlementAware = request.nextUrl.searchParams.get('entitlementAware') === 'true';
    let finalAttempts = merged;
    if (entitlementAware && learner.role !== 'Superadmin') {
      try {
        const subCheck = await verifyLearnerEntitlement({
          session: learner.session,
          mode: 'Exam',
          siteMeta,
          isSuperadmin: false,
          isEmailVerified: learner.emailVerified !== false,
        });
        const entitledPathways = extractEntitledPathwaysFromStatus({
          entitlements: subCheck.entitlements,
          activeSubscriptions: subCheck.activeSubscriptions,
        });
        finalAttempts = filterAttemptsByEntitlements(merged, entitledPathways);
      } catch {
        // Preserve attempts on transient entitlement check failure
      }
    }

    // Enrich attempts with authoritative year/season and program attribution from backend examination indexes
    let filterMetadata: import('@/lib/api-types').YearSeasonAvailabilityDto | undefined;
    try {
      const [index, admissionIndex] = await Promise.all([
        getAuthorizedStudyLibraryIndex(siteMeta, learner.session),
        getAuthorizedAdmissionLibraryIndex(siteMeta, learner.session).catch(() => null),
      ]);
      const admissionById = new Map<string, Record<string, unknown>>();
      if (admissionIndex) {
        for (const ex of admissionIndex.allAdmissionExams) {
          const g = typeof ex.guidId === 'string' ? ex.guidId.trim().toLowerCase() : '';
          const idStr = ex.id !== undefined && ex.id !== null ? String(ex.id).trim().toLowerCase() : '';
          if (g) admissionById.set(g, ex);
          if (idStr) admissionById.set(idStr, ex);
        }
      }

      if (index.allAuthorizedExams.length > 0 || index.complete) {
        filterMetadata = extractYearSeasonAvailabilityFromRecords(index.allAuthorizedExams);
      }
      finalAttempts = finalAttempts.map((attempt) => {
        const lookupKey = attempt.examId.trim().toLowerCase();
        const admissionRec = admissionById.get(lookupKey);
        const examRec = index.examsById.get(lookupKey) ?? admissionRec;
        const needsPathway = !attempt.pathway || attempt.pathway === 'Unknown';
        const enrichedPathway = needsPathway && examRec ? inferExamPathway(examRec) : attempt.pathway;

        if (!needsPathway && attempt.academicYear != null && attempt.season) {
          return attempt;
        }
        if (!examRec) {
          return enrichedPathway && enrichedPathway !== attempt.pathway
            ? { ...attempt, pathway: enrichedPathway }
            : attempt;
        }
        const enrichedYear =
          attempt.academicYear ??
          parseAcademicYearValue(examRec.academicYear) ??
          parseAcademicYearValue(examRec.year);
        const enrichedSeason =
          attempt.season ??
          parseSeasonValue(examRec.season) ??
          parseSeasonValue(examRec.term);
        return {
          ...attempt,
          ...(enrichedPathway && enrichedPathway !== 'Unknown' ? { pathway: enrichedPathway } : {}),
          ...(enrichedYear !== null ? { academicYear: enrichedYear } : {}),
          ...(enrichedSeason ? { season: enrichedSeason } : {}),
        };
      });
    } catch {
      // Preserve attempt history if curriculum index enrichment is temporarily unavailable
    }

    const filteredAttempts = filterAttemptsByYearAndSeason(
      finalAttempts,
      academicYearParam,
      seasonParam
    );

    return NextResponse.json(
      {
        success: true,
        message: 'OK',
        data: filteredAttempts,
        ...(filterMetadata ? { filterMetadata } : {}),
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error('Unhandled error in /api/attempts/history:', error);
    try {
      const learner = await resolveAttemptLearner(request);
      if (learner) {
        const localAttempts = attemptStore.getHistory(learner.userId);
        return NextResponse.json(
          { success: true, message: 'OK', data: localAttempts },
          { headers: NO_STORE_HEADERS }
        );
      }
    } catch {
      // Ignore fallback resolution error
    }
    return NextResponse.json(
      {
        success: false,
        message: 'Failed to retrieve attempt history.',
        errorCode: 'INTERNAL_SERVER_ERROR',
      },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
