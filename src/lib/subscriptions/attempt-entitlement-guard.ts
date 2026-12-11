import type { StoredAttempt } from '@/lib/attempts/attempt-store';
import type { OptionalSiteMetadata } from '@/lib/lexmacasto/headers';
import type { CastoSessionCredentials } from '@/lib/lexmacasto/headers';
import {
  verifyLearnerEntitlement,
  type SubscriptionCheckResult,
  type SubscriptionMode,
} from './entitlement-service';
import {
  canLearnerAnswerQuestion,
  getLearnerTrialStatus,
  type TrialAllowanceStatus,
} from './free-trial-service';

export interface AttemptLearnerIdentity {
  userId: string;
  role?: string;
  emailVerified?: boolean;
  session: CastoSessionCredentials | null;
}

export type AttemptEntitlementScope = 'session' | 'submit' | 'tutor_action';

export type AttemptEntitlementDecision =
  | {
      allowed: true;
      isSubscribed: boolean;
      entitlement: SubscriptionCheckResult;
      trial?: TrialAllowanceStatus;
    }
  | {
      allowed: false;
      status: 403;
      errorCode: string;
      message: string;
      freeTrialExhausted?: boolean;
      pathway?: string;
      examId?: string;
      remaining?: number;
      totalAnswered?: number;
    };

/**
 * Unified server-side entitlement + free-trial guard for attempt lifecycle and Tutor subroutes.
 *
 * Rules:
 * - Paid/active entitlement matching mode & pathway is always allowed.
 * - Expired, Cancelled, Pending, or Service-Error subscriptions fail closed (403).
 * - Unsubscribed (`status === 'None'`) or cross-pathway (`Active` + `ENTITLEMENT_LACKING`)
 *   learners are evaluated against the server-enforced 10-question free-trial allowance.
 * - `submit` permits trial users to submit their own attempt even after answering their 10th question.
 * - `session` permits trial users with remaining allowance or existing in-attempt responses/progression.
 * - `tutor_action` requires remaining allowance (or an already-answered questionId in trial).
 */
export async function checkAttemptEntitlementOrTrial(options: {
  learner: AttemptLearnerIdentity;
  attempt: StoredAttempt;
  mode: SubscriptionMode;
  scope: AttemptEntitlementScope;
  questionId?: string;
  siteMeta?: OptionalSiteMetadata | Record<string, string>;
}): Promise<AttemptEntitlementDecision> {
  const { learner, attempt, mode, scope, questionId, siteMeta } = options;

  if (learner.emailVerified === false) {
    return {
      allowed: false,
      status: 403,
      errorCode: 'UNVERIFIED_EMAIL',
      message: 'Email verification is required before accessing learning modes.',
    };
  }

  const entitlement = await verifyLearnerEntitlement({
    session: learner.session,
    mode,
    pathway: attempt.pathway,
    siteMeta,
    isSuperadmin: learner.role === 'Superadmin',
    isEmailVerified: Boolean(learner.emailVerified),
  });

  if (entitlement.allowed) {
    return {
      allowed: true,
      isSubscribed: true,
      entitlement,
    };
  }

  const isCrossPathwayMismatch =
    entitlement.status === 'Active' && entitlement.errorCode === 'ENTITLEMENT_LACKING';

  // Non-trial states (Expired, Cancelled, Pending, Error, Unverified, Unauthorized) fail closed
  if (entitlement.status !== 'None' && !isCrossPathwayMismatch) {
    return {
      allowed: false,
      status: 403,
      errorCode: entitlement.errorCode || 'ENTITLEMENT_LACKING',
      message: entitlement.reason || 'Active subscription required to access this resource.',
    };
  }

  const trial = getLearnerTrialStatus(learner.userId, attempt.examId);

  if (scope === 'submit') {
    return {
      allowed: true,
      isSubscribed: false,
      entitlement,
      trial,
    };
  }

  if (scope === 'session') {
    const hasAttemptActivity =
      Object.keys(attempt.savedResponses || {}).length > 0 ||
      Object.keys(attempt.tutorProgression || {}).length > 0 ||
      attempt.status === 'Submitted' ||
      attempt.status === 'Graded';

    if (trial.isAllowed || hasAttemptActivity) {
      return {
        allowed: true,
        isSubscribed: false,
        entitlement,
        trial,
      };
    }

    return {
      allowed: false,
      status: 403,
      errorCode: 'TRIAL_EXHAUSTED',
      message:
        'You have used your 10 free trial questions. An active subscription is required to continue.',
      freeTrialExhausted: true,
      pathway: attempt.pathway,
      examId: attempt.examId,
      remaining: 0,
      totalAnswered: trial.totalAnswered,
    };
  }

  // scope === 'tutor_action'
  if (questionId) {
    if (Array.isArray(attempt.questions) && attempt.questions.length > 0) {
      const qIndex = attempt.questions.findIndex((item) => item.id === questionId);
      if (qIndex >= 10) {
        return {
          allowed: false,
          status: 403,
          errorCode: 'TRIAL_EXHAUSTED',
          message:
            'You have completed your 10 free questions for this exam. Subscribe to unlock question 11 onward.',
          freeTrialExhausted: true,
          pathway: attempt.pathway,
          examId: attempt.examId,
          remaining: 0,
          totalAnswered: 10,
        };
      }
    }

    const canAnswer = canLearnerAnswerQuestion(learner.userId, questionId, attempt.examId);
    if (canAnswer.allowed) {
      return {
        allowed: true,
        isSubscribed: false,
        entitlement,
        trial,
      };
    }
    return {
      allowed: false,
      status: 403,
      errorCode: 'TRIAL_EXHAUSTED',
      message:
        'You have used your 10 free trial questions. An active subscription is required to continue.',
      freeTrialExhausted: true,
      pathway: attempt.pathway,
      examId: attempt.examId,
      remaining: 0,
      totalAnswered: canAnswer.totalAnswered,
    };
  }

  if (trial.isAllowed) {
    return {
      allowed: true,
      isSubscribed: false,
      entitlement,
      trial,
    };
  }

  return {
    allowed: false,
    status: 403,
    errorCode: 'TRIAL_EXHAUSTED',
    message:
      'You have used your 10 free trial questions. An active subscription is required to continue.',
    freeTrialExhausted: true,
    pathway: attempt.pathway,
    examId: attempt.examId,
    remaining: 0,
    totalAnswered: trial.totalAnswered,
  };
}
