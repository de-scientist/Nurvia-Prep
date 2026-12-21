import test from 'node:test';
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
        const candidate = ext ? `${base}${ext}` : base;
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
      const transpiled = ts.transpileModule(source, {
        fileName: filePath,
        compilerOptions: {
          module: ts.ModuleKind.ESNext,
          target: ts.ScriptTarget.ES2022,
          jsx: ts.JsxEmit.ReactJSX,
          esModuleInterop: true,
        },
      });
      return {
        format: 'module',
        source: transpiled.outputText,
        shortCircuit: true,
      };
    }
    return nextLoad(url, context);
  },
});

const { NextRequest } = await import('next/server');
const { GET: googleGet } = await import('@/app/api/auth/social/google/route.ts');
const { GET: appleGet } = await import('@/app/api/auth/social/apple/route.ts');
const { GET: githubGet } = await import('@/app/api/auth/social/github/route.ts');
const { GET: facebookGet } = await import('@/app/api/auth/social/facebook/route.ts');
const { GET: linkedinGet } = await import('@/app/api/auth/social/linkedin/route.ts');
const { GET: microsoftGet } = await import('@/app/api/auth/social/microsoft/route.ts');
const { GET: healthGet } = await import('@/app/api/health/route.ts');
const { GET: sessionGet, POST: sessionPost, DELETE: sessionDelete } = await import('@/app/api/auth/session/route.ts');
const { middleware } = await import('@/middleware.ts');
const { sanitizeInternalDestination } = await import('@/lib/subscriptions/destination-sanitizer.ts');
const {
  parseOAuthTransaction,
  serializeOAuthTransaction,
  classifyGoogleAuthError,
  GOOGLE_OAUTH_TX_COOKIE,
} = await import('@/lib/auth/google-oauth.ts');

