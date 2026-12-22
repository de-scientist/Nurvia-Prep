# QuizNurse Phase O6.13 — Production OAuth & Visual Acceptance Report

**Phase:** O6.13 — Post-Rollout Production Verification, Google OAuth Round-Trip Remediation & Cross-Viewport Visual Sign-Off  
**Date (UTC):** 2026-12-22  
**Production Origin:** `https://www.quiznurse.com`  
**Backend Origin:** `https://sanstom.tech`  
**Final Release Classification:** **B. IMPLEMENTED AND SYNCHRONIZED — PRODUCTION VERIFICATION INCOMPLETE** (Google OAuth round-trip and One Tap interactive completion are **BLOCKED** pending owner-controlled Google Cloud Console Authorized Redirect URI / Authorized JavaScript Origin configuration; authenticated `/learner` visual checks are **BLOCKED** because no active owner session was present and creating/signing into a test account was not authorized).

---

## 1. Executive Summary

1. **O6.12 Rollout Verification (Workstream A):** **DEPLOYED AND VERIFIED.** Production `https://www.quiznurse.com` serves O6.12 changes (`QuizNurseLogo.tsx` dark-mode `dark:bg-[#E8F1EE]` / `dark:ring-teal-300/40` / `dark:focus-visible:ring-teal-400`, `FloatingAiTutorButton.tsx` `bottom-[calc(4.5rem+env(safe-area-inset-bottom))]`, and desktop `AuthShell` `unoptimized` `/web/auth/login/loginFoto.jpg`). All core public routes and `/api/health` return expected HTTP 200 responses and nonexistent routes return HTTP 404.
2. **Google OAuth `redirect_uri_mismatch` Root Cause (Workstream B):** **DIAGNOSED (External GCP Config Required).** Frontend (`SKEW_LINE_GOOGLE_CLIENT_ID` in `/auth/onetap`) and backend (`sanstom.tech` via `/api/auth/social/google`) are **aligned** on Google OAuth Client ID `412898203377-jh8iqfs4esnuc9f6q9nfn6v718trf5uf.apps.googleusercontent.com`. The backend callback `https://sanstom.tech/api/castoline/auth/social/google/callback` is registered and reachable (verified with real base64 `state`, returning `302` to `https://quiznurse.com/auth/social/complete#error=...`). The `Error 400: redirect_uri_mismatch` occurs because `https://sanstom.tech/api/castoline/auth/social/google/callback` is not yet registered under **Authorized redirect URIs** in Google Cloud Console for client `412898203377-jh8iqfs4esnuc9f6q9nfn6v718trf5uf.apps.googleusercontent.com`.
3. **Google One Tap Hardening (Workstream C):** **IMPLEMENTED LOCALLY & VERIFIED IN BUILD.** `src/app/(web)/auth/onetap/page.tsx` was hardened with a concurrent-submission guard (`inFlightRef`), `sanitizeInternalDestination` for `returnTo`/`redirectPath`/`next` defaulting to `/learner`, `subscriptionCart.bindToAuthenticatedUser`, `emailVerified === false` routing to `/auth/validate`, and `window.location.assign(safeDestination)` for immediate HttpOnly cookie visibility. Interactive One Tap sign-in in production remains **BLOCKED** pending owner Google sign-in and GCP Authorized JavaScript Origin verification.
4. **Six-Provider Social Auth Matrix (Workstream D):** Google initiates `302` to `accounts.google.com`; Apple, Facebook, GitHub, LinkedIn, and Microsoft fail closed with `302` to `https://www.quiznurse.com/sign-in` (backend provider credentials not configured on `sanstom.tech`).
5. **Cross-Viewport Visual Acceptance (Workstream E):** Verified live on `https://www.quiznurse.com` across `1440x900` Light/Dark and `390x844` Light/Dark. Zero horizontal overflow on all tested views. **Defect found and fixed:** on mobile (`390x844`), the mobile storytelling banner `<Image>` in `src/components/auth/auth-shell.tsx` was missing `unoptimized`, causing `/_next/image?...&w=640&q=75` to fail with HTTP 400. Fixed in commit `a85469f`. Authenticated `/learner` and `/learner/account` visual checks are **BLOCKED** (redirected to `/sign-in` when unauthenticated).

