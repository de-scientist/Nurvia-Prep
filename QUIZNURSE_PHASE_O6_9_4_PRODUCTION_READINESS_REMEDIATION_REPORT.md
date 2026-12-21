# QUIZNURSE PHASE O6.9.4 — PRODUCTION READINESS REMEDIATION, AUTHENTICATION CONFIGURATION & COMPLETE LEARNER EXPERIENCE VERIFICATION REPORT

**Date:** 2026-12-21  
**Repository:** `C:\Users\gitau\Documents\Nurvia-Prep`  
**Production URL:** `https://www.quiznurse.com`  
**Backend HTTPS Origin:** `https://sanstom.tech`  
**Starting Baseline Commit:** `9373aebf71a7ad82ce615c369ac35a3dfc4d58b8` (`docs(o6.9.2): add Global Search integration and release readiness report`)

---

## 1. Executive Summary

Phase O6.9.4 investigated the production Google authentication configuration, resolved the 3 outdated regression assertions in the subscription/support test suites, completed full 8-viewport mobile and interactive browser QA via headless Chrome CDP (after the built-in AUIT webview froze again on mobile drawer interaction), and verified public Global Search, Support, security boundaries, and build/type/lint quality gates.

- **Quality Gates:** `npx tsc --noEmit` (**Passed**, Exit 0), `npm run lint` (**Passed**, Exit 0, pre-existing warnings only), `npm run build` (**Passed**, Exit 0), and `git diff --check` (**Passed**, Exit 0).
- **Regression Suites:** **13/13** executed regression test files (**36/36** `node:test` cases) **Passed**, including `tests/subscription-checkout-auth-support-parity.test.mjs` (**22/22** internal cases) and `tests/subscription-ux-deduplication-and-protection.test.mjs` (**20/20** internal cases).
- **Mobile & Interactive Browser QA:** All **8** required viewports (`320×720`, `360×800`, `375×812`, `390×844`, `430×932`, `768×1024`, `1280×800`, `1440×900`) passed on `https://www.quiznurse.com/` with `0` horizontal overflow, `0` clipped header controls, `15` footer links, and `Care Plans` / `Mark K.` absent from public navigation.
- **Critical Production Findings:**
  1. `auth.googleClientConfigured: false` on `/api/health` because `SKEW_LINE_GOOGLE_CLIENT_ID` is unset in Hostinger's build/runtime environment (`/auth/onetap` handles this gracefully by displaying `"One Tap is not configured."`).
  2. `GET https://www.quiznurse.com/api/auth/social/google` (as well as `/api/auth/social/apple` and `/api/auth/social/github`) currently returns `HTTP 500 Internal Server Error` with an empty response body in production.
  3. Live authenticated learner testing remains **blocked** by the absence of authorized learner test credentials.

---

## 2. Starting Git Baseline

- **Branch:** `main`
- **Local `HEAD`:** `9373aebf71a7ad82ce615c369ac35a3dfc4d58b8`
- **`origin/main`:** `9373aebf71a7ad82ce615c369ac35a3dfc4d58b8` (0 ahead, 0 behind)
- **`upstream/main`:** `9373aebf71a7ad82ce615c369ac35a3dfc4d58b8` (0 ahead, 0 behind)
- **Working Tree at Start:** Clean except for untracked `QUIZNURSE_PHASE_O6_9_3_PRODUCTION_VERIFICATION_AND_FINAL_QA_REPORT.md`. No `.env*` files or user work were modified.

---

## 3. Google Authentication Investigation

Inspection of the codebase and live production endpoints established two distinct Google authentication pathways:

1. **Google One Tap (`src/app/(web)/auth/onetap/page.tsx`, `src/app/api/auth/social/onetap/route.ts`):**
   - `next.config.ts` (line 95) maps `SKEW_LINE_GOOGLE_CLIENT_ID: process.env.SKEW_LINE_GOOGLE_CLIENT_ID` into the Next.js build-time `env` object.
   - `src/app/(web)/auth/onetap/page.tsx` (line 32) reads `process.env.SKEW_LINE_GOOGLE_CLIENT_ID` in the browser; when unset, it logs `"SKEW_LINE_GOOGLE_CLIENT_ID is not set ⚓"` and renders `"One Tap is not configured."` gracefully.
   - `src/app/api/auth/social/onetap/route.ts` (line 58) reads `process.env.SKEW_LINE_GOOGLE_CLIENT_ID` server-side to validate the OIDC `aud` claim before forwarding the ID token to `POST https://sanstom.tech/api/castoline/auth/social/onetap`.
   - `src/app/api/health/route.ts` (lines 29–33) checks `process.env.SKEW_LINE_GOOGLE_CLIENT_ID` (non-empty and not starting with `your-` or `<`) to set `auth.googleClientConfigured`.
   - **Root Cause:** `SKEW_LINE_GOOGLE_CLIENT_ID` is unset (or placeholder) in Hostinger's environment, which is a deployment configuration omission rather than a variable-naming mismatch.

