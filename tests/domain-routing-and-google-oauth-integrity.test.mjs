/**
 * QUIZNURSE — Domain Routing, /nclex RSC Integrity, Login Asset & Google OAuth Regression Suite
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { registerHooks } from 'node:module';
import ts from 'typescript';

const ROOT = process.cwd();

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'server-only') {
      return { url: 'data:text/javascript,export default {};', shortCircuit: true };
    }
    if (specifier === 'next/server') {
      return nextResolve('next/server.js', context);
    }
    if (specifier.startsWith('@/')) {
      const base = path.resolve(ROOT, 'src', specifier.slice(2));
      for (const ext of ['', '.ts', '.tsx', '.mjs', '.js']) {
        const candidate = ext ? `${base}${ext}` : base;
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
          return { url: new URL(`file:///${candidate.replace(/\\/g, '/')}`).href, shortCircuit: true };
        }
      }
    }
    if ((specifier.startsWith('./') || specifier.startsWith('../')) && context.parentURL?.startsWith('file://')) {
      const parentDir = path.dirname(new URL(context.parentURL).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
      const base = path.resolve(parentDir, specifier);
      for (const ext of ['', '.ts', '.tsx', '.mjs', '.js']) {
        const candidate = ext && !base.endsWith(ext) ? `${base}${ext}` : base;
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
          return { url: new URL(`file:///${candidate.replace(/\\/g, '/')}`).href, shortCircuit: true };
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

let passed = 0;
let failed = 0;

async function runTest(name, fn) {
  try {
    await fn();
    console.log(`[PASS] ${name}`);
    passed++;
  } catch (err) {
    console.error(`[FAIL] ${name}`);
    console.error(err);
    failed++;
  }
}

console.log('=== QUIZNURSE DOMAIN ROUTING & GOOGLE OAUTH INTEGRITY SUITE ===\n');

const {
  resolveCanonicalOrigin,
  CANONICAL_PRODUCTION_ORIGIN,
} = await import('../src/lib/api-config.mjs');

const { sanitizeInternalDestination } = await import('../src/lib/subscriptions/subscriptionCart.ts');
const { isAllowedGoogleProviderRedirectUrl } = await import('../src/lib/auth/google-oauth.ts');

// 1. Domain & /nclex RSC Routing
await runTest('1.1 next.config.ts does not redirect /nclex or /nclex/:path* to prepford.com', () => {
  const nextConfig = fs.readFileSync(path.join(ROOT, 'next.config.ts'), 'utf8');
  assert.ok(!nextConfig.includes('prepford.com'), 'next.config.ts must not contain any prepford.com redirect');
});

await runTest('1.2 /nclex and /nclex/study stay on QuizNurse without redirecting to prepford.com', () => {
  const nclexPage = fs.readFileSync(path.join(ROOT, 'src/app/nclex/page.tsx'), 'utf8');
  const nclexStudyPage = fs.readFileSync(path.join(ROOT, 'src/app/nclex/study/page.tsx'), 'utf8');

  assert.ok(!nclexPage.includes('prepford.com'), '/nclex page must not redirect to prepford.com');
  assert.ok(!nclexPage.includes('window.location.replace'), '/nclex page must not auto-redirect away');
  assert.ok(nclexPage.includes('PublicShell'), '/nclex page must render inside QuizNurse PublicShell');

  assert.ok(!nclexStudyPage.includes('prepford.com'), '/nclex/study page must not redirect to prepford.com');
  assert.ok(!nclexStudyPage.includes('window.location.replace'), '/nclex/study page must not auto-redirect away');
  assert.ok(nclexStudyPage.includes('PublicShell'), '/nclex/study page must render inside QuizNurse PublicShell');
});

await runTest('1.3 Canonical production origin resolves to https://www.quiznurse.com without apex/www loop', () => {
  const prodOrigin = resolveCanonicalOrigin({
    NODE_ENV: 'production',
    SKEW_LINE_APP_DOMAIN: 'https://www.quiznurse.com',
  });
  assert.equal(prodOrigin, CANONICAL_PRODUCTION_ORIGIN);
  assert.equal(prodOrigin, 'https://www.quiznurse.com');

  const middlewareSrc = fs.readFileSync(path.join(ROOT, 'src/middleware.ts'), 'utf8');
  assert.ok(!middlewareSrc.includes('prepford.com'), 'middleware.ts must not reference prepford.com');
  assert.ok(middlewareSrc.includes('resolveCanonicalOrigin'), 'middleware.ts must use resolveCanonicalOrigin');
});

// 2. Return-Context Validation & Open Redirect Protection
await runTest('2.1 sanitizeInternalDestination accepts relative paths and canonical QuizNurse URLs', () => {
  assert.equal(sanitizeInternalDestination('/nclex'), '/nclex');
  assert.equal(sanitizeInternalDestination('/learner/library?track=RN'), '/learner/library?track=RN');
  assert.equal(
    sanitizeInternalDestination('https://www.quiznurse.com/learner/library?track=RN'),
    '/learner/library?track=RN'
  );
  assert.equal(
    sanitizeInternalDestination('https://quiznurse.com/exam-session?examId=101&mode=Tutor'),
    '/exam-session?examId=101&mode=Tutor&layout=Sequential'
  );
});

await runTest('2.2 sanitizeInternalDestination rejects PrepFord, external domains, localhost, and unsafe schemes', () => {
  const rejected = [
    'https://www.prepford.com/',
    'https://prepford.com/nclex',
    'https://evil.example/learner',
    'http://localhost:3000/learner',
    '//www.prepford.com/',
    '/\\www.prepford.com',
    'javascript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    '/sign-in?returnTo=/learner',
    '/auth/social/complete',
  ];
  for (const url of rejected) {
    assert.equal(sanitizeInternalDestination(url), null, `Expected rejection for: ${url}`);
  }
});

// 3. Google OAuth Provider URL & Callback Validation
await runTest('3.1 isAllowedGoogleProviderRedirectUrl allows valid Google OAuth with HTTPS backend callback', () => {
  assert.equal(
    isAllowedGoogleProviderRedirectUrl(
      'https://accounts.google.com/o/oauth2/v2/auth?client_id=abc&redirect_uri=https%3A%2F%2Fapi.quiznurse.com%2Fapi%2Fcastoline%2Fauth%2Fsocial%2Fgoogle%2Fcallback&response_type=code',
      'https://www.quiznurse.com'
    ),
    true
  );
});

await runTest('3.2 isAllowedGoogleProviderRedirectUrl rejects PrepFord or localhost/HTTP redirect_uri in production', () => {
  assert.equal(
    isAllowedGoogleProviderRedirectUrl(
      'https://accounts.google.com/o/oauth2/v2/auth?redirect_uri=https%3A%2F%2Fwww.prepford.com%2Fcallback',
      'https://www.quiznurse.com'
    ),
    false
  );
  assert.equal(
    isAllowedGoogleProviderRedirectUrl(
      'https://accounts.google.com/o/oauth2/v2/auth?redirect_uri=http%3A%2F%2Flocalhost%3A3000%2Fcallback',
      'https://www.quiznurse.com'
    ),
    false
  );
  assert.equal(
    isAllowedGoogleProviderRedirectUrl(
      'https://accounts.google.com/o/oauth2/v2/auth?redirect_uri=http%3A%2F%2Fapi.quiznurse.com%2Fcallback',
      'https://www.quiznurse.com'
    ),
    false
  );
});

// 4. Login Image Asset Verification
await runTest('4.1 /web/auth/login/loginFoto.jpg and related auth story assets exist on disk', () => {
  const requiredAssets = [
    'public/web/auth/login/loginFoto.jpg',
    'public/web/auth/register/registerFoto.jpg',
    'public/web/auth/recovery/password/passwordFoto.jpg',
  ];
  for (const rel of requiredAssets) {
    const full = path.join(ROOT, rel);
    assert.ok(fs.existsSync(full), `Missing static auth asset: ${rel}`);
    assert.ok(fs.statSync(full).size > 0, `Empty static auth asset: ${rel}`);
  }
});

console.log(`\nResults: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