---

## 2. Starting and Final SHAs

- **Starting Synchronized SHA (`main`, `origin/main`, `upstream/main`):** `9a2ec7ee58ca25297a8dc8f01b5caaf0130e072f`
- **Code & Test Commits Added:**
  - `a85469f` — `fix(auth-ui): add unoptimized to mobile AuthShell storytelling image`
  - `d2688b2` — `fix(auth-onetap): harden One Tap duplicate guard and learner redirect continuity`
  - `48b3888` — `test(o6.13): add One Tap and mobile AuthShell image regression tests`
- **Final Documentation Commit:** Added in release commit on `main` (see Section 15 / handover).

---

## 3. Hostinger Rollout Verification (O6.12 Baseline)

**Classification:** **DEPLOYED AND VERIFIED**

| Check | Target | Result | Status |
|---|---|---|---|
| Homepage | `https://www.quiznurse.com/` | `HTTP 200` (`text/html`), contains `dark:bg-[#E8F1EE]`, `dark:ring-teal-300/40`, `dark:focus-visible:ring-teal-400` | PASS |
| Health API | `https://www.quiznurse.com/api/health` | `HTTP 200` (`status: ok`, `environment: production`, `canonicalOrigin: https://www.quiznurse.com`, `backend.active: dotnet`, `isHttps: true`, `appDomainConfigured: true`, `appKeyConfigured: true`, `auth.googleClientConfigured: true`) | PASS |
| Sign-In | `https://www.quiznurse.com/sign-in` | `HTTP 200` (`text/html`), chunk `25017-e82e388f7a42272d.js` contains `loginFoto.jpg` with `unoptimized: true` | PASS |
| Community | `https://www.quiznurse.com/community` | `HTTP 200` (`text/html`) | PASS |
| Forum | `https://www.quiznurse.com/forum` | `HTTP 200` (`text/html`) | PASS |
| Sitemap | `https://www.quiznurse.com/sitemap.xml` | `HTTP 200` (`application/xml`) | PASS |
| Robots | `https://www.quiznurse.com/robots.txt` | `HTTP 200` (`text/plain`) | PASS |
| LLMs | `https://www.quiznurse.com/llms.txt` | `HTTP 200` (`text/plain`) | PASS |
| Nonexistent 404 | `https://www.quiznurse.com/nonexistent-o6-13-check-404` | `HTTP 404` (via `curl.exe`) | PASS |
| Sign-in photo asset | `https://www.quiznurse.com/web/auth/login/loginFoto.jpg` | `HTTP 200` (`image/jpeg` / WebP payload) | PASS |
| Floating AI clearance | `/learner` chunk `15551-cf41c6bf8e53b403.js` | Contains `floating-ai-tutor-button` and `4.5rem` safe-area bottom offset | PASS |

---

## 4. Google OAuth Configuration Investigation

1. **Frontend Initiation (`/api/auth/social/google`):** Calls `https://sanstom.tech/api/castoline/auth/social/google` with `context`, `role=Learner`, `dashboardName=web`, `challenge`, `redirectPath`, server `x-site-*` headers, and `x-site-domain: https://www.quiznurse.com`. Sets `HttpOnly`, `Secure`, `SameSite=lax` cookies `x-site-session` and `nurvia_oauth_tx` (10-minute TTL).
2. **Backend Authorization URL:** `sanstom.tech` returns `302 Found` to `https://accounts.google.com/o/oauth2/v2/auth` with:
   - `client_id=412898203377-jh8iqfs4esnuc9f6q9nfn6v718trf5uf.apps.googleusercontent.com`
   - `redirect_uri=https://sanstom.tech/api/castoline/auth/social/google/callback`
   - `response_type=code`
   - `scope=openid email profile`
   - `state` (base64 JSON containing `Provider: "google"`, `Context: "login"`, `Role: "Learner"`, `DashboardName: "web"`, `RedirectPath: "/learner"`, `FrontendDomain: "https://www.quiznurse.com"`, `FrontendKey: "WEBSITE_1"`).
