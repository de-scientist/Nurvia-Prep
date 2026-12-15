import type { CastoSessionCredentials, OptionalSiteMetadata } from '@/lib/lexmacasto/headers';
import { lexmaCastoRequest } from '@/lib/lexmacasto/client';
import { buildSubscriptionEndpointPath } from '@/lib/lexmacasto/contracts';
import {
  normalizeSubStatus,
  evaluatePackageRecordEntitlements,
  doesPathwaySetGrant,
  type PackageRecord,
  type UserSubRecord,
} from './subscription-entitlements';

export {
  normalizeSubStatus,
  evaluatePackageRecordEntitlements,
  doesPathwaySetGrant,
};

export type { PackageRecord, UserSubRecord };

export type SubscriptionMode = 'Exam' | 'Tutor' | 'Review';

export interface ActiveSubscriptionSummary {
  packageId?: number | string;
  packageGuidId?: string;
  subscriptionId?: number | string;
  subscriptionGuidId?: string;
  packageName: string;
  programCode: 'RN' | 'PN_LPN' | 'ALL' | 'OTHER';
  programName: string;
  amount?: number | null;
  currency?: string | null;
  validFrom?: string | null;
  expiresAt?: string | null;
  autoRenew?: boolean;
  isCancelledPendingExpiry?: boolean;
  grantsTutor: boolean;
  grantsExam: boolean;
  pathways: string[];
}

export interface SubscriptionCheckResult {
  allowed: boolean;
  status: 'Active' | 'Pending' | 'Expired' | 'Cancelled' | 'None' | 'Error';
  errorCode?:
    | 'NO_SUBSCRIPTION'
    | 'SUBSCRIPTION_PENDING'
    | 'SUBSCRIPTION_EXPIRED'
    | 'SUBSCRIPTION_CANCELLED'
    | 'ENTITLEMENT_LACKING'
    | 'SERVICE_ERROR'
    | 'UNAUTHORIZED'
    | 'UNVERIFIED';
  reason?: string;
  planName?: string;
  programName?: string;
  expiresAt?: string | null;
  entitlements?: {
    tutor: boolean;
    exam: boolean;
    pathways: string[];
  };
  activeSubscriptions?: ActiveSubscriptionSummary[];
}

/**
 * Evaluates a list of backend package records against a requested mode and pathway.
 * Pure function exported for deterministic server verification and unit testing.
 */
