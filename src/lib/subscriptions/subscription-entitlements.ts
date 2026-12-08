// Browser-safe subscription entitlement types and pure evaluators.
// Backend requests and learner-specific verification remain in entitlement-service.ts.

export interface UserSubRecord {
  subscriptionId?: number | string;
  subscriptionGuidId?: string;
  subscriptionStatus?: string;
  subscriptionHasPaid?: string;
  validFrom?: string;
  validUntil?: string | null;
  expiresAt?: string | null;
  expiresAtUtc?: string | null;
  status?: string;
}

export interface PackageRecord {
  id?: number | string;
  guidId?: string;
  name?: string;
  description?: string | null;
  amount?: number | null;
  currency?: string | null;
  target?: string;
  type?: string;
  plan?: string | null;
  parentName?: string | null;
  terminalClusterId?: string | number | null;
  terminalClusterName?: string | null;
  terminalClusterSegmentName?: string | null;
  terminalClusterTableName?: string | null;
  terminalClusterGuidId?: string | null;
  userSubscriptions?: UserSubRecord[];
  subscriptionItems?: Array<{
    name?: string;
    target?: string;
    type?: string;
    code?: string;
    parentName?: string;
    terminalClusterName?: string;
    terminalClusterSegmentName?: string;
  }>;
}

function isWebsiteTargetToken(val?: string | null): boolean {
  return Boolean(val && /^WEBSITE_\d+$/i.test(val.trim()));
}

/**
 * Normalizes subscription status strings from backend
 */
export function normalizeSubStatus(
  statusRaw?: string | null,
  hasPaidRaw?: string | null
): 'Active' | 'Pending' | 'Expired' | 'Cancelled' | 'Inactive' {
  if (!statusRaw) return 'Inactive';
  const s = statusRaw.trim().toLowerCase();
  const paid = (hasPaidRaw || '').trim().toLowerCase();
  if (s === 'pending' || s === 'processing' || s === 'incomplete' || (s === 'active' && paid === 'pending')) {
    return 'Pending';
  }
  if (s === 'active' || s === 'current' || s === 'paid') return 'Active';
  if (s === 'expired' || s === 'past_due' || s === 'terminated') return 'Expired';
  if (s === 'cancelled' || s === 'canceled' || s === 'revoked') return 'Cancelled';
  return 'Inactive';
}

/**
 * Evaluates program/pathway and mode entitlements for a single backend package record.
 * Never assumes an RN package grants LPN access or vice versa unless explicitly universal.
 */