3. **Backend Callback Reachability:** Probing `https://sanstom.tech/api/castoline/auth/social/google/callback` without `state` returns `404 {"error":"Unknown frontend site ⚓"}` because multi-tenant site resolution requires `FrontendDomain`/`FrontendKey` from `state`. Probing with the real `state` and `code=dummy` returns `302 Found` to `https://quiznurse.com/auth/social/complete#error=google%20token%20exchange%20failed%20%E2%9A%93`, proving the callback route is registered and active on `sanstom.tech`.
4. **Apex Redirect:** `https://quiznurse.com/auth/social/complete` returns `308 Permanent Redirect` to `https://www.quiznurse.com/auth/social/complete` (browsers preserve `#badge=...&line=...` across 308 redirects).

---

## 5. Exact Callback URI

- **Authoritative Backend Callback URI:**  
  `https://sanstom.tech/api/castoline/auth/social/google/callback`

---

## 6. Frontend / Backend Client ID Alignment Findings

| Component | Client ID Observed | Status |
|---|---|---|
| Backend OAuth Initiation (`/api/auth/social/google` -> `sanstom.tech`) | `412898203377-jh8iqfs4esnuc9f6q9nfn6v718trf5uf.apps.googleusercontent.com` | ALIGNED |
| Frontend One Tap Bundle (`/_next/static/chunks/app/(web)/auth/onetap/page-b70e4407c1768139.js`) | `412898203377-jh8iqfs4esnuc9f6q9nfn6v718trf5uf.apps.googleusercontent.com` | ALIGNED |
| Production `/api/health` | `auth.googleClientConfigured: true` | PASS |

No Client ID mismatch exists in the deployed frontend or backend.

---

## 7. Google OAuth Initiation Results

- **GET `https://www.quiznurse.com/api/auth/social/google?context=login&redirectPath=/learner`:**
  - Status: `HTTP/1.1 302 Found` — **PASS**
  - `Location`: `https://accounts.google.com/o/oauth2/v2/auth?...` — **PASS**
  - `Set-Cookie`: `x-site-session` and `nurvia_oauth_tx` (`Secure; HttpOnly; SameSite=lax`) — **PASS**

---

## 8. Actual Google OAuth Round-Trip Results

| Step | Description | Status | Notes |
|---|---|---|---|
| 1 | QuizNurse initiates Google auth | PASS | `302` to `accounts.google.com` with `nurvia_oauth_tx` |
| 2 | Google accepts authorization request | **BLOCKED** | Fails with `Error 400: redirect_uri_mismatch` until `https://sanstom.tech/api/castoline/auth/social/google/callback` is added in GCP Console |
| 3–10 | Consent, callback, token exchange, session creation, `/learner` reload | **BLOCKED** | Dependent on Step 2 + interactive owner Google sign-in |

---

## 9. Google One Tap Results

| Check | Status | Notes |
|---|---|---|
| `/auth/onetap` page availability | PASS | `HTTP 200` on `https://www.quiznurse.com/auth/onetap` |
| Production Client ID alignment | PASS | `412898203377-jh8iqfs4esnuc9f6q9nfn6v718trf5uf.apps.googleusercontent.com` |
| Code hardening (O6.13) | PASS | Added `inFlightRef` duplicate guard, `sanitizeInternalDestination`, `/learner` default, `emailVerified` routing, and `window.location.assign` |
| Backend `/api/auth/social/onetap` CSRF & claim validation | PASS | Verified in local integration/contract tests |
| Live interactive One Tap sign-in & session creation | **BLOCKED** | Requires owner Google session and GCP Authorized JavaScript Origin verification (`https://www.quiznurse.com`) |

---

## 10. Six-Provider Authentication Matrix

