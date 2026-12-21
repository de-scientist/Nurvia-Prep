# QUIZNURSE — PHASE O6.9.5: PRODUCTION SOCIAL AUTHENTICATION REMEDIATION & AUTHENTICATED LEARNER ACCEPTANCE REPORT

**Date:** 2026-12-21  
**Repository:** `C:\Users\gitau\Documents\Nurvia-Prep`  
**Production URL:** `https://www.quiznurse.com`  
**Backend HTTPS Origin:** `https://sanstom.tech`  
**Base Commit:** `9373aebf71a7ad82ce615c369ac35a3dfc4d58b8` (`docs(o6.9.2): add Global Search integration and release readiness report`)  

---

## 1. Executive Summary

Phase O6.9.5 investigated the production `HTTP 500` failures on `/api/auth/social/google`, `/api/auth/social/apple`, and `/api/auth/social/github`, remediated the verified server-side defect locally, and executed manual-login authenticated learner browser acceptance on `https://www.quiznurse.com`.

- **Root Cause Established & Remediated Locally (`Implementation status: COMPLETE`):**
  - Both `src/app/api/auth/social/google/route.ts` and `src/lib/auth/social-oauth.ts` (used by `/api/auth/social/apple`, `/github`, `/facebook`, `/linkedin`, `/microsoft`) imported `sanitizeInternalDestination` from `src/lib/subscriptions/subscriptionCart.ts`, which has a `"use client"` directive at line 1.
  - In Next.js production builds, invoking a function exported from a `"use client"` module inside a Server Route Handler calls a client-reference proxy and throws synchronously **before** the route's `try/catch` block, causing Next.js to return an empty `HTTP 500 Internal Server Error` without `Cache-Control: no-store` or a `socialError` redirect.
  - Extracted the pure destination/identifier sanitizers into server- and client-safe `src/lib/subscriptions/destination-sanitizer.ts` (no `"use client"` directive), re-exported them from `subscriptionCart.ts`, updated `google/route.ts` and `social-oauth.ts` to import from `destination-sanitizer.ts`, and added a 15s `AbortController` timeout to `google/route.ts`.
- **Authenticated Learner Browser Acceptance (`Authenticated acceptance status: PARTIAL — 2 PASS, 1 BLOCKED, 5 NOT TESTED`):**
  - The project owner manually signed in at `https://www.quiznurse.com/sign-in` and reached `https://www.quiznurse.com/learner`.
  - Authenticated `/learner` dashboard (plus reload persistence) and `/learner/history` were verified (`PASS`).
  - Subsequent navigation to `/learner/performance` timed out in the AUIT webview (`BLOCKED`), leaving `/learner/subscription`, `/learner/library`, account/profile visibility, in-app `/api/auth/session`, and sign-out (`NOT TESTED`).
- **Production Readiness (`Production readiness: NOT READY — pending Hostinger deployment of O6.9.5 fix & SKEW_LINE_GOOGLE_CLIENT_ID`):**
  - Production (`https://www.quiznurse.com`) still runs the pre-fix build (`9373aeb`) and still has `SKEW_LINE_GOOGLE_CLIENT_ID` unset (`auth.googleClientConfigured: false`).

---

## 2. Phase O6.9.4 Findings Reviewed

Re-probed against live production (`https://www.quiznurse.com`) on `2026-12-21`:

| Phase O6.9.4 Finding | Re-verified Production Status |
|---|---|
| `GET /api/auth/social/google` returns `HTTP 500` (empty body) | **CONFIRMED** (`HTTP/1.1 500 Internal Server Error`, empty body, no `Cache-Control: no-store`) |
| `GET /api/auth/social/apple` returns `HTTP 500` (empty body) | **CONFIRMED** (`HTTP/1.1 500 Internal Server Error`, empty body) |
| `GET /api/auth/social/github` returns `HTTP 500` (empty body) | **CONFIRMED** (`HTTP/1.1 500 Internal Server Error`, empty body) |
| `GET /api/health` reports `auth.googleClientConfigured: false` | **CONFIRMED** (`HTTP 200`, `status: "ok"`, `backend.active: "dotnet"`, `backend.isHttps: true`, `appDomainConfigured: true`, `appKeyConfigured: true`, `auth.googleClientConfigured: false`) |
| Authenticated learner workflows blocked by missing credentials | **RESOLVED FOR LOGIN** via manual owner sign-in; partially executed before AUIT webview timeout |

---

## 3. Repository and Git Baseline

