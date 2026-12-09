import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  BackendConfigurationError,
  CANONICAL_PRODUCTION_ORIGIN,
  getSkewLineServerConfig,
  isHttpsBackendUrl,
  resolveBackendBaseUrl,
  resolveCanonicalOrigin,
  validateServerConfiguration,
} from '../src/lib/api-config.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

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

console.log('=== QUIZNURSE PRODUCTION HTTP BACKEND COMPATIBILITY & RECOVERY SUITE ===\n');

test('1. Production HTTP backend URL (http://2.25.225.178:8008) is accepted without protocol upgrade', () => {
  const env = {
    NODE_ENV: 'production',
    SKEW_LINE_ACTIVE_BACKEND: 'dotnet',
    SKEW_LINE_DOTNET_BASE_URL: 'http://2.25.225.178:8008',
    SKEW_LINE_APP_KEY: 'test-app-key',
    SKEW_LINE_APP_DOMAIN: 'https://www.quiznurse.com',
  };

  const resolved = resolveBackendBaseUrl(env);
  assert.equal(resolved, 'http://2.25.225.178:8008');
  assert.equal(isHttpsBackendUrl(resolved), false);

  const validated = validateServerConfiguration(env);
  assert.equal(validated.backendBaseUrl, 'http://2.25.225.178:8008');
  assert.equal(validated.appDomain, 'https://www.quiznurse.com');

  const serverCfg = getSkewLineServerConfig(env);
  assert.equal(serverCfg.backendBaseUrl, 'http://2.25.225.178:8008');
  assert.equal(serverCfg.isHttps, false);
});

test('2. Production HTTPS backend URL is accepted', () => {
  const env = {
    NODE_ENV: 'production',
    SKEW_LINE_ACTIVE_BACKEND: 'dotnet',
    SKEW_LINE_DOTNET_BASE_URL: 'https://api.quiznurse.com/',
    SKEW_LINE_APP_KEY: 'test-app-key',
    SKEW_LINE_APP_DOMAIN: 'https://www.quiznurse.com',
  };

  const resolved = resolveBackendBaseUrl(env);
  assert.equal(resolved, 'https://api.quiznurse.com');
  assert.equal(isHttpsBackendUrl(resolved), true);
});

test('3. Invalid backend URL is rejected', () => {
  assert.throws(
    () =>
      resolveBackendBaseUrl({
        NODE_ENV: 'production',
        SKEW_LINE_DOTNET_BASE_URL: 'not-a-valid-url',
      }),
    (err) => err instanceof BackendConfigurationError && err.code === 'INVALID_BACKEND_URL'
  );
});

test('4. Unsupported protocol is rejected', () => {
  for (const badUrl of ['ftp://2.25.225.178:8008', 'ws://2.25.225.178:8008', 'file:///etc/passwd']) {
    assert.throws(
      () =>
        resolveBackendBaseUrl({
          NODE_ENV: 'production',
          SKEW_LINE_DOTNET_BASE_URL: badUrl,
        }),
      (err) => err instanceof BackendConfigurationError && err.code === 'INVALID_BACKEND_PROTOCOL'
    );
  }
});

test('5. Missing backend URL throws explicit configuration error', () => {
  assert.throws(
    () => resolveBackendBaseUrl({ NODE_ENV: 'production' }),
    (err) => err instanceof BackendConfigurationError && err.code === 'MISSING_BACKEND_URL'
  );
  assert.throws(
    () =>
      resolveBackendBaseUrl({
        NODE_ENV: 'production',
        SKEW_LINE_DOTNET_BASE_URL: '<VERIFIED_DOTNET_BASE_URL>',
      }),
    (err) => err instanceof BackendConfigurationError && err.code === 'MISSING_BACKEND_URL'
  );
});

test('6. Public QuizNurse HTTP request retains HTTPS enforcement and canonical host redirect', () => {
  assert.equal(resolveCanonicalOrigin({ NODE_ENV: 'production' }), CANONICAL_PRODUCTION_ORIGIN);
  assert.throws(
    () =>
      resolveCanonicalOrigin({
        NODE_ENV: 'production',
        SKEW_LINE_APP_DOMAIN: 'http://www.quiznurse.com',
      }),
    (err) => err instanceof BackendConfigurationError && err.code === 'INSECURE_PRODUCTION_ORIGIN'
  );

  const middlewareSrc = fs.readFileSync(path.join(rootDir, 'src', 'middleware.ts'), 'utf8');
  assert.match(middlewareSrc, /rawHost === "quiznurse\.com"/);
  assert.match(middlewareSrc, /"https:\/\/www\.quiznurse\.com"/);
  assert.match(middlewareSrc, /status:\s*308/);
});

