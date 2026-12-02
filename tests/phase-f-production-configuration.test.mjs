import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  BackendConfigurationError,
  resolveBackendBaseUrl,
  resolveCanonicalOrigin,
  validateServerConfiguration,
  getSkewLineServerConfig,
} from '../src/lib/api-config.mjs';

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

console.log('=== PHASE F: PRODUCTION CONFIGURATION & HTTPS ENFORCEMENT SUITE ===\n');

test('1. Production rejects HTTP SKEW_LINE_DOTNET_BASE_URL (prevents insecure production traffic)', () => {
  assert.throws(
    () =>
      resolveBackendBaseUrl({
        NODE_ENV: 'production',
        SKEW_LINE_ACTIVE_BACKEND: 'dotnet',
        SKEW_LINE_DOTNET_BASE_URL: 'http://108.61.9.189:8008',
      }),
    (err) => err instanceof BackendConfigurationError && err.code === 'INSECURE_PRODUCTION_ORIGIN'
  );
});

test('2. Production accepts valid HTTPS SKEW_LINE_DOTNET_BASE_URL', () => {
  const url = resolveBackendBaseUrl({
    NODE_ENV: 'production',
    SKEW_LINE_ACTIVE_BACKEND: 'dotnet',
    SKEW_LINE_DOTNET_BASE_URL: 'https://explicitbackend.com/',
  });
  assert.equal(url, 'https://explicitbackend.com');
});

test('3. Complete production server config validates cleanly with HTTPS backend + canonical domain + app key', () => {
  const cfg = validateServerConfiguration({
    NODE_ENV: 'production',
    SKEW_LINE_ACTIVE_BACKEND: 'dotnet',
    SKEW_LINE_DOTNET_BASE_URL: 'https://explicitbackend.com',
    SKEW_LINE_APP_DOMAIN: 'https://www.quiznurse.com',
    SKEW_LINE_APP_KEY: 'prod-app-key-placeholder',
    SKEW_LINE_APP_NAME: 'QuizNurse',
  });
  assert.equal(cfg.backendBaseUrl, 'https://explicitbackend.com');
  assert.equal(cfg.appDomain, 'https://www.quiznurse.com');
  assert.equal(cfg.appName, 'QuizNurse');
});

test('4. getSkewLineServerConfig never returns raw appKey', () => {
  const meta = getSkewLineServerConfig({
    NODE_ENV: 'production',
    SKEW_LINE_ACTIVE_BACKEND: 'dotnet',
    SKEW_LINE_DOTNET_BASE_URL: 'https://explicitbackend.com',
    SKEW_LINE_APP_DOMAIN: 'https://www.quiznurse.com',
    SKEW_LINE_APP_KEY: 'super-secret-key',
  });
  assert.equal(meta.appKeyConfigured, true);
  assert.equal(meta.isHttps, true);
  assert.equal('appKey' in meta, false);
});

test('5. Production canonical origin resolves to https://www.quiznurse.com and rejects localhost', () => {
  assert.equal(
    resolveCanonicalOrigin({ NODE_ENV: 'production', SKEW_LINE_APP_DOMAIN: 'https://www.quiznurse.com' }),
    'https://www.quiznurse.com'
  );
  assert.equal(
    resolveCanonicalOrigin({ NODE_ENV: 'production' }),
    'https://www.quiznurse.com'
  );
  assert.throws(
    () => resolveCanonicalOrigin({ NODE_ENV: 'production', SKEW_LINE_APP_DOMAIN: 'http://localhost:3000' }),
    (err) => err instanceof BackendConfigurationError && err.code === 'INVALID_PRODUCTION_ORIGIN'
  );
});

test('6. /api/health route exists and enforces no-store without leaking secrets', () => {
  const healthSrc = fs.readFileSync('src/app/api/health/route.ts', 'utf8');
  assert.ok(healthSrc.includes('getSkewLineServerConfig'));
  assert.ok(healthSrc.includes('no-store'));
  assert.ok(!healthSrc.includes('SKEW_LINE_APP_KEY'));
});

console.log(`\nResults: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
