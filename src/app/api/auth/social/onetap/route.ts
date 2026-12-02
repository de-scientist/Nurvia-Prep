import { NextRequest, NextResponse } from "next/server";
import { BackendConfigurationError, resolveBackendBaseUrl } from "@/lib/api-config.mjs";
import { getSiteHeaders } from "@/lib/config/siteHeaders";
import { getNurviaCastoSessionHeaders } from "@/lib/lexmacasto/qlexSessionBridge";
import {
  extractCastoCredentialsFromLogin,
  sanitizeAuthUser,
} from "@/lib/lexmacasto/client";
import type { LexmaCastoLoginResponseRaw } from "@/lib/lexmacasto/contracts";
import {
  setServerCastoSession,
  validateSameOriginRequest,
} from "@/lib/lexmacasto/session";
import { getTemporaryChallenge } from "@/lib/auth/temporaryChallenge";
import {
  decodeJwtPayloadForPreflight,
  validateGoogleIdTokenClaims,
} from "@/lib/auth/google-oauth";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
  Pragma: "no-cache",
};

export interface OneTapCredentialBody {
  credential: string;
  select_by?: string;
  context?: "login" | "register";
  role?: string;
  dashboardName?: string;
  challenge?: string;
  fingerprint?: string;
  ipAddress?: string;
  nonce?: string;
}

export async function POST(req: NextRequest) {
  const csrf = validateSameOriginRequest(req);
  if (!csrf.ok) {
    return NextResponse.json(
      { success: false, message: csrf.reason, errorCode: "CSRF_REJECTED" },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  try {
    const body = (await req.json().catch(() => null)) as OneTapCredentialBody | null;

    if (!body?.credential || typeof body.credential !== "string") {
      return NextResponse.json(
        { success: false, message: "Missing Google authentication credential.", errorCode: "VALIDATION_ERROR" },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    // Pre-flight OIDC structural & claim validation before forwarding to backend JWKS verification
    const claims = decodeJwtPayloadForPreflight(body.credential);
    const configuredClientId = (process.env.SKEW_LINE_GOOGLE_CLIENT_ID || "").trim();
    const hasRealClientId =
      Boolean(configuredClientId) &&
      !configuredClientId.startsWith("your-") &&
      !configuredClientId.startsWith("<");

    const claimCheck = validateGoogleIdTokenClaims(claims, {
      expectedAudience: hasRealClientId ? configuredClientId : undefined,
      expectedNonce: typeof body.nonce === "string" && body.nonce.trim() ? body.nonce.trim() : undefined,
    });

    if (!claimCheck.valid) {
      return NextResponse.json(
        {
          success: false,
          message: claimCheck.message || "Invalid Google authentication token.",
          errorCode: claimCheck.errorCode || "INVALID_TOKEN",
        },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }

    const backendBaseUrl = resolveBackendBaseUrl(process.env);
    const backendUrl = `${backendBaseUrl}/api/castoline/auth/social/onetap`;

    const backendResponse = await fetch(backendUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(await getSiteHeaders()),
        ...(await getNurviaCastoSessionHeaders()),
      },
      body: JSON.stringify({
        idToken: body.credential,
        context: body.context === "register" ? "register" : "login",
        // Server enforces Learner role and web dashboard to prevent privilege escalation
        role: "Learner",
        dashboardName: "web",
        challenge: getTemporaryChallenge(body.context === "register" ? "register" : "standard_login"),
        fingerprint: typeof body.fingerprint === "string" ? body.fingerprint.slice(0, 128) : undefined,
        ipAddress: typeof body.ipAddress === "string" ? body.ipAddress.slice(0, 64) : undefined,
      }),
      cache: "no-store",
    });

    const parsed = (await backendResponse.json().catch(() => ({}))) as LexmaCastoLoginResponseRaw;

    if (!backendResponse.ok) {
      return NextResponse.json(
        {
          success: false,
          message: parsed?.message || "Google authentication failed. Please try again.",
          errorCode: "AUTH_FAILED",
        },
        { status: backendResponse.status, headers: NO_STORE_HEADERS }
      );
    }

    const creds = extractCastoCredentialsFromLogin(parsed);
    const rawUser = parsed.user ?? parsed.data?.user;
    const safeUser = sanitizeAuthUser(rawUser);

    if (!creds || !safeUser) {
      return NextResponse.json(
        {
          success: false,
          message: "Google authentication response was incomplete. Please try again.",
          errorCode: "UNEXPECTED_RESPONSE",
        },
        { status: 502, headers: NO_STORE_HEADERS }
      );
    }

    const response = NextResponse.json(
      {
        success: true,
        message: parsed.message || "Signed in with Google.",
        user: safeUser,
      },
      { status: 200, headers: NO_STORE_HEADERS }
    );

    setServerCastoSession(
      response,
      creds,
      safeUser.dashboardName || "web",
      process.env.NODE_ENV === "production",
      true
    );

    return response;
  } catch (err: unknown) {
    if (err instanceof BackendConfigurationError) {
      return NextResponse.json(
        {
          success: false,
          message: "Google authentication service is currently unavailable.",
          errorCode: "CONFIGURATION_ERROR",
        },
        { status: 503, headers: NO_STORE_HEADERS }
      );
    }
    return NextResponse.json(
      {
        success: false,
        message: "Unable to complete Google sign-in right now. Please try again.",
        errorCode: "INTERNAL_ERROR",
      },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
