export interface FilterRecoveryInput {
  isLoading: boolean;
  hasError: boolean;
  isBlockedByAuthOrVerification: boolean;
  hasActiveFilters: boolean;
  filteredCount: number;
  unfilteredEligibleCount: number | null;
  unfilteredCheckFailed: boolean;
  currentFilterSignature: string;
  dismissedFilterSignature: string | null;
}

export const FILTER_RECOVERY_MESSAGE =
  "Kindly reset all filters to access all exams/subjects";
export const FILTER_RECOVERY_CTA = "RESET";

/**
 * Determines whether the filter-induced empty-results recovery popup should be shown.
 * Strictly distinguishes filter-induced emptiness from loading, network errors,
 * genuine empty catalogs, and auth/verification/entitlement gates.
 */
export function shouldShowFilterRecoveryPopup(input: FilterRecoveryInput): boolean {
  if (input.isLoading) return false;
  if (input.hasError) return false;
  if (input.isBlockedByAuthOrVerification) return false;
  if (!input.hasActiveFilters) return false;
  if (input.filteredCount > 0) return false;
  if (input.unfilteredCheckFailed) return false;
  if (input.unfilteredEligibleCount === null || input.unfilteredEligibleCount <= 0) {
    return false;
  }
  if (
    input.dismissedFilterSignature !== null &&
    input.dismissedFilterSignature === input.currentFilterSignature
  ) {
    return false;
  }
  return true;
}

/**
 * Preserves the learner's fundamental RN/LPN pathway selection during a filter reset
 * so resetting filters never switches the learner into a different nursing program.
 */
export function resolvePathwayAfterFilterReset(currentPathway: string): string {
  if (
    currentPathway === "RN" ||
    currentPathway === "PN_LPN" ||
    currentPathway === "RN_Exit" ||
    currentPathway === "PN_Exit"
  ) {
    return currentPathway;
  }
  return "All";
}
