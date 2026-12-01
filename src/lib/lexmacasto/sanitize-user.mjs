/**
 * Pure Native ESM User Sanitizer for LexmaCasto/Strata Auth Responses.
 * Preserves `guidId`, `userName`, object-shaped `roles: [{ name, rank }]`,
 * `emailConfirmed`, and `emails[].isVerified` while stripping raw credentials.
 */

export function sanitizeAvatarUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return undefined;
  const trimmed = rawUrl.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // Reject unsafe or malformed schemes
  }
  return undefined;
}

/**
 * Unwraps authoritative LexmaCasto/Strata user envelopes consistently across
 * `/api/auth/me`, `/api/auth/session`, `/api/auth/login`, and server helpers.
 * Supports `{ user }`, `{ data: { user } }`, `{ data: { items: [user] } }`,
 * `{ items: [user] }`, `{ data: user }`, and bare user objects.
 */
export function extractRawUserFromPayload(payload) {
  if (!payload || typeof payload !== 'object') return null;

  if (payload.user && typeof payload.user === 'object' && !Array.isArray(payload.user)) {
    return payload.user;
  }

  const dataNode =
    payload.data && typeof payload.data === 'object' && !Array.isArray(payload.data)
      ? payload.data
      : null;

  if (dataNode) {
    if (dataNode.user && typeof dataNode.user === 'object' && !Array.isArray(dataNode.user)) {
      return dataNode.user;
    }
    if (Array.isArray(dataNode.items) && dataNode.items[0] && typeof dataNode.items[0] === 'object') {
      return dataNode.items[0];
    }
    return dataNode;
  }

  if (Array.isArray(payload.items) && payload.items[0] && typeof payload.items[0] === 'object') {
    return payload.items[0];
  }

  return payload;
}

function resolvePrimaryRole(rawUser) {
  const directRole = rawUser.role ?? rawUser.Role;
  if (typeof directRole === 'string' && directRole.trim()) {
    return directRole.trim();
  }
  const rawRoles = Array.isArray(rawUser.roles)
    ? rawUser.roles
    : Array.isArray(rawUser.Roles)
      ? rawUser.Roles
      : null;
  if (rawRoles && rawRoles.length > 0) {
    const normalized = rawRoles
      .map((entry) => {
        if (typeof entry === 'string') {
          return { name: entry.trim(), rank: Number.MAX_SAFE_INTEGER };
        }
        if (entry && typeof entry === 'object') {
          const roleName = String(
            entry.name ?? entry.Name ?? entry.roleName ?? entry.RoleName ?? ''
          ).trim();
          const rankVal = entry.rank ?? entry.Rank;
          const rank =
            typeof rankVal === 'number' && Number.isFinite(rankVal)
              ? rankVal
              : Number.MAX_SAFE_INTEGER;
          return { name: roleName, rank };
        }
        return { name: '', rank: Number.MAX_SAFE_INTEGER };
      })
      .filter((r) => Boolean(r.name))
      .sort((a, b) => a.rank - b.rank);

    if (normalized.length > 0) {
      return normalized[0].name;
    }
  }
  return 'Learner';
}

function readOptionalBoolean(obj, keys) {
  for (const key of keys) {
    if (typeof obj[key] === 'boolean') {
      return obj[key];
    }
  }
  return undefined;
}

function readOptionalTimestamp(obj, keys) {
  let sawExplicitNull = false;
  for (const key of keys) {
    if (!(key in obj)) continue;
    const val = obj[key];
    if (typeof val === 'string' && val.trim().length > 0) {
      return true;
    }
    if (val === null) {
      sawExplicitNull = true;
    }
  }
  return sawExplicitNull ? false : undefined;
}

/**
 * Resolves authoritative server-side email verification status from a backend user object.
 * Returns:
 *   - `true` when authoritatively verified (explicit flag, primary email record, or timestamp)
 *   - `false` when authoritatively unverified
 *   - `undefined` when the payload omitted all verification fields (indeterminate; must be
 *     resolved via the authoritative current-user endpoint rather than assumed false or true).
 */
