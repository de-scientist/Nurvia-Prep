import type { ExamAttemptSummaryDto } from '@/lib/api-types';

/**
 * Returns true when an attempt is genuinely incomplete and resumable
 * according to the authoritative backend status contract.
 */
export function isIncompleteAttempt(attempt: ExamAttemptSummaryDto): boolean {
  return attempt.status === 'InProgress' || attempt.status === 'Created';
}

function getAttemptActivityMs(attempt: ExamAttemptSummaryDto): number {
  const raw = attempt.lastActivityAtUtc ?? attempt.startedAtUtc;
  if (!raw) return 0;
  const ms = new Date(raw).getTime();
  return Number.isFinite(ms) ? ms : 0;
}

/**
 * Selects the single most recent incomplete, resumable attempt from an
 * authoritative attempt history list, deduplicated by attemptId.
 */
export function selectLatestIncompleteAttempt(
  attempts: ExamAttemptSummaryDto[]
): ExamAttemptSummaryDto | null {
  if (!Array.isArray(attempts) || attempts.length === 0) {
    return null;
  }

  const seen = new Set<string>();
  let latest: ExamAttemptSummaryDto | null = null;
  let latestMs = -1;

  for (const attempt of attempts) {
    if (!attempt?.attemptId || !isIncompleteAttempt(attempt)) {
      continue;
    }
    if (seen.has(attempt.attemptId)) {
      continue;
    }
    seen.add(attempt.attemptId);

    const ms = getAttemptActivityMs(attempt);
    if (
      !latest ||
      ms > latestMs ||
      (ms === latestMs && (attempt.attemptNumber ?? 0) > (latest.attemptNumber ?? 0))
    ) {
      latest = attempt;
      latestMs = ms;
    }
  }

  return latest;
}
