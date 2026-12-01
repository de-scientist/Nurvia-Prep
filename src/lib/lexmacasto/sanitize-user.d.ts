import type { AuthUserDto } from '@/lib/api-types';
import type { LexmaCastoAuthUserRaw } from './contracts';

export function sanitizeAvatarUrl(rawUrl: unknown): string | undefined;
export function extractRawUserFromPayload(payload: unknown): LexmaCastoAuthUserRaw | null;
export function resolveEmailVerificationStatus(
  rawUser: LexmaCastoAuthUserRaw | Record<string, unknown> | undefined | null,
  normalizedEmail?: string
): boolean | undefined;
export function sanitizeAuthUser(
  rawUser: LexmaCastoAuthUserRaw | undefined | null
): AuthUserDto | null;
