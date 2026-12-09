import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  getTrialPersistenceInfo,
  setTrialPersistenceAdapter,
  getLearnerTrialStatus,
  recordValidAnsweredQuestion,
} from '../src/lib/subscriptions/free-trial-service.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

let passed = 0;

function test(name, fn) {
  fn();
  console.log(`[PASS] ${name}`);
  passed++;
}

console.log('=== PHASE 2: TRIAL LIFECYCLE & TUTOR ENTITLEMENT REGRESSION TESTS ===');

test('1. Attempt lifecycle routes use checkAttemptEntitlementOrTrial to allow trial users and deny expired/unverified', () => {
  const routes = [
    'src/app/api/attempts/[attemptId]/route.ts',
    'src/app/api/attempts/[attemptId]/submit/route.ts',
    'src/app/api/attempts/[attemptId]/tutor/session/route.ts',
  ];
  for (const rel of routes) {
    const src = fs.readFileSync(path.join(rootDir, rel), 'utf8');
    assert.match(src, /checkAttemptEntitlementOrTrial/, `${rel} must call checkAttemptEntitlementOrTrial`);
    assert.match(src, /UNVERIFIED_EMAIL/, `${rel} must enforce email verification`);
  }
});

test('2. All Tutor subroutes enforce email verification and entitlement/trial checks', () => {
  const tutorRoutes = [
    'src/app/api/attempts/[attemptId]/tutor/hint/route.ts',
    'src/app/api/attempts/[attemptId]/tutor/assist/route.ts',
    'src/app/api/attempts/[attemptId]/tutor/conversations/route.ts',
    'src/app/api/attempts/[attemptId]/tutor/practice-check/route.ts',
  ];
  for (const rel of tutorRoutes) {
    const src = fs.readFileSync(path.join(rootDir, rel), 'utf8');
    assert.match(src, /checkAttemptEntitlementOrTrial/, `${rel} must call checkAttemptEntitlementOrTrial`);
    assert.match(src, /UNVERIFIED_EMAIL/, `${rel} must enforce email verification`);
  }
});

test('3. attempt-entitlement-guard fails closed on non-trial states and enforces 10-question trial allowance', () => {
  const guardSrc = fs.readFileSync(
    path.join(rootDir, 'src', 'lib', 'subscriptions', 'attempt-entitlement-guard.ts'),
    'utf8'
  );
  assert.match(guardSrc, /entitlement\.status !== 'None' && !isCrossPathwayMismatch/);
  assert.match(guardSrc, /TRIAL_EXHAUSTED/);
  assert.match(guardSrc, /scope === 'submit'/);
  assert.match(guardSrc, /canLearnerAnswerQuestion/);
});

test('4. free-trial-service exposes TrialPersistenceAdapter abstraction and reports local-json multiInstanceSafe=false', () => {
  const info = getTrialPersistenceInfo();
  assert.equal(info.kind, 'local-json');
  assert.equal(info.multiInstanceSafe, false);

  const backing = new Map();
  let saveCount = 0;
  setTrialPersistenceAdapter({
    kind: 'custom',
    multiInstanceSafe: true,
    loadAll: () => new Map(backing),
    saveAll: (map) => {
      saveCount++;
      backing.clear();
      for (const [k, v] of map.entries()) backing.set(k, v);
    },
  });

  assert.deepEqual(getTrialPersistenceInfo(), { kind: 'custom', multiInstanceSafe: true });
  const res = recordValidAnsweredQuestion('adapter-test@quiznurse.com', 'q-adapter-1', JSON.stringify({ selectedOptionId: 'a', kind: 'single-choice' }));
  assert.equal(res.newlyCounted, true);
  assert.equal(saveCount, 1);
  assert.equal(getLearnerTrialStatus('adapter-test@quiznurse.com').totalAnswered, 1);
});

console.log(`Phase 2 Trial & Entitlement Tests: ${passed} passed.`);
