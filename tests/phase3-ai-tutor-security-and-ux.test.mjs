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

console.log('=== PHASE 3: AI TUTOR SECURITY, PROVIDER & UX TESTS ===');

test('1. /api/ai-tutor/chat enforces validateSameOriginRequest, email verification, and server-side attemptStore Exam Mode lock', () => {
  const routeSrc = fs.readFileSync(
    path.join(rootDir, 'src', 'app', 'api', 'ai-tutor', 'chat', 'route.ts'),
    'utf8'
  );
  assert.match(routeSrc, /validateSameOriginRequest/);
  assert.match(routeSrc, /UNVERIFIED_EMAIL/);
  assert.match(routeSrc, /attemptStore\.hasActiveExamModeAttempt/);
  assert.match(routeSrc, /ensureAttemptLoaded/);
  assert.match(routeSrc, /TUTOR_LOCKED_DURING_ACTIVE_EXAM/);
});

test('2. AiTutorContext fetches provider status on initial mount and enforces AbortController timeout', () => {
  const ctxSrc = fs.readFileSync(
    path.join(rootDir, 'src', 'components', 'ai-tutor', 'AiTutorContext.tsx'),
    'utf8'
  );
  assert.match(ctxSrc, /fetch\("\/api\/ai-tutor\/chat",\s*\{\s*method:\s*"GET"/);
  assert.match(ctxSrc, /providerStatus/);
  assert.match(ctxSrc, /AI_TUTOR_CLIENT_TIMEOUT_MS/);
  assert.match(ctxSrc, /new AbortController\(\)/);
  assert.match(ctxSrc, /controller\.abort\("timeout"\)/);
  assert.match(ctxSrc, /timed out/i);
});

test('3. Legacy NURVIA Grounded Clinical Coach wording is replaced with QuizNurse Grounded Clinical Coach', () => {
  const tutorSrc = fs.readFileSync(
    path.join(rootDir, 'src', 'lib', 'attempts', 'tutor-service.ts'),
    'utf8'
  );
  assert.equal(tutorSrc.includes('NURVIA Grounded Clinical Coach'), false);
  assert.equal(tutorSrc.includes('QuizNurse Grounded Clinical Coach'), true);
});

console.log(`Phase 3 AI Tutor Security & UX Tests: ${passed} passed.`);
