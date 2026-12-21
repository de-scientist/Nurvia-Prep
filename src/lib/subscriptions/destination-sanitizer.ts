/**
 * Server- and client-safe destination and identifier sanitizers for QuizNurse.
 *
 * IMPORTANT: Do NOT add `"use client"` to this module.
 * It is imported by Next.js server Route Handlers (`/api/auth/social/*`) as well as
 * client-side cart/auth flows. Keeping this module free of `"use client"` prevents
 * Next.js production builds from wrapping `sanitizeInternalDestination` in a
 * client-reference proxy that throws when invoked on the server.
 */

export type LearnerProtectedMode = "Exam" | "Tutor";
export type LearnerSessionMode = "Exam" | "Tutor" | "Review";
export type LearnerExamLayout = "Sequential" | "AllInOne";

const ALLOWED_PATHWAYS = new Set([
  "RN",
  "PN_LPN",
  "RN_Exit",
  "PN_Exit",
  "RN_NURSING",
  "LPN_NURSING",
  "ATI_TEAS",
  "HESI_A2",
  "All",
]);

const DISALLOWED_AUTH_PATHS = new Set([
  "/sign-in",
  "/sign-up",
  "/auth/login",
  "/auth/register",
  "/auth/logout",
  "/auth/social/complete",
  "/access-denied",
]);

const ALLOWED_INTERNAL_ROUTE_PREFIXES = [
  "/exam-session",
  "/learner",
  "/exams",
  "/study",
  "/pages/subscription",
  "/pages/heed",
  "/qotd",
  "/care-plans",
  "/mark-k",
  "/nclex",
  "/teas",
  "/community",
  "/faq",
];

const SAFE_ID_PATTERN = /^[A-Za-z0-9._:-]{1,128}$/;

export function sanitizeExamIdentifier(raw?: string | null): string | undefined {
  if (!raw || typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  if (!trimmed || !SAFE_ID_PATTERN.test(trimmed)) return undefined;
  if (trimmed.includes("..")) return undefined;
  return trimmed;
}

export function sanitizeLearningMode(
  raw?: string | null,
  fallback: LearnerSessionMode = "Exam"
): LearnerSessionMode {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  if (trimmed === "Exam" || trimmed === "Tutor" || trimmed === "Review") {
    return trimmed;
  }
  return fallback;
}

export function sanitizeExamLayout(raw?: string | null): LearnerExamLayout | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (trimmed === "Sequential" || trimmed === "AllInOne") return trimmed;
  return undefined;
}

