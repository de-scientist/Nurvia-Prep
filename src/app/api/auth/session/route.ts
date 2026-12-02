import { NextRequest, NextResponse } from "next/server";
import { getNurviaCastoSessionHeaders } from "@/lib/lexmacasto/qlexSessionBridge";
import {
  setServerCastoSession,
  clearServerCastoSession,
  getServerCastoSession,
  validateSameOriginRequest,
} from "@/lib/lexmacasto/session";
import { sanitizeHeaderValue } from "@/lib/lexmacasto/headers";
import {
  extractRawUserFromPayload,
  extractSiteMetadataFromRequestHeaders,
  lexmaCastoRequest,
  sanitizeAuthUser,
} from "@/lib/lexmacasto/client";
import { buildCurrentUserEndpointPath } from "@/lib/lexmacasto/contracts";
import { GOOGLE_OAUTH_TX_COOKIE } from "@/lib/auth/google-oauth";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
  Pragma: "no-cache",
};

export async function GET(request: NextRequest) {
  try {
    const session = await getServerCastoSession();
    const bridgedHeaders = await getNurviaCastoSessionHeaders();
    if (!session || !bridgedHeaders["x-casto-line"] || !bridgedHeaders["x-casto-badge"]) {
      return NextResponse.json(
        { logged_in: false },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }

    const siteMeta = extractSiteMetadataFromRequestHeaders(request.headers, "/api/auth/session");
    const result = await lexmaCastoRequest<Record<string, unknown>>(
      buildCurrentUserEndpointPath(),
      {
        method: "GET",
        session,
        siteMeta,
      }
    );

    if (!result.ok || !result.data) {
      const response = NextResponse.json(
        { logged_in: false },
        { status: result.status, headers: NO_STORE_HEADERS }
      );
      if (result.status === 401) {
        clearServerCastoSession(response, process.env.NODE_ENV === "production");
      }
      return response;
    }

    const rawUser = extractRawUserFromPayload(result.data);
    const sanitizedUser = sanitizeAuthUser(rawUser);
    if (!sanitizedUser) {
      const response = NextResponse.json(
        { logged_in: false },
        { status: 401, headers: NO_STORE_HEADERS }
      );
      clearServerCastoSession(response, process.env.NODE_ENV === "production");
      return response;
    }

    return NextResponse.json(
      { logged_in: true, user: sanitizedUser },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error("Session Route Error:", error instanceof Error ? error.message : "unknown");
    return NextResponse.json({ logged_in: false }, { status: 500, headers: NO_STORE_HEADERS });
  }
}

export async function POST(request: NextRequest) {
  const csrf = validateSameOriginRequest(request);
  if (!csrf.ok) {
    return NextResponse.json(
      { success: false, message: csrf.reason, errorCode: "CSRF_REJECTED" },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  try {
    const body = await request.json().catch(() => ({}));
    const rawLine = typeof body.line === "string" ? body.line.trim() : "";
    const rawBadge = typeof body.badge === "string" ? body.badge.trim() : "";
    const dashboardName =
      typeof body.dashboardName === "string" && body.dashboardName.trim()
        ? body.dashboardName.trim().slice(0, 64)
        : "web";
    const rememberMe = body.rememberMe !== false;

    if (!rawLine || !rawBadge) {
      return NextResponse.json(
        {
          success: false,
          message: "Both line and badge session credentials are required.",
          errorCode: "VALIDATION_ERROR",
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    if (/[\r\n\0\x01-\x1F\x7F]/.test(rawLine) || /[\r\n\0\x01-\x1F\x7F]/.test(rawBadge)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid characters in session credentials.",
          errorCode: "VALIDATION_ERROR",
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const castoLine = sanitizeHeaderValue(rawLine, 2048);
    const castoBadge = sanitizeHeaderValue(rawBadge, 2048);
    if (!castoLine || !castoBadge) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid session credentials.",
          errorCode: "VALIDATION_ERROR",
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    // Fail-closed: ALWAYS validate credentials against authoritative backend current-user endpoint
    // before establishing an HttpOnly session cookie.
    const siteMeta = extractSiteMetadataFromRequestHeaders(request.headers, "/api/auth/session");
    const verifyResult = await lexmaCastoRequest<Record<string, unknown>>(
      buildCurrentUserEndpointPath(),
      {
        method: "GET",
        session: { castoLine, castoBadge },
        siteMeta,
      }
    );

    if (!verifyResult.ok) {
      if (verifyResult.status === 401 || verifyResult.status === 403) {
        return NextResponse.json(
          {
            success: false,
            message: verifyResult.message || "OAuth session credentials were rejected by the backend.",
            errorCode: verifyResult.errorCode || "UNAUTHORIZED",
          },
          { status: verifyResult.status, headers: NO_STORE_HEADERS }
        );
      }

      return NextResponse.json(
        {
          success: false,
          message: verifyResult.message || "Unable to verify session with authentication service.",
          errorCode: verifyResult.errorCode || "BACKEND_ERROR",
        },
        { status: verifyResult.status || 502, headers: NO_STORE_HEADERS }
      );
    }

    const rawUserCandidate = extractRawUserFromPayload(verifyResult.data);
    const sanitizedUser = sanitizeAuthUser(rawUserCandidate);

    if (!sanitizedUser) {
      return NextResponse.json(
        {
          success: false,
          message: "Unable to verify authenticated learner profile.",
          errorCode: "UNAUTHORIZED",
        },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }

    const isProduction = process.env.NODE_ENV === "production";
    const response = NextResponse.json(
      {
        success: true,
        message: "Session established successfully.",
        data: sanitizedUser,
      },
      { status: 200, headers: NO_STORE_HEADERS }
    );

    setServerCastoSession(
      response,
      { castoLine, castoBadge },
      sanitizedUser.dashboardName || dashboardName,
      isProduction,
      rememberMe
    );

    // Clear one-time OAuth initiation transaction cookie after session establishment
    response.cookies.set(GOOGLE_OAUTH_TX_COOKIE, "", {
      httpOnly: true,
      secure: isProduction,
      sameSite: "lax",
      path: "/",
      maxAge: 0,
      expires: new Date(0),
    });

    return response;
  } catch (error) {
    console.error("Session Establishment Error:", error instanceof Error ? error.message : "unknown");
    return NextResponse.json(
      { success: false, message: "Failed to establish session." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function DELETE(request: NextRequest) {
  const csrf = validateSameOriginRequest(request);
  if (!csrf.ok) {
    return NextResponse.json(
      { success: false, message: csrf.reason, errorCode: "CSRF_REJECTED" },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }
  const response = NextResponse.json(
    { success: true, message: "Session cleared." },
    { headers: NO_STORE_HEADERS }
  );
  clearServerCastoSession(response, process.env.NODE_ENV === "production");
  return response;
}