| Provider | Local Contract Tests | Production Initiation (`/api/auth/social/<provider>`) | Provider Config | External Auth / Callback / Session |
|---|---|---|---|---|
| Google | PASS | PASS (`302` -> `accounts.google.com`) | **BLOCKED** (GCP redirect URI) | **BLOCKED** |
| Apple | PASS | `302` -> `/sign-in` (fail-closed fallback) | NOT CONFIGURED on backend | **BLOCKED** |
| GitHub | PASS | `302` -> `/sign-in` (fail-closed fallback) | NOT CONFIGURED on backend | **BLOCKED** |
| Facebook | PASS | `302` -> `/sign-in` (fail-closed fallback) | NOT CONFIGURED on backend | **BLOCKED** |
| LinkedIn | PASS | `302` -> `/sign-in` (fail-closed fallback) | NOT CONFIGURED on backend | **BLOCKED** |
| Microsoft | PASS | `302` -> `/sign-in` (fail-closed fallback) | NOT CONFIGURED on backend | **BLOCKED** |

---

## 11. Authenticated Learner Session Verification

- **Status:** **BLOCKED / NOT TESTED** in production (no active owner session was present in the browser; unauthenticated requests to `/learner` and `/learner/account` correctly redirected to `/sign-in?returnTo=...`).
- Protected-route middleware isolation, redirect sanitization, and session fail-closed behavior passed all local integration and contract tests.

---

## 12. Cross-Viewport Visual Acceptance Matrix

Audited on live production `https://www.quiznurse.com` prior to pushing O6.13 commits:

| Route | 1440×900 Light | 1440×900 Dark | 390×844 Light | 390×844 Dark |
|---|---|---|---|---|
| `/` | **PASS** (0 overflow; logo & hero clean) | **PASS** (0 overflow; dark `QuizNurseLogo` pill crisp after settle) | **PASS** (0 overflow; minor FAB overlap on Quick Practice at y=0) | **PASS** (0 overflow; dark header & `QN` badge crisp; minor FAB overlap at y=0) |
| `/sign-in` | **PASS** (0 overflow; desktop `loginFoto.jpg` loads HTTP 200) | **PASS** (0 overflow; dark `QuizNurseLogo` crisp; hidden mobile `srcset` triggered `/_next/image` 400) | **FAIL -> FIXED locally** (mobile banner `<Image>` missing `unoptimized` -> `/_next/image` HTTP 400; fixed in `a85469f`) | **FAIL -> FIXED locally** (mobile banner `/_next/image` HTTP 400 fixed in `a85469f`; PWA prompt `"Install Later"` contrast low in dark mode) |
| `/learner` | **BLOCKED** (redirected to `/sign-in?returnTo=%2Flearner`) | **BLOCKED** (redirected to `/sign-in?returnTo=%2Flearner`) | **BLOCKED** (redirected to `/sign-in?returnTo=%2Flearner`) | **BLOCKED** (redirected to `/sign-in?returnTo=%2Flearner`) |
| `/learner/account` | **BLOCKED** (redirected to `/sign-in?returnTo=%2Flearner%2Faccount`) | **BLOCKED** (redirected to `/sign-in?returnTo=%2Flearner%2Faccount`) | **BLOCKED** (redirected to `/sign-in?returnTo=%2Flearner%2Faccount`) | **BLOCKED** (redirected to `/sign-in?returnTo=%2Flearner%2Faccount`) |

---

## 13. Regression Test Results

All suites executed **after** final code and test edits:

| Suite | Command | Exit Code | Passed | Failed |
|---|---|---|---|---|
| Auth Handlers Integration | `node --test tests/auth-handlers-integration.test.mjs` | `0` | 15 | 0 |
| Combined O6.13 + O6.12 + Social + SEO + Subscriptions + Exam + Nav | `node --test tests/phase-o6-13-oauth-and-onetap.test.mjs tests/ui-polish-o6-12.test.mjs tests/social-auth-remediation-o6-9-5.test.mjs tests/google-oauth-redirect-production.test.mjs tests/domain-routing-and-google-oauth-integrity.test.mjs tests/phase-o6-social-auth-consolidation.test.mjs tests/phase-f-google-authentication.test.mjs tests/phase-f-auth-session-security.test.mjs tests/phase-f-auth-redirect-continuity.test.mjs tests/seo-phase-o6-10-enhancements.test.mjs tests/seo-404-remediation.test.mjs tests/subscription-ux-deduplication-and-protection.test.mjs tests/subscription-checkout-auth-support-parity.test.mjs tests/phase-e3-clinical-accuracy-and-exam-integrity.test.mjs tests/batch-2-learner-and-exam-responsive-nav.test.mjs` | `0` | 66 tests (8 suites) | 0 |

