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

const { evaluatePackagesForLearner, verifyLearnerEntitlement } = await import(
  '@/lib/subscriptions/entitlement-service'
);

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

async function asyncTest(name, fn) {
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

console.log('=== PHASE F: SUBSCRIPTION & ENTITLEMENT READINESS SUITE ===\n');

const nowMs = Date.UTC(2026, 11, 2, 12, 0, 0);
const futureIso = new Date(nowMs + 30 * 86400_000).toISOString();
const pastIso = new Date(nowMs - 5 * 86400_000).toISOString();

test('1. Active RN subscription allows RN Exam & Tutor, denies LPN pathway', () => {
  const pkgs = [
    {
      id: 1,
      name: 'RN Nursing Complete Plan',
      terminalClusterSegmentName: 'RN_NURSING',
      userSubscriptions: [{ subscriptionStatus: 'Active', validUntil: futureIso }],
    },
  ];
  const rnExam = evaluatePackagesForLearner(pkgs, { mode: 'Exam', pathway: 'RN', nowMs });
  assert.equal(rnExam.allowed, true);
  assert.equal(rnExam.status, 'Active');

  const lpnExam = evaluatePackagesForLearner(pkgs, { mode: 'Exam', pathway: 'PN_LPN', nowMs });
  assert.equal(lpnExam.allowed, false);
  assert.equal(lpnExam.errorCode, 'ENTITLEMENT_LACKING');
});

test('2. Expired subscription is rejected even if status string says Active', () => {
  const pkgs = [
    {
      id: 2,
      name: 'LPN Nursing Complete Plan',
      terminalClusterSegmentName: 'LPN_NURSING',
      userSubscriptions: [{ subscriptionStatus: 'Active', validUntil: pastIso }],
    },
  ];
  const res = evaluatePackagesForLearner(pkgs, { mode: 'Tutor', pathway: 'PN_LPN', nowMs });
  assert.equal(res.allowed, false);
  assert.equal(res.status, 'Expired');
  assert.equal(res.errorCode, 'SUBSCRIPTION_EXPIRED');
});

test('3. Pending payment subscription does not grant access before confirmation', () => {
  const pkgs = [
    {
      id: 3,
      name: 'RN Nursing Plan',
      terminalClusterSegmentName: 'RN_NURSING',
      userSubscriptions: [{ subscriptionStatus: 'Active', subscriptionHasPaid: 'pending', validUntil: futureIso }],
    },
  ];
  const res = evaluatePackagesForLearner(pkgs, { mode: 'Exam', pathway: 'RN', nowMs });
  assert.equal(res.allowed, false);
  assert.equal(res.status, 'Pending');
  assert.equal(res.errorCode, 'SUBSCRIPTION_PENDING');
});

test('4. No subscription returns NO_SUBSCRIPTION fail-closed', () => {
  const res = evaluatePackagesForLearner([], { mode: 'Exam', pathway: 'RN', nowMs });
  assert.equal(res.allowed, false);
  assert.equal(res.status, 'None');
  assert.equal(res.errorCode, 'NO_SUBSCRIPTION');
});

await asyncTest('5. verifyLearnerEntitlement blocks unauthenticated and unverified learners server-side', async () => {
  const unauth = await verifyLearnerEntitlement({ session: null, mode: 'Exam', pathway: 'RN' });
  assert.equal(unauth.allowed, false);
  assert.equal(unauth.errorCode, 'UNAUTHORIZED');

  const unverified = await verifyLearnerEntitlement({
    session: { castoLine: 'line', castoBadge: 'badge' },
    mode: 'Exam',
    pathway: 'RN',
    isEmailVerified: false,
  });
  assert.equal(unverified.allowed, false);
  assert.equal(unverified.errorCode, 'UNVERIFIED');
});

console.log(`\nResults: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
