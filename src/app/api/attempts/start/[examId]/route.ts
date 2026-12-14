import { NextRequest, NextResponse } from 'next/server';
import { NO_STORE_HEADERS, resolveAttemptLearner } from '@/lib/attempts/auth-helper';
import { attemptStore, type StoredAttempt } from '@/lib/attempts/attempt-store';
import {
  buildDurableAttemptId,
  fetchLiveExamFromBackend,
} from '@/lib/attempts/live-exam-loader';
import {
  extractSiteMetadataFromRequestHeaders,
  lexmaCastoRequest,
} from '@/lib/lexmacasto/client';
import { buildExamUpsertPath } from '@/lib/lexmacasto/contracts';
import { validateSameOriginRequest } from '@/lib/lexmacasto/session';
import type { ExamLayout } from '@/lib/api-types';
import { verifyLearnerEntitlement } from '@/lib/subscriptions/entitlement-service';
import { getLearnerTrialStatus } from '@/lib/subscriptions/free-trial-service';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ examId: string }> }
) {
  const csrf = validateSameOriginRequest(request);
  if (!csrf.ok) {
    return NextResponse.json(
      { success: false, message: csrf.reason, errorCode: 'CSRF_REJECTED' },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  const learner = await resolveAttemptLearner(request);
  if (!learner) {
    return NextResponse.json(
      { success: false, message: 'Authentication is required.', errorCode: 'UNAUTHORIZED' },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  // Enforce verified account state before starting exam or tutor attempt
  if (learner.emailVerified === false) {
    return NextResponse.json(
      {
        success: false,
        message: 'Email verification is required before starting an examination or tutor session.',
        errorCode: 'UNVERIFIED_EMAIL',
      },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  const { examId } = await context.params;
  const trimmedExamId = (examId || '').trim();
  if (!trimmedExamId) {
    return NextResponse.json(
      { success: false, message: 'Exam ID is required.', errorCode: 'VALIDATION_ERROR' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const body = await request.json().catch(() => ({}));
  const requestedDeliveryMode: 'Exam' | 'Tutor' =
    body?.deliveryMode === 'Tutor' ? 'Tutor' : 'Exam';
  const requestedLayout: ExamLayout | null =
    body?.layoutMode === 'AllInOne' || body?.layoutMode === 'Sequential'
      ? body.layoutMode
      : null;
  const requestedFreshAttempt = body?.freshAttempt === true;
  const requestedResumeAttempt = body?.resumeAttempt === true;

  const siteMeta = extractSiteMetadataFromRequestHeaders(
    request.headers,
    `/api/attempts/start/${trimmedExamId}`
  );

  // Fetch authoritative live examination session (all paginated sections & questions)
  const loaded = await fetchLiveExamFromBackend({
    examId: trimmedExamId,
    session: learner.session,
    siteMeta,
    layoutMode: requestedLayout ?? 'Sequential',
    deliveryMode: requestedDeliveryMode,
  });

  if (!loaded.ok) {
    return NextResponse.json(
      {
        success: false,
        message: loaded.message,
        errorCode: loaded.errorCode,
      },
      { status: loaded.status, headers: NO_STORE_HEADERS }
    );
  }

  // Enforce server-side authorization rules strictly
  if (requestedDeliveryMode === 'Tutor' && !loaded.modePermissions.canTutor) {
    return NextResponse.json(
      {
        success: false,
        message:
          loaded.modePermissions.tutorReason ||
          'Tutor mode is not permitted for this examination.',
        errorCode: 'TUTOR_NOT_PERMITTED',
      },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  if (requestedDeliveryMode === 'Exam' && !loaded.modePermissions.canExam) {
    return NextResponse.json(
      {
        success: false,
        message:
          loaded.modePermissions.examReason ||
          'Timed Exam mode is not permitted for this resource.',
        errorCode: 'EXAM_NOT_PERMITTED',
      },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  // Enforce server-side subscription & feature entitlement strictly
  const entitlement = await verifyLearnerEntitlement({
    session: learner.session,
    mode: requestedDeliveryMode,
    pathway: loaded.pathway,
    siteMeta,
    isSuperadmin: learner.role === 'Superadmin',
    isEmailVerified: learner.emailVerified === true,
  });

  if (!entitlement.allowed) {
    const trial = getLearnerTrialStatus(learner.userId, loaded.examId);
    const isCrossPathwayMismatch =
      entitlement.status === 'Active' && entitlement.errorCode === 'ENTITLEMENT_LACKING';
    // Allow start if learner is unsubscribed OR accessing cross-pathway exam within the server-enforced 10-question free allowance
    const isTrialEligible =
      (entitlement.status === 'None' || isCrossPathwayMismatch) && trial.isAllowed;

    if (!isTrialEligible) {
      const isExhausted = trial.isExhausted;
      return NextResponse.json(
        {
          success: false,
          message: isExhausted
            ? 'Free trial allowance exhausted (10/10 questions answered). An active subscription is required to launch this examination.'
            : entitlement.reason || 'An active subscription is required to access this learning feature.',
          errorCode: isExhausted ? 'TRIAL_EXHAUSTED' : entitlement.errorCode || 'SUBSCRIPTION_REQUIRED',
          status: entitlement.status,
          trialExhausted: isExhausted,
          freeQuestionsRemaining: trial.remaining,
        },
        { status: 403, headers: NO_STORE_HEADERS }
      );
    }
  }

  // Resolve layout defaulting strictly to Sequential unless restricted by policy
  let layoutMode: ExamLayout = requestedLayout ?? 'Sequential';
  if (loaded.allowedLayouts === 'AllInOneOnly') {
    layoutMode = 'AllInOne';
  } else if (loaded.allowedLayouts === 'SequentialOnly') {
    layoutMode = 'Sequential';
  }

  // Fresh attempts are distinct attempts for both Exam and Tutor modes. Allocate a new
  // attempt number and clean working state so previous attempts remain untouched.
  const hasPriorSavedResponses = Object.keys(loaded.savedResponses || {}).length > 0;
  const baseAttemptId = buildDurableAttemptId(loaded.examId, loaded.attemptNumber);
  const isFreshTutorAttempt =
    requestedDeliveryMode === 'Tutor' &&
    !requestedResumeAttempt &&
    (requestedFreshAttempt || hasPriorSavedResponses || attemptStore.hasAttempt(baseAttemptId));
  const isFreshExamAttempt = requestedDeliveryMode === 'Exam' && requestedFreshAttempt && !requestedResumeAttempt;
  const isFreshAttempt = isFreshTutorAttempt || isFreshExamAttempt;

  const resolvedAttemptNumber = isFreshAttempt
    ? attemptStore.allocateFreshAttemptNumber(
        learner.userId,
        loaded.examId,
        hasPriorSavedResponses ? Math.max(loaded.attemptNumber + 1, 2) : loaded.attemptNumber
      )
    : loaded.attemptNumber;
  const attemptId = buildDurableAttemptId(loaded.examId, resolvedAttemptNumber);
  const initialSavedResponses = isFreshTutorAttempt ? {} : loaded.savedResponses;
  const startSavedResponses = isFreshExamAttempt ? {} : initialSavedResponses;
  const startedAtUtc = new Date().toISOString();

  // Persist initial layout & mode preferences to explicitbackend.com when numeric exam ID exists
  let isDurableBackendSynced = false;
  if (loaded.examNumericId) {
    const prefPath = buildExamUpsertPath('preferences');
    const [layoutSync, modeSync] = await Promise.allSettled([
      lexmaCastoRequest(prefPath, {
        method: 'POST',
        session: learner.session,
        siteMeta,
        body: {
          examId: loaded.examNumericId,
          examGuidId: loaded.examId,
          value: layoutMode,
          submissionType: 'ActionExamLayout',
          actionGroup: 'ExamPreferences',
          isDiy: false,
        },
      }),
      lexmaCastoRequest(prefPath, {
        method: 'POST',
        session: learner.session,
        siteMeta,
        body: {
          examId: loaded.examNumericId,
          examGuidId: loaded.examId,
          value: requestedDeliveryMode,
          submissionType: 'ActionExamMode',
          actionGroup: 'ExamPreferences',
          isDiy: false,
        },
      }),
    ]);

    isDurableBackendSynced =
      (layoutSync.status === 'fulfilled' && layoutSync.value.ok) ||
      (modeSync.status === 'fulfilled' && modeSync.value.ok);
  }

  const storedAttempt: StoredAttempt = {
    attemptId,
    examId: loaded.examId,
    examNumericId: loaded.examNumericId,
    examTitle: loaded.examTitle,
    instructions: loaded.instructions || undefined,
    pathway: loaded.pathway,
    examCategory: loaded.examCategory,
    subjectName: loaded.subjectName,
    topicName: loaded.topicName,
    learningObjectives: loaded.learningObjectives,
    userId: learner.userId,
    deliveryMode: requestedDeliveryMode,
    layoutMode,
    allowedLayouts: loaded.allowedLayouts,
    isTimed: loaded.isTimed,
    timeLimitMinutes: loaded.timeLimitMinutes,
    remainingSeconds: loaded.timeLimitMinutes * 60,
    startedAtUtc,
    status: 'InProgress',
    allowReview: loaded.modePermissions.reviewReleased,
    configuredQuestionCount: loaded.configuredQuestionCount,
    passingScorePercentage: loaded.passingScorePercentage,
    attemptNumber: resolvedAttemptNumber,
    modePermissions: loaded.modePermissions,
    isDurableBackendSynced,
    integrityWarnings: loaded.integrityWarnings,
    questions: loaded.questions,
    savedResponses: startSavedResponses,
    tutorProgression: {},
    tutorConversations: {},
    tutorPracticeChecks: {},
  };

  attemptStore.setAttempt(storedAttempt);
  const sanitized = attemptStore.sanitizeForActiveSession(storedAttempt);
  const isFreeLimited = !entitlement.allowed;
  const totalExamQuestions = sanitized.questions.length;
  const responseData = isFreeLimited
    ? {
        ...sanitized,
        questions: sanitized.questions.slice(0, 10),
        isFreeLimited: true,
        freeAccessLimit: 10,
        totalExamQuestions,
      }
    : {
        ...sanitized,
        isFreeLimited: false,
        totalExamQuestions,
      };

  return NextResponse.json(
    {
      success: true,
      message: 'Examination session initialized.',
      data: responseData,
    },
    { headers: NO_STORE_HEADERS }
  );
}
