# QUIZNURSE — PHASE F RECONNAISSANCE REPORT

**Date:** 2026-12-02  
**Repository:** `C:\Users\gitau\Documents\Nurvia-Prep`  
**Branch:** `main` (tracking `upstream/main`)  
**HEAD Commit:** `82e893d6f0f54b119581c1a05114612f7f0c0d14` (`feat(quiznurse): complete phases E2-B and E3`)  
**Working Tree State at Start:** Clean tracked tree; 1 pre-existing untracked report (`QUIZNURSE_PHASE_E2B_E3_GIT_CLOSURE_AND_SYNCHRONIZATION_REPORT.md`, preserved untouched).  
**Remotes:**
- `origin`: `https://github.com/de-scientist/Nurvia-Prep.git`
- `upstream`: `https://github.com/rhenisstate-stack/Nurvia-Prep.git`

---

## 1. Existing Architecture

QuizNurse uses a **Next.js 15 App Router Backend-for-Frontend (BFF)** architecture backed by a remote **.NET / LexmaCasto (SkewLine)** API server (`SKEW_LINE_ACTIVE_BACKEND=dotnet`):

- **Frontend / BFF:** Next.js `15.5.19` + React `18.3.1` + TypeScript `5` + Tailwind CSS `4`, hosted on **Vercel** (`Server: Vercel`, `quiznurse.com` -> `308` -> `https://www.quiznurse.com/`).
- **Server-to-Server Backend Client:** `src/lib/lexmacasto/client.ts` (`lexmaCastoRequest`) enforces `resolveBackendBaseUrl` (HTTPS required when `NODE_ENV=production`), `resolveApplicationIdentity`, SSRF path guards (`assertSafeBackendPath`), 45 s timeout, manual redirect rejection, and sensitive-message redaction.
- **Note on `next-auth`:** `next-auth` (`^4.24.11`) is listed in `package.json`, but is **not** wired into any route or provider. The authoritative authentication architecture is the custom BFF session layer (`src/app/api/auth/*` + `src/lib/lexmacasto/session.ts` + `src/components/auth/auth-provider.tsx`). Phase F preserves and hardens this single authoritative system rather than introducing a competing one.

---

## 2. Existing Authentication Capabilities

| Capability | Implementation |
|---|---|
| Email / Password Sign-In | `src/app/sign-in/page.tsx` & `src/app/(web)/auth/login/page.tsx` -> `POST /api/auth/login` -> `.NET /api/castoline/auth/login` |
| Email Registration | `src/app/sign-up/page.tsx` & `src/app/(web)/auth/register/page.tsx` -> `POST /api/auth/register` -> `.NET /api/castoline/auth/register` (enforces 12+ char password, normalized E.164 phone, role locked to `Learner`, `dashboardName: 'web'`) |
| Session Cookies | `src/lib/lexmacasto/session.ts` sets `HttpOnly`, `SameSite=Lax`, `Secure` (in production) cookies: `nurvia_casto_line`, `nurvia_casto_badge`, `nurvia_casto_dashboard` |
| Authoritative Session & Verification Check | `GET /api/auth/me` -> `.NET` current-user endpoint; `sanitizeAuthUser` (`src/lib/lexmacasto/sanitize-user.mjs`) strips raw credentials and resolves `emailVerified` authoritatively |
| Email Verification | `src/app/(web)/auth/validate/ValidateClient.tsx` + `GET /api/auth/validate` + `POST /api/auth/support/email` (with resend cooldown and cross-tab sync) |
| Password Recovery | `POST /api/auth/recovery/password` & `POST /api/auth/support/password` |
| Logout | `POST /api/auth/logout` revokes backend session (`LOGOUT_DISTINCT` / `LOGOUT_RELATIVE`) and clears `HttpOnly` cookies |
| Route Protection | `src/middleware.ts` enforces `nurvia_casto_line` + `nurvia_casto_badge` presence on `/exams/*`, `/exam-session*`, `/learner`, and `/learner/*` (excluding public `/learner/library`), redirecting to `/sign-in?returnTo=...` |
| Subscription Entitlements | `GET /api/subscriptions/status` + `src/lib/subscriptions/entitlement-service.ts` queries backend packages authoritatively (fail-closed on backend error) and integrates the 10-question free trial |