export function evaluatePackagesForLearner(
  itemsRaw: PackageRecord[],
  options: { mode: SubscriptionMode; pathway?: string; nowMs?: number }
): SubscriptionCheckResult {
  const nowMs = options.nowMs ?? Date.now();

  let hasPendingSub = false;
  let hasExpiredSub = false;
  let hasCancelledSub = false;

  const activeSubscriptions: ActiveSubscriptionSummary[] = [];

  for (const pkg of itemsRaw) {
    const userSubs = Array.isArray(pkg.userSubscriptions) ? pkg.userSubscriptions : [];
    const evaluated = evaluatePackageRecordEntitlements(pkg);

    for (const sub of userSubs) {
      const rawStatusLower = String(sub.subscriptionStatus || sub.status || '').trim().toLowerCase();
      const rawPaidLower = String(sub.subscriptionHasPaid || '').trim().toLowerCase();
      const status = normalizeSubStatus(sub.subscriptionStatus || sub.status, sub.subscriptionHasPaid);
      const validUntil = sub.validUntil || sub.expiresAt || sub.expiresAtUtc || null;
      const parsedExpiry = validUntil ? new Date(validUntil).getTime() : NaN;
      const isDateExpired = Number.isFinite(parsedExpiry) ? parsedExpiry < nowMs : false;
      const isRevokedOrRefunded =
        rawStatusLower === 'revoked' ||
        rawPaidLower === 'refunded' ||
        rawPaidLower === 'disputed' ||
        rawPaidLower === 'false' ||
        rawPaidLower === 'no';
      const isCancelledWithPaidTimeRemaining =
        status === 'Cancelled' &&
        !isRevokedOrRefunded &&
        Number.isFinite(parsedExpiry) &&
        !isDateExpired;

      if ((status === 'Active' && !isDateExpired) || isCancelledWithPaidTimeRemaining) {
        activeSubscriptions.push({
          packageId: pkg.id,
          packageGuidId: pkg.guidId,
          subscriptionId: sub.subscriptionId,
          subscriptionGuidId: sub.subscriptionGuidId,
          packageName: pkg.name || 'Active Plan',
          programCode: evaluated.programCode,
          programName: evaluated.programName,
          amount: typeof pkg.amount === 'number' ? pkg.amount : null,
          currency: pkg.currency || 'USD',
          validFrom: sub.validFrom || null,
          expiresAt: validUntil,
          autoRenew: !isCancelledWithPaidTimeRemaining,
          isCancelledPendingExpiry: isCancelledWithPaidTimeRemaining,
          grantsTutor: evaluated.grantsTutor,
          grantsExam: evaluated.grantsExam,
          pathways: evaluated.pathways,
        });
      } else if (status === 'Pending' && !isDateExpired) {
        hasPendingSub = true;
      } else if (isDateExpired || status === 'Expired') {
        hasExpiredSub = true;
      } else if (status === 'Cancelled') {
        hasCancelledSub = true;
      }
    }
  }

  if (activeSubscriptions.length === 0) {
    if (hasPendingSub) {
      return {
        allowed: false,
        status: 'Pending',
        errorCode: 'SUBSCRIPTION_PENDING',
        reason: 'Your subscription payment is currently pending confirmation and provisioning.',
        activeSubscriptions: [],
      };
    }
    if (hasExpiredSub) {
      return {
        allowed: false,
        status: 'Expired',
        errorCode: 'SUBSCRIPTION_EXPIRED',
        reason: 'Your subscription has expired. Please renew your subscription to continue.',
        activeSubscriptions: [],
      };
    }
    if (hasCancelledSub) {
      return {
        allowed: false,
        status: 'Cancelled',
        errorCode: 'SUBSCRIPTION_CANCELLED',
        reason: 'Your subscription has been cancelled. Please resubscribe to continue.',
        activeSubscriptions: [],
      };
    }
    return {
      allowed: false,
      status: 'None',
      errorCode: 'NO_SUBSCRIPTION',
      reason: 'An active subscription is required to access Tutor and Exam Mode.',
      activeSubscriptions: [],
    };
  }

  // Aggregate entitlements across active subscriptions, preferring one that matches both pathway & mode
  const pathwayMatchingSubs = activeSubscriptions.filter((s) =>
    doesPathwaySetGrant(s.pathways, options.pathway)
  );

  const allGrantedPathways = Array.from(new Set(activeSubscriptions.flatMap((s) => s.pathways)));
  const anyGrantsTutor = activeSubscriptions.some((s) => s.grantsTutor);
  const anyGrantsExam = activeSubscriptions.some((s) => s.grantsExam);

  if (options.pathway && options.pathway !== 'All' && pathwayMatchingSubs.length === 0) {
    const primary = activeSubscriptions[0];
    return {
      allowed: false,
      status: 'Active',
      errorCode: 'ENTITLEMENT_LACKING',
      reason: `Your active plan (${primary.packageName}) does not include access to the ${options.pathway.replace('_', ' ')} curriculum. Please select an eligible plan for this program.`,
      planName: primary.packageName,
      programName: primary.programName,
      expiresAt: primary.expiresAt,
      entitlements: {
        tutor: anyGrantsTutor,
        exam: anyGrantsExam,
        pathways: allGrantedPathways,
      },
      activeSubscriptions,
    };
  }

  const candidateSubs = pathwayMatchingSubs.length > 0 ? pathwayMatchingSubs : activeSubscriptions;
  const fullyMatchingSub = candidateSubs.find((s) => {
    if (options.mode === 'Tutor') return s.grantsTutor;
    if (options.mode === 'Exam') return s.grantsExam;
    return true;
  });

  if (!fullyMatchingSub) {
    const primary = candidateSubs[0];
    const modeLabel = options.mode === 'Tutor' ? 'Tutor Mode' : 'Timed Exam Mode';
    return {
      allowed: false,
      status: 'Active',
      errorCode: 'ENTITLEMENT_LACKING',
      reason: `Your active plan (${primary.packageName}) does not include access to ${modeLabel}. Please upgrade your subscription.`,
      planName: primary.packageName,
      programName: primary.programName,
      expiresAt: primary.expiresAt,
      entitlements: {
        tutor: candidateSubs.some((s) => s.grantsTutor),
        exam: candidateSubs.some((s) => s.grantsExam),
        pathways: allGrantedPathways,
      },
      activeSubscriptions,
    };
  }

  return {
    allowed: true,
    status: 'Active',
    planName: fullyMatchingSub.packageName,
    programName: fullyMatchingSub.programName,
    expiresAt: fullyMatchingSub.expiresAt,
    entitlements: {
      tutor: candidateSubs.some((s) => s.grantsTutor),
      exam: candidateSubs.some((s) => s.grantsExam),
      pathways: allGrantedPathways,
    },
    activeSubscriptions,
  };
}

