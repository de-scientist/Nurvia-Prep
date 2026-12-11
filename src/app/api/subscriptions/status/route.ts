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
  const examId = request.nextUrl.searchParams.get('examId') || undefined;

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

  const learnerKey = learner?.userId || learner?.email || session.castoBadge || '';
  const trial = getLearnerTrialStatus(learnerKey, examId);

  // Detect cross-pathway mismatch (e.g. active RN subscriber selecting LPN, or active LPN subscriber selecting RN)
  const normRequestedPathway =
    pathway && /^(pn_lpn|pn_exit|lpn|pn)$/i.test(pathway.trim())
      ? 'PN_LPN'
      : pathway && /^(rn|rn_exit)$/i.test(pathway.trim())
        ? 'RN'
        : null;
  const grantedPathways = check.entitlements?.pathways ?? [];
  const hasRnGrant = grantedPathways.includes('RN') || grantedPathways.includes('RN_Exit');
  const hasLpnGrant = grantedPathways.includes('PN_LPN') || grantedPathways.includes('PN_Exit');
  const subscribedPathway: 'RN' | 'PN_LPN' | null =
    hasRnGrant && !hasLpnGrant ? 'RN' : hasLpnGrant && !hasRnGrant ? 'PN_LPN' : null;
  const isCrossPathwayMismatch =
    !check.allowed &&
    check.status === 'Active' &&
    check.errorCode === 'ENTITLEMENT_LACKING' &&
    Boolean(normRequestedPathway && subscribedPathway && normRequestedPathway !== subscribedPathway);

  // Free trial rules: If learner has no subscription and trial is available, allow mode launch.
  // For cross-pathway mismatch, report crossPathwayMismatch + crossPathwayTrialEligible so the
  // learner receives the cross-pathway notification with Return to Subscribed / Continue to Other actions.
  const isTrialPermitted = !check.allowed && check.status === 'None' && trial.isAllowed;
  const crossPathwayTrialEligible = isCrossPathwayMismatch && trial.isAllowed;
  const effectiveAllowed = check.allowed || isTrialPermitted;

  return NextResponse.json(
    {
      success: effectiveAllowed,
      status: check.status,
      allowed: effectiveAllowed,
      isTrial: isTrialPermitted,
      crossPathwayMismatch: isCrossPathwayMismatch,
      subscribedPathway,
      requestedPathway: normRequestedPathway,
      crossPathwayTrialEligible,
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
          : isCrossPathwayMismatch
            ? trial.isExhausted
              ? 'TRIAL_EXHAUSTED'
              : 'CROSS_PATHWAY_MISMATCH'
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