---

## 3. Google Authentication Implementation Status

- **UI Entry Points:** `Continue with Google` buttons exist on `/sign-in`, `/sign-up`, `/auth/login`, and `/auth/register`, calling `redirectToSocialProvider({ provider: 'google', ... })` in `src/lib/services/auth/socialService.ts`.
- **OAuth Initiation:** `GET /api/auth/social/google` (`src/app/api/auth/social/google/route.ts`) proxies initiation to `${backendBaseUrl}/api/castoline/auth/social/google` with `x-site-domain: canonicalOrigin` and forwards the `Location` header to the browser.
- **OAuth Callback / Completion:** `/auth/social/complete` (`src/app/(web)/auth/social/complete/page.tsx`) extracts `badge` and `line` from URL hash/query, scrubs browser history via `window.history.replaceState`, calls `POST /api/auth/session` to validate credentials against the backend and set `HttpOnly` cookies, checks `emailVerified`, and redirects to the validated `returnTo` destination.
- **One Tap Route:** `POST /api/auth/social/onetap` (`src/app/api/auth/social/onetap/route.ts`) forwards Google ID tokens to `.NET /api/castoline/auth/social/onetap`.
- **Google OAuth Credentials in Local Environment:** `.env.local` currently contains a placeholder `SKEW_LINE_GOOGLE_CLIENT_ID=your-google-oauth-client-id.apps.googleusercontent.com`. No live Google OAuth Client Secret is stored in the frontend repo (handled by the `.NET` backend).

---

## 4. Backend Integration Requirements

- `SKEW_LINE_ACTIVE_BACKEND=dotnet`
- `SKEW_LINE_DOTNET_BASE_URL` is currently `http://108.61.9.189:8008` in `.env.local` (raw HTTP IP address, reachable over HTTP, returning HTTP 400 when site headers are omitted).
- `src/lib/api-config.mjs` (`resolveBackendBaseUrl`) **correctly enforces HTTPS when `NODE_ENV=production`**, throwing `BackendConfigurationError('INSECURE_PRODUCTION_ORIGIN')`, which maps to `503 CONFIGURATION_ERROR` in `lexmaCastoRequest`.
- For production readiness, the `.NET` backend MUST be fronted by a valid HTTPS reverse proxy / domain with a trusted TLS certificate (e.g., `https://api.quiznurse.com`).

---

## 5. Production Configuration & Domain Findings

- **DNS (`quiznurse.com`):** Resolves to Vercel anycast A records (`216.198.79.65`, `64.29.17.1`).
- **HTTP -> HTTPS & Canonical Redirect Observed Live:**
  - `http://quiznurse.com` -> `308` -> `https://quiznurse.com/`
  - `https://quiznurse.com/` -> `308` -> `https://www.quiznurse.com/`
  - `https://www.quiznurse.com/` -> `200 OK`, `Server: Vercel`, `Strict-Transport-Security: max-age=63072000`.