export function resolveEmailVerificationStatus(rawUser, normalizedEmail) {
  if (!rawUser || typeof rawUser !== 'object') return undefined;

  const email =
    typeof normalizedEmail === 'string'
      ? normalizedEmail.trim().toLowerCase()
      : typeof (rawUser.email ?? rawUser.Email) === 'string'
        ? String(rawUser.email ?? rawUser.Email).trim().toLowerCase()
        : '';

  const rawEmails = Array.isArray(rawUser.emails)
    ? rawUser.emails
    : Array.isArray(rawUser.Emails)
      ? rawUser.Emails
      : null;

  let primaryEmailVerified;
  let anyEmailVerified;

  if (rawEmails && rawEmails.length > 0) {
    const primaryMatch = rawEmails.find((entry) => {
      if (!entry || typeof entry !== 'object') return false;
      const isPrimary = entry.isPrimary === true || entry.IsPrimary === true;
      const entryEmail = String(entry.email ?? entry.Email ?? '').trim().toLowerCase();
      return isPrimary || (Boolean(email) && entryEmail === email);
    });

    if (primaryMatch) {
      const flag = readOptionalBoolean(primaryMatch, ['isVerified', 'IsVerified', 'verified', 'Verified']);
      const ts = readOptionalTimestamp(primaryMatch, ['verifiedAt', 'VerifiedAt', 'confirmedAt', 'ConfirmedAt']);
      if (flag === true || ts === true) {
        primaryEmailVerified = true;
      } else if (flag === false) {
        primaryEmailVerified = false;
      } else if (ts === false) {
        primaryEmailVerified = false;
      }
    } else {
      const hasVerified = rawEmails.some((entry) => {
        if (!entry || typeof entry !== 'object') return false;
        const flag = readOptionalBoolean(entry, ['isVerified', 'IsVerified', 'verified', 'Verified']);
        const ts = readOptionalTimestamp(entry, ['verifiedAt', 'VerifiedAt', 'confirmedAt', 'ConfirmedAt']);
        return flag === true || ts === true;
      });
      if (hasVerified) {
        anyEmailVerified = true;
      } else if (
        rawEmails.some(
          (entry) =>
            entry &&
            typeof entry === 'object' &&
            readOptionalBoolean(entry, ['isVerified', 'IsVerified', 'verified', 'Verified']) === false
        )
      ) {
        anyEmailVerified = false;
      }
    }
  }

  // Direct authoritative boolean claims (camelCase + PascalCase + OIDC email_verified)
  const directFlag = readOptionalBoolean(rawUser, [
    'emailVerified',
    'EmailVerified',
    'emailConfirmed',
    'EmailConfirmed',
    'isEmailVerified',
    'IsEmailVerified',
    'email_verified',
    'providerEmailVerified',
    'ProviderEmailVerified',
  ]);

  // If primary email record explicitly states verification status, respect it
  // (e.g. handles primary-email changes where primaryMatch.isVerified === false or
  // backend updates to UserEmails.IsVerified === true).
  if (primaryEmailVerified === true) {
    return true;
  }
  if (primaryEmailVerified === false) {
    return false;
  }

  if (typeof directFlag === 'boolean') {
    return directFlag;
  }

  if (typeof anyEmailVerified === 'boolean') {
    return anyEmailVerified;
  }

  const timestampResult = readOptionalTimestamp(rawUser, [
    'emailVerifiedAt',
    'EmailVerifiedAt',
    'email_verified_at',
    'emailConfirmedAt',
    'EmailConfirmedAt',
  ]);
  if (typeof timestampResult === 'boolean') {
    return timestampResult;
  }

  // Indeterminate: payload did not carry any email verification fields
  return undefined;
}

export function sanitizeAuthUser(rawUser) {
  if (!rawUser || typeof rawUser !== 'object') return null;

  const guidIdRaw = rawUser.guidId ?? rawUser.GuidId ?? rawUser.userGuidId ?? rawUser.UserGuidId;
  const guidId =
    typeof guidIdRaw === 'string' && guidIdRaw.trim() ? guidIdRaw.trim() : undefined;
  const id = String(
    rawUser.id ?? rawUser.Id ?? rawUser.userId ?? rawUser.UserId ?? guidId ?? rawUser.email ?? rawUser.Email ?? ''
  ).trim();
  const emailRaw = rawUser.email ?? rawUser.Email;
  const email = typeof emailRaw === 'string' ? emailRaw.trim() : '';

  const nameCandidates = [
    rawUser.name,
    rawUser.Name,
    rawUser.fullName,
    rawUser.FullName,
    rawUser.userName,
    rawUser.UserName,
    rawUser.username,
    rawUser.Username,
  ];
  const name =
    nameCandidates.find((v) => typeof v === 'string' && v.trim().length > 0)?.trim() || email;

  const role = resolvePrimaryRole(rawUser);

  if (!email && !id) return null;

  const profileObj =
    rawUser.profile && typeof rawUser.profile === 'object'
      ? rawUser.profile
      : rawUser.Profile && typeof rawUser.Profile === 'object'
        ? rawUser.Profile
        : null;
  const profilePicture = profileObj
    ? profileObj.profilePicture ?? profileObj.ProfilePicture
    : undefined;

  const emailVerified = resolveEmailVerificationStatus(rawUser, email);
  const dashboardName =
    typeof rawUser.dashboardName === 'string'
      ? rawUser.dashboardName
      : typeof rawUser.DashboardName === 'string'
        ? rawUser.DashboardName
        : undefined;

  return {
    id: id || email,
    ...(guidId ? { guidId } : {}),
    name,
    email,
    role,
    dashboardName,
    avatarUrl: sanitizeAvatarUrl(
      rawUser.avatarUrl ??
        rawUser.AvatarUrl ??
        profilePicture ??
        rawUser.profilePicture ??
        rawUser.ProfilePicture
    ),
    ...(typeof emailVerified === 'boolean' ? { emailVerified } : {}),
  };
}