function withEnv(overrides, fn) {
  const previous = {};
  for (const [k, v] of Object.entries(overrides)) {
    previous[k] = process.env[k];
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  return Promise.resolve()
    .then(fn)
    .finally(() => {
      for (const [k, v] of Object.entries(previous)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
    });
}

test('1. Server-side social auth routes do not import from "use client" modules', () => {
  const sanitizerSrc = fs.readFileSync(
    path.join(repoRoot, 'src/lib/subscriptions/destination-sanitizer.ts'),
    'utf8'
  );
  const googleRouteSrc = fs.readFileSync(
    path.join(repoRoot, 'src/app/api/auth/social/google/route.ts'),
    'utf8'
  );
  const socialOAuthSrc = fs.readFileSync(
    path.join(repoRoot, 'src/lib/auth/social-oauth.ts'),
    'utf8'
  );

  assert.equal(/^\s*['"]use client['"]\s*;?/m.test(sanitizerSrc), false, 'destination-sanitizer.ts must NOT have "use client" directive');
  assert.ok(googleRouteSrc.includes('@/lib/subscriptions/destination-sanitizer'));
  assert.equal(googleRouteSrc.includes('subscriptionCart'), false);
  assert.ok(socialOAuthSrc.includes('@/lib/subscriptions/destination-sanitizer'));
  assert.equal(socialOAuthSrc.includes('subscriptionCart'), false);

  for (const provider of ['apple', 'github', 'facebook', 'linkedin', 'microsoft']) {
    const routeSrc = fs.readFileSync(
      path.join(repoRoot, `src/app/api/auth/social/${provider}/route.ts`),
      'utf8'
    );
    assert.ok(routeSrc.includes('@/lib/auth/social-oauth'), `${provider} route must delegate to social-oauth`);
    assert.equal(routeSrc.includes('subscriptionCart'), false, `${provider} route must not import subscriptionCart`);
  }
});

test('2. Google OAuth initiation redirects to allowlisted accounts.google.com and sets tx cookie', async () => {
  const originalFetch = globalThis.fetch;
  let capturedUrl = '';
  globalThis.fetch = async (url) => {
    capturedUrl = String(url);
    return new Response(null, {
      status: 302,
      headers: {
        location:
          'https://accounts.google.com/o/oauth2/v2/auth?client_id=test.apps.googleusercontent.com&redirect_uri=https%3A%2F%2Fsanstom.tech%2Fsignin-google&response_type=code',
      },
    });
  };

  try {
    await withEnv(
      {
        NODE_ENV: 'production',
        SKEW_LINE_DOTNET_BASE_URL: 'https://sanstom.tech',
        SKEW_LINE_APP_DOMAIN: 'https://www.quiznurse.com',
        SKEW_LINE_APP_KEY: 'test-app-key',
      },
      async () => {
        const req = new NextRequest(
          'https://www.quiznurse.com/api/auth/social/google?context=login&redirectPath=%2Flearner%2Fhistory'
        );
        const res = await googleGet(req);
        assert.equal(res.status, 302);
        assert.ok(res.headers.get('location')?.startsWith('https://accounts.google.com/o/oauth2/v2/auth'));
        assert.ok(res.headers.get('cache-control')?.includes('no-store'));
        assert.ok(capturedUrl.includes('redirectPath=%2Flearner%2Fhistory'));
        const setCookie = res.headers.get('set-cookie') || '';
        assert.ok(setCookie.includes(`${GOOGLE_OAUTH_TX_COOKIE}=`));
      }
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('3. All six OAuth providers fail safely (302 to /sign-in, never 500) when config is missing', async () => {
  await withEnv(
    {
      NODE_ENV: 'production',
      SKEW_LINE_DOTNET_BASE_URL: undefined,
      NEXT_PUBLIC_API_URL: undefined,
      SKEW_LINE_APP_KEY: undefined,
      SKEW_LINE_APP_DOMAIN: 'https://www.quiznurse.com',
    },
    async () => {
      for (const [label, handler, url] of [
        ['google', googleGet, 'https://www.quiznurse.com/api/auth/social/google'],
        ['apple', appleGet, 'https://www.quiznurse.com/api/auth/social/apple'],
        ['github', githubGet, 'https://www.quiznurse.com/api/auth/social/github'],
        ['facebook', facebookGet, 'https://www.quiznurse.com/api/auth/social/facebook'],
        ['linkedin', linkedinGet, 'https://www.quiznurse.com/api/auth/social/linkedin'],
        ['microsoft', microsoftGet, 'https://www.quiznurse.com/api/auth/social/microsoft'],
      ]) {
        const req = new NextRequest(url);
        const res = await handler(req);
        assert.equal(res.status, 302, `${label} should redirect 302 instead of 500 on missing config`);
        assert.equal(res.headers.get('location'), 'https://www.quiznurse.com/sign-in');
        assert.ok(res.headers.get('cache-control')?.includes('no-store'));
        assert.ok((res.headers.get('set-cookie') || '').includes('socialError='));
      }
    }
  );
});

test('4. All five shared OAuth providers redirect to allowlisted URLs and handle errors, timeouts, and secret safety', async () => {
  const originalFetch = globalThis.fetch;
  const originalConsoleError = console.error;
  const loggedLines = [];
  console.error = (...args) => {
    loggedLines.push(args.map((a) => String(a)).join(' '));
  };

  try {
    await withEnv(
      {
        NODE_ENV: 'production',
        SKEW_LINE_DOTNET_BASE_URL: 'https://sanstom.tech',
        SKEW_LINE_APP_DOMAIN: 'https://www.quiznurse.com',
        SKEW_LINE_APP_KEY: 'super-secret-app-key-do-not-leak',
      },
      async () => {
        const providers = [
          ['apple', appleGet, 'https://appleid.apple.com/auth/authorize?redirect_uri=https%3A%2F%2Fsanstom.tech%2Fsignin-apple'],
          ['github', githubGet, 'https://github.com/login/oauth/authorize?redirect_uri=https%3A%2F%2Fsanstom.tech%2Fsignin-github'],
          ['facebook', facebookGet, 'https://www.facebook.com/v18.0/dialog/oauth?redirect_uri=https%3A%2F%2Fsanstom.tech%2Fsignin-facebook'],
          ['linkedin', linkedinGet, 'https://www.linkedin.com/oauth/v2/authorization?redirect_uri=https%3A%2F%2Fsanstom.tech%2Fsignin-linkedin'],
          ['microsoft', microsoftGet, 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize?redirect_uri=https%3A%2F%2Fsanstom.tech%2Fsignin-microsoft'],
        ];

        // Allowlisted redirects + sanitized destination forwarding
        for (const [name, handler, allowedLocation] of providers) {
          let capturedUrl = '';
          let capturedSignal;
          globalThis.fetch = async (url, init) => {
            capturedUrl = String(url);
            capturedSignal = init?.signal;
            return new Response(null, {
              status: 302,
              headers: { location: allowedLocation },
            });
          };
          const res = await handler(
            new NextRequest(`https://www.quiznurse.com/api/auth/social/${name}?redirectPath=https://evil.example.com`)
          );
          assert.equal(res.status, 302, `${name} should redirect 302`);
          assert.equal(res.headers.get('location'), allowedLocation, `${name} should redirect to allowlisted URL`);
          assert.ok(capturedUrl.includes(`/api/castoline/auth/social/${name}`), `${name} calls correct backend endpoint`);
          assert.ok(capturedUrl.includes('redirectPath=%2Flearner'), `${name} sanitizes unsafe redirectPath to /learner`);
          assert.ok(capturedSignal instanceof AbortSignal, `${name} passes AbortSignal timeout`);
        }

        // Untrusted redirect target rejected safely
        globalThis.fetch = async () =>
          new Response(null, {
            status: 302,
            headers: { location: 'https://evil.example.com/phish' },
          });
        const blockedRes = await githubGet(new NextRequest('https://www.quiznurse.com/api/auth/social/github'));
        assert.equal(blockedRes.status, 302);
        assert.equal(blockedRes.headers.get('location'), 'https://www.quiznurse.com/sign-in');
        assert.ok((blockedRes.headers.get('set-cookie') || '').includes('socialError='));

        // Legacy prepford.com callback redirect_uri rejected safely
        globalThis.fetch = async () =>
          new Response(null, {
            status: 302,
            headers: {
              location: 'https://www.facebook.com/v18.0/dialog/oauth?redirect_uri=https%3A%2F%2Fprepford.com%2Fcallback',
            },
          });
        const prepfordRes = await facebookGet(new NextRequest('https://www.quiznurse.com/api/auth/social/facebook'));
        assert.equal(prepfordRes.status, 302);
        assert.equal(prepfordRes.headers.get('location'), 'https://www.quiznurse.com/sign-in');

        // Provider error response (500 without Location), network failure, and timeout (AbortError)
        for (const [label, handler] of [
          ['google', googleGet],
          ['linkedin', linkedinGet],
          ['microsoft', microsoftGet],
        ]) {
          globalThis.fetch = async () => new Response('Upstream error', { status: 500 });
          const errRes = await handler(new NextRequest(`https://www.quiznurse.com/api/auth/social/${label}`));
          assert.equal(errRes.status, 302, `${label} 500 response should fail safely with 302`);
          assert.equal(errRes.headers.get('location'), 'https://www.quiznurse.com/sign-in');
          assert.ok((errRes.headers.get('set-cookie') || '').includes('socialError='));

          globalThis.fetch = async () => {
            throw new DOMException('The operation was aborted due to timeout', 'AbortError');
          };
          const timeoutRes = await handler(new NextRequest(`https://www.quiznurse.com/api/auth/social/${label}`));
          assert.equal(timeoutRes.status, 302, `${label} timeout should fail safely with 302`);
          assert.equal(timeoutRes.headers.get('location'), 'https://www.quiznurse.com/sign-in');
          assert.equal(
            (timeoutRes.headers.get('set-cookie') || '').includes('super-secret-app-key-do-not-leak'),
            false
          );
        }

        assert.equal(
          loggedLines.join('\n').includes('super-secret-app-key-do-not-leak'),
          false,
          'Secret app key must never leak into error logs'
        );
      }
    );
  } finally {
    globalThis.fetch = originalFetch;
    console.error = originalConsoleError;
  }
});

test('5. Invalid redirect destinations are sanitized to prevent open redirects', () => {
  assert.equal(sanitizeInternalDestination('https://evil.example.com/steal'), null);
  assert.equal(sanitizeInternalDestination('//evil.example.com'), null);
  assert.equal(sanitizeInternalDestination('javascript:alert(1)'), null);
  assert.equal(sanitizeInternalDestination('/sign-in'), null);
  assert.equal(sanitizeInternalDestination('/learner/history?year=2026'), '/learner/history?year=2026');
});

test('6. OAuth state & callback error classification handle missing/expired/error states safely', () => {
  const now = Date.now();
  const valid = serializeOAuthTransaction({
    state: 'state-123',
    context: 'login',
    returnTo: '/learner',
    issuedAt: now,
  });
  assert.equal(parseOAuthTransaction(valid, now + 5_000)?.state, 'state-123');
  assert.equal(parseOAuthTransaction(valid, now + 700_000), null, 'Expired state must be rejected');
  assert.equal(parseOAuthTransaction('', now), null, 'Missing state must be rejected');

  const cancelled = classifyGoogleAuthError('access_denied');
  assert.equal(cancelled.code, 'CANCELLED');
  assert.equal(cancelled.message.includes('access_denied'), false);

  const configErr = classifyGoogleAuthError('provider_unavailable');
  assert.equal(configErr.code, 'PROVIDER_CONFIG_ERROR');

  const completePageSrc = fs.readFileSync(
    path.join(repoRoot, 'src/app/(web)/auth/social/complete/page.tsx'),
    'utf8'
  );
  assert.ok(completePageSrc.includes('window.history.replaceState'));
  assert.ok(completePageSrc.includes('if (error || !badge || !line)'));
});

test('7. Session establishment, expiration (401), and sign-out enforce CSRF and fail closed', async () => {
  // GET /api/auth/session without cookies -> 401
  const unauthRes = await sessionGet(new NextRequest('https://www.quiznurse.com/api/auth/session'));
  assert.equal(unauthRes.status, 401);

  // POST /api/auth/session with cross-origin -> 403 CSRF
  const csrfRes = await sessionPost(
    new NextRequest('https://www.quiznurse.com/api/auth/session', {
      method: 'POST',
      headers: { origin: 'https://evil.example.com', 'content-type': 'application/json' },
      body: JSON.stringify({ line: 'a', badge: 'b' }),
    })
  );
  assert.equal(csrfRes.status, 403);

  // POST /api/auth/session with missing credentials -> 400
  const badBodyRes = await sessionPost(
    new NextRequest('https://www.quiznurse.com/api/auth/session', {
      method: 'POST',
      headers: { origin: 'https://www.quiznurse.com', 'content-type': 'application/json' },
      body: JSON.stringify({ line: '', badge: '' }),
    })
  );
  assert.equal(badBodyRes.status, 400);

  // DELETE /api/auth/session same-origin -> clears cookies
  const delRes = await sessionDelete(
    new NextRequest('https://www.quiznurse.com/api/auth/session', {
      method: 'DELETE',
      headers: { origin: 'https://www.quiznurse.com' },
    })
  );
  assert.equal(delRes.status, 200);
  const delCookie = delRes.headers.get('set-cookie') || '';
  assert.ok(delCookie.includes('nurvia_casto_line='));
  assert.ok(delCookie.includes('nurvia_casto_badge='));
});

test('8. Middleware enforces protected-route isolation for unauthenticated vs authenticated requests', () => {
  const unauthHistory = middleware(new NextRequest('https://www.quiznurse.com/learner/history'));
  assert.equal(unauthHistory.status, 307);
  assert.equal(
    unauthHistory.headers.get('location'),
    'https://www.quiznurse.com/sign-in?returnTo=%2Flearner%2Fhistory'
  );

  const authHistory = middleware(
    new NextRequest('https://www.quiznurse.com/learner/history', {
      headers: { cookie: 'nurvia_casto_line=line-1; nurvia_casto_badge=badge-1' },
    })
  );
  assert.equal(authHistory.status, 200);
});

test('9. Google One Tap graceful fallback and /api/health configuration reporting', async () => {
  const oneTapSrc = fs.readFileSync(
    path.join(repoRoot, 'src/app/(web)/auth/onetap/page.tsx'),
    'utf8'
  );
  assert.ok(oneTapSrc.includes('One Tap is not configured.'));

  await withEnv(
    {
      NODE_ENV: 'production',
      SKEW_LINE_DOTNET_BASE_URL: 'https://sanstom.tech',
      SKEW_LINE_APP_DOMAIN: 'https://www.quiznurse.com',
      SKEW_LINE_APP_KEY: 'test-key',
      SKEW_LINE_GOOGLE_CLIENT_ID: undefined,
    },
    async () => {
      const res = await healthGet();
      assert.equal(res.status, 200);
      const body = await res.json();
      assert.equal(body.auth.googleClientConfigured, false);
    }
  );

  await withEnv(
    {
      NODE_ENV: 'production',
      SKEW_LINE_DOTNET_BASE_URL: 'https://sanstom.tech',
      SKEW_LINE_APP_DOMAIN: 'https://www.quiznurse.com',
      SKEW_LINE_APP_KEY: 'test-key',
      SKEW_LINE_GOOGLE_CLIENT_ID: '123456-abc.apps.googleusercontent.com',
    },
    async () => {
      const res = await healthGet();
      assert.equal(res.status, 200);
      const body = await res.json();
      assert.equal(body.auth.googleClientConfigured, true);
      assert.equal(JSON.stringify(body).includes('123456-abc.apps.googleusercontent.com'), false);
    }
  );
});
