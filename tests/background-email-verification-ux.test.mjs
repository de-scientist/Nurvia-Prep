import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { registerHooks } from 'node:module';
import ts from 'typescript';

const repoRoot = process.cwd();

let mockedCookieMap = new Map();

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'server-only') {
      return {
        url: 'data:text/javascript,export default {};',
        shortCircuit: true,
      };
    }
    if (specifier === 'next/server') {
      return nextResolve('next/server.js', context);
    }
    if (specifier === 'next/headers') {
      return {
        url:
          'data:text/javascript,' +
          encodeURIComponent(`
            export async function cookies() {
              const store = globalThis.__testCookieStore || new Map();
              return {
                get: (name) => {
                  const value = store.get(name);
                  return value !== undefined ? { name, value } : undefined;
                },
              };
            }
            export async function headers() {
              return new Headers();
            }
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

globalThis.__testCookieStore = mockedCookieMap;

const { NextRequest } = await import('next/server');
const {
  sanitizeAuthUser,
  extractRawUserFromPayload,
  resolveEmailVerificationStatus,
} = await import('../src/lib/lexmacasto/sanitize-user.mjs');
const {
  deriveVerificationStatusFromUser,
  shouldShowVerificationDialog,
  resolveEmailInboxProvider,
  sanitizeVerificationErrorMessage,
  getAuthAccountKey,
  VERIFICATION_CHANNEL_NAME,
  VERIFICATION_SIGNAL_KEY,
} = await import('@/lib/auth/verification-state');
const { GET: getAuthMe } = await import('@/app/api/auth/me/route');
const { POST: postAuthSession } = await import('@/app/api/auth/session/route');
const { resolveAttemptLearner, invalidateLearnerIdentityCache } = await import('@/lib/attempts/auth-helper');
const { verifyLearnerEntitlement } = await import('@/lib/subscriptions/entitlement-service');
const { sanitizeInternalDestination } = await import('@/lib/subscriptions/cart-store');

const readRel = (rel) => fs.readFileSync(path.join(repoRoot, rel), 'utf8');

let passed = 0;
let failed = 0;

async function test(name, fn) {
  try {
    await fn();
    console.log(`[PASS] ${name}`);
    passed++;
  } catch (err) {
    console.error(`[FAIL] ${name}`);
    console.error(err);
    failed++;
    process.exitCode = 1;
  }
}

console.log('=== QUIZNURSE BACKGROUND EMAIL VERIFICATION & AUTH UX REGRESSION SUITE ===\n');

// Scenario 1: New email/password registration dispatches verification email once
await test('1. New email/password registration dispatches verification email and preserves destination', () => {
  const signUpSrc = readRel('src/app/sign-up/page.tsx');
  assert.ok(signUpSrc.includes('/api/auth/support/email'), 'Registration must dispatch verification email');
  assert.ok(signUpSrc.includes('context: "verification"'), 'Must send verification context');
  assert.ok(signUpSrc.includes('action: "resend-verification"'), 'Must send resend-verification action');

  // Sign-in must NOT automatically resend verification emails on every login
  const signInSrc = readRel('src/app/sign-in/page.tsx');
  assert.equal(signInSrc.includes('/api/auth/support/email'), false, 'Sign-in must not auto-resend verification emails');
});

// Scenario 2: First sign-in while unverified -> background check followed by verification dialog
await test('2. First sign-in while unverified runs background check then shows verification dialog only when confirmed unverified', () => {
  const unverifiedUser = sanitizeAuthUser({
    id: 'usr-unverified-1',
    guidId: 'guid-unverified-1',
    email: 'newlearner@gmail.com',
    userName: 'New Learner',
    emailConfirmed: false,
    emails: [{ email: 'newlearner@gmail.com', isPrimary: true, isVerified: false }],
    role: 'Learner',
  });
  assert.equal(unverifiedUser.emailVerified, false);
  assert.equal(deriveVerificationStatusFromUser(unverifiedUser), 'unverified');

  // Never show dialog while loading
  assert.equal(
    shouldShowVerificationDialog({
      authStatus: 'authenticated',
      verificationStatus: 'loading',
      user: unverifiedUser,
    }),
    false,
    'Dialog must never display while verification status is loading'
  );

  // Show dialog once confirmed unverified
  assert.equal(
    shouldShowVerificationDialog({
      authStatus: 'authenticated',
      verificationStatus: 'unverified',
      user: unverifiedUser,
    }),
    true,
    'Dialog must display when account is definitively confirmed unverified'
  );
});

// Scenario 3: Verification link successfully used -> account becomes verified & server cache invalidated
await test('3. Verification link confirmation updates verification state, invalidates cache, and notifies other tabs', async () => {
  const validateSrc = readRel('src/app/(web)/auth/validate/ValidateClient.tsx');
  assert.ok(validateSrc.includes('confirmEmailVerificationCode'), 'Must preserve existing token confirmation flow');
  assert.ok(validateSrc.includes('recheckVerification({ force: true })'), 'Must refresh authoritative backend status');
  assert.ok(validateSrc.includes('broadcastVerificationCompleted'), 'Must broadcast verification completion to other tabs');

  const supportEmailRoute = readRel('src/app/api/auth/support/email/route.ts');
  assert.ok(supportEmailRoute.includes('invalidateLearnerIdentityCache'), 'Email PUT must invalidate server-side identity cache');
});

// Scenario 4 & 5: First sign-in after verification & subsequent sign-ins -> no verification dialog
await test('4-5. Verified user signing in (even when minimal /login omits verification fields) resolves verified via /api/auth/me with zero dialog', () => {
  // Minimal /api/castoline/auth/login payload without verification fields must NOT default to false
  const minimalLoginUser = sanitizeAuthUser({
    id: 'usr-verified-1',
    name: 'Verified Nurse',
    email: 'verified@gmail.com',
    role: 'Learner',
  });
  assert.equal(minimalLoginUser.emailVerified, undefined, 'Missing verification fields on login must be indeterminate, not false');
  assert.equal(
    shouldShowVerificationDialog({
      authStatus: 'authenticated',
      verificationStatus: 'loading',
      user: minimalLoginUser,
    }),
    false
  );

  // Authoritative /api/auth/me payload confirms verified
  const mePayload = {
    success: true,
    data: {
      items: [
        {
          GuidId: 'guid-verified-1',
          UserName: 'Verified Nurse',
          Email: 'verified@gmail.com',
          EmailConfirmed: true,
          Emails: [{ Email: 'verified@gmail.com', IsPrimary: true, IsVerified: true }],
          Roles: [{ Name: 'Learner', Rank: 2 }],
        },
      ],
    },
  };
  const extracted = extractRawUserFromPayload(mePayload);
  const authoritativeUser = sanitizeAuthUser(extracted);
  assert.equal(authoritativeUser.emailVerified, true);
  assert.equal(deriveVerificationStatusFromUser(authoritativeUser), 'verified');
  assert.equal(
    shouldShowVerificationDialog({
      authStatus: 'authenticated',
      verificationStatus: 'verified',
      user: authoritativeUser,
    }),
    false,
    'Verified user must never see verification dialog'
  );

  const authProviderSrc = readRel('src/components/auth/auth-provider.tsx');
  assert.ok(authProviderSrc.includes('runAuthoritativeSessionCheck'), 'AuthProvider must run centralized background check on sign-in and mount');
  assert.ok(!authProviderSrc.includes('localStorage.getItem'), 'AuthProvider must never read authoritative status from localStorage');
});

// Scenario 6 & 7: Browser refresh & new device with verified account -> GET /api/auth/me returns verified (including items[0] envelope)
await test('6-7. GET /api/auth/me unwraps items[0] and confirms verified status across refreshes and new devices', async () => {
  const origFetch = globalThis.fetch;
  const origEnv = { ...process.env };
  try {
    process.env.NODE_ENV = 'development';
    process.env.SKEW_LINE_ACTIVE_BACKEND = 'dotnet';
    process.env.SKEW_LINE_DOTNET_BASE_URL = 'http://127.0.0.1:59999';
    process.env.SKEW_LINE_APP_KEY = 'test-key';
    process.env.SKEW_LINE_APP_DOMAIN = 'http://localhost:3000';

    mockedCookieMap.set('nurvia_casto_line', 'line_verified_user');
    mockedCookieMap.set('nurvia_casto_badge', 'badge_verified_user');

    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          success: true,
          data: {
            items: [
              {
                id: 901,
                guidId: 'guid-refresh-1',
                userName: 'Nurse Grace',
                email: 'grace@outlook.com',
                emailConfirmed: true,
                emails: [{ email: 'grace@outlook.com', isPrimary: true, isVerified: true }],
                role: 'Learner',
              },
            ],
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );

    const req = new NextRequest('http://localhost:3000/api/auth/me', {
      headers: { host: 'localhost:3000' },
    });
    const res = await getAuthMe(req);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('cache-control'), 'no-store');
    const json = await res.json();
    assert.equal(json.success, true);
    assert.equal(json.verificationStatus, 'verified');
    assert.equal(json.data.emailVerified, true);
    assert.equal(json.data.guidId, 'guid-refresh-1');
  } finally {
    globalThis.fetch = origFetch;
    process.env = origEnv;
    mockedCookieMap.clear();
  }
});

// Scenario 8, 9, 10: Unverified account signs in again, resend cooldown/feedback, resend failure & 429
await test('8-10. Verification dialog UX, provider inbox resolution, resend cooldown, and safe error sanitization', () => {
  // Provider-specific safe inbox links
  assert.deepEqual(resolveEmailInboxProvider('nurse@gmail.com'), {
    name: 'Gmail',
    label: 'Open Gmail',
    href: 'https://mail.google.com/',
  });
  assert.equal(resolveEmailInboxProvider('nurse@outlook.com')?.href, 'https://outlook.live.com/mail/');
  assert.equal(resolveEmailInboxProvider('nurse@yahoo.com')?.href, 'https://mail.yahoo.com/');
  assert.equal(resolveEmailInboxProvider('nurse@icloud.com')?.href, 'https://www.icloud.com/mail');
  assert.equal(resolveEmailInboxProvider('nurse@proton.me')?.href, 'https://mail.proton.me/');
  assert.equal(resolveEmailInboxProvider('student@hospital.edu'), null, 'Custom domains must return null instead of guessing URLs');

  // Error sanitization & redaction
  const rateLimitMsg = sanitizeVerificationErrorMessage('Too fast', 429, 'resend');
  assert.match(rateLimitMsg, /wait a minute/i);
  const leakyMsg = sanitizeVerificationErrorMessage('Sql exception at 108.61.9.189 with x-casto-line', 400, 'resend');
  assert.equal(leakyMsg.includes('108.61.9.189'), false);
  assert.equal(leakyMsg.includes('x-casto-line'), false);

  // Dialog Clinical Warmth & accessibility contract
  const modalSrc = readRel('src/components/auth/LearnerVerificationModal.tsx');
  assert.ok(modalSrc.includes('Verify your email address'), 'Must include required heading');
  assert.ok(modalSrc.includes('One quick step remains before you continue'), 'Must include calm description');
  assert.ok(modalSrc.includes('Resend verification email'), 'Must include primary resend button');
  assert.ok(modalSrc.includes('resolveEmailInboxProvider'), 'Must safely resolve inbox provider');
  assert.ok(modalSrc.includes('aria-modal="true"'), 'Must enforce dialog modal semantics');
  assert.ok(modalSrc.includes('aria-describedby="verification-dialog-description"'), 'Must include accessible description');
  assert.ok(modalSrc.includes('context: "verification"'), 'Must send verification context on resend');
  assert.ok(modalSrc.includes('action: "resend-verification"'), 'Must preserve resend-verification action');
  assert.ok(modalSrc.includes('RESEND_COOLDOWN_SECONDS'), 'Must enforce resend cooldown');
  assert.ok(modalSrc.includes('#0A6265'), 'Must use Clinical Warmth primary teal');
  assert.ok(modalSrc.includes('#193B42'), 'Must use Clinical Warmth slate');
  assert.ok(modalSrc.includes('#F1F6F4'), 'Must use Clinical Warmth mist');
  assert.ok(modalSrc.includes('#F5EDE2'), 'Must use Clinical Warmth sand');
  assert.ok(modalSrc.includes('#D6E9E3'), 'Must use Clinical Warmth sage');
  assert.ok(modalSrc.includes('#C58B43'), 'Must use Clinical Warmth amber');
});

// Scenario 11: Verification status request fails -> no false verified state, no false unverified dialog, cookies preserved on 5xx
await test('11. Verification status failure (5xx or missing fields) never yields false verified state and preserves session cookies on transient 5xx', async () => {
  // Missing verification fields on authoritative user -> "error" (never "verified" and never triggers unverified modal)
  const indeterminateUser = sanitizeAuthUser({
    id: 'usr-indeterminate',
    email: 'nurse@example.com',
    role: 'Learner',
  });
  assert.equal(deriveVerificationStatusFromUser(indeterminateUser), 'error');
  assert.equal(
    shouldShowVerificationDialog({
      authStatus: 'authenticated',
      verificationStatus: 'error',
      user: indeterminateUser,
    }),
    false
  );

  // Transient 503 on GET /api/auth/me must NOT clear HttpOnly session cookies
  const origFetch = globalThis.fetch;
  const origEnv = { ...process.env };
  try {
    process.env.NODE_ENV = 'development';
    process.env.SKEW_LINE_ACTIVE_BACKEND = 'dotnet';
    process.env.SKEW_LINE_DOTNET_BASE_URL = 'http://127.0.0.1:59999';
    process.env.SKEW_LINE_APP_KEY = 'test-key';
    process.env.SKEW_LINE_APP_DOMAIN = 'http://localhost:3000';

    mockedCookieMap.set('nurvia_casto_line', 'line_transient_503');
    mockedCookieMap.set('nurvia_casto_badge', 'badge_transient_503');

    globalThis.fetch = async () =>
      new Response(JSON.stringify({ success: false, message: 'Service temporarily unavailable' }), {
        status: 503,
        headers: { 'content-type': 'application/json' },
      });

    const req = new NextRequest('http://localhost:3000/api/auth/me', {
      headers: { host: 'localhost:3000' },
    });
    const res = await getAuthMe(req);
    assert.equal(res.status, 503);
    const setCookie = res.headers.get('set-cookie') || '';
    assert.equal(setCookie.includes('Max-Age=0'), false, 'Transient 503 must not wipe HttpOnly session cookies');
  } finally {
    globalThis.fetch = origFetch;
    process.env = origEnv;
    mockedCookieMap.clear();
  }
});

// Scenario 12: Verification completed in another tab -> cross-tab sync triggers authoritative recheck
await test('12. Cross-tab verification sync triggers authoritative backend recheck without persisting verification flags', () => {
  assert.equal(typeof VERIFICATION_CHANNEL_NAME, 'string');
  assert.equal(typeof VERIFICATION_SIGNAL_KEY, 'string');

  const syncSrc = readRel('src/lib/auth/verification-state.ts');
  assert.ok(syncSrc.includes('BroadcastChannel'), 'Must support BroadcastChannel cross-tab notifications');
  assert.ok(syncSrc.includes('window.localStorage.removeItem(VERIFICATION_SIGNAL_KEY)'), 'Ephemeral signal key must be removed immediately so status is never stored');
  assert.ok(syncSrc.includes('visibilitychange'), 'Must recheck on tab visibility return');

  const authProviderSrc = readRel('src/components/auth/auth-provider.tsx');
  assert.ok(authProviderSrc.includes('subscribeVerificationSync'), 'AuthProvider must subscribe to cross-tab sync when unverified or errored');
});

// Scenario 13 & 14: Google OAuth with trusted verified account vs unverified account
await test('13-14. Google OAuth respects trusted backend verified claims and enforces backend policy on unverified accounts', async () => {
  // Trusted verified claim via email_verified / providerEmailVerified
  assert.equal(
    resolveEmailVerificationStatus({ email: 'g@gmail.com', email_verified: true }),
    true
  );
  assert.equal(
    resolveEmailVerificationStatus({ email: 'g@gmail.com', providerEmailVerified: true }),
    true
  );
  // Backend-enforced unverified Google account
  assert.equal(
    resolveEmailVerificationStatus({
      email: 'unverified-google@custom.org',
      emailConfirmed: false,
      emails: [{ email: 'unverified-google@custom.org', isPrimary: true, isVerified: false }],
    }),
    false
  );

  // Verify POST /api/auth/session returns authoritative emailVerified for both cases
  const origFetch = globalThis.fetch;
  const origEnv = { ...process.env };
  try {
    process.env.NODE_ENV = 'development';
    process.env.SKEW_LINE_ACTIVE_BACKEND = 'dotnet';
    process.env.SKEW_LINE_DOTNET_BASE_URL = 'http://127.0.0.1:59999';
    process.env.SKEW_LINE_APP_KEY = 'test-key';
    process.env.SKEW_LINE_APP_DOMAIN = 'http://localhost:3000';

    // Trusted verified Google user
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          success: true,
          data: {
            items: [
              {
                guidId: 'google-verified-1',
                userName: 'Google Verified',
                email: 'google.verified@gmail.com',
                email_verified: true,
                role: 'Learner',
              },
            ],
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );

    const verifiedReq = new NextRequest('http://localhost:3000/api/auth/session', {
      method: 'POST',
      headers: { host: 'localhost:3000', origin: 'http://localhost:3000', 'content-type': 'application/json' },
      body: JSON.stringify({ badge: 'g_badge_1', line: 'g_line_1' }),
    });
    const verifiedRes = await postAuthSession(verifiedReq);
    assert.equal(verifiedRes.status, 200);
    const verifiedJson = await verifiedRes.json();
    assert.equal(verifiedJson.data.emailVerified, true);

    // Unverified Google user per backend policy
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          success: true,
          data: {
            items: [
              {
                guidId: 'google-unverified-1',
                userName: 'Google Unverified',
                email: 'google.unverified@org.com',
                emailConfirmed: false,
                role: 'Learner',
              },
            ],
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );

    const unverifiedReq = new NextRequest('http://localhost:3000/api/auth/session', {
      method: 'POST',
      headers: { host: 'localhost:3000', origin: 'http://localhost:3000', 'content-type': 'application/json' },
      body: JSON.stringify({ badge: 'g_badge_2', line: 'g_line_2' }),
    });
    const unverifiedRes = await postAuthSession(unverifiedReq);
    assert.equal(unverifiedRes.status, 200);
    const unverifiedJson = await unverifiedRes.json();
    assert.equal(unverifiedJson.data.emailVerified, false);
  } finally {
    globalThis.fetch = origFetch;
    process.env = origEnv;
  }
});

// Scenario 15: Account switching isolates verification state across accounts
await test('15. Account switching isolates verification state and discards stale in-flight responses', () => {
  const keyA = getAuthAccountKey({ id: '1', guidId: 'guid-a', email: 'a@example.com' });
  const keyB = getAuthAccountKey({ id: '2', guidId: 'guid-b', email: 'b@example.com' });
  assert.notEqual(keyA, keyB);

  const authProviderSrc = readRel('src/components/auth/auth-provider.tsx');
  assert.ok(authProviderSrc.includes('authGenerationRef'), 'AuthProvider must isolate generations across sign-in/sign-out');
  assert.ok(authProviderSrc.includes('generation !== authGenerationRef.current'), 'Must discard stale in-flight verification checks');
});

// Scenario 16: Session expiration (401) clears cookies and triggers secure auth recovery
await test('16. Session expiration (401) on GET /api/auth/me clears HttpOnly cookies cleanly', async () => {
  const origFetch = globalThis.fetch;
  const origEnv = { ...process.env };
  try {
    process.env.NODE_ENV = 'development';
    process.env.SKEW_LINE_ACTIVE_BACKEND = 'dotnet';
    process.env.SKEW_LINE_DOTNET_BASE_URL = 'http://127.0.0.1:59999';
    process.env.SKEW_LINE_APP_KEY = 'test-key';
    process.env.SKEW_LINE_APP_DOMAIN = 'http://localhost:3000';

    mockedCookieMap.set('nurvia_casto_line', 'expired_line');
    mockedCookieMap.set('nurvia_casto_badge', 'expired_badge');

    globalThis.fetch = async () =>
      new Response(JSON.stringify({ success: false, message: 'Session expired' }), {
        status: 401,
        headers: { 'content-type': 'application/json' },
      });

    const req = new NextRequest('http://localhost:3000/api/auth/me', {
      headers: { host: 'localhost:3000' },
    });
    const res = await getAuthMe(req);
    assert.equal(res.status, 401);
    const setCookie = res.headers.get('set-cookie') || '';
    assert.ok(setCookie.includes('nurvia_casto_line=;') && /max-age=0/i.test(setCookie), '401 must clear expired session cookies');
  } finally {
    globalThis.fetch = origFetch;
    process.env = origEnv;
    mockedCookieMap.clear();
  }
});

// Scenario 17: Redirect after verification preserves original destination & rejects open redirects / loops
await test('17. Redirect after verification preserves intended destination and prevents open redirects or verification loops', () => {
  assert.equal(
    sanitizeInternalDestination('/learner/library?track=RN&subject=Pharmacology'),
    '/learner/library?track=RN&subject=Pharmacology'
  );
  assert.equal(sanitizeInternalDestination('https://evil.example/phish'), null);
  assert.equal(sanitizeInternalDestination('//evil.example/phish'), null);
  assert.equal(sanitizeInternalDestination('/sign-in'), null);

  const validateSrc = readRel('src/app/(web)/auth/validate/ValidateClient.tsx');
  assert.ok(
    validateSrc.includes('verificationStatus === "verified"') && validateSrc.includes('router.replace(safeDestination)'),
    'Already-verified users visiting /auth/validate?reason=verification must be redirected to safeDestination without loops'
  );
});

// Scenario 18: Protected route access enforces backend verification and never serves stale unverified cache
await test('18. Backend authorization enforces email verification and immediately reflects post-verification status', async () => {
  // Entitlement check strictly blocks unverified accounts
  const unverifiedEntitlement = await verifyLearnerEntitlement({
    session: { castoLine: 'tok_u', castoBadge: 'bad_u' },
    mode: 'Exam',
    pathway: 'RN',
    isEmailVerified: false,
  });
  assert.equal(unverifiedEntitlement.allowed, false);
  assert.equal(unverifiedEntitlement.errorCode, 'UNVERIFIED');

  // resolveAttemptLearner never caches emailVerified === false, so verifying email takes effect immediately
  const origFetch = globalThis.fetch;
  const origEnv = { ...process.env };
  let backendVerified = false;
  let fetchCount = 0;
  try {
    process.env.NODE_ENV = 'development';
    process.env.SKEW_LINE_ACTIVE_BACKEND = 'dotnet';
    process.env.SKEW_LINE_DOTNET_BASE_URL = 'http://127.0.0.1:59999';
    process.env.SKEW_LINE_APP_KEY = 'test-key';
    process.env.SKEW_LINE_APP_DOMAIN = 'http://localhost:3000';

    const session = { castoLine: 'line_switch_verify_1234567890', castoBadge: 'badge_switch_verify' };
    invalidateLearnerIdentityCache(session);
    mockedCookieMap.set('nurvia_casto_line', session.castoLine);
    mockedCookieMap.set('nurvia_casto_badge', session.castoBadge);

    globalThis.fetch = async () => {
      fetchCount++;
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            items: [
              {
                guidId: 'guid-verify-transition',
                email: 'transition@gmail.com',
                emailConfirmed: backendVerified,
                role: 'Learner',
              },
            ],
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    };

    const req = new NextRequest('http://localhost:3000/api/study-library/exam-1', {
      headers: { host: 'localhost:3000' },
    });

    const first = await resolveAttemptLearner(req);
    assert.equal(first?.emailVerified, false);

    // User verifies email in backend
    backendVerified = true;
    const second = await resolveAttemptLearner(req);
    assert.equal(second?.emailVerified, true, 'Must not serve stale cached emailVerified=false after verification');
    assert.equal(fetchCount, 2, 'Unverified result must not be cached');

    // Subsequent call for verified user uses short-lived cache
    const third = await resolveAttemptLearner(req);
    assert.equal(third?.emailVerified, true);
    assert.equal(fetchCount, 2, 'Verified user should use short-lived server cache');
  } finally {
    globalThis.fetch = origFetch;
    process.env = origEnv;
    mockedCookieMap.clear();
  }
});

console.log(`\nBackground Email Verification & Auth UX Regression Tests: ${passed} passed, ${failed} failed.`);
