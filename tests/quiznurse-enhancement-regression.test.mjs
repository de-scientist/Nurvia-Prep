import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const readRel = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

console.log('=== QUIZNURSE COMPREHENSIVE ENHANCEMENT REGRESSION SUITE ===');

// Track A: Homepage Hero Alignment & Mobile Decorative Lines
const homePage = readRel('src/app/page.tsx');
assert.ok(homePage.includes('text-center sm:text-left'), 'Hero heading must be centered on mobile and left-aligned on sm+');
assert.ok(
  homePage.includes('justify-center gap-2 sm:justify-start') ||
    homePage.includes('justify-center gap-2 pt-0.5 sm:justify-start'),
  'Hero rating strip must be centered on mobile and left-aligned on sm+'
);
assert.ok(homePage.includes('h-px w-4 shrink-0 bg-brand-teal/70 sm:w-10'), 'Hero left decorative line must remain visible on mobile');
assert.ok(homePage.includes('h-px w-4 shrink-0 bg-brand-teal/30 sm:w-5'), 'Hero right decorative line must remain visible on mobile');
assert.ok(!homePage.includes('hidden h-px w-10'), 'Hero decorative lines must not be hidden on mobile');
console.log('[PASS] Track A: Homepage hero mobile centering & decorative lines verified.');

// Track B: Support Messaging Consolidation
assert.ok(!homePage.includes('FloatingStudyChat'), 'Homepage must not mount redundant FloatingStudyChat');
const examsPage = readRel('src/app/exams/page.tsx');
assert.ok(!examsPage.includes('FloatingStudyChat'), 'Public exams page must not mount redundant FloatingStudyChat');
const publicShell = readRel('src/components/layout/public-shell.tsx');
const webNavbar = readRel('src/app/(web)/includes/navbar/index.tsx');
const navbarSupportMessaging = readRel('src/components/support/NavbarSupportMessaging.tsx');
assert.ok(
  publicShell.includes('<Navbar />') &&
    webNavbar.includes('<NavbarSupportMessaging listenForOpenEvent />'),
  'PublicShell must expose NavbarSupportMessaging via the shared public Navbar'
);
assert.ok(
  publicShell.includes('<FloatingSupportButton />') &&
    navbarSupportMessaging.includes('OPEN_SUPPORT_MESSAGING_EVENT'),
  'PublicShell must expose FloatingSupportButton wired to NavbarSupportMessaging'
);
console.log('[PASS] Track B: Support messaging consolidation verified.');

// Track C: Single-Column Mobile Exam Cards & Exam-Body Tag Colours
const learnerPage = readRel('src/app/learner/page.tsx');
assert.ok(learnerPage.includes('grid-cols-1 sm:grid-cols-2 xl:grid-cols-3'), 'Learner dashboard exam cards must use 1-column mobile grid');
const studyCard = readRel('src/components/study/StudySetCard.tsx');
assert.ok(studyCard.includes('bg-rose-50 text-rose-800'), 'ATI badge must use soft red background and dark red text');
assert.ok(studyCard.includes('bg-amber-50 text-amber-800'), 'HESI badge must preserve amber styling');
assert.ok(studyCard.includes('bg-blue-50 text-blue-800'), 'Examplify badge must use soft blue background and dark blue text');
console.log('[PASS] Track C: Exam card responsive layout & exam-body tag colours verified.');

// Track D: Footer Disclaimer Spacing
const siteFooter = readRel('src/components/layout/SiteFooter.tsx');
assert.ok(publicShell.includes('<SiteFooter'), 'PublicShell renders shared SiteFooter');
assert.ok(siteFooter.includes('mt-auto border-t border-border'), 'SiteFooter must use mt-auto');
assert.ok(siteFooter.includes('border-t border-border/70 pt-4'), 'SiteFooter must visually separate Disclaimer from copyright');
console.log('[PASS] Track D: Footer Disclaimer spacing verified.');