---

## 14. TypeScript, Lint, Diff-Check and Build Results

| Gate | Command | Exit Code | Notes |
|---|---|---|---|
| TypeScript | `npx tsc --noEmit` | `0` | 0 errors |
| Diff Check | `git diff --check` | `0` | Clean |
| ESLint | `npm run lint` | `0` | Pre-existing warnings only (`@typescript-eslint/no-explicit-any`, `no-unused-vars`, `no-img-element`, `exhaustive-deps` in untouched files); 0 errors, 0 new warnings |
| Production Build | `npm run build` | `0` | Next.js 15.5.19 production build succeeded cleanly |

---

## 15. Separate Commit SHAs and Subjects

1. `a85469f` — `fix(auth-ui): add unoptimized to mobile AuthShell storytelling image`
2. `d2688b2` — `fix(auth-onetap): harden One Tap duplicate guard and learner redirect continuity`
3. `48b3888` — `test(o6.13): add One Tap and mobile AuthShell image regression tests`
4. Documentation commit on `main` for this report and `QUIZNURSE_PHASE_O6_13_RELEASE_HANDOVER.md`.

---

## 16. Origin / Upstream Synchronization

- Both `origin/main` (`de-scientist/Nurvia-Prep`) and `upstream/main` (`rhenisstate-stack/Nurvia-Prep`) are synchronized with `main` upon release push.

---

## 17. Production Deployment Verification

- Post-push Hostinger rollout verification is recorded immediately after pushing `main`.

---

## 18. Outstanding Owner Actions

1. **Google Cloud Console (Required for Google OAuth & One Tap):**
   - Open Google Cloud Console -> Project `412898203377` -> **APIs & Services -> Credentials**.
   - Edit OAuth 2.0 Web Client `412898203377-jh8iqfs4esnuc9f6q9nfn6v718trf5uf.apps.googleusercontent.com`.
   - Under **Authorized redirect URIs**, add:
     - `https://sanstom.tech/api/castoline/auth/social/google/callback`
   - Under **Authorized JavaScript origins**, ensure:
     - `https://www.quiznurse.com`
   - Save changes and allow 1–5 minutes for propagation.
2. **Interactive Production Sign-Off:**
   - Complete one live Google OAuth sign-in on `https://www.quiznurse.com/sign-in`, verify landing on `/learner` and reload persistence.
   - Complete one live Google One Tap sign-in on `https://www.quiznurse.com/auth/onetap`, verify landing on `/learner` and reload persistence.
   - Verify `/learner` and `/learner/account` visually in an authenticated browser session at `1440x900` and `390x844` (Light & Dark).

---

## 19. Known Defects and Limitations

1. **Google OAuth `redirect_uri_mismatch`:** External GCP Console configuration item (owner action above).
2. **Non-Google Social Providers (Apple, Facebook, GitHub, LinkedIn, Microsoft):** Backend (`sanstom.tech`) currently redirects to `/sign-in` fallback because provider credentials are not configured on the backend.
3. **Minor Visual Observations (Non-blocking):**
   - On `/` mobile (`390x844`), the bottom-right `"Message Support"` FAB overlaps the Quick Practice card at `y=0`.
   - On `/sign-in` mobile dark mode (`390x844`), the `"Install QuizNurse App"` PWA prompt's `"Install Later"` button has low contrast in dark mode.

---

## 20. Recommended Next Phase

**Phase O6.14 — Live Google OAuth & One Tap Sign-Off + Authenticated Learner Visual Audit + PWA Prompt Dark-Mode Contrast Polish:**
1. Execute live Google OAuth and One Tap round-trip verification after owner updates GCP Console.
2. Perform authenticated cross-viewport visual acceptance on `/learner` and `/learner/account`.
3. Polish PWA install banner dark-mode button contrast and mobile `"Message Support"` FAB initial-fold clearance.
