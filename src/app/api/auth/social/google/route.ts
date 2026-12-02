import { NextRequest, NextResponse } from "next/server";
import {
  BackendConfigurationError,
  CANONICAL_PRODUCTION_ORIGIN,
  resolveBackendBaseUrl,
  resolveCanonicalOrigin,
} from "@/lib/api-config.mjs";
import { getSiteHeaders } from "@/lib/config/siteHeaders";
import {
  classifyGoogleAuthError,
  GOOGLE_OAUTH_TX_COOKIE,
  GOOGLE_OAUTH_TX_MAX_AGE_SECONDS,
  isAllowedGoogleProviderRedirectUrl,
  serializeOAuthTransaction,
} from "@/lib/auth/google-oauth";
import { sanitizeInternalDestination } from "@/lib/subscriptions/subscriptionCart";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
  Pragma: "no-cache",
};

function buildSafeFailureTarget(
  req: NextRequest,
  canonicalOrigin: string,
  safeRedirectPath: string | null
): URL {
  const referer = req.headers.get("referer");
  let target: URL;
  try {
    target = referer ? new URL(referer) : new URL("/sign-in", canonicalOrigin);
    if (target.origin !== canonicalOrigin && target.origin !== req.nextUrl.origin) {
      target = new URL("/sign-in", canonicalOrigin);
    }
    if (
      target.pathname !== "/sign-in" &&
      target.pathname !== "/sign-up" &&
      target.pathname !== "/auth/login" &&
      target.pathname !== "/auth/register"
    ) {
      target = new URL("/sign-in", canonicalOrigin);
    }
  } catch {
    target = new URL("/sign-in", canonicalOrigin);
  }

  if (safeRedirectPath && safeRedirectPath !== "/learner" && !target.searchParams.has("returnTo")) {
    target.searchParams.set("returnTo", safeRedirectPath);
  }
  return target;
}

export async function GET(req: NextRequest) {
  const searchParams = req.nextUrl.searchParams;
  const rawRedirectPath = searchParams.get("redirectPath") || searchParams.get("returnTo") || "";
  const safeRedirectPath = sanitizeInternalDestination(rawRedirectPath) || "/learner";
  const context = searchParams.get("context") === "register" ? "register" : "login";
  const isProduction = process.env.NODE_ENV === "production";

  let canonicalOrigin = CANONICAL_PRODUCTION_ORIGIN;
  try {
    canonicalOrigin = resolveCanonicalOrigin(process.env);
  } catch {
    canonicalOrigin = isProduction ? CANONICAL_PRODUCTION_ORIGIN : req.nextUrl.origin;
  }

  let providerUrl: string | null = null;
  let failureReason = "provider_unavailable";

  try {
    // Strictly enforce backend HTTPS/origin policy; never fall back to insecure HTTP in production.
    const backendBaseUrl = resolveBackendBaseUrl(process.env);
    const forwardedParams = new URLSearchParams(searchParams.toString());
    forwardedParams.set("redirectPath", safeRedirectPath);
    const backendUrl = `${backendBaseUrl}/api/castoline/auth/social/google?${forwardedParams.toString()}`;
    const siteHeaders = await getSiteHeaders();

    const backendResponse = await fetch(backendUrl, {
      redirect: "manual",
      headers: {
        ...siteHeaders,
        "x-site-domain": canonicalOrigin,
      },
      cache: "no-store",
    });

    const candidateLocation = backendResponse.headers.get("location");
    if (candidateLocation && isAllowedGoogleProviderRedirectUrl(candidateLocation, canonicalOrigin)) {
      providerUrl = candidateLocation;
    } else if (candidateLocation) {
      console.error("Social route (Google) rejected unallowlisted upstream redirect target.");
      failureReason = "configuration_error";
    } else if (backendResponse.status >= 500) {
      failureReason = "provider_unavailable";
    } else {
      failureReason = "configuration_error";
    }
  } catch (err) {
    if (err instanceof BackendConfigurationError) {
      failureReason = "configuration_error";
      console.error("Social route (Google) configuration error:", err.code);
    } else {
      failureReason = "network";
      console.error("Social route (Google) upstream connection failed.");
    }
  }

  if (!providerUrl) {
    const target = buildSafeFailureTarget(req, canonicalOrigin, safeRedirectPath);
    const classified = classifyGoogleAuthError(failureReason);
    const response = NextResponse.redirect(target, { status: 302, headers: NO_STORE_HEADERS });
    response.cookies.set("socialError", classified.message, {
      maxAge: 45,
      path: "/",
      sameSite: "lax",
      secure: isProduction,
    });
    return response;
  }

  const txState = crypto.randomUUID();
  const response = NextResponse.redirect(providerUrl, { status: 302, headers: NO_STORE_HEADERS });
  response.cookies.set(
    GOOGLE_OAUTH_TX_COOKIE,
    serializeOAuthTransaction({
      state: txState,
      context,
      returnTo: safeRedirectPath,
      issuedAt: Date.now(),
    }),
    {
      httpOnly: true,
      secure: isProduction,
      sameSite: "lax",
      path: "/",
      maxAge: GOOGLE_OAUTH_TX_MAX_AGE_SECONDS,
    }
  );
  return response;
}
