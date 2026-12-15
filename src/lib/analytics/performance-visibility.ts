import type { ExamAttemptSummaryDto } from '@/lib/api-types';
import { normalizeTrackLabel } from './performance-analytics';

export type PerformancePathway = 'RN' | 'PN_LPN';

export function resolveAttemptPathway(
  attempt: Pick<ExamAttemptSummaryDto, 'pathway' | 'examTitle'>
): PerformancePathway | null {
  const raw = String(attempt.pathway || '').trim().toUpperCase();
  if (raw === 'RN' || raw === 'RN_EXIT') return 'RN';
  if (raw === 'PN_LPN' || raw === 'PN_EXIT' || raw === 'LPN' || raw === 'PN') return 'PN_LPN';

  const normalized = normalizeTrackLabel(attempt.pathway, attempt.examTitle);
  if (normalized === 'RN Track' || normalized === 'RN Exit') return 'RN';
  if (normalized === 'PN / LPN Track' || normalized === 'PN / LPN Exit') return 'PN_LPN';
  return null;
}

/**
 * Filters a learner's personal examination attempts according to authoritative
 * backend entitlements without deleting or mutating historical records:
 * - Unsubscribed (entitledPathways empty): all personal attempts across all pathways are visible.
 * - Single active pathway (RN or PN_LPN): only attempts belonging to that pathway are visible.
 * - Multiple legitimate backend entitlements: attempts belonging to any entitled pathway are visible.
 */
export function filterAttemptsByEntitlements(
  attempts: ExamAttemptSummaryDto[],
  entitledPathways: PerformancePathway[]
): ExamAttemptSummaryDto[] {
  if (!Array.isArray(attempts)) return [];
  if (!Array.isArray(entitledPathways) || entitledPathways.length === 0) {
    return attempts;
  }

  const allowedSet = new Set<PerformancePathway>(entitledPathways);
  return attempts.filter((attempt) => {
    const pathway = resolveAttemptPathway(attempt);
    return pathway !== null && allowedSet.has(pathway);
  });
}

/**
 * Extracts normalized entitled pathways from backend subscription status payload.
 */
export function extractEntitledPathwaysFromStatus(statusData: {
  entitlements?: { pathways?: string[] };
  activeSubscriptions?: Array<{ programCode?: string; pathways?: string[] }>;
  subscribedPathway?: string | null;
}): PerformancePathway[] {
  const set = new Set<PerformancePathway>();

  for (const p of statusData.entitlements?.pathways ?? []) {
    const upper = String(p || '').trim().toUpperCase();
    if (upper === 'RN' || upper === 'RN_EXIT') set.add('RN');
    if (upper === 'PN_LPN' || upper === 'PN_EXIT' || upper === 'LPN' || upper === 'PN') {
      set.add('PN_LPN');
    }
  }

  for (const sub of statusData.activeSubscriptions ?? []) {
    const code = String(sub.programCode || '').trim().toUpperCase();
    if (code === 'RN') set.add('RN');
    if (code === 'PN_LPN') set.add('PN_LPN');
    if (code === 'ALL') {
      set.add('RN');
      set.add('PN_LPN');
    }
    for (const p of sub.pathways ?? []) {
      const upper = String(p || '').trim().toUpperCase();
      if (upper === 'RN' || upper === 'RN_EXIT') set.add('RN');
      if (upper === 'PN_LPN' || upper === 'PN_EXIT' || upper === 'LPN' || upper === 'PN') {
        set.add('PN_LPN');
      }
    }
  }

  if (set.size === 0 && statusData.subscribedPathway) {
    const upper = statusData.subscribedPathway.trim().toUpperCase();
    if (upper === 'RN' || upper === 'RN_EXIT') set.add('RN');
    if (upper === 'PN_LPN' || upper === 'PN_EXIT' || upper === 'LPN' || upper === 'PN') {
      set.add('PN_LPN');
    }
  }

  return Array.from(set);
}
