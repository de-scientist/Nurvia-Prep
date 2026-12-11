import { NextRequest, NextResponse } from 'next/server';
import { NO_STORE_HEADERS, resolveAttemptLearner } from '@/lib/attempts/auth-helper';
import { attemptStore } from '@/lib/attempts/attempt-store';
import { ensureAttemptLoaded } from '@/lib/attempts/live-exam-loader';
import { normalizeExamModeParam } from '@/lib/attempts/exam-mode-utils.mjs';
import { extractSiteMetadataFromRequestHeaders } from '@/lib/lexmacasto/client';
import { checkAttemptEntitlementOrTrial } from '@/lib/subscriptions/attempt-entitlement-guard';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ attemptId: string }> }
) {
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
        message: 'Email verification is required before accessing examination attempts.',
        errorCode: 'UNVERIFIED_EMAIL',
      },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  const { attemptId } = await context.params;
  const siteMeta = extractSiteMetadataFromRequestHeaders(
    request.headers,
    `/api/attempts/${attemptId}`
  );

  const normalizedMode = normalizeExamModeParam(request.nextUrl.searchParams.get('mode'));
  const preferredMode =
    normalizedMode === 'Tutor' || normalizedMode === 'Exam' || normalizedMode === 'Review'
      ? normalizedMode
      : undefined;
  const loaded = await ensureAttemptLoaded(learner, attemptId, siteMeta, preferredMode);
  if (!loaded.ok) {
    return NextResponse.json(
      { success: false, message: loaded.message, errorCode: loaded.errorCode },
      { status: loaded.status, headers: NO_STORE_HEADERS }
    );
  }

  const access = await checkAttemptEntitlementOrTrial({
    learner,
    attempt: loaded.attempt,
    mode: loaded.attempt.deliveryMode === 'Tutor' ? 'Tutor' : 'Exam',
    scope: 'session',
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

  // Submitted attempts cannot be resumed as active test sessions; callers load review
  if (loaded.attempt.status === 'Submitted' || loaded.attempt.status === 'Graded') {
    return NextResponse.json(
      {
        success: false,
        message: 'This examination attempt has already been submitted and graded.',
        errorCode: 'ATTEMPT_ALREADY_SUBMITTED',
      },
      { status: 409, headers: NO_STORE_HEADERS }
    );
  }

  const sanitized = attemptStore.sanitizeForActiveSession(loaded.attempt);
  const totalExamQuestions = sanitized.questions.length;
  const isFreeLimited = !access.isSubscribed;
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
      message: 'Active examination attempt retrieved.',
      data: responseData,
    },
    { headers: NO_STORE_HEADERS }
  );
}
