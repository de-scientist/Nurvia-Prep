import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { registerHooks } from 'node:module';
import ts from 'typescript';

const repoRoot = process.cwd();

registerHooks({
  resolve(specifier, context, nextResolve) {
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

const { sanitizeInternalDestination } = await import('@/lib/subscriptions/subscriptionCart');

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

console.log('=== PHASE F: AUTH REDIRECT CONTINUITY & OPEN-REDIRECT SUITE ===\n');

test('1. Preserves selected RN/LPN subject destination', () => {
  assert.equal(
    sanitizeInternalDestination('/learner/library/medical-surgical?track=RN'),
    '/learner/library/medical-surgical?track=RN'
  );
  assert.equal(
    sanitizeInternalDestination('/learner/library/fundamentals?track=PN_LPN'),
    '/learner/library/fundamentals?track=PN_LPN'
  );
});

test('2. Preserves selected examination and Exam/Tutor mode destination', () => {
  const tutorDest = sanitizeInternalDestination('/exam-session?examId=101&mode=Tutor');
  assert.ok(tutorDest && tutorDest.startsWith('/exam-session?'));
  assert.ok(tutorDest.includes('examId=101'));
  assert.ok(tutorDest.includes('mode=Tutor'));

  const examDest = sanitizeInternalDestination('/exam-session?examId=202&mode=Exam');
  assert.ok(examDest && examDest.startsWith('/exam-session?'));
  assert.ok(examDest.includes('examId=202'));
  assert.ok(examDest.includes('mode=Exam'));
});

test('3. Rejects open-redirect payloads across schemes and encodings', () => {
  const malicious = [
    'https://evil.example/learner',
    'http://evil.example',
    '//evil.example/learner',
    '/\\evil.example',
    'javascript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    '/learner\r\nSet-Cookie: hacked=1',
  ];
  for (const payload of malicious) {
    assert.equal(sanitizeInternalDestination(payload), null, `Must reject: ${payload}`);
  }
});

test('4. Middleware allows public /learner/library while protecting subject & exam routes', () => {
  const mw = fs.readFileSync('src/middleware.ts', 'utf8');
  assert.ok(mw.includes('pathname !== "/learner/library"'));
  assert.ok(mw.includes('pathname.startsWith("/exams/")'));
  assert.ok(mw.includes('pathname.startsWith("/exam-session/")'));
  assert.ok(mw.includes('/sign-in?returnTo='));
});

test('5. /auth/social/complete preserves returnTo on both success, verification-required, and failure paths', () => {
  const src = fs.readFileSync('src/app/(web)/auth/social/complete/page.tsx', 'utf8');
  assert.ok(src.includes('sanitizeInternalDestination'));
  assert.ok(src.includes('getAuthReturnContext()'));
  assert.ok(src.includes('classifyGoogleAuthError'));
  assert.ok(src.includes('/auth/validate?reason=verification'));
  assert.ok(src.includes('returnTo=${encodeURIComponent(safeNext)}'));
});

test('6. /auth/login and /auth/register preserve returnTo instead of hardcoding /dashboards', () => {
  const loginSrc = fs.readFileSync('src/app/(web)/auth/login/page.tsx', 'utf8');
  const regSrc = fs.readFileSync('src/app/(web)/auth/register/page.tsx', 'utf8');
  assert.ok(!loginSrc.includes("window.location.assign('/dashboards')"));
  assert.ok(!regSrc.includes("router.push('/dashboards')"));
});

console.log(`\nResults: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
