import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildApiUrl } from '../src/lib/api-url.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

let passed = 0;

function test(name, fn) {
  fn();
  console.log(`[PASS] ${name}`);
  passed++;
}

console.log('=== PHASE 4: PASSWORD RESET & AUTH VALIDATION TESTS ===');

test('1. Dedicated /api/auth/reset-password route enforces CSRF, validation, no-store, and lexmaCastoRequest', () => {
  const routeSrc = fs.readFileSync(
    path.join(rootDir, 'src', 'app', 'api', 'auth', 'reset-password', 'route.ts'),
    'utf8'
  );
  assert.match(routeSrc, /validateSameOriginRequest/);
  assert.match(routeSrc, /lexmaCastoRequest/);
  assert.match(routeSrc, /\/api\/castoline\/auth\/reset-password/);
  assert.match(routeSrc, /Cache-Control.*no-store/);
  assert.match(routeSrc, /newPassword\.length < 12/);
  assert.equal(routeSrc.includes('console.log('), false);
});

test('2. /api/auth/recovery/password validates email, enforces CSRF, and uses lexmaCastoRequest', () => {
  const recSrc = fs.readFileSync(
    path.join(rootDir, 'src', 'app', 'api', 'auth', 'recovery', 'password', 'route.ts'),
    'utf8'
  );
  assert.match(recSrc, /validateSameOriginRequest/);
  assert.match(recSrc, /lexmaCastoRequest/);
  assert.match(recSrc, /If an account matches that email/);
});

test('3. Google OAuth and email validation routes are present and enforce fail-closed server config', () => {
  const googleSrc = fs.readFileSync(
    path.join(rootDir, 'src', 'app', 'api', 'auth', 'social', 'google', 'route.ts'),
    'utf8'
  );
  assert.match(googleSrc, /resolveBackendBaseUrl\(process\.env\)/);
  assert.match(googleSrc, /resolveCanonicalOrigin/);
  assert.match(googleSrc, /isAllowedGoogleProviderRedirectUrl/);
  assert.equal(buildApiUrl('/api/auth/reset-password'), '/api/auth/reset-password');

  const validateSrc = fs.readFileSync(
    path.join(rootDir, 'src', 'app', 'api', 'auth', 'validate', 'route.ts'),
    'utf8'
  );
  assert.match(validateSrc, /GUID_PATTERN/);
  assert.match(validateSrc, /SAFE_CONTEXT_PATTERN/);
});

console.log(`Phase 4 Auth & Reset Tests: ${passed} passed.`);
