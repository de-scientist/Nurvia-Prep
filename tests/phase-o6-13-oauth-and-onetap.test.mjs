import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const repoRoot = process.cwd();

function read(relPath) {
  return fs.readFileSync(path.join(repoRoot, relPath), "utf8");
}

test("O6.13.1: Google One Tap page enforces duplicate-submission guard, safe returnTo, and verification routing", () => {
  const oneTapSrc = read("src/app/(web)/auth/onetap/page.tsx");

  assert.ok(
    oneTapSrc.includes("inFlightRef"),
    "One Tap page must guard against duplicate concurrent credential submissions"
  );
  assert.ok(
    oneTapSrc.includes("sanitizeInternalDestination"),
    "One Tap page must sanitize returnTo/redirectPath/next destinations"
  );
  assert.ok(
    oneTapSrc.includes('DEFAULT_LANDING_PATH = "/learner"'),
    "One Tap page must default landing destination to /learner"
  );
  assert.ok(
    oneTapSrc.includes("window.location.assign(safeDestination)"),
    "One Tap page must perform full navigation after HttpOnly session cookie issuance"
  );
  assert.ok(
    oneTapSrc.includes("emailVerified === false"),
    "One Tap page must route unverified accounts to /auth/validate"
  );
  assert.ok(
    oneTapSrc.includes("One Tap is not configured."),
    "One Tap page must preserve graceful configuration fallback message"
  );
});

test("O6.13.2: socialService OneTapLoginResponse types user and message fields", () => {
  const socialServiceSrc = read("src/lib/services/auth/socialService.ts");

  assert.ok(
    /interface OneTapLoginResponse[\s\S]*?user\?:/.test(socialServiceSrc),
    "OneTapLoginResponse must include optional user field"
  );
  assert.ok(
    /interface OneTapLoginResponse[\s\S]*?message\?:/.test(socialServiceSrc),
    "OneTapLoginResponse must include optional message field"
  );
});

test("O6.13.3: Google OAuth initiation and One Tap backend routes share fail-closed config and no-store headers", () => {
  const googleRoute = read("src/app/api/auth/social/google/route.ts");
  const oneTapRoute = read("src/app/api/auth/social/onetap/route.ts");

  assert.ok(googleRoute.includes("resolveBackendBaseUrl"), "Google route must use resolveBackendBaseUrl");
  assert.ok(googleRoute.includes("GOOGLE_OAUTH_TX_COOKIE"), "Google route must issue transaction cookie");
  assert.ok(oneTapRoute.includes("resolveBackendBaseUrl"), "One Tap route must use resolveBackendBaseUrl");
  assert.ok(oneTapRoute.includes("validateSameOriginRequest"), "One Tap route must enforce CSRF");
  assert.ok(oneTapRoute.includes("validateGoogleIdTokenClaims"), "One Tap route must preflight-validate OIDC claims");
});
