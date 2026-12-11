import { NextRequest, NextResponse } from 'next/server';
import {
  buildCurrentUserEndpointPath,
  type LexmaCastoAuthUserRaw,
} from '@/lib/lexmacasto/contracts';
import {
  extractRawUserFromPayload,
  extractSiteMetadataFromRequestHeaders,
  lexmaCastoRequest,
} from '@/lib/lexmacasto/client';
import {
  clearServerCastoSession,
  getServerCastoSession,
  validateSameOriginRequest,
} from '@/lib/lexmacasto/session';
import type { UserProfileDto } from '@/lib/api-types';
import { countries } from '@/assets/data/countries';
import {
  mergeNameFieldsWithDisplayName,
  resolveCountryFromProfileFields,
} from '@/lib/utils/users/profileMapping';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, private',
  Pragma: 'no-cache',
};

function pickString(obj: Record<string, unknown>, keys: string[]): string | undefined {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === 'string' && val.trim().length > 0) {
      return val.trim();
    }
  }
  return undefined;
}

function resolveRegistrationTimestamp(raw: Record<string, unknown>, profileObj: Record<string, unknown> | null): string {
  const candidates = [
    raw.createdAtUtc,
    raw.CreatedAtUtc,
    raw.createdAt,
    raw.CreatedAt,
    raw.createdOn,
    raw.CreatedOn,
    raw.dateCreated,
    raw.DateCreated,
    raw.registeredAt,
    raw.RegisteredAt,
    raw.registeredAtUtc,
    raw.RegisteredAtUtc,
    raw.registrationDate,
    raw.RegistrationDate,
    profileObj?.createdAtUtc,
    profileObj?.CreatedAtUtc,
    profileObj?.createdAt,
    profileObj?.CreatedAt,
  ];
  for (const val of candidates) {
    if (typeof val === 'string' && val.trim().length > 0) {
      const parsed = Date.parse(val.trim());
      if (!Number.isNaN(parsed)) {
        return val.trim();
      }
    }
  }
  return '';
}

