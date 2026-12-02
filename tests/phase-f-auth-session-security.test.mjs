import assert from 'node:assert/strict';
import fs from 'node:fs';

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`[PASS] ${name}`);
    passed++;
  } catch (err) {
    console.error(`[FAIL] ${name}`);
    console.error(err);
    failed++;
  }
}

console.log('=== PHASE F: AUTH SESSION & SECURITY HARDENING SUITE ===\n');

const sessionRouteSrc = fs.readFileSync('src/app/api/auth/session/route.ts', 'utf8');
const googleRouteSrc = fs.readFileSync('src/app/api/auth/social/google/route.ts', 'utf8');
const onetapRouteSrc = fs.readFileSync('src/app/api/auth/social/onetap/route.ts', 'utf8');
const seedRouteSrc = fs.readFileSync('src/app/api/users/seed/route.ts', 'utf8');
const middlewareSrc = fs.readFileSync('src/middleware.ts', 'utf8');
const nextConfigSrc = fs.readFileSync('next.config.ts', 'utf8');

test('1. POST /api/auth/session fails closed on ALL backend errors (no CONFIGURATION_ERROR bypass)', () => {
  assert.ok(!sessionRouteSrc.includes('verifyResult.errorCode !== "CONFIGURATION_ERROR"'));
  assert.ok(!sessionRouteSrc.includes('verifyResult.errorCode !== "MISSING_APP_IDENTITY"'));
  assert.ok(sessionRouteSrc.includes('if (!verifyResult.ok)'));
  assert.ok(sessionRouteSrc.includes('if (!sanitizedUser)'));
});

test('2. GET /api/auth/session uses server HttpOnly cookies only and sanitizes user payload', () => {
  assert.ok(sessionRouteSrc.includes('getServerCastoSession()'));
  assert.ok(!sessionRouteSrc.includes('request.headers.get("x-casto-line")'));
  assert.ok(!sessionRouteSrc.includes('request.headers.get("x-casto-badge")'));
  assert.ok(sessionRouteSrc.includes('sanitizeAuthUser'));
});

test('3. Google OAuth initiation enforces resolveBackendBaseUrl without HTTP fallback', () => {
  assert.ok(googleRouteSrc.includes('resolveBackendBaseUrl(process.env)'));
  assert.ok(!googleRouteSrc.includes('getBackendBaseUrl'));
  assert.ok(googleRouteSrc.includes('isAllowedGoogleProviderRedirectUrl'));
  assert.ok(googleRouteSrc.includes('GOOGLE_OAUTH_TX_COOKIE'));
  assert.ok(googleRouteSrc.includes('secure: isProduction'));
});

test('4. Google One Tap enforces resolveBackendBaseUrl, preflight OIDC validation, and hides internal errors', () => {
  assert.ok(onetapRouteSrc.includes('resolveBackendBaseUrl(process.env)'));
  assert.ok(!onetapRouteSrc.includes('getBackendBaseUrl'));
  assert.ok(onetapRouteSrc.includes('validateGoogleIdTokenClaims'));
  assert.ok(onetapRouteSrc.includes('if (!creds || !safeUser)'));
  assert.ok(onetapRouteSrc.includes('role: "Learner"'));
  assert.ok(!onetapRouteSrc.includes('const message = err instanceof Error ? err.message'));
});

test('5. /api/users/seed is blocked in production and requires CSRF + Superadmin in non-production', () => {
  assert.ok(seedRouteSrc.includes('process.env.NODE_ENV === "production"'));
  assert.ok(seedRouteSrc.includes('validateSameOriginRequest'));
  assert.ok(seedRouteSrc.includes('superadmin'));
  assert.ok(!seedRouteSrc.includes('console.log("Request body:"'));
});

test('6. Middleware sets Secure flag on x-site-session cookie in production', () => {
  assert.ok(middlewareSrc.includes('secure: process.env.NODE_ENV === "production"'));
});

test('7. next.config.ts defines production HTTP security headers', () => {
  assert.ok(nextConfigSrc.includes('X-Content-Type-Options'));
  assert.ok(nextConfigSrc.includes('X-Frame-Options'));
  assert.ok(nextConfigSrc.includes('Referrer-Policy'));
  assert.ok(nextConfigSrc.includes('Permissions-Policy'));
  assert.ok(nextConfigSrc.includes('Strict-Transport-Security'));
});

console.log(`\nResults: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