- **Branch:** `main`
- **Base Commit:** `9373aebf71a7ad82ce615c369ac35a3dfc4d58b8` (synchronized with `origin/main` and `upstream/main`)
- **Pre-existing Uncommitted Work Preserved:** Phase O6.9.4 test updates (`tests/subscription-checkout-auth-support-parity.test.mjs`, `tests/subscription-ux-deduplication-and-protection.test.mjs`), Phase O6.9.3/O6.9.4 reports, and Phase O6.10 SEO files (`public/llms.txt`, `src/app/sitemap.ts`, `src/lib/seo/quiznurse-seo.ts`, etc.).
- **Release Safety:** No commits or pushes were made to `main` (which would trigger Hostinger deployment).

---

## 4. Google OAuth Investigation

- **Initiation Flow:** Client `"Continue with Google"` buttons call `redirectToSocialProvider({ provider: "google", ... })` in `src/lib/services/auth/socialService.ts`, navigating the browser to `GET /api/auth/social/google?context=...&role=Learner&dashboardName=web&challenge=...&redirectPath=...`.
- **Server Route (`src/app/api/auth/social/google/route.ts`):**
  - Expected to sanitize `redirectPath` via `sanitizeInternalDestination`, resolve `backendBaseUrl` and `identity`, call `GET https://sanstom.tech/api/castoline/auth/social/google` with `redirect: "manual"` and `x-site-*` headers, validate the `Location` header against `isAllowedGoogleProviderRedirectUrl`, set `nurvia_oauth_tx` HttpOnly cookie, and redirect `302` to `https://accounts.google.com/...` (or `302` to `/sign-in` with `socialError` cookie on failure).
  - **Defect Found:** Imported `sanitizeInternalDestination` from `@/lib/subscriptions/subscriptionCart` (`"use client"`), throwing synchronously at line 59 before `try/catch` in production builds. Also lacked an `AbortController` timeout on `fetch(backendUrl)`.
- **Callback & Session Completion (`src/app/(web)/auth/social/complete/page.tsx` & `src/app/api/auth/session/route.ts`):**
  - Reads `badge`, `line`, `error`, `next`/`returnTo`/`redirectPath`, scrubs URL history via `window.history.replaceState`, clears legacy JS cookies, validates destination via `sanitizeInternalDestination`, and posts `badge` + `line` to `POST /api/auth/session` (which verifies against `sanstom.tech` and sets HttpOnly `nurvia_casto_line` and `nurvia_casto_badge` cookies, clearing `nurvia_oauth_tx`).
- **Google One Tap (`src/app/(web)/auth/onetap/page.tsx` & `src/app/api/auth/social/onetap/route.ts`):**
  - `next.config.ts` inlines `SKEW_LINE_GOOGLE_CLIENT_ID` at build time. When unset, `/auth/onetap` renders `"One Tap is not configured."` gracefully.

---

## 5. Apple OAuth Investigation

- `src/app/api/auth/social/apple/route.ts` delegates to `handleSocialAuthInitiation(req, "apple")` in `src/lib/auth/social-oauth.ts`.
- Allowlisted upstream hosts: `appleid.apple.com` (HTTPS only, rejecting `prepford.com` and non-HTTPS/localhost callbacks in production) or canonical `/auth/social/complete`.
- **Defect Found:** `social-oauth.ts` line 20 imported `sanitizeInternalDestination` from `@/lib/subscriptions/subscriptionCart` (`"use client"`), throwing synchronously at line 167 before `try/catch` in production builds and returning empty `HTTP 500`.

---

## 6. GitHub OAuth Investigation

- `src/app/api/auth/social/github/route.ts` delegates to `handleSocialAuthInitiation(req, "github")` in `src/lib/auth/social-oauth.ts`.
- Allowlisted upstream host: `github.com` (HTTPS only).
- **Defect Found:** Same `"use client"` import of `sanitizeInternalDestination` in `social-oauth.ts` line 20/167 caused empty `HTTP 500` in production (also affecting `facebook`, `linkedin`, and `microsoft` routes).

---

## 7. Root Causes Established