function mapRawUserToProfileDto(rawUser: LexmaCastoAuthUserRaw): UserProfileDto | null {
  if (!rawUser || typeof rawUser !== 'object') return null;
  const raw = rawUser as Record<string, unknown>;
  const profileObj =
    raw.profile && typeof raw.profile === 'object' && !Array.isArray(raw.profile)
      ? (raw.profile as Record<string, unknown>)
      : raw.Profile && typeof raw.Profile === 'object' && !Array.isArray(raw.Profile)
        ? (raw.Profile as Record<string, unknown>)
        : null;

  const userId =
    pickString(raw, ['guidId', 'GuidId', 'userGuidId', 'UserGuidId', 'id', 'Id', 'userId', 'UserId']) || '';
  if (!userId) return null;

  const rawFirstName =
    pickString(raw, ['firstName', 'FirstName']) ??
    (profileObj ? pickString(profileObj, ['firstName', 'FirstName']) : undefined) ??
    '';
  const rawMiddleName =
    pickString(raw, ['middleName', 'MiddleName']) ??
    (profileObj ? pickString(profileObj, ['middleName', 'MiddleName']) : undefined);
  const rawLastName =
    pickString(raw, ['lastName', 'LastName']) ??
    (profileObj ? pickString(profileObj, ['lastName', 'LastName']) : undefined) ??
    '';
  const displayName =
    pickString(raw, ['displayName', 'DisplayName', 'name', 'Name', 'fullName', 'FullName', 'userName', 'UserName']) ??
    (profileObj ? pickString(profileObj, ['displayName', 'DisplayName']) : undefined) ??
    ([rawFirstName, rawMiddleName, rawLastName].filter(Boolean).join(' ') || '');

  const mergedNames = mergeNameFieldsWithDisplayName({
    firstName: rawFirstName,
    middleName: rawMiddleName,
    lastName: rawLastName,
    displayName,
  });
  const firstName = mergedNames.firstName;
  const middleName = mergedNames.middleName || undefined;
  const lastName = mergedNames.lastName;

  const rawPhones = Array.isArray(raw.phones)
    ? raw.phones
    : Array.isArray(raw.Phones)
      ? raw.Phones
      : null;
  const primaryPhoneObj = rawPhones?.find(
    (p): p is Record<string, unknown> =>
      Boolean(p && typeof p === 'object' && ((p as Record<string, unknown>).isPrimary === true || (p as Record<string, unknown>).IsPrimary === true))
  ) ?? (rawPhones?.[0] && typeof rawPhones[0] === 'object' ? (rawPhones[0] as Record<string, unknown>) : null);

  const phoneNumber =
    pickString(raw, ['phoneNumber', 'PhoneNumber', 'phone', 'Phone']) ??
    (profileObj ? pickString(profileObj, ['phoneNumber', 'PhoneNumber', 'phone', 'Phone']) : undefined) ??
    (primaryPhoneObj ? pickString(primaryPhoneObj, ['phoneNumber', 'PhoneNumber', 'number', 'Number']) : undefined);

  const rawCountry =
    pickString(raw, ['country', 'Country', 'countryName', 'CountryName']) ??
    (profileObj ? pickString(profileObj, ['country', 'Country', 'countryName', 'CountryName']) : undefined);
  const rawCountryCode =
    pickString(raw, ['countryCode', 'CountryCode', 'isoCountryCode', 'IsoCountryCode']) ??
    (profileObj ? pickString(profileObj, ['countryCode', 'CountryCode']) : undefined) ??
    (primaryPhoneObj ? pickString(primaryPhoneObj, ['countryCode', 'CountryCode']) : undefined);
  const rawDialCode =
    pickString(raw, ['dialCode', 'DialCode', 'callingCode', 'CallingCode']) ??
    (primaryPhoneObj ? pickString(primaryPhoneObj, ['dialCode', 'DialCode']) : undefined);
  const resolvedCountry = resolveCountryFromProfileFields(
    { country: rawCountry, countryCode: rawCountryCode, dialCode: rawDialCode },
    countries
  );

  const createdAtUtc = resolveRegistrationTimestamp(raw, profileObj);

  return {
    id: (profileObj ? pickString(profileObj, ['id', 'Id', 'guidId', 'GuidId']) : undefined) || userId,
    userId,
    firstName,
    middleName,
    lastName,
    displayName,
    biography:
      pickString(raw, ['biography', 'Biography', 'bio', 'Bio']) ??
      (profileObj ? pickString(profileObj, ['biography', 'Biography', 'bio', 'Bio']) : undefined),
    phoneNumber,
    country: resolvedCountry.country || undefined,
    city:
      pickString(raw, ['city', 'City']) ??
      (profileObj ? pickString(profileObj, ['city', 'City']) : undefined),
    professionalTitle:
      pickString(raw, ['professionalTitle', 'ProfessionalTitle', 'title', 'Title']) ??
      (profileObj ? pickString(profileObj, ['professionalTitle', 'ProfessionalTitle', 'title', 'Title']) : undefined),
    organization:
      pickString(raw, ['organization', 'Organization', 'institution', 'Institution']) ??
      (profileObj ? pickString(profileObj, ['organization', 'Organization']) : undefined),
    avatarStorageKey:
      pickString(raw, ['avatarStorageKey', 'AvatarStorageKey', 'profilePicture', 'ProfilePicture']) ??
      (profileObj ? pickString(profileObj, ['avatarStorageKey', 'AvatarStorageKey', 'profilePicture', 'ProfilePicture']) : undefined),
    pathway:
      pickString(raw, ['pathway', 'Pathway', 'nursingPathway', 'NursingPathway']) ??
      (profileObj ? pickString(profileObj, ['pathway', 'Pathway']) : undefined),
    createdAtUtc,
    createdBy: pickString(raw, ['createdBy', 'CreatedBy']) || userId,
    updatedAtUtc: pickString(raw, ['updatedAtUtc', 'UpdatedAtUtc', 'updatedAt', 'UpdatedAt']),
    updatedBy: pickString(raw, ['updatedBy', 'UpdatedBy']),
  };
}