- **Canonical Origin Mismatch Risk:** `src/lib/api-config.mjs` defines `CANONICAL_PRODUCTION_ORIGIN = 'https://quiznurse.com'`, while live Vercel routing redirects apex `quiznurse.com` to `www.quiznurse.com`. Both `https://quiznurse.com` and `https://www.quiznurse.com` must be accounted for in Vercel domain settings and Google Cloud OAuth authorized redirect URIs.
- **Missing Health Endpoint:** No `/api/health` route exists for deployment health checks.
- **Missing HTTP Security Headers:** `next.config.ts` does not configure `headers()` (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security`).

---

## 6. Existing Security Controls

- `HttpOnly`, `SameSite=Lax`, `Secure` (prod) session cookies (`nurvia_casto_line`, `nurvia_casto_badge`, `nurvia_casto_dashboard`).
- Same-origin CSRF validation (`validateSameOriginRequest`) on mutating `/api/auth/*` and `/api/backend/*` endpoints.
- Strict internal redirect sanitizer (`sanitizeInternalDestination`) blocking external origins, `//`, `/\`, `javascript:`, `data:`, and CRLF.
- Staff role verification on `/api/system/debug/routes` and `/api/backend/*` staff routes.
- Sensitive backend error redaction in `src/lib/lexmacasto/client.ts`.
- Authoritative backend email verification resolution (`sanitize-user.mjs` + `AuthProvider`).

---

## 7. Identified Defects & Security Findings

| ID | Severity | Location | Finding |
|---|---|---|---|
| F-01 | **Critical** | `src/app/api/auth/session/route.ts` (L145-158) | `POST /api/auth/session` **fails open** when `verifyResult.errorCode` is `CONFIGURATION_ERROR` or `MISSING_APP_IDENTITY`, setting `HttpOnly` session cookies without backend verification! |
| F-02 | **Critical** | `src/app/api/users/seed/route.ts` | Unauthenticated, un-CSRF-protected `POST /api/users/seed` proxies directly to `/api/castoline/system/user/developer/seed`, bypasses production HTTPS check, logs full request/response bodies, and leaks raw error messages. |
| F-03 | **High** | `src/app/api/auth/social/google/route.ts` (L6-12), `src/app/api/auth/session/route.ts` (L25-31), `src/app/api/auth/social/onetap/route.ts` (L51) | `resolveSafeBackendOrigin()` catches `resolveBackendBaseUrl()` errors and falls back to `getBackendBaseUrl()`, **bypassing production HTTPS enforcement**! `onetap/route.ts` calls `getBackendBaseUrl()` directly. |
| F-04 | **High** | `src/app/api/auth/social/google/route.ts` (L75) | Redirects blindly to upstream `providerUrl` without validating that it is an allowlisted Google OAuth URL (`https://accounts.google.com/...`) or safe canonical origin (open-redirect / SSRF-adjacent risk). |
| F-05 | **High** | `src/app/api/auth/social/google/route.ts` & `/auth/social/complete` | No BFF OAuth initiation nonce/state cookie binding the initiating browser session to callback completion, and `/auth/social/complete` echoes raw `error` strings directly to the learner (`formatSocialErrorMessage` L27). |
| F-06 | **Medium** | `src/app/api/auth/session/route.ts` (L33-66) | `GET /api/auth/session` accepts caller-supplied `x-casto-line`/`x-casto-badge` headers and returns raw backend JSON without `sanitizeAuthUser`. |
| F-07 | **Medium** | `src/app/api/auth/social/onetap/route.ts` (L87-111) | Leaks raw `err.message` on 500 error, does not require `creds && safeUser` before returning 200, and does not enforce production `Secure` flag explicitly. |
| F-08 | **Medium** | `next.config.ts` & `src/middleware.ts` | Missing HTTP security headers in `next.config.ts`; `x-site-session` cookie in `src/middleware.ts` omits `secure: process.env.NODE_ENV === "production"`. |
| F-09 | **Medium** | `src/app/sign-in/page.tsx`, `src/app/sign-up/page.tsx`, `src/app/(web)/auth/login/page.tsx`, `src/app/(web)/auth/register/page.tsx`, `src/components/auth/auth-shell.tsx` | Auth UI polish & terminology gaps: `AuthShell` displays `RN & PN` instead of `RN & LPN`; divider text says `or sign in with email` / `or create account with email` instead of `Or continue with email` / `Or create an account with email`; `/auth/login` and `/auth/register` redirect authenticated users to `/dashboards` instead of `returnTo` / `/learner`; Google Auth error/loading UX needs structured handling for account-linking, provider-conflict, unverified email, cancellation, expiry, and config failure. |
| F-10 | **External Blocker** | `.env.local` & Google Cloud / Backend | Production HTTPS backend URL (`SKEW_LINE_DOTNET_BASE_URL=https://...`) and real Google OAuth client credentials (`SKEW_LINE_GOOGLE_CLIENT_ID` + backend Google OAuth secret) are not yet provisioned in this environment. |

---

## 8. Implementation Plan

1. **Harden Google OAuth Initiation & Callback Security:**
   - Create a dedicated, testable helper (`src/lib/auth/google-oauth.ts`) for Google OAuth provider URL allowlisting, OAuth state/CSRF cookie helpers, OIDC ID-token structural/claim validation helpers (`iss`, `aud`, `exp`, `email_verified`, `nonce`), safe error-code-to-message mapping (covering all 15 required UX states without leaking raw OAuth codes), and account-linking/conflict classification.
   - Harden `src/app/api/auth/social/google/route.ts`: enforce `resolveBackendBaseUrl` (no insecure fallback), validate upstream `Location` against Google OAuth allowlist, set `HttpOnly` `nurvia_oauth_tx` cookie (preserving intended `returnTo` and `context`), and set `Secure` flag on `socialError` cookie in production.
   - Harden `src/app/(web)/auth/social/complete/page.tsx`: use safe error mapping for all 15 Google Auth states (including account-linking required, already linked elsewhere, unverified email, cancelled, expired, config failure, network error), preserve `returnTo` across all failure/verification paths, and add `Secure` cookie attribute on HTTPS.
   - Harden `src/app/api/auth/social/onetap/route.ts`: enforce `resolveBackendBaseUrl`, validate `creds && safeUser`, sanitize 500 errors, and pass `process.env.NODE_ENV === "production"` to `setServerCastoSession`.
2. **Fix Critical/High Security Defects:**
   - Fix `POST /api/auth/session` to **always fail closed** (never set cookies when backend verification fails, even on `CONFIGURATION_ERROR` or `MISSING_APP_IDENTITY`) and sanitize `GET /api/auth/session` responses via `sanitizeAuthUser`.
   - Lock down `POST /api/users/seed` (enforce CSRF, `resolveBackendBaseUrl`, authenticated `Superadmin` role, disabled in production unless explicitly authorized, remove body logging and raw error disclosure).
   - Add `Secure` flag on `x-site-session` cookie in `src/middleware.ts` when `NODE_ENV === "production"`.
   - Add production HTTP security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security`) in `next.config.ts`.
   - Add `GET /api/health` endpoint reporting non-secret runtime and backend configuration readiness.
3. **Polish Google Auth & Email Auth UX:**
   - Update `/sign-in`, `/sign-up`, `/auth/login`, `/auth/register`, and `AuthShell` (`RN & LPN`, `"Or continue with email"`, `"Or create an account with email"`, accessible loading spinner & `aria-busy`, structured error banners with safe recovery actions, and proper `returnTo` preservation).
4. **Automated Regression Tests & Full Validation:**
   - Create Phase F test suites under `tests/phase-f-*.test.mjs`.
   - Run `npx tsc --noEmit`, `npm run lint`, `git diff --check`, targeted tests, full Node test suite (compared against 60/76 baseline), and `npm run build` (with production-compatible env).
5. **Live Browser Verification & Reports:**
   - Verify responsive viewports (320px–1280px), light/dark themes, Google Auth UX states, email/password flow, and library-to-auth redirect continuity in browser.
   - Deliver all 4 Phase F reports with an evidence-backed production-readiness verdict.

---

## 9. Risks and Dependencies

- **External Dependency 1 (HTTPS Backend):** `.env.local` uses `http://108.61.9.189:8008`. Without an HTTPS reverse proxy (e.g. `https://api.quiznurse.com`), production runtime will rightly fail closed with `503 CONFIGURATION_ERROR`.
- **External Dependency 2 (Google Cloud OAuth Credentials):** `.env.local` has a placeholder `SKEW_LINE_GOOGLE_CLIENT_ID`, and the `.NET` backend owns the Google Client Secret and callback URI. End-to-end live Google sign-in requires real Google Cloud Console OAuth credentials configured on the backend and authorized for `https://quiznurse.com` / `https://www.quiznurse.com`.
- **External Dependency 3 (Apex vs `www` Redirect on Vercel):** Live `https://quiznurse.com` returns `308` to `https://www.quiznurse.com/`. Production Google OAuth redirect URIs and `SKEW_LINE_APP_DOMAIN` must be aligned in Vercel and Google Cloud Console.
