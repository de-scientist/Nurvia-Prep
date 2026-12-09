import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

let passed = 0;

function test(name, fn) {
  fn();
  console.log(`[PASS] ${name}`);
  passed++;
}

console.log('=== PHASE 5: MOBILE UX, GUEST LIBRARY, CACHING & METADATA TESTS ===');

test('1. Subject-card grids use one-column mobile layout (grid-cols-1 sm:grid-cols-2 xl:grid-cols-3)', () => {
  const librarySrc = fs.readFileSync(
    path.join(rootDir, 'src', 'components', 'study', 'study-library-view.tsx'),
    'utf8'
  );
  assert.equal(librarySrc.includes(' grid-cols-2 '), false);
  assert.match(librarySrc, /grid-cols-1 sm:grid-cols-2 xl:grid-cols-3/);

  const learnerSrc = fs.readFileSync(
    path.join(rootDir, 'src', 'app', 'learner', 'page.tsx'),
    'utf8'
  );
  assert.equal(learnerSrc.includes('grid-cols-2 xl:grid-cols-3') && !learnerSrc.includes('sm:grid-cols-2 xl:grid-cols-3'), false);
  assert.match(learnerSrc, /grid-cols-1 sm:grid-cols-2 xl:grid-cols-3/);
});

test('2. /api/study-library/[id] permits guest access while enforcing UNVERIFIED_EMAIL for signed-in users', () => {
  const detailRouteSrc = fs.readFileSync(
    path.join(rootDir, 'src', 'app', 'api', 'study-library', '[id]', 'route.ts'),
    'utf8'
  );
  assert.equal(detailRouteSrc.includes("errorCode: 'UNAUTHORIZED'"), false);
  assert.match(detailRouteSrc, /if \(session && learner && learner\.emailVerified === false\)/);
  assert.match(detailRouteSrc, /verifyAuthorizedStudySetExam/);
});

test('3. Subscription-status callers use shared deduplicated fetchSubscriptionStatus keyed by endpoint', () => {
  const clientStatusSrc = fs.readFileSync(
    path.join(rootDir, 'src', 'lib', 'subscriptions', 'client-status.ts'),
    'utf8'
  );
  assert.match(clientStatusSrc, /cachedStatusByEndpoint/);
  assert.match(clientStatusSrc, /inFlightByEndpoint/);

  for (const rel of [
    'src/components/study/StudySetCardActions.tsx',
    'src/components/study/StudySetDetails.tsx',
    'src/app/exam-session/page.tsx',
  ]) {
    const src = fs.readFileSync(path.join(rootDir, rel), 'utf8');
    assert.match(src, /fetchSubscriptionStatus/, `${rel} must use fetchSubscriptionStatus`);
    assert.equal(src.includes('fetch("/api/subscriptions/status"'), false);
    assert.equal(src.includes('fetch(`/api/subscriptions/status'), false);
  }
});

test('4. Metadata and error boundaries exist for QuizNurse routes', () => {
  for (const rel of [
    'src/app/privacy/page.tsx',
    'src/app/terms/page.tsx',
    'src/app/sign-in/layout.tsx',
    'src/app/learner/layout.tsx',
  ]) {
    const src = fs.readFileSync(path.join(rootDir, rel), 'utf8');
    assert.match(src, /export const metadata:\s*Metadata/, `${rel} must export metadata`);
  }

  assert.equal(fs.existsSync(path.join(rootDir, 'src', 'app', 'error.tsx')), true);
  assert.equal(fs.existsSync(path.join(rootDir, 'src', 'app', 'global-error.tsx')), true);
});

test('5. PublicShell footer separates copyright and disclaimer cleanly', () => {
  const shellSrc = fs.readFileSync(
    path.join(rootDir, 'src', 'components', 'layout', 'public-shell.tsx'),
    'utf8'
  );
  assert.match(shellSrc, /QuizNurse\. All rights reserved\./);
  assert.match(shellSrc, /Disclaimer:/);
});

console.log(`Phase 5 Mobile UX & Metadata Tests: ${passed} passed.`);