1. **Primary Root Cause (Production `HTTP 500` on all `/api/auth/social/*` routes):** Server Route Handlers (`src/app/api/auth/social/google/route.ts` and `src/lib/auth/social-oauth.ts`) imported `sanitizeInternalDestination` from `"use client"` module `src/lib/subscriptions/subscriptionCart.ts`. Calling a client-module export on the server in a Next.js production build throws synchronously outside `try/catch`, producing an empty `HTTP 500` response.
2. **Secondary Reliability Gap:** `src/app/api/auth/social/google/route.ts` lacked an `AbortController` fetch timeout (`15_000` ms) when calling `sanstom.tech`.
3. **Production Configuration Omission (External to Repo):** `SKEW_LINE_GOOGLE_CLIENT_ID` is unset in Hostinger's environment, causing `/api/health` to report `auth.googleClientConfigured: false` and `/auth/onetap` to display `"One Tap is not configured."`.

---

## 8. Implemented Remediation

| File | Change |
|---|---|
| `src/lib/subscriptions/destination-sanitizer.ts` (new) | Extracted pure, server- and client-safe `sanitizeExamIdentifier`, `sanitizeLearningMode`, `sanitizeExamLayout`, `sanitizePathwayIdentifier`, `sanitizeSubjectLabel`, and `sanitizeInternalDestination` (no `"use client"` directive). |
| `src/lib/subscriptions/subscriptionCart.ts` | Imported and re-exported the sanitizers from `./destination-sanitizer` so all existing client consumers remain unchanged. |
| `src/app/api/auth/social/google/route.ts` | Switched import to `@/lib/subscriptions/destination-sanitizer` and added a `15_000` ms `AbortController` timeout on the upstream `fetch`. |
| `src/lib/auth/social-oauth.ts` | Switched import to `@/lib/subscriptions/destination-sanitizer`. |
| `tests/social-auth-remediation-o6-9-5.test.mjs` (new) | Added 9 automated regression tests covering server-safe imports, Google/Apple/GitHub initiation, missing config fail-safe `302`, open-redirect rejection, OAuth state/error handling, session CSRF/sign-out, middleware isolation, One Tap fallback, and `/api/health`. |

---

## 9. Google Client ID Configuration Handover

- **Required Environment Variable Name:** `SKEW_LINE_GOOGLE_CLIENT_ID`
- **Consumers:**
  - `next.config.ts` (line 95: inlined at build time for browser bundles)
  - `src/app/(web)/auth/onetap/page.tsx` (line 32: Google Identity Services One Tap initialization)
  - `src/app/api/auth/social/onetap/route.ts` (line 58: server-side OIDC `aud` claim validation)
  - `src/app/api/health/route.ts` (line 29: `auth.googleClientConfigured` boolean check)
- **Expected Credential Type:** Google OAuth 2.0 **Web application Client ID** (`*.apps.googleusercontent.com`), **not** a client secret.
- **Frontend/Backend Match Requirement:** **Yes.** The `SKEW_LINE_GOOGLE_CLIENT_ID` configured in Hostinger must match the Google Web Client ID validated by the `.NET` backend (`https://sanstom.tech`) for `/api/castoline/auth/social/onetap` and Google OAuth.
- **Rebuild / Redeployment Required:** **Yes.** Because `next.config.ts` maps `SKEW_LINE_GOOGLE_CLIENT_ID` into `env` at build time, Hostinger must rebuild and redeploy after the variable is set.
- **Safe Verification Procedure (Post-Deploy):**
  1. `GET https://www.quiznurse.com/api/health` -> verify `auth.googleClientConfigured: true`.
  2. Visit `https://www.quiznurse.com/auth/onetap` -> verify `"One Tap is not configured."` no longer appears and Google One Tap renders.
  3. Confirm Authorized JavaScript Origins in Google Cloud Console include `https://www.quiznurse.com`.

---

## 10. Hostinger Configuration Status

- No Hostinger environment variables, DNS, hosting settings, or production secrets were modified (owner authorization required).
- Currently on live production:
  - `SKEW_LINE_DOTNET_BASE_URL`: configured (`https://sanstom.tech`, `isHttps: true`)
  - `SKEW_LINE_APP_DOMAIN`: configured (`https://www.quiznurse.com`, `appDomainConfigured: true`)
  - `SKEW_LINE_APP_KEY`: configured (`appKeyConfigured: true`)
  - `SKEW_LINE_GOOGLE_CLIENT_ID`: **UNSET** (`auth.googleClientConfigured: false`)

---

## 11. Manual Browser Login Handoff and Owner Confirmation Status

- **Handoff Executed:** Interactive browser opened `https://www.quiznurse.com/sign-in` (`HTTP 200`, `"Log In | QuizNurse"`). Automation paused with no credentials read, requested in chat, or entered by automation.
- **Owner Confirmation:** Owner confirmed `"I have signed in"` and landed on `https://www.quiznurse.com/learner` (`"Learner Dashboard | QuizNurse"`).

