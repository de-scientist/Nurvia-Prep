import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { registerHooks } from 'node:module';
import ts from 'typescript';

const repoRoot = process.cwd();

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'server-only') {
      return { url: 'data:text/javascript,export default {};', shortCircuit: true };
    }
    if (specifier === 'next/server') {
      return nextResolve('next/server.js', context);
    }
    if (specifier === 'next/headers') {
      return {
        url:
          'data:text/javascript,' +
          encodeURIComponent(`
            export async function cookies() { return { get: () => undefined }; }
            export async function headers() { return new Headers(); }
          `),
        shortCircuit: true,
      };
    }
    if (specifier.startsWith('@/')) {
      const base = path.resolve(repoRoot, 'src', specifier.slice(2));
      for (const ext of ['', '.ts', '.tsx', '.mjs', '.js']) {
        const candidate = ext ? `${base}${ext}` : base;
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
          return {
            url: new URL(`file:///${candidate.replace(/\\/g, '/')}`).href,
            shortCircuit: true,
          };
        }
      }
    }
    if (
      (specifier.startsWith('./') || specifier.startsWith('../')) &&
      context.parentURL?.startsWith('file://')
    ) {
      const parentDir = path.dirname(
        new URL(context.parentURL).pathname.replace(/^\/([A-Za-z]:)/, '$1')
      );
      const base = path.resolve(parentDir, specifier);
      for (const ext of ['', '.ts', '.tsx', '.mjs', '.js']) {
        const candidate = ext && !base.endsWith(ext) ? `${base}${ext}` : base;
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
          return {
            url: new URL(`file:///${candidate.replace(/\\/g, '/')}`).href,
            shortCircuit: true,
          };
        }
      }
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url.endsWith('.ts') || url.endsWith('.tsx')) {
      const filePath = new URL(url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
      const source = fs.readFileSync(filePath, 'utf8');
      const compiled = ts.transpileModule(source, {
        compilerOptions: {
          module: ts.ModuleKind.ESNext,
          target: ts.ScriptTarget.ES2022,
          jsx: ts.JsxEmit.ReactJSX,
          esModuleInterop: true,
        },
        fileName: filePath,
      });
      return { format: 'module', source: compiled.outputText, shortCircuit: true };
    }
    return nextLoad(url, context);
  },
});

const {
  isAllowedGoogleProviderRedirectUrl,
  serializeOAuthTransaction,
  parseOAuthTransaction,
  decodeJwtPayloadForPreflight,
  validateGoogleIdTokenClaims,
  classifyGoogleAuthError,
} = await import('@/lib/auth/google-oauth');