// Track E: Frontend Form Validation Simplification
const forgotPage = readRel('src/app/forgot-password/page.tsx');
assert.ok(forgotPage.includes('EMAIL_PATTERN.test'), 'Forgot password form must validate email format');
const webAuthPage = readRel('src/app/(web)/auth/page.tsx');
assert.ok(!webAuthPage.includes('passwordRequirements'), '(web)/auth/page.tsx must not enforce frontend password complexity checks');
const loginModal = readRel('src/app/(web)/auth/modals/Login.tsx');
assert.ok(!loginModal.includes('maxLength={32}'), 'Login modal must not truncate passwords at 32 chars');
const apiHelper = readRel('src/lib/api/api/api.ts');
assert.ok(apiHelper.includes('errObj.errors'), 'apiFetch must preserve backend errors[]');
console.log('[PASS] Track E: Frontend form validation simplification verified.');

// Track F: Performance Optimizations
const clientStatus = readRel('src/lib/subscriptions/client-status.ts');
assert.ok(clientStatus.includes('inFlightByEndpoint') || clientStatus.includes('inFlightPromise'), 'Client subscription status must deduplicate in-flight requests');
const entitlementSvc = readRel('src/lib/subscriptions/entitlement-service.ts');
assert.ok(entitlementSvc.includes('entitlementCache'), 'Server entitlement verification must use per-user short-TTL cache');
const sysUserHook = readRel('src/lib/hooks/users/account/current/useCurrentSystemUser.tsx');
assert.ok(sysUserHook.includes('options?: { enabled?: boolean }'), 'useCurrentSystemUser must support enabled flag');
const apiClient = readRel('src/lib/api-client.ts');
assert.ok(apiClient.includes('curriculum?.examsBySubjectGuid'), 'Path C must reuse cached curriculum index');
console.log('[PASS] Track F: Performance optimizations verified.');

// Track G: Unified AI Tutor & Exam Mode Integrity
const bottomNav = readRel('src/components/layout/learner-bottom-nav.tsx');
assert.ok(bottomNav.includes('{ key: "home", label: "Home", href: "/learner"'), 'Bottom nav Home must route to /learner');
assert.ok(bottomNav.includes('{ key: "ai-tutor", label: "AI Tutor", href: "/learner/ai-tutor"'), 'Bottom nav must include AI Tutor');
const rootLayout = readRel('src/app/layout.tsx');
assert.ok(rootLayout.includes('<AiTutorProvider>'), 'RootLayout must mount AiTutorProvider');
const learnerShell = readRel('src/components/layout/learner-shell.tsx');
assert.ok(learnerShell.includes('<FloatingAiTutorButton />'), 'LearnerShell must mount FloatingAiTutorButton');
const aiTutorRoute = readRel('src/app/api/ai-tutor/chat/route.ts');
assert.ok(aiTutorRoute.includes('TUTOR_LOCKED_DURING_ACTIVE_EXAM'), 'AI Tutor API must lock during active Exam Mode');
const evalRoute = readRel('src/app/api/attempts/[attemptId]/tutor/evaluate/route.ts');
assert.ok(evalRoute.includes('TUTOR_LOCKED_DURING_ACTIVE_EXAM'), 'Tutor evaluate route must not mutate active Exam attempts to Tutor');
console.log('[PASS] Track G: Unified AI Tutor & Exam Mode integrity verified.');

// Track H: QuizNurse Branding Consistency
for (const prog of ['ati-teas', 'hesi-a2', 'lpn-nursing', 'nclex-pn', 'nclex-rn', 'rn-nursing']) {
  const f = readRel(`src/app/web/(livexams)/${prog}/includes/footer/Footer.tsx`);
  assert.ok(!f.includes('Castoline'), `${prog} footer must not contain Castoline`);
  assert.ok(f.includes('QuizNurse. All rights reserved.'), `${prog} footer must use QuizNurse branding`);
}
const privacyPage = readRel('src/app/privacy/page.tsx');
assert.ok(!privacyPage.includes('NURVIA'), 'Privacy page must use QuizNurse branding');
const termsPage = readRel('src/app/terms/page.tsx');
assert.ok(!termsPage.includes('NURVIA'), 'Terms page must use QuizNurse branding');
console.log('[PASS] Track H: QuizNurse branding consistency verified.');

console.log('\nALL QUIZNURSE COMPREHENSIVE ENHANCEMENT TESTS PASSED!');
