import { NextResponse } from "next/server";
import {
  BackendConfigurationError,
  getSkewLineServerConfig,
  resolveCanonicalOrigin,
} from "@/lib/api-config.mjs";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
  Pragma: "no-cache",
};

/**
 * Production health & readiness endpoint.
 * Returns non-secret runtime configuration status without exposing credentials or backend IPs.
 */
export async function GET() {
  let canonicalOrigin: string | null = null;
  let originOk = false;
  try {
    canonicalOrigin = resolveCanonicalOrigin(process.env);
    originOk = true;
  } catch {
    originOk = false;
  }

  try {
    const cfg = getSkewLineServerConfig(process.env);
    const googleClientId = (process.env.SKEW_LINE_GOOGLE_CLIENT_ID || "").trim();
    const googleClientConfigured =
      Boolean(googleClientId) &&
      !googleClientId.startsWith("your-") &&
      !googleClientId.startsWith("<");

    const ready =
      originOk &&
      cfg.appDomainConfigured &&
      cfg.appKeyConfigured &&
      (process.env.NODE_ENV !== "production" || cfg.isHttps);

    return NextResponse.json(
      {
        status: ready ? "ok" : "degraded",
        environment: process.env.NODE_ENV || "development",
        canonicalOrigin,
        backend: {
          active: cfg.activeBackend,
          isHttps: cfg.isHttps,
          appDomainConfigured: cfg.appDomainConfigured,
          appKeyConfigured: cfg.appKeyConfigured,
        },
        auth: {
          googleClientConfigured,
        },
        timestamp: new Date().toISOString(),
      },
      { status: ready ? 200 : 503, headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    return NextResponse.json(
      {
        status: "error",
        errorCode: err instanceof BackendConfigurationError ? err.code : "CONFIGURATION_ERROR",
        message: "Backend production configuration is incomplete.",
        timestamp: new Date().toISOString(),
      },
      { status: 503, headers: NO_STORE_HEADERS }
    );
  }
}
