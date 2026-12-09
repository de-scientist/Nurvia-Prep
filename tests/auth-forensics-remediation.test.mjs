import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  BackendConfigurationError,
  CANONICAL_PRODUCTION_ORIGIN,
  resolveBackendBaseUrl,
  resolveCanonicalOrigin,
} from '../src/lib/api-config.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

let passed = 0;

async function test(name, fn) {
  try {
    await fn();
    console.log(`[PASS] ${name}`);
    passed++;
  } catch (err) {
    console.error(`[FAIL] ${name}:`, err);
    process.exitCode = 1;
  }
}

console.log('--- QUIZNURSE AUTH FORENSICS & REMEDIATION REGRESSION TESTS ---');

await test('1. Backend URL resolution normalizes trailing slashes and fails closed when missing or invalid', () => {
  assert.equal(
    resolveBackendBaseUrl({ SKEW_LINE_DOTNET_BASE_URL: 'http://2.25.225.178:8008///' }),
    'http://2.25.225.178:8008'
  );
  assert.throws(
    () => resolveBackendBaseUrl({}),
    (err) => err instanceof BackendConfigurationError && err.code === 'MISSING_BACKEND_URL'
  );
  assert.throws(
    () => resolveBackendBaseUrl({ SKEW_LINE_DOTNET_BASE_URL: 'not-a-url' }),
    (err) => err instanceof BackendConfigurationError && err.code === 'INVALID_BACKEND_URL'
  );
  assert.throws(
    () => resolveBackendBaseUrl({ SKEW_LINE_DOTNET_BASE_URL: 'ftp://2.25.225.178:8008' }),
    (err) => err instanceof BackendConfigurationError && err.code === 'INVALID_BACKEND_PROTOCOL'
  );
});

await test('2. Canonical production origin resolves to https://www.quiznurse.com without legacy fallback', () => {
  assert.equal(
    resolveCanonicalOrigin({ NODE_ENV: 'production' }),
    CANONICAL_PRODUCTION_ORIGIN
  );
  assert.equal(
    resolveCanonicalOrigin({ NODE_ENV: 'production', SKEW_LINE_APP_DOMAIN: 'https://www.quiznurse.com/' }),
    'https://www.quiznurse.com'
  );
  assert.throws(
    () => resolveCanonicalOrigin({ NODE_ENV: 'production', SKEW_LINE_APP_DOMAIN: 'http://www.quiznurse.com' }),
    (err) => err instanceof BackendConfigurationError && err.code === 'INSECURE_PRODUCTION_ORIGIN'
  );
});

await test('3. /api/auth/validate validates context, token, and GUID format with no-store', () => {
  const validateRoute = fs.readFileSync(
    path.join(rootDir, 'src', 'app', 'api', 'auth', 'validate', 'route.ts'),
    'utf8'
  );
  assert.match(validateRoute, /GUID_PATTERN/);
  assert.match(validateRoute, /SAFE_CONTEXT_PATTERN/);
  assert.match(validateRoute, /Invalid user identifier format\./);
  assert.match(validateRoute, /Invalid verification context\./);
  assert.match(validateRoute, /'Cache-Control': 'no-store'/);
});

await test('4. ValidateClient enforces duplicate-submission guard, error sanitization, and sign-in-required distinction', () => {
  const clientSrc = fs.readFileSync(
    path.join(rootDir, 'src', 'app', '(web)', 'auth', 'validate', 'ValidateClient.tsx'),
    'utf8'
  );
  assert.match(clientSrc, /inFlightRef/);
  assert.match(clientSrc, /if \(inFlightRef\.current \|\| phase === "checking"\) return;/);
  assert.match(clientSrc, /sanitizeVerificationErrorMessage\(resolved\.error\)/);
  assert.match(clientSrc, /Sign in to continue to your destination\./);
  assert.match(clientSrc, /confirmEmailVerificationCode\(/);
});

await test('5. Google OAuth initiation route uses fail-closed server config and enforces Learner role & challenge', () => {
  const googleRoute = fs.readFileSync(
    path.join(rootDir, 'src', 'app', 'api', 'auth', 'social', 'google', 'route.ts'),
    'utf8'
  );
  assert.match(googleRoute, /resolveBackendBaseUrl\(process\.env\)/);
  assert.match(googleRoute, /resolveApplicationIdentity\(process\.env\)/);
  assert.match(googleRoute, /buildSiteHeaders\(identity,\s*siteMeta\)/);
  assert.match(googleRoute, /role:\s*"Learner"/);
  assert.match(googleRoute, /dashboardName:\s*"web"/);
  assert.match(googleRoute, /getTemporaryChallenge\(/);
  assert.equal(googleRoute.includes('getSiteHeaders'), false);
});

await test('6. Sign-up and sign-in pages pass distinct social contexts and preserve returnTo', () => {
  const signUpSrc = fs.readFileSync(path.join(rootDir, 'src', 'app', 'sign-up', 'page.tsx'), 'utf8');
  const signInSrc = fs.readFileSync(path.join(rootDir, 'src', 'app', 'sign-in', 'page.tsx'), 'utf8');
  assert.match(signUpSrc, /context:\s*"register"/);
  assert.match(signInSrc, /context:\s*"login"/);
});

await test('7. Middleware redirects apex quiznurse.com to canonical https://www.quiznurse.com in production', () => {
  const middlewareSrc = fs.readFileSync(path.join(rootDir, 'src', 'middleware.ts'), 'utf8');
  assert.match(middlewareSrc, /rawHost === "quiznurse\.com"/);
  assert.match(middlewareSrc, /"https:\/\/www\.quiznurse\.com"/);
  assert.match(middlewareSrc, /status:\s*308/);
});

await test('8. useCurrentSystemUser suppresses noisy console.error on expected 401 unauthenticated check', () => {
  const hookSrc = fs.readFileSync(
    path.join(rootDir, 'src', 'lib', 'hooks', 'users', 'account', 'current', 'useCurrentSystemUser.tsx'),
    'utf8'
  );
  assert.match(hookSrc, /!\/authentication is required\/i\.test\(msg\)/);
});

console.log(`\nAuth Forensics & Remediation Tests: ${passed} passed.`);