test('7. Strata routes use configured external backend via lexmaCastoRequest', () => {
  const clientSrc = fs.readFileSync(path.join(rootDir, 'src', 'lib', 'lexmacasto', 'client.ts'), 'utf8');
  assert.match(clientSrc, /validateServerConfiguration\(process\.env\)/);
  assert.match(clientSrc, /const targetUrl = `\$\{config\.backendBaseUrl\}\$\{safePath\}`/);

  const curriculumRouteSrc = fs.readFileSync(
    path.join(rootDir, 'src', 'app', 'api', 'strata', 'curriculum-index', 'route.ts'),
    'utf8'
  );
  assert.match(curriculumRouteSrc, /getAuthorizedStudyLibraryIndex/);

  const strataResourceRouteSrc = fs.readFileSync(
    path.join(rootDir, 'src', 'app', 'api', 'strata', '[resource]', 'route.ts'),
    'utf8'
  );
  assert.match(strataResourceRouteSrc, /lexmaCastoRequest/);
  assert.match(strataResourceRouteSrc, /getAuthorizedStudyLibraryIndex/);
});

test('8. Authentication routes use existing backend session mechanism (HttpOnly cookies + lexmaCastoRequest)', () => {
  const meRouteSrc = fs.readFileSync(
    path.join(rootDir, 'src', 'app', 'api', 'auth', 'me', 'route.ts'),
    'utf8'
  );
  assert.match(meRouteSrc, /getServerCastoSession/);
  assert.match(meRouteSrc, /lexmaCastoRequest/);

  const loginRouteSrc = fs.readFileSync(
    path.join(rootDir, 'src', 'app', 'api', 'auth', 'login', 'route.ts'),
    'utf8'
  );
  assert.match(loginRouteSrc, /lexmaCastoRequest/);
  assert.match(loginRouteSrc, /setServerCastoSession/);
  assert.match(loginRouteSrc, /validateSameOriginRequest/);

  const sessionRouteSrc = fs.readFileSync(
    path.join(rootDir, 'src', 'app', 'api', 'auth', 'session', 'route.ts'),
    'utf8'
  );
  assert.match(sessionRouteSrc, /getServerCastoSession/);
  assert.match(sessionRouteSrc, /lexmaCastoRequest/);
});

test('9. Upstream 401 and 5xx are correctly distinguished in client and /api/auth/me', () => {
  const clientSrc = fs.readFileSync(path.join(rootDir, 'src', 'lib', 'lexmacasto', 'client.ts'), 'utf8');
  assert.match(clientSrc, /if \(status === 401\) return 'UNAUTHORIZED';/);
  assert.match(clientSrc, /if \(status >= 500\) return 'BACKEND_ERROR';/);

  const meRouteSrc = fs.readFileSync(
    path.join(rootDir, 'src', 'app', 'api', 'auth', 'me', 'route.ts'),
    'utf8'
  );
  // 401 clears session cookies; 5xx preserves session cookies
  assert.match(meRouteSrc, /if \(result\.status === 401\)\s*\{\s*clearServerCastoSession\(response\);/);
  assert.match(meRouteSrc, /\{\s*status:\s*result\.status,\s*headers:\s*NO_STORE_HEADERS\s*\}/);

  const apiClientSrc = fs.readFileSync(path.join(rootDir, 'src', 'lib', 'api-client.ts'), 'utf8');
  assert.match(apiClientSrc, /parseApiResponse/);
});

test('10. AI Tutor continues using Next.js and Gemini independently of .NET backend', () => {
  const aiTutorSrc = fs.readFileSync(
    path.join(rootDir, 'src', 'app', 'api', 'ai-tutor', 'chat', 'route.ts'),
    'utf8'
  );
  assert.match(aiTutorSrc, /@google\/genai/);
  assert.match(aiTutorSrc, /resolveAiProviderConfig/);
  assert.equal(aiTutorSrc.includes('lexmaCastoRequest'), false);
});

console.log(`\nResults: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
