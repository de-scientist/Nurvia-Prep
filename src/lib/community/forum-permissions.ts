import type { NextRequest } from 'next/server';
import { resolveAttemptLearner } from '@/lib/attempts/auth-helper';

type AttemptLearner = NonNullable<Awaited<ReturnType<typeof resolveAttemptLearner>>>;
import { extractSiteMetadataFromRequestHeaders } from '@/lib/lexmacasto/client';
import { getServerCastoSession } from '@/lib/lexmacasto/session';
import { verifyLearnerEntitlement } from '@/lib/subscriptions/entitlement-service';
import { COMMUNITY_CATEGORY_GROUPS } from './community-store';

export type ForumPathway = 'RN' | 'PN_LPN' | 'GENERAL';

export interface ForumPermissions {
  authenticated: boolean;
  emailVerified: boolean;
  isSuperadmin: boolean;
  entitledPathways: Array<'RN' | 'PN_LPN'>;
  canReadRN: boolean;
  canReadLPN: boolean;
  canParticipateRN: boolean;
  canParticipateLPN: boolean;
  activePathway: 'RN' | 'PN_LPN' | null;
  status: 'Active' | 'Pending' | 'Expired' | 'Cancelled' | 'None' | 'Error';
  expiresAt: string | null;
  learner: AttemptLearner | null;
}

/**
 * Resolves whether a channel/category/cohort belongs to RN, LPN, or general nursing.
 */
export function resolveForumPathway(params: {
  channelId?: string | null;
  cohortLabel?: string | null;
  pathway?: string | null;
}): ForumPathway {
  const explicit = (params.pathway || '').trim().toUpperCase();
  if (explicit === 'RN' || explicit === 'RN_EXIT') return 'RN';
  if (explicit === 'PN_LPN' || explicit === 'PN_EXIT' || explicit === 'LPN' || explicit === 'PN') {
    return 'PN_LPN';
  }

  const channel = (params.channelId || '').trim().toLowerCase();
  if (channel) {
    for (const grp of COMMUNITY_CATEGORY_GROUPS) {
      const cat = grp.categories.find(
        (c) => c.slug.toLowerCase() === channel || c.id.toLowerCase() === channel
      );
      if (cat) {
        if (cat.examTrack === 'RN' || grp.slug === 'nclex-rn') return 'RN';
        if (cat.examTrack === 'PN_LPN' || grp.slug === 'nclex-pn-lpn-lvn') return 'PN_LPN';
      }
    }
    if (channel.includes('lpn') || channel.includes('pn-') || channel.startsWith('pn')) {
      return 'PN_LPN';
    }
    if (channel.includes('-rn') || channel.startsWith('rn')) {
      return 'RN';
    }
  }

  const cohort = (params.cohortLabel || '').trim().toLowerCase();
  if (cohort.includes('lpn') || cohort.includes('pn ') || cohort.includes('nclex-pn')) {
    return 'PN_LPN';
  }
  if (cohort.includes('nclex-rn') || /\brn\b/.test(cohort)) {
    return 'RN';
  }

  return 'GENERAL';
}

/**
 * Pure evaluator for unit tests and server-side route guards.
 */
