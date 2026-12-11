export interface CountryEntry {
  CountryCode: string;
  Name: string;
  DialCode: string;
}

export interface ParsedNameParts {
  firstName: string;
  middleName: string;
  lastName: string;
}

/**
 * Deterministically parses a Display Name into first, middle, and last name parts.
 * - "Mark Kinyanjui Gitau" -> { firstName: "Mark", middleName: "Kinyanjui", lastName: "Gitau" }
 * - "Mark Gitau" -> { firstName: "Mark", middleName: "", lastName: "Gitau" }
 * - "Mark" -> { firstName: "Mark", middleName: "", lastName: "" }
 */
export function parseDisplayName(displayName?: string | null): ParsedNameParts {
  if (!displayName || typeof displayName !== "string") {
    return { firstName: "", middleName: "", lastName: "" };
  }
  const parts = displayName
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (parts.length === 0) {
    return { firstName: "", middleName: "", lastName: "" };
  }
  if (parts.length === 1) {
    return { firstName: parts[0], middleName: "", lastName: "" };
  }
  if (parts.length === 2) {
    return { firstName: parts[0], middleName: "", lastName: parts[1] };
  }
  return {
    firstName: parts[0],
    middleName: parts.slice(1, -1).join(" "),
    lastName: parts[parts.length - 1],
  };
}

/**
 * Populates missing individual name fields from displayName without overwriting
 * any independently populated first, middle, or last name.
 */
export function mergeNameFieldsWithDisplayName(fields: {
  firstName?: string | null;
  middleName?: string | null;
  lastName?: string | null;
  displayName?: string | null;
}): ParsedNameParts {
  const existingFirst = typeof fields.firstName === "string" ? fields.firstName.trim() : "";
  const existingMiddle = typeof fields.middleName === "string" ? fields.middleName.trim() : "";
  const existingLast = typeof fields.lastName === "string" ? fields.lastName.trim() : "";

  const parsed = parseDisplayName(fields.displayName);

  return {
    firstName: existingFirst || parsed.firstName,
    middleName: existingMiddle || (existingFirst || existingLast ? "" : parsed.middleName) || (existingFirst && existingLast && !existingMiddle ? parsed.middleName : ""),
    lastName: existingLast || parsed.lastName,
  };
}

/**
 * Resolves a human-readable country name from backend profile fields,
 * distinguishing ISO country codes (e.g. "KE", "US") from telephone dialing codes (e.g. "+254", "+1").
 * Ambiguous dialing codes (like "+1") are not guessed.
 */
export function resolveCountryFromProfileFields(
  fields: {
    country?: string | null;
    countryCode?: string | null;
    dialCode?: string | null;
  },
  countryList: ReadonlyArray<CountryEntry>
): { country: string; countryCode?: string } {
  const rawCountry = typeof fields.country === "string" ? fields.country.trim() : "";
  const rawCode = typeof fields.countryCode === "string" ? fields.countryCode.trim().toUpperCase() : "";
  const rawDial = typeof fields.dialCode === "string" ? fields.dialCode.trim() : "";

  // 1. Explicit 2-letter ISO country code
  if (rawCode && /^[A-Z]{2}$/.test(rawCode)) {
    const match = countryList.find((c) => c.CountryCode.toUpperCase() === rawCode);
    if (match) {
      return {
        country: rawCountry && rawCountry.toUpperCase() !== rawCode ? rawCountry : match.Name,
        countryCode: match.CountryCode,
      };
    }
  }

  // 2. Country field itself holds a 2-letter ISO code
  if (rawCountry && /^[A-Za-z]{2}$/.test(rawCountry)) {
    const upper = rawCountry.toUpperCase();
    const match = countryList.find((c) => c.CountryCode.toUpperCase() === upper);
    if (match) {
      return { country: match.Name, countryCode: match.CountryCode };
    }
  }

  // 3. Country field already holds a valid country name
  if (rawCountry) {
    const byName = countryList.find(
      (c) => c.Name.toLowerCase() === rawCountry.toLowerCase()
    );
    return {
      country: byName ? byName.Name : rawCountry,
      countryCode: byName?.CountryCode || (rawCode || undefined),
    };
  }

  // 4. Dialing code fallback (only when unambiguous)
  if (rawDial) {
    const normalizedDial = rawDial.startsWith("+") ? rawDial : `+${rawDial.replace(/\D/g, "")}`;
    const matches = countryList.filter((c) => c.DialCode === normalizedDial);
    if (matches.length === 1) {
      return { country: matches[0].Name, countryCode: matches[0].CountryCode };
    }
  }

  return { country: "", countryCode: rawCode || undefined };
}
