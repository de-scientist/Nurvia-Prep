import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { registerHooks } from 'node:module';
import ts from 'typescript';

const repoRoot = process.cwd();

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
              return { get: () => undefined };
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
    if (url.startsWith('file://') && (url.endsWith('.ts') || url.endsWith('.tsx'))) {
      const filePath = new URL(url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
      const source = fs.readFileSync(filePath, 'utf8');
      const transpiled = ts.transpileModule(source, {
        fileName: filePath,
        compilerOptions: {
          module: ts.ModuleKind.ESNext,
          target: ts.ScriptTarget.ES2022,
          jsx: ts.JsxEmit.ReactJSX,
          esModuleInterop: true,
          allowSyntheticDefaultImports: true,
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
const { isAllowedSocialProviderRedirectUrl, SOCIAL_PROVIDER_SPECS } = await import(
  '@/lib/auth/social-oauth.ts'
);

const PROVIDERS = [
  {
    name: 'apple',
    label: 'Apple',
    validLocation: 'https://appleid.apple.com/auth/authorize?client_id=test&redirect_uri=https%3A%2F%2Fapi.quiznurse.com%2Fapi%2Fcastoline%2Fauth%2Fsocial%2Fapple%2Fcallback',
    routeMod: await import('@/app/api/auth/social/apple/route.ts'),
  },
  {
    name: 'facebook',
    label: 'Facebook',
    validLocation: 'https://www.facebook.com/v19.0/dialog/oauth?client_id=test&redirect_uri=https%3A%2F%2Fapi.quiznurse.com%2Fapi%2Fcastoline%2Fauth%2Fsocial%2Ffacebook%2Fcallback',
    routeMod: await import('@/app/api/auth/social/facebook/route.ts'),
  },
  {
    name: 'github',
    label: 'GitHub',
    validLocation: 'https://github.com/login/oauth/authorize?client_id=test&redirect_uri=https%3A%2F%2Fapi.quiznurse.com%2Fapi%2Fcastoline%2Fauth%2Fsocial%2Fgithub%2Fcallback',
    routeMod: await import('@/app/api/auth/social/github/route.ts'),
  },
  {
    name: 'linkedin',
    label: 'LinkedIn',
    validLocation: 'https://www.linkedin.com/oauth/v2/authorization?client_id=test&redirect_uri=https%3A%2F%2Fapi.quiznurse.com%2Fapi%2Fcastoline%2Fauth%2Fsocial%2Flinkedin%2Fcallback',
    routeMod: await import('@/app/api/auth/social/linkedin/route.ts'),
  },
  {
    name: 'microsoft',
    label: 'Microsoft',
    validLocation: 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize?client_id=test&redirect_uri=https%3A%2F%2Fapi.quiznurse.com%2Fapi%2Fcastoline%2Fauth%2Fsocial%2Fmicrosoft%2Fcallback',
    routeMod: await import('@/app/api/auth/social/microsoft/route.ts'),
  },
];

function withEnv(overrides, fn) {
  const prev = {};
  for (const [k, v] of Object.entries(overrides)) {
    prev[k] = process.env[k];
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  return Promise.resolve()
    .then(fn)
    .finally(() => {
      for (const [k, v] of Object.entries(prev)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
    });
}

test('Phase O6: allowlist accepts valid provider URLs and /auth/social/complete, rejects open redirects', () => {
  for (const p of PROVIDERS) {
    assert.equal(
      isAllowedSocialProviderRedirectUrl(p.name, p.validLocation, 'https://www.quiznurse.com'),
      true,
      `${p.name} should allow its official HTTPS OAuth endpoint`
    );
    assert.equal(
      isAllowedSocialProviderRedirectUrl(
        p.name,
        'https://www.quiznurse.com/auth/social/complete?error=cancelled',
        'https://www.quiznurse.com'
      ),
      true,
      `${p.name} should allow canonical /auth/social/complete`
    );
    assert.equal(
      isAllowedSocialProviderRedirectUrl(p.name, 'https://evil.example.com/oauth', 'https://www.quiznurse.com'),
      false,
      `${p.name} must reject arbitrary external redirect`
    );
    assert.equal(
      isAllowedSocialProviderRedirectUrl(
        p.name,
        `${p.validLocation.split('?')[0]}?redirect_uri=https%3A%2F%2Fprepford.com%2Fcb`,
        'https://www.quiznurse.com'
      ),
      false,
      `${p.name} must reject PrepFord nested redirect_uri`
    );
    assert.equal(
      isAllowedSocialProviderRedirectUrl(
        p.name,
        p.validLocation.replace('https://', 'http://'),
        'https://www.quiznurse.com'
      ),
      false,
      `${p.name} must reject plaintext HTTP provider URL`
    );
  }
  assert.equal(Object.keys(SOCIAL_PROVIDER_SPECS).length, 5);
});

for (const p of PROVIDERS) {
  test(`Phase O6 (${p.label}): initiation forwards server headers, sanitizes redirectPath, and redirects to provider`, async () => {
    const origFetch = globalThis.fetch;
    let capturedUrl = '';
    let capturedHeaders = {};

    globalThis.fetch = async (url, init) => {
      capturedUrl = String(url);
      capturedHeaders = Object.fromEntries(new Headers(init?.headers).entries());
      return new Response(null, {
        status: 302,
        headers: { location: p.validLocation },
      });
    };

    try {
      await withEnv(
        {
          NODE_ENV: 'production',
          SKEW_LINE_ACTIVE_BACKEND: 'dotnet',
          SKEW_LINE_DOTNET_BASE_URL: 'https://api.quiznurse.com',
          SKEW_LINE_APP_KEY: 'test-site-key-123',
          SKEW_LINE_APP_DOMAIN: 'https://www.quiznurse.com',
        },
        async () => {
          const req = new NextRequest(
            `https://www.quiznurse.com/api/auth/social/${p.name}?context=register&redirectPath=https://evil.example.com/phish&role=Admin`
          );
          const res = await p.routeMod.GET(req);
          assert.equal(res.status, 302);
          assert.equal(res.headers.get('location'), p.validLocation);
          assert.match(res.headers.get('cache-control') || '', /no-store/i);

          const upstream = new URL(capturedUrl);
          assert.equal(upstream.pathname, `/api/castoline/auth/social/${p.name}`);
          assert.equal(upstream.searchParams.get('context'), 'register');
          assert.equal(upstream.searchParams.get('role'), 'Learner');
          assert.equal(upstream.searchParams.get('dashboardName'), 'web');
          assert.equal(upstream.searchParams.get('redirectPath'), '/learner');
          assert.ok(upstream.searchParams.get('challenge'));
          assert.equal(capturedHeaders['x-site-key'], 'test-site-key-123');
          assert.equal(capturedHeaders['x-site-domain'], 'https://www.quiznurse.com');
        }
      );
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  test(`Phase O6 (${p.label}): missing Location or unallowlisted redirect fails safely with socialError cookie`, async () => {
    const origFetch = globalThis.fetch;
    globalThis.fetch = async () =>
      new Response(null, {
        status: 302,
        headers: { location: 'https://attacker.example.com/steal' },
      });

    try {
      await withEnv(
        {
          NODE_ENV: 'production',
          SKEW_LINE_ACTIVE_BACKEND: 'dotnet',
          SKEW_LINE_DOTNET_BASE_URL: 'https://api.quiznurse.com',
          SKEW_LINE_APP_KEY: 'test-site-key-123',
          SKEW_LINE_APP_DOMAIN: 'https://www.quiznurse.com',
        },
        async () => {
          const req = new NextRequest(
            `https://www.quiznurse.com/api/auth/social/${p.name}?redirectPath=/learner/exams`
          );
          const res = await p.routeMod.GET(req);
          assert.equal(res.status, 302);
          const loc = res.headers.get('location') || '';
          assert.ok(loc.startsWith('https://www.quiznurse.com/sign-in'));
          assert.ok(loc.includes('returnTo=%2Flearner%2Fexams'));
          const setCookie = res.headers.get('set-cookie') || '';
          assert.ok(setCookie.includes(`socialError=Failed%20Sign%20In%20with%20${p.label}`));
          assert.ok(/SameSite=Lax/i.test(setCookie));
          assert.ok(/Secure/i.test(setCookie));
        }
      );
    } finally {
      globalThis.fetch = origFetch;
    }
  });
}

test('Phase O6: legacy SkewBlanc helpers removed from all 5 consolidated social routes; Google routes preserved', () => {
  for (const p of PROVIDERS) {
    const src = fs.readFileSync(
      path.join(repoRoot, 'src/app/api/auth/social', p.name, 'route.ts'),
      'utf8'
    );
    assert.equal(src.includes('getBackendBaseUrl'), false, `${p.name} should not use getBackendBaseUrl`);
    assert.equal(src.includes('getSiteHeaders'), false, `${p.name} should not use getSiteHeaders`);
    assert.equal(src.includes('handleSocialAuthInitiation'), true, `${p.name} should use handleSocialAuthInitiation`);
  }
  const googleSrc = fs.readFileSync(path.join(repoRoot, 'src/app/api/auth/social/google/route.ts'), 'utf8');
  assert.equal(googleSrc.includes('isAllowedGoogleProviderRedirectUrl'), true);
});