export async function GET(request: NextRequest) {
  const session = await getServerCastoSession();
  if (!session) {
    return NextResponse.json(
      { success: false, message: 'Authentication is required.', errorCode: 'UNAUTHORIZED' },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  const siteMeta = extractSiteMetadataFromRequestHeaders(request.headers, '/api/profile');
  const result = await lexmaCastoRequest<{
    user?: LexmaCastoAuthUserRaw;
    items?: LexmaCastoAuthUserRaw[];
    data?: LexmaCastoAuthUserRaw | { user?: LexmaCastoAuthUserRaw; items?: LexmaCastoAuthUserRaw[] };
  } & LexmaCastoAuthUserRaw>(buildCurrentUserEndpointPath(), {
    method: 'GET',
    session,
    siteMeta,
  });

  if (!result.ok || !result.data) {
    const response = NextResponse.json(
      {
        success: false,
        message: result.message || 'Failed to load profile data.',
        errorCode: result.errorCode,
      },
      { status: result.status || 502, headers: NO_STORE_HEADERS }
    );
    if (result.status === 401) {
      clearServerCastoSession(response);
    }
    return response;
  }

  const rawUser = extractRawUserFromPayload(result.data);
  const profile = rawUser ? mapRawUserToProfileDto(rawUser) : null;

  if (!profile) {
    return NextResponse.json(
      {
        success: false,
        message: 'Unable to resolve learner profile data.',
        errorCode: 'PROFILE_UNAVAILABLE',
      },
      { status: 502, headers: NO_STORE_HEADERS }
    );
  }

  return NextResponse.json(
    {
      success: true,
      message: 'OK',
      data: profile,
    },
    { headers: NO_STORE_HEADERS }
  );
}

export async function PUT(request: NextRequest) {
  const csrf = validateSameOriginRequest(request);
  if (!csrf.ok) {
    return NextResponse.json(
      { success: false, message: csrf.reason, errorCode: 'FORBIDDEN' },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  const session = await getServerCastoSession();
  if (!session) {
    return NextResponse.json(
      { success: false, message: 'Authentication is required.', errorCode: 'UNAUTHORIZED' },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return NextResponse.json(
      { success: false, message: 'Invalid JSON request body.', errorCode: 'VALIDATION_ERROR' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const siteMeta = extractSiteMetadataFromRequestHeaders(request.headers, '/api/profile');
  const updateRes = await lexmaCastoRequest<Record<string, unknown>>('/api/castoline/system/user/update', {
    method: 'PUT',
    body,
    session,
    siteMeta,
  });

  if (!updateRes.ok) {
    return NextResponse.json(
      {
        success: false,
        message: updateRes.message || 'Failed to update profile.',
        errorCode: updateRes.errorCode,
        errors: updateRes.errors,
      },
      { status: updateRes.status || 400, headers: NO_STORE_HEADERS }
    );
  }

  // Re-fetch authoritative current user profile so registration timestamp and fields stay consistent
  const currentRes = await lexmaCastoRequest<{
    user?: LexmaCastoAuthUserRaw;
    items?: LexmaCastoAuthUserRaw[];
    data?: LexmaCastoAuthUserRaw | { user?: LexmaCastoAuthUserRaw; items?: LexmaCastoAuthUserRaw[] };
  } & LexmaCastoAuthUserRaw>(buildCurrentUserEndpointPath(), {
    method: 'GET',
    session,
    siteMeta,
  });

  const rawUser = currentRes.ok && currentRes.data ? extractRawUserFromPayload(currentRes.data) : null;
  const profile = rawUser ? mapRawUserToProfileDto(rawUser) : null;

  return NextResponse.json(
    {
      success: true,
      message: 'Profile updated successfully.',
      data: {
        profile: profile ?? {
          id: '',
          userId: '',
          firstName: typeof body.firstName === 'string' ? body.firstName : '',
          middleName: typeof body.middleName === 'string' ? body.middleName : undefined,
          lastName: typeof body.lastName === 'string' ? body.lastName : '',
          displayName: typeof body.displayName === 'string' ? body.displayName : '',
          biography: typeof body.biography === 'string' ? body.biography : undefined,
          phoneNumber: typeof body.phoneNumber === 'string' ? body.phoneNumber : undefined,
          country: typeof body.country === 'string' ? body.country : undefined,
          city: typeof body.city === 'string' ? body.city : undefined,
          professionalTitle: typeof body.professionalTitle === 'string' ? body.professionalTitle : undefined,
          organization: typeof body.organization === 'string' ? body.organization : undefined,
          pathway: typeof body.pathway === 'string' ? body.pathway : undefined,
          createdAtUtc: '',
          createdBy: '',
        },
        message: 'Profile updated successfully.',
      },
    },
    { headers: NO_STORE_HEADERS }
  );
}
