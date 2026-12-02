/**
 * QuizNurse — Canonical Examination Mode Query Normalization & Resolution (Pure ESM)
 *
 * Ensures URL query parameters (?mode=Exam, ?mode=exam, ?mode=Tutor, ?mode=tutor,
 * ?mode=Review, ?mode=review, ?mode=Preview) are parsed case-insensitively and
 * deterministically without silently overriding an explicitly requested mode.
 */

/**
 * @param {string | null | undefined} rawMode
 * @returns {'Exam' | 'Tutor' | 'Review' | 'Preview' | null}
 */
export function normalizeExamModeParam(rawMode) {
  if (typeof rawMode !== 'string') return null;
  const token = rawMode.trim().toLowerCase();
  if (!token) return null;
  if (token === 'exam' || token === 'assessment') return 'Exam';
  if (token === 'tutor') return 'Tutor';
  if (token === 'review') return 'Review';
  if (token === 'preview') return 'Preview';
  return null;
}

/**
 * @param {{
 *   preferredMode?: string | null;
 *   persistedModeToken?: string | null;
 *   inferredDelivery?: string | null;
 *   modePermissions?: { canExam?: boolean; canTutor?: boolean } | null;
 *   isBackendCompleted?: boolean;
 * }} [options]
 * @returns {'Exam' | 'Tutor'}
 */
export function resolveInitialDeliveryMode({
  preferredMode = null,
  persistedModeToken = '',
  inferredDelivery = 'Exam',
  modePermissions = null,
  isBackendCompleted = false,
} = {}) {
  const normalizedPreferred = normalizeExamModeParam(preferredMode);
  const canUseTutor = Boolean(modePermissions ? modePermissions.canTutor : true) || Boolean(isBackendCompleted);
  const canUseExam = modePermissions ? modePermissions.canExam !== false : true;

  // Explicit URL/caller mode request takes precedence when permitted by exam policy
  if (normalizedPreferred === 'Exam') {
    if (canUseExam) return 'Exam';
    return canUseTutor ? 'Tutor' : 'Exam';
  }
  if (normalizedPreferred === 'Tutor') {
    if (canUseTutor) return 'Tutor';
    return 'Exam';
  }

  // Fallback when no explicit Exam/Tutor mode was requested
  const normalizedPersisted = String(persistedModeToken || '').trim().toLowerCase();
  if (normalizedPersisted === 'exam' && canUseExam) {
    return 'Exam';
  }
  if ((normalizedPersisted === 'tutor' || inferredDelivery === 'Tutor') && canUseTutor) {
    return 'Tutor';
  }
  return 'Exam';
}
