import { NextRequest, NextResponse } from 'next/server';
import { getServerCastoSession } from '@/lib/lexmacasto/session';
import { resolveAttemptLearner, NO_STORE_HEADERS } from '@/lib/attempts/auth-helper';
import { extractSiteMetadataFromRequestHeaders } from '@/lib/lexmacasto/client';
import {
  verifyLearnerEntitlement,
  type SubscriptionMode,
} from '@/lib/subscriptions/entitlement-service';
import { getLearnerTrialStatus } from '@/lib/subscriptions/free-trial-service';

export async function GET(request: NextRequest) {
  const session = await getServerCastoSession();
  if (!session) {
    return NextResponse.json(
      {
        success: false,
        status: 'None',
        allowed: false,
        errorCode: 'UNAUTHORIZED',
        message: 'Authentication is required.',
      },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  const learner = await resolveAttemptLearner(request);
  const isSuperadmin = learner?.role === 'Superadmin';
  const isEmailVerified = learner?.emailVerified !== false;

  const modeParam = request.nextUrl.searchParams.get('mode') || 'Exam';
  const mode: SubscriptionMode =
    modeParam === 'Tutor' ? 'Tutor' : modeParam === 'Review' ? 'Review' : 'Exam';
  const pathway = request.nextUrl.searchParams.get('pathway') || undefined;

  const siteMeta = extractSiteMetadataFromRequestHeaders(
    request.headers,
    '/api/subscriptions/status'
  );

  const check = await verifyLearnerEntitlement({
    session,
    mode,
    pathway,
    siteMeta,
    isSuperadmin,
    isEmailVerified,
  });

  const learnerKey = learner?.userId || session.user?.email || session.user?.id || '';
  const trial = getLearnerTrialStatus(learnerKey);

  // Free trial rules: If learner has no subscription and trial is available, allow mode launch
  const isTrialPermitted = !check.allowed && check.status === 'None' && trial.isAllowed;
  const effectiveAllowed = check.allowed || isTrialPermitted;

  return NextResponse.json(
    {
      success: effectiveAllowed,
      status: check.status,
      allowed: effectiveAllowed,
      isTrial: isTrialPermitted,
      freeQuestionsRemaining: trial.remaining,
      trial: {
        totalAnswered: trial.totalAnswered,
        remaining: trial.remaining,
        limit: trial.limit,
        isExhausted: trial.isExhausted,
      },
      errorCode: check.allowed
        ? undefined
        : isTrialPermitted
          ? undefined
          : trial.isExhausted
            ? 'TRIAL_EXHAUSTED'
            : check.errorCode || 'NO_SUBSCRIPTION',
      message: check.allowed
        ? check.reason || 'Subscription status resolved.'
        : isTrialPermitted
          ? `Free learning trial active: ${trial.remaining} of ${trial.limit} free questions remaining.`
          : trial.isExhausted
            ? 'Free trial allowance exhausted (10/10 questions answered). Please subscribe to continue.'
            : check.reason || 'An active subscription is required to access this feature.',
      planName: check.planName,
      programName: check.programName,
      expiresAt: check.expiresAt,
      entitlements: check.entitlements,
      activeSubscriptions: check.activeSubscriptions ?? [],
    },
    {
      status: check.status === 'Error' ? 503 : 200,
      headers: NO_STORE_HEADERS,
    }
  );
}