export function sanitizePathwayIdentifier(raw?: string | null): string | undefined {
  if (!raw || typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (ALLOWED_PATHWAYS.has(trimmed)) return trimmed;
  const upper = trimmed.toUpperCase();
  if (upper === "LPN" || upper === "PN") return "PN_LPN";
  if (upper === "RN_EXIT") return "RN_Exit";
  if (upper === "PN_EXIT" || upper === "LPN_EXIT") return "PN_Exit";
  if (ALLOWED_PATHWAYS.has(upper)) return upper;
  return undefined;
}

export function sanitizeSubjectLabel(raw?: string | null): string | undefined {
  if (!raw || typeof raw !== "string") return undefined;
  const cleaned = raw.replace(/[\r\n\0<>]/g, "").trim().slice(0, 160);
  return cleaned || undefined;
}

/**
 * Strictly validates an internal QuizNurse destination URL against open redirects,
 * disallowed auth loops, and malformed examination parameters.
 */
export function sanitizeInternalDestination(
  rawUrl?: string | null,
  fallbackContext?: {
    examId?: string | null;
    mode?: string | null;
    layout?: string | null;
    attemptId?: string | null;
  }
): string | null {
  const buildFromFallback = (): string | null => {
    const safeExam = sanitizeExamIdentifier(fallbackContext?.examId);
    const safeAttempt = sanitizeExamIdentifier(fallbackContext?.attemptId);
    if (!safeExam && !safeAttempt) return null;
    const safeMode = sanitizeLearningMode(fallbackContext?.mode, "Exam");
    const safeLayout =
      sanitizeExamLayout(fallbackContext?.layout) ||
      (safeMode === "Review" ? "AllInOne" : "Sequential");
    const qs = new URLSearchParams();
    if (safeExam) qs.set("examId", safeExam);
    qs.set("mode", safeMode);
    qs.set("layout", safeLayout);
    if (safeAttempt) qs.set("attemptId", safeAttempt);
    return `/exam-session?${qs.toString()}`;
  };

  if (!rawUrl || typeof rawUrl !== "string") {
    return buildFromFallback();
  }

  let candidate = rawUrl.trim();
  if (/[\r\n\0]/.test(candidate)) {
    return buildFromFallback();
  }

  // Accept full URLs belonging strictly to the QuizNurse canonical HTTPS origin
  // (or apex quiznurse.com) by normalizing them to relative paths before allowlist checks.
  if (candidate.startsWith("https://www.quiznurse.com") || candidate.startsWith("https://quiznurse.com")) {
    try {
      const fullUrl = new URL(candidate);
      if (
        fullUrl.protocol === "https:" &&
        (fullUrl.hostname.toLowerCase() === "www.quiznurse.com" ||
          fullUrl.hostname.toLowerCase() === "quiznurse.com") &&
        !fullUrl.username &&
        !fullUrl.password
      ) {
        candidate = `${fullUrl.pathname || "/"}${fullUrl.search}${fullUrl.hash}`;
      } else {
        return buildFromFallback();
      }
    } catch {
      return buildFromFallback();
    }
  }

  const trimmed = candidate;
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\")
  ) {
    return buildFromFallback();
  }

  try {
    const parsed = new URL(trimmed, "https://www.quiznurse.com");
    if (parsed.origin !== "https://www.quiznurse.com") {
      return buildFromFallback();
    }
    if (DISALLOWED_AUTH_PATHS.has(parsed.pathname)) {
      return buildFromFallback();
    }

    const isAllowedRoute =
      parsed.pathname === "/" ||
      ALLOWED_INTERNAL_ROUTE_PREFIXES.some(
        (prefix) => parsed.pathname === prefix || parsed.pathname.startsWith(`${prefix}/`)
      );

    if (!isAllowedRoute) {
      return buildFromFallback();
    }

    // Extra validation for /exam-session parameters
    if (parsed.pathname === "/exam-session") {
      const rawExamId = parsed.searchParams.get("examId");
      const rawAttemptId = parsed.searchParams.get("attemptId");
      const safeExamId = sanitizeExamIdentifier(rawExamId);
      const safeAttemptId = sanitizeExamIdentifier(rawAttemptId);

      if (rawExamId !== null && !safeExamId) {
        return null; // Reject tampered examId
      }
      if (rawAttemptId !== null && !safeAttemptId) {
        return null; // Reject tampered attemptId
      }
      if (!safeExamId && !safeAttemptId) {
        return buildFromFallback();
      }

      const rawMode = parsed.searchParams.get("mode");
      if (rawMode && !["Exam", "Tutor", "Review", "Preview"].includes(rawMode)) {
        return null; // Reject invalid mode
      }
      const mode = sanitizeLearningMode(rawMode || fallbackContext?.mode, "Exam");

      const rawLayout = parsed.searchParams.get("layout");
      if (rawLayout && !["Sequential", "AllInOne"].includes(rawLayout)) {
        return null; // Reject invalid layout
      }
      const layout =
        sanitizeExamLayout(rawLayout || fallbackContext?.layout) ||
        (mode === "Review" ? "AllInOne" : "Sequential");

      const safePathway = sanitizePathwayIdentifier(
        parsed.searchParams.get("pathway") || parsed.searchParams.get("track")
      );
      const safeSubject = sanitizeSubjectLabel(parsed.searchParams.get("subject"));
      const safeSubjectId = sanitizeExamIdentifier(parsed.searchParams.get("subjectId"));

      const cleanParams = new URLSearchParams();
      if (safeExamId) cleanParams.set("examId", safeExamId);
      cleanParams.set("mode", mode);
      cleanParams.set("layout", layout);
      if (safeAttemptId) cleanParams.set("attemptId", safeAttemptId);
      if (safePathway) cleanParams.set("pathway", safePathway);
      if (safeSubject) cleanParams.set("subject", safeSubject);
      if (safeSubjectId) cleanParams.set("subjectId", safeSubjectId);
      return `/exam-session?${cleanParams.toString()}`;
    }

    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return buildFromFallback();
  }
}