const ENTITLEMENT_CACHE_TTL_MS = 15_000;
const entitlementCache = new Map<string, { items: PackageRecord[]; fetchedAt: number }>();
const entitlementInFlight = new Map<string, Promise<PackageRecord[] | null>>();

function buildEntitlementSessionKey(session: CastoSessionCredentials): string {
  return `${session.castoBadge}:${session.castoLine.slice(-16)}`;
}

/**
 * Verifies whether a learner has a valid active subscription and required feature entitlement.
 * Enforces fail-closed security: any unexpected error denies access.
 * Uses a short 15s per-user in-memory cache + in-flight deduplication so
 * concurrent status/start checks for the same learner do not hammer the backend.
 */
export async function verifyLearnerEntitlement(options: {
  session: CastoSessionCredentials | null;
  mode: SubscriptionMode;
  pathway?: string;
  siteMeta?: OptionalSiteMetadata | Record<string, string>;
  isSuperadmin?: boolean;
  isEmailVerified?: boolean;
}): Promise<SubscriptionCheckResult> {
  // 1. Superadmin override
  if (options.isSuperadmin) {
    return {
      allowed: true,
      status: 'Active',
      planName: 'Superadmin Entitlement',
      programName: 'All Nursing Programs',
      entitlements: {
        tutor: true,
        exam: true,
        pathways: ['RN', 'PN_LPN', 'RN_Exit', 'PN_Exit', 'All'],
      },
      activeSubscriptions: [],
    };
  }

  // 2. Authentication requirement
  if (!options.session) {
    return {
      allowed: false,
      status: 'None',
      errorCode: 'UNAUTHORIZED',
      reason: 'Authentication is required to access this feature.',
    };
  }

  // 3. Email verification requirement
  if (options.isEmailVerified === false) {
    return {
      allowed: false,
      status: 'None',
      errorCode: 'UNVERIFIED',
      reason: 'Email verification is required before accessing learning modes.',
    };
  }

  // 4. Query authoritative subscription packages from backend (with per-user 15s cache)
  try {
    const cacheKey = buildEntitlementSessionKey(options.session);
    const cached = entitlementCache.get(cacheKey);
    if (cached && Date.now() - cached.fetchedAt < ENTITLEMENT_CACHE_TTL_MS) {
      return evaluatePackagesForLearner(cached.items, {
        mode: options.mode,
        pathway: options.pathway,
      });
    }

    let pending = entitlementInFlight.get(cacheKey);
    if (!pending) {
      pending = (async () => {
        const targetPath = buildSubscriptionEndpointPath('packages', 'discrete', {
          dynamicPage: 1,
          dynamicPerPage: 100,
        });
        const result = await lexmaCastoRequest<Record<string, unknown>>(targetPath, {
          method: 'GET',
          session: options.session!,
          siteMeta: options.siteMeta,
        });
        if (!result.ok) {
          return null;
        }
        const payload = (result.data?.data ?? result.data) as Record<string, unknown> | undefined;
        const itemsRaw = Array.isArray(payload?.items)
          ? (payload.items as PackageRecord[])
          : Array.isArray(result.data)
            ? (result.data as PackageRecord[])
            : [];
        entitlementCache.set(cacheKey, { items: itemsRaw, fetchedAt: Date.now() });
        return itemsRaw;
      })().finally(() => {
        entitlementInFlight.delete(cacheKey);
      });
      entitlementInFlight.set(cacheKey, pending);
    }

    const itemsRaw = await pending;
    if (!itemsRaw) {
      return {
        allowed: false,
        status: 'Error',
        errorCode: 'SERVICE_ERROR',
        reason: 'Unable to verify subscription status with authorization service.',
      };
    }

    return evaluatePackagesForLearner(itemsRaw, {
      mode: options.mode,
      pathway: options.pathway,
    });
  } catch {
    return {
      allowed: false,
      status: 'Error',
      errorCode: 'SERVICE_ERROR',
      reason: 'Failed to complete subscription check. Service unavailable.',
    };
  }
}
