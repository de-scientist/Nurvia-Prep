import { NextRequest, NextResponse } from "next/server";
import { buildCurrentUserEndpointPath } from "@/lib/lexmacasto/contracts";
import {
  extractRawUserFromPayload,
  extractSiteMetadataFromRequestHeaders,
  lexmaCastoRequest,
  sanitizeAuthUser,
} from "@/lib/lexmacasto/client";
import { getServerCastoSession, validateSameOriginRequest } from "@/lib/lexmacasto/session";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
  Pragma: "no-cache",
};

export interface SeedDeveloperResponse {
  message?: string;
  error?: string;
}

export async function POST(req: NextRequest) {
  // Never permit developer seeding in production
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json(
      { success: false, errorCode: "FORBIDDEN", message: "This operation is disabled in production." },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  const csrf = validateSameOriginRequest(req);
  if (!csrf.ok) {
    return NextResponse.json(
      { success: false, errorCode: "CSRF_REJECTED", message: csrf.reason },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  const session = await getServerCastoSession();
  if (!session) {
    return NextResponse.json(
      { success: false, errorCode: "UNAUTHORIZED", message: "Authentication is required." },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  const siteMeta = extractSiteMetadataFromRequestHeaders(req.headers, "/api/users/seed");
  const userRes = await lexmaCastoRequest<Record<string, unknown>>(buildCurrentUserEndpointPath(), {
    method: "GET",
    session,
    siteMeta,
  });

  const verifiedUser = sanitizeAuthUser(extractRawUserFromPayload(userRes.data));
  if (!userRes.ok || !verifiedUser) {
    return NextResponse.json(
      { success: false, errorCode: "UNAUTHORIZED", message: "Unable to verify active session." },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  if (verifiedUser.role.toLowerCase() !== "superadmin") {
    return NextResponse.json(
      { success: false, errorCode: "FORBIDDEN", message: "Superadmin authorization is required." },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  const body = await req.json().catch(() => ({}));
  const result = await lexmaCastoRequest<SeedDeveloperResponse>(
    "/api/castoline/system/user/developer/seed",
    {
      method: "POST",
      body,
      session,
      siteMeta,
    }
  );

  if (!result.ok) {
    return NextResponse.json(
      { success: false, message: result.message, errorCode: result.errorCode },
      { status: result.status, headers: NO_STORE_HEADERS }
    );
  }

  return NextResponse.json(
    result.data ?? { success: true, message: result.message },
    { status: result.status, headers: NO_STORE_HEADERS }
  );
}