function makeUnsignedJwt(payload) {
  const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${header}.${body}.fakesig`;
}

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

console.log('=== PHASE F: GOOGLE AUTHENTICATION TEST SUITE ===\n');

// 1. Provider redirect URL allowlisting
test('1.1 Allows official https://accounts.google.com OAuth initiation URL', () => {
  assert.equal(
    isAllowedGoogleProviderRedirectUrl(
      'https://accounts.google.com/o/oauth2/v2/auth?client_id=abc&response_type=code&scope=openid%20email%20profile',
      'https://www.quiznurse.com'
    ),
    true
  );
});

test('1.2 Allows canonical /auth/social/complete callback URL', () => {
  assert.equal(
    isAllowedGoogleProviderRedirectUrl(
      'https://www.quiznurse.com/auth/social/complete?error=access_denied',
      'https://www.quiznurse.com'
    ),
    true
  );
});

test('1.3 Rejects untrusted external hosts, HTTP, javascript:, and embedded credentials', () => {
  assert.equal(isAllowedGoogleProviderRedirectUrl('https://evil.example/oauth', 'https://www.quiznurse.com'), false);
  assert.equal(isAllowedGoogleProviderRedirectUrl('http://accounts.google.com/o/oauth2/v2/auth', 'https://www.quiznurse.com'), false);
  assert.equal(isAllowedGoogleProviderRedirectUrl('javascript:alert(1)', 'https://www.quiznurse.com'), false);
  assert.equal(isAllowedGoogleProviderRedirectUrl('https://user:pass@accounts.google.com/auth', 'https://www.quiznurse.com'), false);
  assert.equal(isAllowedGoogleProviderRedirectUrl('https://www.quiznurse.com/other-route', 'https://www.quiznurse.com'), false);
});

// 2. OAuth state/transaction cookie serialization & expiry
test('2.1 Serializes and parses valid OAuth transaction within TTL', () => {
  const now = Date.now();
  const raw = serializeOAuthTransaction({
    state: 'state-1234',
    context: 'login',
    returnTo: '/learner/library/pharmacology',
    issuedAt: now,
  });
  const parsed = parseOAuthTransaction(raw, now + 30_000);
  assert.deepEqual(parsed, {
    state: 'state-1234',
    context: 'login',
    returnTo: '/learner/library/pharmacology',
    issuedAt: now,
  });
});

test('2.2 Rejects expired or malformed OAuth transaction state', () => {
  const now = Date.now();
  const raw = serializeOAuthTransaction({
    state: 'state-expired',
    context: 'register',
    returnTo: '/learner',
    issuedAt: now - 700_000,
  });
  assert.equal(parseOAuthTransaction(raw, now), null);
  assert.equal(parseOAuthTransaction('not-json', now), null);
  assert.equal(parseOAuthTransaction('{}', now), null);
});

// 3. OIDC ID Token claim validation
const nowSec = Math.floor(Date.now() / 1000);

test('3.1 Accepts valid Google ID token with verified email', () => {
  const jwt = makeUnsignedJwt({
    iss: 'https://accounts.google.com',
    aud: 'quiznurse-client-id.apps.googleusercontent.com',
    sub: '112233445566',
    email: 'nurse@example.com',
    email_verified: true,
    nonce: 'nonce-abc',
    exp: nowSec + 3600,
  });
  const claims = decodeJwtPayloadForPreflight(jwt);
  const res = validateGoogleIdTokenClaims(claims, {
    expectedAudience: 'quiznurse-client-id.apps.googleusercontent.com',
    expectedNonce: 'nonce-abc',
    nowSeconds: nowSec,
  });
  assert.equal(res.valid, true);
  assert.equal(res.emailVerified, true);
});

test('3.2 Rejects invalid token format', () => {
  assert.equal(decodeJwtPayloadForPreflight('not.a.valid.jwt.here'), null);
  const res = validateGoogleIdTokenClaims(null);
  assert.equal(res.valid, false);
  assert.equal(res.errorCode, 'INVALID_TOKEN_FORMAT');
});

test('3.3 Rejects untrusted issuer', () => {
  const res = validateGoogleIdTokenClaims({
    iss: 'https://evil-issuer.example',
    aud: 'client-1',
    sub: '123',
    exp: nowSec + 3600,
  }, { nowSeconds: nowSec });
  assert.equal(res.valid, false);
  assert.equal(res.errorCode, 'INVALID_ISSUER');
});

test('3.4 Rejects mismatched audience', () => {
  const res = validateGoogleIdTokenClaims({
    iss: 'https://accounts.google.com',
    aud: 'other-app.apps.googleusercontent.com',
    sub: '123',
    exp: nowSec + 3600,
  }, { expectedAudience: 'quiznurse.apps.googleusercontent.com', nowSeconds: nowSec });
  assert.equal(res.valid, false);
  assert.equal(res.errorCode, 'INVALID_AUDIENCE');
});

test('3.5 Rejects expired ID token', () => {
  const res = validateGoogleIdTokenClaims({
    iss: 'https://accounts.google.com',
    aud: 'client-1',
    sub: '123',
    exp: nowSec - 120,
  }, { nowSeconds: nowSec });
  assert.equal(res.valid, false);
  assert.equal(res.errorCode, 'TOKEN_EXPIRED');
});

test('3.6 Rejects mismatched nonce', () => {
  const res = validateGoogleIdTokenClaims({
    iss: 'https://accounts.google.com',
    aud: 'client-1',
    sub: '123',
    nonce: 'wrong-nonce',
    exp: nowSec + 3600,
  }, { expectedNonce: 'expected-nonce', nowSeconds: nowSec });
  assert.equal(res.valid, false);
  assert.equal(res.errorCode, 'INVALID_NONCE');
});

test('3.7 Never treats unverified or omitted email_verified as verified', () => {
  const resFalse = validateGoogleIdTokenClaims({
    iss: 'https://accounts.google.com',
    aud: 'client-1',
    sub: '123',
    email: 'unverified@example.com',
    email_verified: false,
    exp: nowSec + 3600,
  }, { nowSeconds: nowSec });
  assert.equal(resFalse.valid, true);
  assert.equal(resFalse.emailVerified, false);

  const resOmitted = validateGoogleIdTokenClaims({
    iss: 'https://accounts.google.com',
    aud: 'client-1',
    sub: '123',
    email: 'missing-claim@example.com',
    exp: nowSec + 3600,
  }, { nowSeconds: nowSec });
  assert.equal(resOmitted.valid, true);
  assert.equal(resOmitted.emailVerified, false);
});

// 4. Error classification & UX safety (no raw OAuth error leakage)
test('4.1 Classifies cancellation, expiry, account-linking, collision, unverified, config, and network errors safely', () => {
  assert.equal(classifyGoogleAuthError('access_denied').code, 'CANCELLED');
  assert.equal(classifyGoogleAuthError('invalid_state_expired').code, 'STATE_OR_EXPIRED');
  assert.equal(classifyGoogleAuthError('email_exists_password_account').code, 'ACCOUNT_LINKING_REQUIRED');
  assert.equal(classifyGoogleAuthError('google_identity_already_linked_to_another').code, 'ALREADY_LINKED_ELSEWHERE');
  assert.equal(classifyGoogleAuthError('email_not_verified').code, 'EMAIL_UNVERIFIED');
  assert.equal(classifyGoogleAuthError('redirect_uri_mismatch').code, 'PROVIDER_CONFIG_ERROR');
  assert.equal(classifyGoogleAuthError('ECONNREFUSED network timeout').code, 'NETWORK_ERROR');
  assert.equal(classifyGoogleAuthError('session_rejected').code, 'SESSION_ERROR');

  // Unknown raw error with internal stack details must NOT be echoed to learner
  const unknown = classifyGoogleAuthError('System.NullReferenceException at AuthController.cs:42');
  assert.equal(unknown.code, 'CALLBACK_ERROR');
  assert.ok(!unknown.message.includes('NullReferenceException'));
  assert.ok(!unknown.message.includes('AuthController'));
});

// 5. UI & route contract checks
test('5.1 Auth screens display required hierarchy and LPN terminology', () => {
  const signInSrc = fs.readFileSync('src/app/sign-in/page.tsx', 'utf8');
  const signUpSrc = fs.readFileSync('src/app/sign-up/page.tsx', 'utf8');
  const shellSrc = fs.readFileSync('src/components/auth/auth-shell.tsx', 'utf8');

  assert.ok(signInSrc.includes('Continue with Google'));
  assert.ok(signInSrc.includes('Or continue with email'));
  assert.ok(signInSrc.includes('aria-busy={socialLoading}'));

  assert.ok(signUpSrc.includes('Continue with Google'));
  assert.ok(signUpSrc.includes('Or create an account with email'));
  assert.ok(signUpSrc.includes('socialError'));

  assert.ok(shellSrc.includes('RN &amp; LPN'));
  assert.ok(!shellSrc.includes('RN &amp; PN'));
});

console.log(`\nResults: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