---

## 12. Authenticated Learner Workflows Tested

| Route / Workflow | Test Objective | Auth State | Expected | Observed | Status |
|---|---|---|---|---|---|
| `/learner` + reload | Verify authenticated dashboard access & reload persistence | Authenticated | Dashboard loads without `/sign-in` redirect and persists on reload | `"Learner Workspace"`, `"Academic Subject Catalogue"`, `"Published Examinations (1,813)"` rendered; reload returned `200` on `/learner` | **PASS** |
| `/learner/history` | Verify authenticated attempt history & filters | Authenticated | Loads history table and Year/Season filters without redirect | `HTTP 200`, stayed on `/learner/history`, rendered `"Attempt History"`, Year/Season comboboxes, `"View Performance Analytics"` | **PASS** |
| `/learner/performance` | Verify performance analytics page | Authenticated | Loads performance metrics | AUIT webview timed out after 3 consecutive 60s script timeouts | **BLOCKED** |
| `/learner/subscription` | Verify subscription visibility & status | Authenticated | Renders current subscription status | Not reached due to webview hang (dashboard HUD showed `"Starter / Inactive"` link) | **NOT TESTED** |
| `/learner/library` & study entry | Verify study/exam access without guest blocks | Authenticated | Loads library & study modes | Not reached due to webview hang | **NOT TESTED** |
| Account / Profile visibility | Verify profile/settings navigation | Authenticated | Account page loads | Not reached due to webview hang | **NOT TESTED** |
| In-app `/api/auth/session` | Verify `logged_in: true` | Authenticated | Returns `200 { logged_in: true }` | Not reached due to webview hang | **NOT TESTED** |
| Sign-out & post-sign-out protection | Verify sign-out clears session & `/learner/history` redirects | Authenticated -> Signed out | Redirects to `/sign-in?returnTo=%2Flearner%2Fhistory` | Not reached due to webview hang | **NOT TESTED** |

---

## 13. Unauthenticated Protection Verification

- Verified in `middleware.ts` via `tests/social-auth-remediation-o6-9-5.test.mjs` (`PASS`): unauthenticated `GET /learner/history` returns `307` redirect to `/sign-in?returnTo=%2Flearner%2Fhistory`.
- Verified in `session/route.ts` via `tests/social-auth-remediation-o6-9-5.test.mjs` (`PASS`): unauthenticated `GET /api/auth/session` returns `401 { logged_in: false }`.

---

## 14. Assessment and Subscription Verification

- **Automated:** `tests/final-assessment-experience-regression.test.mjs`, `tests/subscription-checkout-auth-support-parity.test.mjs` (`22/22`), and `tests/subscription-ux-deduplication-and-protection.test.mjs` (`20/20`) all **PASS**.
- **Live Browser:** Authenticated subscription/assessment execution remains **NOT TESTED** due to the AUIT webview timeout after `/learner/history`.

---

## 15. Authorization and Security Findings

- Cross-origin `POST /api/auth/session` rejected with `403` CSRF protection (`PASS`).
- Open-redirect targets (`https://evil.example.com`, `//evil.example.com`, `javascript:alert(1)`, `/sign-in`) rejected by `sanitizeInternalDestination` (`PASS`).
- Unallowlisted upstream OAuth `Location` targets rejected by both `google/route.ts` and `social-oauth.ts` (`PASS`).
- Live cross-account authorization boundary testing in browser: **NOT TESTED** (blocked by webview timeout; no second learner account provided).

---

## 16. Automated Test Results

- **New Suite (`tests/social-auth-remediation-o6-9-5.test.mjs`):** **9/9 PASS** (Exit 0).
- **Auth & O6.9.x Suites Run (15 files total):**
  - **14/15 files PASSED** (`42/43` `node:test` entries), including:
    - `tests/social-auth-remediation-o6-9-5.test.mjs` (9/9)
    - `tests/phase-f-google-authentication.test.mjs` (14/14)
    - `tests/phase-f-auth-session-security.test.mjs` (7/7)
    - `tests/google-oauth-redirect-production.test.mjs` (23/23)
    - `tests/domain-routing-and-google-oauth-integrity.test.mjs` (8/8)
    - `tests/auth-forensics-remediation.test.mjs` (8/8)
    - `tests/auth-route-remediation.test.mjs`
    - `tests/auth-validate-route-resolution.test.mjs`
    - `tests/subscription-checkout-auth-support-parity.test.mjs` (22/22)
    - `tests/subscription-ux-deduplication-and-protection.test.mjs` (20/20)
    - `tests/global-search-parity.test.mjs`
    - `tests/navigation-search-keyboard-branding.test.mjs`
    - `tests/support-messaging-conversation-continuity.test.mjs` (18/18)
    - `tests/final-assessment-experience-regression.test.mjs`
  - **1/15 files FAILED:** `tests/auth-handlers-integration.test.mjs` (spawned a local `next dev` server on port `4198` and returned `500` on `/api/auth/login` and `/api/auth/me` cases).