export function checkForumParticipationPermission(
  permissions: Pick<
    ForumPermissions,
    'authenticated' | 'emailVerified' | 'isSuperadmin' | 'entitledPathways'
  >,
  targetPathway: ForumPathway
): {
  allowed: boolean;
  status: 200 | 401 | 403;
  errorCode?: 'UNAUTHORIZED' | 'UNVERIFIED_EMAIL' | 'SUBSCRIPTION_REQUIRED' | 'PATHWAY_ENTITLEMENT_REQUIRED';
  message: string;
} {
  if (!permissions.authenticated) {
    return {
      allowed: false,
      status: 401,
      errorCode: 'UNAUTHORIZED',
      message: 'Please sign in with an active RN or LPN subscription to participate in the community.',
    };
  }

  if (!permissions.emailVerified) {
    return {
      allowed: false,
      status: 403,
      errorCode: 'UNVERIFIED_EMAIL',
      message: 'Please verify your email address before participating in the community.',
    };
  }

  if (permissions.isSuperadmin) {
    return { allowed: true, status: 200, message: 'Permitted.' };
  }

  if (permissions.entitledPathways.length === 0) {
    return {
      allowed: false,
      status: 403,
      errorCode: 'SUBSCRIPTION_REQUIRED',
      message: 'An active RN or LPN pathway subscription is required to post, reply, or vote in the community.',
    };
  }

  if (targetPathway === 'RN' && !permissions.entitledPathways.includes('RN')) {
    return {
      allowed: false,
      status: 403,
      errorCode: 'PATHWAY_ENTITLEMENT_REQUIRED',
      message: 'Your active subscription covers the LPN pathway. An active RN subscription is required to participate in the RN community.',
    };
  }

  if (targetPathway === 'PN_LPN' && !permissions.entitledPathways.includes('PN_LPN')) {
    return {
      allowed: false,
      status: 403,
      errorCode: 'PATHWAY_ENTITLEMENT_REQUIRED',
      message: 'Your active subscription covers the RN pathway. An active LPN subscription is required to participate in the LPN community.',
    };
  }

  return { allowed: true, status: 200, message: 'Permitted.' };
}

/**
 * Resolves authoritative Forum permissions from the authenticated learner's backend subscription.
 */
export async function resolveServerForumPermissions(
  request: NextRequest
): Promise<ForumPermissions> {
  const session = await getServerCastoSession();
  const learner = await resolveAttemptLearner(request);

  if (!session || !learner) {
    return {
      authenticated: false,
      emailVerified: false,
      isSuperadmin: false,
      entitledPathways: [],
      canReadRN: true,
      canReadLPN: true,
      canParticipateRN: false,
      canParticipateLPN: false,
      activePathway: null,
      status: 'None',
      expiresAt: null,
      learner: null,
    };
  }

  const isSuperadmin = learner.role === 'Superadmin';
  const emailVerified = learner.emailVerified !== false;
  const siteMeta = extractSiteMetadataFromRequestHeaders(
    request.headers,
    request.nextUrl.pathname || '/api/community'
  );

  const check = await verifyLearnerEntitlement({
    session,
    mode: 'Exam',
    siteMeta,
    isSuperadmin,
    isEmailVerified: emailVerified,
  });

  const entitledSet = new Set<'RN' | 'PN_LPN'>();
  if (isSuperadmin) {
    entitledSet.add('RN');
    entitledSet.add('PN_LPN');
  } else {
    const rawPathways = check.entitlements?.pathways ?? [];
    for (const p of rawPathways) {
      if (p === 'RN' || p === 'RN_Exit') entitledSet.add('RN');
      if (p === 'PN_LPN' || p === 'PN_Exit') entitledSet.add('PN_LPN');
    }
    for (const sub of check.activeSubscriptions ?? []) {
      if (sub.programCode === 'RN') entitledSet.add('RN');
      if (sub.programCode === 'PN_LPN') entitledSet.add('PN_LPN');
      if (sub.programCode === 'ALL') {
        entitledSet.add('RN');
        entitledSet.add('PN_LPN');
      }
    }
  }

  const entitledPathways = Array.from(entitledSet);
  const canParticipateRN = emailVerified && entitledSet.has('RN');
  const canParticipateLPN = emailVerified && entitledSet.has('PN_LPN');
  const activePathway =
    entitledPathways.length === 1 ? entitledPathways[0] : entitledPathways[0] ?? null;

  return {
    authenticated: true,
    emailVerified,
    isSuperadmin,
    entitledPathways,
    canReadRN: true,
    canReadLPN: true,
    canParticipateRN,
    canParticipateLPN,
    activePathway,
    status: check.status,
    expiresAt: check.expiresAt ?? null,
    learner,
  };
}
