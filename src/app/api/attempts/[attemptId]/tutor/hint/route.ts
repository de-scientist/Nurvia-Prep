import { NextRequest, NextResponse } from 'next/server';
import { NO_STORE_HEADERS, resolveAttemptLearner } from '@/lib/attempts/auth-helper';
import { attemptStore } from '@/lib/attempts/attempt-store';
import { ensureAttemptLoaded } from '@/lib/attempts/live-exam-loader';
import { extractSiteMetadataFromRequestHeaders } from '@/lib/lexmacasto/client';
import { validateSameOriginRequest } from '@/lib/lexmacasto/session';
import { checkAttemptEntitlementOrTrial } from '@/lib/subscriptions/attempt-entitlement-guard';
import type { TutorStage } from '@/lib/api-types';

const ALLOWED_STAGES: TutorStage[] = ['FirstHint', 'GuidedReasoning', 'ExplainConcept'];

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ attemptId: string }> }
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

  if (learner.emailVerified === false) {
    return NextResponse.json(
      {
        success: false,
        message: 'Email verification is required before using Tutor hints.',
        errorCode: 'UNVERIFIED_EMAIL',
      },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  const { attemptId } = await context.params;
  const siteMeta = extractSiteMetadataFromRequestHeaders(
    request.headers,
    `/api/attempts/${attemptId}/tutor/hint`
  );

  const loaded = await ensureAttemptLoaded(learner, attemptId, siteMeta, 'Tutor');
  if (!loaded.ok) {
    return NextResponse.json(
      { success: false, message: loaded.message, errorCode: loaded.errorCode },
      { status: loaded.status, headers: NO_STORE_HEADERS }
    );
  }

  const isTerminal =
    loaded.attempt.status === 'Submitted' ||
    loaded.attempt.status === 'Graded' ||
    loaded.attempt.status === 'Expired';

  // Enforce Tutor permission strictly server-side:
  // - Active attempts require canTutor permission.
  // - Completed/submitted attempts permit Contextual Tutor unless post-submission review is withheld.
  if (!isTerminal) {
    if (loaded.attempt.modePermissions && !loaded.attempt.modePermissions.canTutor) {
      return NextResponse.json(
        {
          success: false,
          message:
            loaded.attempt.modePermissions?.tutorReason ||
            'Tutor mode is not enabled for this examination by backend policy.',
          errorCode: 'TUTOR_NOT_PERMITTED',
        },
        { status: 403, headers: NO_STORE_HEADERS }
      );
    }
    if (loaded.attempt.deliveryMode === 'Exam') {
      return NextResponse.json(
        {
          success: false,
          message:
            'Tutor hints are locked while an Examination is actively in progress in Exam mode. Submit your examination to unlock Review & Tutor.',
          errorCode: 'TUTOR_LOCKED_DURING_ACTIVE_EXAM',
        },
        { status: 403, headers: NO_STORE_HEADERS }
      );
    }
  } else if (loaded.attempt.allowReview === false) {
    return NextResponse.json(
      {
        success: false,
        message:
          loaded.attempt.modePermissions?.reviewReason ||
          'Tutor explanations are unavailable because answer review is withheld by this examination’s policy.',
        errorCode: 'TUTOR_REVIEW_WITHHELD',
      },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body.questionId !== 'string' || !body.questionId.trim() || !ALLOWED_STAGES.includes(body.stage)) {
    return NextResponse.json(
      {
        success: false,
        message: 'Valid questionId and Tutor stage are required.',
        errorCode: 'VALIDATION_ERROR',
      },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  if (!isTerminal) {
    const access = await checkAttemptEntitlementOrTrial({
      learner,
      attempt: loaded.attempt,
      mode: 'Tutor',
      scope: 'tutor_action',
      questionId: body.questionId.trim(),
      siteMeta,
    });
    if (!access.allowed) {
      return NextResponse.json(
        {
          success: false,
          message: access.message,
          errorCode: access.errorCode,
          ...(access.freeTrialExhausted ? {
            freeTrialExhausted: true,
            pathway: access.pathway,
            examId: access.examId,
            remaining: access.remaining,
            totalAnswered: access.totalAnswered,
          } : {}),
        },
        { status: 403, headers: NO_STORE_HEADERS }
      );
    }
  }

  const result = attemptStore.getTutorHint(
    learner.userId,
    attemptId,
    body.questionId.trim(),
    body.stage
  );

  if (!result.success) {
    return NextResponse.json(
      {
        success: false,
        message: result.error,
        errorCode: result.status === 403 ? 'FORBIDDEN' : 'NOT_FOUND',
      },
      { status: result.status, headers: NO_STORE_HEADERS }
    );
  }

  return NextResponse.json(
    {
      success: true,
      message: 'Tutor hint generated.',
      data: result.data,
    },
    { headers: NO_STORE_HEADERS }
  );
}