2. **Redirect-Based Google OAuth (`src/app/api/auth/social/google/route.ts`, `src/lib/services/auth/socialService.ts`):**
   - All `"Continue with Google"` buttons (`/sign-in`, `/sign-up`, modals, dashboards) call `redirectToSocialProvider({ provider: 'google', ... })`, which navigates to `/api/auth/social/google?...`.
   - That route forwards `context`, `role=Learner`, `dashboardName=web`, `challenge`, `redirectPath`, and `x-site-*` headers to `GET https://sanstom.tech/api/castoline/auth/social/google` and expects a `302` `Location` pointing to `https://accounts.google.com/...` (allowlisted via `isAllowedGoogleProviderRedirectUrl`).
   - **Live Production Defect Observed:** Probing `GET https://www.quiznurse.com/api/auth/social/google?context=login&role=Learner&dashboardName=web&redirectPath=%2Flearner` (and bare `/api/auth/social/google`, `/api/auth/social/apple`, `/api/auth/social/github`) returned `HTTP 500 Internal Server Error` with an empty body (`Set-Cookie: x-site-session=...` present from `middleware.ts`, no `Cache-Control: no-store` from the route handler).

---

## 4. Authentication Configuration Findings & Resolution Plan

- **Live Production Endpoints:**
  - `GET https://www.quiznurse.com/api/health` → `HTTP 200` (`status: "ok"`, `environment: "production"`, `canonicalOrigin: "https://www.quiznurse.com"`, `backend.active: "dotnet"`, `backend.isHttps: true`, `backend.appDomainConfigured: true`, `backend.appKeyConfigured: true`, `auth.googleClientConfigured: false`).
  - `GET https://www.quiznurse.com/api/auth/config-status` → `HTTP 200` (`appName: "QuizNurse"`, `appDomainConfigured: true`, `appKeyConfigured: true`, `activeBackend: "dotnet"`, `isHttps: true`).
  - `GET https://www.quiznurse.com/auth/onetap` → `HTTP 200` (gracefully displays `"One Tap is not configured."`).
- **Required Hostinger Configuration (Requires User Authorization):**
  1. Set `SKEW_LINE_GOOGLE_CLIENT_ID` in Hostinger's production environment variables to the Google OAuth 2.0 Web Client ID (`*.apps.googleusercontent.com`) matching the `.NET` backend (`https://sanstom.tech`).
  2. Trigger a production rebuild/redeploy on Hostinger after setting `SKEW_LINE_GOOGLE_CLIENT_ID`, because `next.config.ts` inlines it at build time for `/auth/onetap`.
  3. In Google Cloud Console, confirm Authorized JavaScript Origins include `https://www.quiznurse.com` (for One Tap) and Authorized Redirect URIs include the `.NET` backend's Google callback URI on `https://sanstom.tech`.
  4. Investigate Hostinger server logs for `/api/auth/social/google` (and `/apple`, `/github`) returning `HTTP 500` before claiming redirect-based Google sign-in works.
- **No `.env*` or Hostinger settings were modified** in this phase.

---

## 5. Mobile Browser QA

- **Built-in AUIT Webview:** Became unresponsive (`WEBVIEW_ACTION_TIMEOUT`, 5 consecutive 60s timeouts) after interacting with the mobile navigation drawer at `390×844` and could not shrink below ~`728px` at `320×720`. Prior to freezing, it measured `0` horizontal overflow at `390×844`, `430×932`, `768×1024`, `1280×800`, and `1440×900`.
- **Alternative Supported Local Browser (Headless Chrome CDP):** Executed directly against `https://www.quiznurse.com/` across all 8 viewports:

| Device Class | Viewport | `innerWidth` | `scrollWidth` | Overflow | Visible Header Controls | Clipped Controls | Footer Links | `Care Plans` / `Mark K.` in Nav |
|---|---|---:|---:|---|---:|---:|---:|---|
| Small mobile | `320×720` | 320 | 320 | No (`false`) | 6 | 0 | 15 | Absent (`false` / `false`) |
| Mobile | `360×800` | 360 | 360 | No (`false`) | 6 | 0 | 15 | Absent (`false` / `false`) |
| Mobile | `375×812` | 375 | 375 | No (`false`) | 6 | 0 | 15 | Absent (`false` / `false`) |
| Mobile | `390×844` | 390 | 390 | No (`false`) | 6 | 0 | 15 | Absent (`false` / `false`) |
| Large mobile | `430×932` | 430 | 430 | No (`false`) | 6 | 0 | 15 | Absent (`false` / `false`) |
| Tablet | `768×1024` | 768 | 761 | No (`false`) | 7 | 0 | 15 | Absent (`false` / `false`) |
| Desktop | `1280×800` | 1280 | 1273 | No (`false`) | 14 | 0 | 15 | Absent (`false` / `false`) |
| Large desktop | `1440×900` | 1440 | 1433 | No (`false`) | 14 | 0 | 15 | Absent (`false` / `false`) |

---

## 6. Interactive Browser QA

Verified on `https://www.quiznurse.com` via headless Chrome CDP:
- **Mobile Navigation Drawer (`390×844`):** Opened cleanly (`opened: true`), displaying `Home`, `Exams`, `Study`, `FAQ`, `NCLEX`, `ATI TEAS`, `HESI A2`, `MORE RESOURCES & SUPPORT`, `Log In`, and `Register`; `Care Plans` and `Mark K.` absent (`hasCarePlans: false`, `hasMarkK: false`).
- **Support Modal (`390×844`):** Clicking `Message Support` opened the dialog (`opened: true`, `fitsViewport: true`), displaying `"Need help?"`, `"Sign In"`, issue chips, and the persistent composer (`support-always-visible-composer`) in dark mode.
- **Global Search Modal (`390×844`):** Opened cleanly (`placeholder: "Find Pharmacology, Pediatrics, and more..."`) with `"Press Esc to close · Enter to search"`, `"Advanced"`, and `"Recent Searches"`.
- **Dedicated `/search?q=nclex` (`1280×800`):** Rendered `Global Nursing Search`, `Found 1738 results for "nclex"`, filter tabs (`All Results 1738`, `Study Sets 1733`, `Exam Pathways 1`, `Study Groups 2`, `Mentors 2`), and Study Set cards with `overflow: false`.
- **Dedicated `/pages/seek?Query=nclex` (`390×844`):** Rendered with `overflow: false` (`innerWidth: 390`, `scrollWidth: 390`).
- **Support Inbox `/pages/heed/relative`:** Rendered guest gate (`hasNeedHelp: true`, `hasSignIn: true`, `hasGuestInquiry: true`, `overflow: false`).
- **Protected-Route Redirects:** `/learner/history` → `https://www.quiznurse.com/sign-in?returnTo=%2Flearner%2Fhistory`; `/learner/performance` → `https://www.quiznurse.com/sign-in?returnTo=%2Flearner%2Fperformance`.
- **Console / Network Observations (Unauthenticated):** Guest loads trigger `/api/auth/me` (`401`) and `/api/users/user?fetchtype=current` (`401`), logging `[API ERROR] 401` and `❌ [userService] -> CurrentFetch failed` in the browser console.

---

## 7. Regression Assertion Corrections

Three outdated assertions across two test files were updated to match the verified current product contract without weakening any security, entitlement, or guest-isolation checks:

1. **`tests/subscription-checkout-auth-support-parity.test.mjs`:**
   - **Original Failures:**
     - `support 6.1`: Asserted `publicShellSrc.includes('<NavbarSupportMessaging />')` and `publicShellSrc.includes('QuizNurse Education')` (PublicShell mounts `<Navbar />` which mounts `<NavbarSupportMessaging listenForOpenEvent />` and `QuizNurse Education`, plus `<FloatingSupportButton />`).
     - `support 6.3`: Asserted pre-O6.7 copy (`'Conversations with our support team'`, `'Start A New Conversation'`, `'Log In to View Past Conversations'`, and `'Sign In to Access Your Support Inbox'`).
   - **Corrections Made:** Updated assertions to verify `<Navbar />`, `<FloatingSupportButton />`, `QuizNurse Education` in `navbar/index.tsx`, `<NavbarSupportMessaging` in `navbar/index.tsx` and `LearnerShell`, `'Direct messaging with QuizNurse Support'`, `support-always-visible-composer`, `'Send us a message below or sign in to view your conversations.'`, `enabled: isAuthenticated` in `heed/relative/page.tsx`, and `'Submit Guest Inquiry'`.
   - **Post-Edit Result:** **22/22** passed.

