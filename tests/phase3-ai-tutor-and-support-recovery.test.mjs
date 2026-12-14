import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

function readSrc(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

test('AI Tutor route enforces auth, exam-mode lock, validation, honest provider errors, and secret isolation', () => {
  const routeSrc = readSrc('src/app/api/ai-tutor/chat/route.ts');
  const tutorServiceSrc = readSrc('src/lib/attempts/tutor-service.ts');
  const contextSrc = readSrc('src/components/ai-tutor/AiTutorContext.tsx');
  const panelSrc = readSrc('src/components/ai-tutor/AiTutorChatPanel.tsx');

  // Auth & Exam Mode integrity
  assert.match(routeSrc, /resolveAttemptLearner\(request\)/);
  assert.match(routeSrc, /TUTOR_LOCKED_DURING_ACTIVE_EXAM/);
  assert.match(routeSrc, /body\.activeExamMode === true/);
  assert.match(routeSrc, /body\.examMode === true/);

  // Input validation & rate limiting
  assert.match(routeSrc, /message\.length > 4000/);
  assert.match(routeSrc, /RATE_LIMITED/);
  assert.match(routeSrc, /Array\.isArray\(body\.history\)/);

  // Honest provider error classification (no silent 200 deterministic fallback)
  assert.match(routeSrc, /AI_PROVIDER_NOT_CONFIGURED/);
  assert.match(routeSrc, /AI_PROVIDER_AUTH_FAILED/);
  assert.match(routeSrc, /AI_PROVIDER_RATE_LIMITED/);
  assert.match(routeSrc, /AI_PROVIDER_TIMEOUT/);
  assert.match(routeSrc, /AI_PROVIDER_UNAVAILABLE/);
  assert.match(routeSrc, /AI_PROVIDER_INVALID_RESPONSE/);
  assert.doesNotMatch(routeSrc, /buildQuizNurseFallbackReply/);

  // Uses @google/genai SDK and current Gemini model
  assert.match(routeSrc, /from '@google\/genai'/);
  assert.match(tutorServiceSrc, /gemini-3\.5-flash-lite/);

  // Secret isolation in client files
  for (const clientSrc of [contextSrc, panelSrc]) {
    assert.doesNotMatch(clientSrc, /GEMINI_API_KEY|OPENAI_API_KEY|NURVIA_AI_API_KEY|NEXT_PUBLIC_.*KEY/);
    assert.doesNotMatch(clientSrc, /generativelanguage\.googleapis\.com|api\.openai\.com/);
  }
});

test('Homepage exposes both Navbar Message Support and Floating Message Support connected to same implementation', () => {
  const publicShellSrc = readSrc('src/components/layout/public-shell.tsx');
  const webNavbarSrc = readSrc('src/app/(web)/includes/navbar/index.tsx');
  const supportSrc = readSrc('src/components/support/NavbarSupportMessaging.tsx');

  assert.match(publicShellSrc, /includes\/navbar/);
  assert.match(webNavbarSrc, /<NavbarSupportMessaging listenForOpenEvent \/>/);
  assert.match(publicShellSrc, /<FloatingSupportButton \/>/);
  assert.match(supportSrc, /export const OPEN_SUPPORT_MESSAGING_EVENT/);
  assert.match(supportSrc, /export function FloatingSupportButton/);
  assert.match(supportSrc, /data-testid="floating-support-messaging-button"/);
  assert.match(supportSrc, /data-testid="navbar-support-messaging-trigger"/);
  assert.match(supportSrc, /submitSupportIssue/);
});

test('Filter-induced empty results recovery logic and exact RESET dialog copy', async () => {
  const mod = await import('../src/lib/study-library/filter-recovery.ts');
  const {
    FILTER_RECOVERY_MESSAGE,
    FILTER_RECOVERY_CTA,
    shouldShowFilterRecoveryPopup,
    resolvePathwayAfterFilterReset,
  } = mod;

  assert.equal(
    FILTER_RECOVERY_MESSAGE,
    'Kindly reset all filters to access all exams/subjects'
  );
  assert.equal(FILTER_RECOVERY_CTA, 'RESET');

  // 1. Shows when filters produce 0 results and unfiltered catalog has eligible items
  assert.equal(
    shouldShowFilterRecoveryPopup({
      isLoading: false,
      hasError: false,
      isBlockedByAuthOrVerification: false,
      hasActiveFilters: true,
      filteredCount: 0,
      unfilteredEligibleCount: 12,
      unfilteredCheckFailed: false,
      currentFilterSignature: '{"category":"HESI"}',
      dismissedFilterSignature: null,
    }),
    true
  );

  // 2. Does NOT show on genuine empty catalog
  assert.equal(
    shouldShowFilterRecoveryPopup({
      isLoading: false,
      hasError: false,
      isBlockedByAuthOrVerification: false,
      hasActiveFilters: true,
      filteredCount: 0,
      unfilteredEligibleCount: 0,
      unfilteredCheckFailed: false,
      currentFilterSignature: '{"category":"HESI"}',
      dismissedFilterSignature: null,
    }),
    false
  );

  // 3. Does NOT show during loading
  assert.equal(
    shouldShowFilterRecoveryPopup({
      isLoading: true,
      hasError: false,
      isBlockedByAuthOrVerification: false,
      hasActiveFilters: true,
      filteredCount: 0,
      unfilteredEligibleCount: 12,
      unfilteredCheckFailed: false,
      currentFilterSignature: '{"category":"HESI"}',
      dismissedFilterSignature: null,
    }),
    false
  );

  // 4. Does NOT show on network/server error
  assert.equal(
    shouldShowFilterRecoveryPopup({
      isLoading: false,
      hasError: true,
      isBlockedByAuthOrVerification: false,
      hasActiveFilters: true,
      filteredCount: 0,
      unfilteredEligibleCount: 12,
      unfilteredCheckFailed: false,
      currentFilterSignature: '{"category":"HESI"}',
      dismissedFilterSignature: null,
    }),
    false
  );
  assert.equal(
    shouldShowFilterRecoveryPopup({
      isLoading: false,
      hasError: false,
      isBlockedByAuthOrVerification: false,
      hasActiveFilters: true,
      filteredCount: 0,
      unfilteredEligibleCount: null,
      unfilteredCheckFailed: true,
      currentFilterSignature: '{"category":"HESI"}',
      dismissedFilterSignature: null,
    }),
    false
  );

  // 5. Does NOT show when blocked by auth/verification/entitlement
  assert.equal(
    shouldShowFilterRecoveryPopup({
      isLoading: false,
      hasError: false,
      isBlockedByAuthOrVerification: true,
      hasActiveFilters: true,
      filteredCount: 0,
      unfilteredEligibleCount: 12,
      unfilteredCheckFailed: false,
      currentFilterSignature: '{"category":"HESI"}',
      dismissedFilterSignature: null,
    }),
    false
  );

  // 6. Does NOT re-show when dismissed for same filter signature, but re-shows when filter changes
  assert.equal(
    shouldShowFilterRecoveryPopup({
      isLoading: false,
      hasError: false,
      isBlockedByAuthOrVerification: false,
      hasActiveFilters: true,
      filteredCount: 0,
      unfilteredEligibleCount: 12,
      unfilteredCheckFailed: false,
      currentFilterSignature: '{"category":"HESI"}',
      dismissedFilterSignature: '{"category":"HESI"}',
    }),
    false
  );
  assert.equal(
    shouldShowFilterRecoveryPopup({
      isLoading: false,
      hasError: false,
      isBlockedByAuthOrVerification: false,
      hasActiveFilters: true,
      filteredCount: 0,
      unfilteredEligibleCount: 12,
      unfilteredCheckFailed: false,
      currentFilterSignature: '{"category":"ATI","q":"none"}',
      dismissedFilterSignature: '{"category":"HESI"}',
    }),
    true
  );

  // 7. Preserves RN / LPN pathway on RESET
  assert.equal(resolvePathwayAfterFilterReset('RN'), 'RN');
  assert.equal(resolvePathwayAfterFilterReset('PN_LPN'), 'PN_LPN');
  assert.equal(resolvePathwayAfterFilterReset('RN_Exit'), 'RN_Exit');
  assert.equal(resolvePathwayAfterFilterReset('PN_Exit'), 'PN_Exit');
  assert.equal(resolvePathwayAfterFilterReset('All'), 'All');

  // 8. Component wiring
  const statesSrc = readSrc('src/components/study/StudyLibraryStates.tsx');
  const librarySrc = readSrc('src/components/study/study-library-view.tsx');
  assert.match(statesSrc, /FilterRecoveryDialog/);
  assert.match(statesSrc, /filter-recovery-reset-button/);
  assert.match(librarySrc, /<FilterRecoveryDialog/);
  assert.match(librarySrc, /resolvePathwayAfterFilterReset/);
});