export function evaluatePackageRecordEntitlements(pkg: PackageRecord): {
  programCode: 'RN' | 'PN_LPN' | 'ALL' | 'OTHER';
  programName: string;
  grantsTutor: boolean;
  grantsExam: boolean;
  pathways: string[];
} {
  const rawTarget = isWebsiteTargetToken(pkg.target) ? '' : (pkg.target || '').trim();
  const clusterId = String(pkg.terminalClusterId ?? '').trim();
  const clusterSeg = (pkg.terminalClusterSegmentName || pkg.parentName || '').trim().toUpperCase();
  const clusterName = (pkg.terminalClusterName || '').trim();
  const pkgName = (pkg.name || '').trim();
  const pkgPlan = (pkg.plan || '').trim();
  const pkgType = (pkg.type || '').trim();

  const itemTokens = (pkg.subscriptionItems || [])
    .flatMap((it) => [
      it.name,
      isWebsiteTargetToken(it.target) ? '' : it.target,
      it.type,
      it.code,
      it.parentName,
      it.terminalClusterName,
      it.terminalClusterSegmentName,
    ])
    .filter(Boolean)
    .join(' ');

  const combinedLower = [rawTarget, clusterSeg, clusterName, pkgName, pkgPlan, pkgType, itemTokens]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  // Feature mode resolution
  const hasExplicitTutorOnly =
    /\btutor[\s-]*only\b/.test(combinedLower) ||
    (combinedLower.includes('tutor') && !combinedLower.includes('exam') && /\bmode\b/.test(combinedLower));
  const hasExplicitExamOnly =
    /\bexam[\s-]*only\b/.test(combinedLower) ||
    /\bbasic[\s-]*exam\b/.test(combinedLower) ||
    (combinedLower.includes('exam') && !combinedLower.includes('tutor') && /\bonly\b/.test(combinedLower));

  let grantsTutor = true;
  let grantsExam = true;
  if (hasExplicitTutorOnly && !hasExplicitExamOnly) {
    grantsTutor = true;
    grantsExam = false;
  } else if (hasExplicitExamOnly && !hasExplicitTutorOnly) {
    grantsExam = true;
    grantsTutor = false;
  }

  // Pathway / curriculum resolution
  const pathways = new Set<string>();

  // Administrative or test packages exclusion
  const isAdminOrTest = /\b(admin|internal|test[\s_-]*package|sandbox|developer|dev[\s_-]*plan)\b/i.test(
    combinedLower
  );
  if (isAdminOrTest) {
    return {
      programCode: 'OTHER',
      programName: clusterName || pkgName || 'Administrative Package',
      grantsTutor,
      grantsExam,
      pathways: [],
    };
  }

  // Exit-only packages exclusion (must not be displayed as standard RN or LPN packages)
  const isExitOnly =
    /\b(exit[\s_-]*only|exit[\s_-]*exam[\s_-]*only)\b/i.test(combinedLower) ||
    ((clusterSeg.includes('EXIT') || rawTarget.toUpperCase().includes('EXIT')) &&
      !clusterSeg.includes('RN_NURSING') &&
      !clusterSeg.includes('LPN_NURSING') &&
      !clusterSeg.includes('NCLEX'));

  if (isExitOnly) {
    const isRnExit = combinedLower.includes('rn');
    const isPnExit = combinedLower.includes('pn') || combinedLower.includes('lpn');
    if (isRnExit) pathways.add('RN_Exit');
    if (isPnExit) pathways.add('PN_Exit');
    return {
      programCode: 'OTHER',
      programName: isRnExit ? 'RN Exit Exam Only' : isPnExit ? 'LPN Exit Exam Only' : 'Exit Exam Only',
      grantsTutor,
      grantsExam,
      pathways: Array.from(pathways),
    };
  }

  const isExplicitUniversal =
    rawTarget.toLowerCase() === 'all' ||
    /\b(all[\s-]*programs|all[\s-]*tracks|universal|complete[\s-]*bundle|rn\s*(?:&|and|\+)\s*(?:lpn|pn))\b/i.test(
      combinedLower
    );

  const matchesLpn =
    clusterId === '6' ||
    clusterSeg.includes('LPN') ||
    clusterSeg.includes('PN') ||
    /\b(lpn|pn_lpn|pn[\s_-]*nursing|practical[\s_-]*nurs|nclex[\s_-]*pn)\b/i.test(combinedLower);

  // Match RN without matching "LPN" substring (not preceded by l/p)
  const matchesRn =
    clusterId === '9' ||
    clusterSeg === 'RN' ||
    clusterSeg === 'RN_NURSING' ||
    clusterSeg === 'NCLEX_RN' ||
    /\b(rn|rn_nursing|rn[\s_-]*nursing|registered[\s_-]*nurs|nclex[\s_-]*rn)\b/i.test(combinedLower);

  const matchesOtherSpecificTrack = /\b(ati[\s_-]*teas|teas|hesi[\s_-]*a2|pre[\s_-]*nursing|certification)\b/i.test(
    combinedLower
  );

  if (isExplicitUniversal || (matchesRn && matchesLpn)) {
    pathways.add('RN');
    pathways.add('PN_LPN');
    pathways.add('RN_Exit');
    pathways.add('PN_Exit');
    pathways.add('All');
    return {
      programCode: 'ALL',
      programName: clusterName || 'All Nursing Programs',
      grantsTutor,
      grantsExam,
      pathways: Array.from(pathways),
    };
  }

  if (matchesLpn && !matchesRn) {
    pathways.add('PN_LPN');
    pathways.add('PN_Exit');
    return {
      programCode: 'PN_LPN',
      programName: 'LPN Nursing Exams',
      grantsTutor,
      grantsExam,
      pathways: Array.from(pathways),
    };
  }

  if (matchesRn && !matchesLpn) {
    pathways.add('RN');
    pathways.add('RN_Exit');
    return {
      programCode: 'RN',
      programName: 'RN Nursing Exams',
      grantsTutor,
      grantsExam,
      pathways: Array.from(pathways),
    };
  }

  if (matchesOtherSpecificTrack) {
    if (combinedLower.includes('teas')) pathways.add('ATI_TEAS');
    if (combinedLower.includes('hesi')) pathways.add('HESI_A2');
    if (clusterSeg) pathways.add(clusterSeg);
    return {
      programCode: 'OTHER',
      programName: clusterName || pkgName || 'Specialized Program',
      grantsTutor,
      grantsExam,
      pathways: Array.from(pathways),
    };
  }

  // Unclassified packages whose program mapping cannot be established are marked as OTHER (Section 4.2)
  return {
    programCode: 'OTHER',
    programName: clusterName || pkgName || 'Unclassified Program',
    grantsTutor,
    grantsExam,
    pathways: [],
  };
}

export function doesPathwaySetGrant(grantedPathways: Iterable<string>, requestedPathway?: string): boolean {
  if (!requestedPathway || requestedPathway === 'All') return true;
  const set = new Set(grantedPathways);
  if (set.has('All')) return true;
  const norm = requestedPathway.trim().toUpperCase();
  if (set.has(norm)) return true;
  if ((norm === 'RN' || norm === 'RN_EXIT' || norm === 'RN_NURSING') && set.has('RN')) return true;
  if ((norm === 'PN_LPN' || norm === 'PN_EXIT' || norm === 'LPN' || norm === 'PN' || norm === 'LPN_NURSING') && set.has('PN_LPN')) {
    return true;
  }
  return false;
}