2. **`tests/subscription-ux-deduplication-and-protection.test.mjs`:**
   - **Original Failure:** `2.4` asserted `Cancelled` with future `validUntil: '2027-01-01T00:00:00.000Z'` returned `allowed: false`, predating commit `c8d63eb` (`isCancelledWithPaidTimeRemaining` in `src/lib/subscriptions/entitlement-service.ts`).
   - **Corrections Made:** Updated `2.4` to verify both paid-through access (`allowed: true`, `isCancelledPendingExpiry: true`, `autoRenew: false` when `Cancelled` with future `validUntil` and not revoked/refunded) AND fail-closed denial (`allowed: false`) for `Cancelled` with past `validUntil`, `subscriptionHasPaid: 'Refunded'`, and missing `validUntil`.
   - **Post-Edit Result:** **20/20** passed.

---

## 8. Authenticated Learner Verification

- **Status:** **Blocked by missing credentials.** No authorized learner test credentials are present in `.env.local` or provided in this session.
- **Blocked Scenarios (Not Fabricated):**
  1. Authenticated `/learner/history` retrieval, Year/Season filters, clear filters, and expired-session recovery.
  2. Authenticated `/learner/performance` summaries, historical consistency, and Year/Season filtering.
  3. Authenticated Support Messaging submission, reply polling, and cross-surface continuity.
  4. Live authenticated Exam Mode, Tutor Mode, Review Mode, autosave, timer, submission, and live RN/LPN subscription checkout/cancellation flows.
- **Verified Unauthenticated / Protected Boundaries:** `/learner/history` and `/learner/performance` redirect to `/sign-in?returnTo=...` in browser and return `HTTP 307` via curl; `/api/auth/session` and `/api/system/backends` return `HTTP 401`.
- **Required Access to Unblock:** One authorized RN/LPN test learner account (email + password) and, for cross-learner isolation, a second test learner account.

---

## 9. Support Messaging Verification

- **Automated Verification:** `tests/support-messaging-conversation-continuity.test.mjs` (**6/6** passed) and `tests/subscription-checkout-auth-support-parity.test.mjs` `support` cases (**3/3** passed).
- **Live Browser & Endpoint Checks:** Floating `Message Support` button, `NavbarSupportMessaging` dialog, and `/pages/heed/relative` guest gate all verified in headless Chrome (`overflow: false`, `fitsViewport: true`).
- **Backend Dependency (Preserved):** `GET https://sanstom.tech/api/castoline/strata/support/list/relative` returned `HTTP 302` when unauthenticated; guest two-way reply retrieval remains unsupported by the backend.

---

## 10. Global Search Verification

- **Live Production API:**
  - `GET https://www.quiznurse.com/api/seek?Query=nclex&SkewPage=1&SkewPerPage=5` → `HTTP 200`
  - `GET https://www.quiznurse.com/api/seek?Query=nursing&InvalidParam=123` → `HTTP 400`
- **Browser & Automated:** `/search?q=nclex` rendered `1738` results with filter tabs; `/pages/seek?Query=nclex` rendered with `0` mobile overflow at `390×844`; `tests/global-search-parity.test.mjs` (**5/5** passed) and `tests/navigation-search-keyboard-branding.test.mjs` (**6/6** passed).

---

## 11. Assessment and Subscription Results

- **Automated Verification:**
  - `tests/assessment-mode-answer-feedback.test.mjs`: **5/5** passed.
  - `tests/assessment-mode-sata-progression.test.mjs`: **6/6** passed.
  - `tests/final-assessment-experience-regression.test.mjs`: **7/7** passed.
  - `tests/phase-f-subscription-readiness.test.mjs`: **5/5** passed.
  - `tests/subscription-ux-deduplication-and-protection.test.mjs`: **20/20** passed.
  - `tests/subscription-checkout-auth-support-parity.test.mjs`: **22/22** passed.
- **Blocked:** Live authenticated Exam/Tutor/Review execution and live checkout/cancellation flows (missing credentials).

---

## 12. Security and Backend Findings