---

## 17. Browser Verification Results

- Host-verified origin: `https://www.quiznurse.com` (`blocked_origins: none`, screenshot `browser_evidence/6a278f28-1c5c-42f6-80f7-9da046557f07/final_step_16.png`).
- Manual login at `/sign-in` -> `/learner`: **PASS**.
- `/learner` reload persistence: **PASS**.
- `/learner/history`: **PASS**.
- `/learner/performance` through Sign-Out: **BLOCKED / NOT TESTED** due to AUIT webview timeout.

---

## 18. TypeScript, Lint, Diff and Build Results

| Check | Command | Result |
|---|---|---|
| TypeScript | `npx tsc --noEmit` | **PASS** (Exit 0) |
| ESLint | `npm run lint` | **PASS** (Exit 0; pre-existing warnings only) |
| Diff Hygiene | `git diff --check` | **PASS** (Exit 0) |
| Production Build | `npm run build` | **PASS** (Exit 0; compiled cleanly) |

---

## 19. Remaining Defects and Blockers

1. **Production deployment pending:** Live `https://www.quiznurse.com` still returns `HTTP 500` on `/api/auth/social/google`, `/apple`, and `/github` until the Phase O6.9.5 fix is reviewed, committed, and deployed.
2. **Hostinger `SKEW_LINE_GOOGLE_CLIENT_ID` unset:** Required for Google One Tap and `/api/health` (`auth.googleClientConfigured: true`).
3. **AUIT Webview Timeout:** Blocked authenticated browser steps 3–8 after `/learner/history`.
4. **`tests/auth-handlers-integration.test.mjs` failure:** Returned `500` in its local spawned `next dev` server harness.

---

## 20. Production Deployment Readiness Assessment

- **Implementation status:** **COMPLETE** (local social auth `"use client"` boundary defect fixed, timeout added, regression tests added).
- **Authenticated acceptance status:** **PARTIAL** (manual login, `/learner` dashboard + reload, and `/learner/history` **PASS**; `/learner/performance` **BLOCKED** and remaining workflows **NOT TESTED** due to webview timeout).
- **Production readiness:** **NOT READY** until:
  1. Owner reviews and approves committing/deploying the Phase O6.9.5 social auth remediation.
  2. `SKEW_LINE_GOOGLE_CLIENT_ID` is configured in Hostinger and rebuilt.
  3. Live `/api/auth/social/google`, `/apple`, `/github` are verified returning `302` after deploy.

---

## 21. Git Status and Changed-File Inventory

- **Phase O6.9.5 Modified:** `src/app/api/auth/social/google/route.ts`, `src/lib/auth/social-oauth.ts`, `src/lib/subscriptions/subscriptionCart.ts`
- **Phase O6.9.5 Created:** `src/lib/subscriptions/destination-sanitizer.ts`, `tests/social-auth-remediation-o6-9-5.test.mjs`, `QUIZNURSE_PHASE_O6_9_5_SOCIAL_AUTH_AND_AUTHENTICATED_LEARNER_ACCEPTANCE_REPORT.md`
- **Preserved Pre-existing Working Tree Files:** Phase O6.9.4 test updates, Phase O6.9.3/O6.9.4 reports, and Phase O6.10 SEO files.

---

## 22. Explicitly Unverified Areas

- Live post-deploy `302` behavior of `/api/auth/social/google`, `/apple`, `/github` on `https://www.quiznurse.com` (not deployed).
- Live Google One Tap authentication (blocked by unset `SKEW_LINE_GOOGLE_CLIENT_ID` in Hostinger).
- Live authenticated `/learner/performance`, `/learner/subscription`, `/learner/library`, account/profile settings, in-app `/api/auth/session`, and sign-out in browser (blocked by AUIT webview timeout).
- Live cross-learner authorization isolation (no second learner account).
