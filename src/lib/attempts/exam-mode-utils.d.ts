import type { ExamModePermissionsDto } from '../api-types';

export type NormalizedExamModeParam = 'Exam' | 'Tutor' | 'Review' | 'Preview' | null;

export function normalizeExamModeParam(rawMode: string | null | undefined): NormalizedExamModeParam;

export function resolveInitialDeliveryMode(options?: {
  preferredMode?: string | null;
  persistedModeToken?: string | null;
  inferredDelivery?: string | null;
  modePermissions?: Partial<ExamModePermissionsDto> | null;
  isBackendCompleted?: boolean;
}): 'Exam' | 'Tutor';
