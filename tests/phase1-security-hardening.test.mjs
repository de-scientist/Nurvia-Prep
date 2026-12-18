import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  BackendConfigurationError,
  resolveBackendBaseUrl,
  validateServerConfiguration,
} from '../src/lib/api-config.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

let passed = 0;

function test(name, fn) {
  fn();
  console.log(`[PASS] ${name}`);
  passed++;
}

console.log('=== PHASE 1: SECURITY HARDENING & PROXY STANDARDIZATION ===');

test('1. /api/system/backends requires authentication, staff role, and never exposes raw backend URLs', () => {
  const src = fs.readFileSync(
    path.join(rootDir, 'src', 'app', 'api', 'system', 'backends', 'route.ts'),
    'utf8'
  );
  assert.match(src, /getServerCastoSession/);
  assert.match(src, /STAFF_ROLES\.has\(user\.role(?:\.toLowerCase\(\))?\)/);
  assert.match(src, /status:\s*401/);
  assert.match(src, /status:\s*403/);
  assert.match(src, /Cache-Control.*no-store/);
  assert.equal(src.includes('SKEW_LINE_DOTNET_BASE_URL ??'), false);
  assert.equal(src.includes('backends:'), false);
});

test('2. Production backend transport accepts intentional HTTP backend URL while retaining optional requireHttps guard', () => {
  const prodHttp = validateServerConfiguration({
    NODE_ENV: 'production',
    SKEW_LINE_DOTNET_BASE_URL: 'http://2.25.225.178:8008',
    SKEW_LINE_APP_KEY: 'key',
    SKEW_LINE_APP_DOMAIN: 'https://www.quiznurse.com',
  });
  assert.equal(prodHttp.backendBaseUrl, 'http://2.25.225.178:8008');

  assert.throws(
    () =>
      validateServerConfiguration(
        {
          NODE_ENV: 'production',
          SKEW_LINE_DOTNET_BASE_URL: 'http://2.25.225.178:8008',
          SKEW_LINE_APP_KEY: 'key',
          SKEW_LINE_APP_DOMAIN: 'https://www.quiznurse.com',
        },
        { requireHttps: true }
      ),
    (err) => err instanceof BackendConfigurationError && err.code === 'INSECURE_PRODUCTION_ORIGIN'
  );

  assert.equal(
    resolveBackendBaseUrl({
      NODE_ENV: 'development',
      SKEW_LINE_DOTNET_BASE_URL: 'http://localhost:8008',
    }),
    'http://localhost:8008'
  );

  assert.equal(
    resolveBackendBaseUrl({
      NODE_ENV: 'production',
      SKEW_LINE_DOTNET_BASE_URL: 'https://api.quiznurse.com/',
    }),
    'https://api.quiznurse.com'
  );
});

test('3. /api/users/user and /api/auth/recovery/social use lexmaCastoRequest with CSRF checks and no credential logging', () => {
  const userRoute = fs.readFileSync(
    path.join(rootDir, 'src', 'app', 'api', 'users', 'user', 'route.ts'),
    'utf8'
  );
  assert.match(userRoute, /lexmaCastoRequest/);
  assert.match(userRoute, /validateSameOriginRequest/);
  assert.equal(userRoute.includes('console.log('), false);

  const socialRecoveryRoute = fs.readFileSync(
    path.join(rootDir, 'src', 'app', 'api', 'auth', 'recovery', 'social', 'route.ts'),
    'utf8'
  );
  assert.match(socialRecoveryRoute, /lexmaCastoRequest/);
  assert.match(socialRecoveryRoute, /validateSameOriginRequest/);
  assert.equal(socialRecoveryRoute.includes('console.log('), false);
});

console.log(`Phase 1 Security Hardening Tests: ${passed} passed.`);