- `GET https://sanstom.tech/health` → `HTTP 200` (`"healthy"`).
- `GET https://www.quiznurse.com/api/auth/session` (unauthenticated) → `HTTP 401`.
- `GET https://www.quiznurse.com/api/system/backends` (unauthenticated) → `HTTP 401`.
- `tests/phase-f-auth-session-security.test.mjs` and `tests/phase-f-google-authentication.test.mjs` (14/14) passed.
- `.env.local` and all other `.env*` files were **not modified**.

---

## 13. Defects Discovered

1. **Production `GET /api/auth/social/google` (and `/apple`, `/github`) returns `HTTP 500`:** Breaks redirect-based `"Continue with Google"` sign-in on `https://www.quiznurse.com`.
2. **Production `SKEW_LINE_GOOGLE_CLIENT_ID` unset:** Causes `/api/health` to report `auth.googleClientConfigured: false` and `/auth/onetap` to display `"One Tap is not configured."`.
3. **Unauthenticated console `401` noise:** Guest page loads on `https://www.quiznurse.com/` trigger `/api/auth/me` and `/api/users/user?fetchtype=current` returning `401`.
4. **Outdated regression assertions (3 failures across 2 test files):** Fixed in this phase (see Section 7).

---

## 14. Defects Corrected

- Updated outdated support UI assertions in `tests/subscription-checkout-auth-support-parity.test.mjs` (`6.1`, `6.3`) and paid-through `Cancelled` subscription assertions in `tests/subscription-ux-deduplication-and-protection.test.mjs` (`2.4`) while strengthening fail-closed checks for expired/refunded/missing-expiry cancelled subscriptions.

---

## 15. Quality Gate Results

| Check | Command | Result |
|---|---|---|
| Production Build | `npm run build` | **Passed** (Exit 0) |
| ESLint | `npm run lint` | **Passed** (Exit 0; pre-existing warnings only) |
| Diff Hygiene | `git diff --check` | **Passed** (Exit 0) |
| TypeScript | `npx tsc --noEmit` | **Passed** (Exit 0) |
| Regression Suites (13 files) | `node --test ...` | **Passed** (36/36 `node:test` cases; 0 failed) |

---

## 16. Remaining Limitations

1. **Missing authorized learner credentials:** Live authenticated `/learner/history`, `/learner/performance`, authenticated support, and live Exam/Tutor/Review/Subscription flows remain blocked.
2. **Production `/api/auth/social/google` HTTP 500 & missing `SKEW_LINE_GOOGLE_CLIENT_ID`:** Require Hostinger log/env inspection and authorization before production deployment.
3. **Built-in AUIT webview freeze:** Bypassed for mobile/interactive QA using local headless Chrome CDP (`chrome.exe`).

---

## 17. Final Git Synchronization

- **Branch:** `main`
- **Base Commit:** `9373aebf71a7ad82ce615c369ac35a3dfc4d58b8` (synchronized with `origin/main` and `upstream/main`)
- **Local Modifications:** `tests/subscription-checkout-auth-support-parity.test.mjs`, `tests/subscription-ux-deduplication-and-protection.test.mjs`, `QUIZNURSE_PHASE_O6_9_3_PRODUCTION_VERIFICATION_AND_FINAL_QA_REPORT.md` (untracked), and `QUIZNURSE_PHASE_O6_9_4_PRODUCTION_READINESS_REMEDIATION_REPORT.md` (untracked).
- **Push Status:** **Not pushed to `main`** (stopped before pushing because unresolved production auth blockers remain and pushing to `main` triggers Hostinger deployment).

---

## 18. Deployment Status

- **Production (`https://www.quiznurse.com`):** Live on `9373aeb` baseline; public routes, Global Search, and mobile/desktop responsive layouts are operational, but `SKEW_LINE_GOOGLE_CLIENT_ID` is unset and `/api/auth/social/google` returns `HTTP 500`.

---

## 19. Recommended Next Phase

1. **Authorize & Fix Google Auth in Production:** Inspect Hostinger runtime logs for `/api/auth/social/google` (`500`), configure `SKEW_LINE_GOOGLE_CLIENT_ID` in Hostinger, and rebuild/redeploy.
2. **Authenticated Learner QA:** Provide authorized RN/LPN test credentials to execute live `/learner/history`, `/learner/performance`, authenticated Support, and Exam/Tutor/Review/Subscription verification.
3. **Commit & Release:** Once Google Auth is verified, commit the Phase O6.9.4 test fixes and reports and push to `main`.
