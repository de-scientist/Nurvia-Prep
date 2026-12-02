# QUIZNURSE — PHASE G2 FRONTEND RECONNAISSANCE REPORT

**Date:** 2026-12-02  
**Product:** QuizNurse (`https://www.quiznurse.com`)  
**Backend Dependency:** `https://explicitbackend.com` (externally managed `.NET` backend — read-only / unmodified)  
**Repository:** `C:\Users\gitau\Documents\Nurvia-Prep`  
**Branch:** `main` (tracking `upstream/main`)  
**HEAD Commit:** `82e893d6f0f54b119581c1a05114612f7f0c0d14` (`feat(quiznurse): complete phases E2-B and E3`)

---

## 1. Repository & Working-Tree Reconnaissance

### 1.1 Branch, Remotes & Baseline State
- **Verified Path:** `C:\Users\gitau\Documents\Nurvia-Prep`
- **Active Branch:** `main` at commit `82e893d`
- **Remotes:** `origin` and `upstream` both present; no commits, pushes, or destructive Git operations performed.
- **Staged Changes at Entry:** None (`git diff --cached --stat` empty).

### 1.2 Pre-Existing Uncommitted Phase F Changes Preserved
At Phase G2 start, the working tree contained the uncommitted Phase F security/auth hardening changes on top of `82e893d`:
- **12 modified tracked files:**
  - `next.config.ts`
  - `src/middleware.ts`
  - `src/app/api/auth/session/route.ts`
  - `src/app/api/auth/social/google/route.ts`
  - `src/app/api/auth/social/onetap/route.ts`
  - `src/app/api/users/seed/route.ts`
  - `src/app/(web)/auth/social/complete/page.tsx`
  - `src/app/(web)/auth/login/page.tsx`
  - `src/app/(web)/auth/register/page.tsx`
  - `src/app/sign-in/page.tsx`
  - `src/app/sign-up/page.tsx`
  - `src/components/auth/auth-shell.tsx`
- **Untracked Phase F & Phase G artifacts preserved:**
  - `src/lib/auth/google-oauth.ts`
  - `src/app/api/health/route.ts`
  - 5 Phase F test files (`tests/phase-f-*.test.mjs`)
  - 4 Phase F reports (`QUIZNURSE_PHASE_F_*.md`), including the test-count reconciled `QUIZNURSE_PHASE_F_FINAL_VERIFICATION_AND_ACCEPTANCE_REPORT.md`
  - 6 Phase G reports (`QUIZNURSE_PHASE_G_*.md`)
  - `QUIZNURSE_PHASE_E2B_E3_GIT_CLOSURE_AND_SYNCHRONIZATION_REPORT.md`

---

## 2. Review of Prior Phase F & Phase G Reports

All six Phase G reports and the reconciled Phase F final report were inspected before making changes. Key confirmed findings carried into Phase G2:
1. **Canonical Domain Decision:** Live Vercel production serves `https://www.quiznurse.com` as primary and redirects `https://quiznurse.com/` via `308 Permanent Redirect`. Phase G2 authorizes aligning all frontend-owned production-domain defaults to `https://www.quiznurse.com`.
2. **Backend HTTPS Verified Externally:** `https://explicitbackend.com` resolves to the `.NET` backend behind Caddy TLS (`Via: 1.1 Caddy`, `Server: Kestrel`, valid Let's Encrypt certificate).
3. **Pre-Phase F Live Deployment:** Live `https://www.quiznurse.com` is currently still running pre-Phase F code (no `/api/health`, `x-site-session` lacks `Secure`, `og:url` still `https://quiznurse.com`, and Phase F security headers are not yet live) until deployment is authorized.
4. **Reconciled Phase F Baseline:** `81` test files (`65` passing, `16` pre-existing failing baseline files), `190` Node runner entries (`174` passing, `16` failing, `29` suites), and `38/38` internal assertions across the 5 Phase F suites.
5. **External Backend-Only Findings (Out of Frontend Scope):**
   - Live `.NET` backend encodes `state` in the Google OAuth redirect URL as an unsigned Base64 JSON payload containing `FrontendKey` and lacks cryptographic CSRF state binding, OIDC `nonce`, and PKCE (`code_challenge`).
   - Direct HTTP Kestrel port `108.61.9.189:8008` remains publicly reachable alongside Caddy HTTPS (`https://explicitbackend.com`).

---

## 3. Hardcoded Application-Domain & Backend-Hostname Inventory (Pre-G2)

Repository-wide search (`git grep` + `Select-String`) identified every application-domain and backend-hostname reference prior to Phase G2 edits:

### 3.1 Hardcoded `https://quiznurse.com` References Found
| File | Line(s) | Purpose | Action in Phase G2 |
|---|---:|---|---|
| `src/lib/api-config.mjs` | 8, 67, 115, 296 | `CANONICAL_PRODUCTION_ORIGIN` constant & error/doc messages | Aligned to `https://www.quiznurse.com` |
| `next.config.ts` | 34 | Production fallback for `SKEW_LINE_APP_DOMAIN` | Aligned to `https://www.quiznurse.com` |
| `src/app/layout.tsx` | 32, 53 | `metadataBase` and `openGraph.url` | Aligned to `https://www.quiznurse.com` |
| `src/app/sitemap.ts` | 4 | Sitemap `baseUrl` | Aligned to `https://www.quiznurse.com` |
| `public/robots.txt` | 8 | `Sitemap:` directive | Aligned to `https://www.quiznurse.com/sitemap.xml` |
| `src/lib/config/config.ts` | 17, 42, 93, 94 | `APP_DOMAIN`, `CANONICALLINK`, `SEO.ogImage`, `SEO.siteUrl` | Aligned to `https://www.quiznurse.com` (email addresses preserved) |
| `src/lib/config/siteLinks.ts` | 1 | `SITE_URL` fallback | Aligned to `https://www.quiznurse.com` |
| `src/app/api/auth/social/google/route.ts` | 59, 63 | Fallback `canonicalOrigin` | Replaced with `CANONICAL_PRODUCTION_ORIGIN` |
| `src/app/api/nexus/dominion/subscription/package/route.ts` | 75 | Checkout `returnUrl` configured domain fallback | Aligned to `https://www.quiznurse.com` |
| `src/app/(web)/auth/validate/ValidateClient.tsx` | 117 | Relative URL parser base | Aligned to `https://www.quiznurse.com` |
| `src/lib/subscriptions/subscriptionCart.ts` | 189, 190, 276 | Relative URL parser & origin guard | Aligned to `https://www.quiznurse.com` |
| `.env.example` | 9 | Template `SKEW_LINE_APP_DOMAIN` | Aligned to `https://www.quiznurse.com` |

*(Email addresses such as `support@quiznurse.com`, `help@quiznurse.com`, `system@quiznurse.com`, and `staff.member@quiznurse.com` were intentionally preserved unchanged.)*

### 3.2 Backend Hostname References Found
- Runtime backend resolution flows exclusively through `process.env.SKEW_LINE_DOTNET_BASE_URL` via `resolveBackendBaseUrl()` (`src/lib/api-config.mjs`), `src/lib/api-url.mjs`, `src/lib/api/api/api.ts`, `src/lib/config/config.ts`, `src/app/api/system/backends/route.ts`, and `next.config.ts`.
- Documentation comments in `src/app/api/attempts/...`, `src/lib/attempts/attempt-store.ts`, and `src/lib/attempts/live-exam-loader.ts` reference `explicitbackend.com` as the durable persistence host.
- Zero hardcoded production backend IPs (`108.61.9.189`) or production secrets exist in tracked frontend source code.

---

## 4. End-to-End Authentication Flow Trace (Frontend -> Backend -> Callback)

1. **Initiation (`/sign-in`, `/sign-up`, `/auth/login`, `/auth/register`):**
   - Learner clicks **Continue with Google** -> `redirectToSocialProvider()` (`src/lib/services/auth/socialService.ts`) persists `returnTo` via `saveAuthReturnContext()` and navigates to `GET /api/auth/social/google?context=...&role=Learner&dashboardName=web&redirectPath=...`.
2. **Frontend BFF Initiation (`GET /api/auth/social/google`):**
   - Validates `redirectPath` via `sanitizeInternalDestination()`, resolves `canonicalOrigin` (`https://www.quiznurse.com` in prod) and `backendBaseUrl` (`resolveBackendBaseUrl`, HTTPS-only in prod).
   - Requests `${backendBaseUrl}/api/castoline/auth/social/google?...` with `x-site-domain: canonicalOrigin` and `redirect: "manual"`.
   - Validates upstream `Location` against `isAllowedGoogleProviderRedirectUrl()` (`accounts.google.com`, `oauth2.googleapis.com`, or canonical `/auth/social/complete`).
   - Sets `HttpOnly`, `SameSite=Lax`, `Secure` (prod) `nurvia_oauth_tx` cookie (10-min TTL) and `Cache-Control: no-store`, then redirects `302` to Google.
3. **External Backend Callback (`https://explicitbackend.com/api/castoline/auth/social/google/callback`):**
   - Externally managed `.NET` backend exchanges the Google authorization code and redirects back to `https://www.quiznurse.com/auth/social/complete` with `#badge=...&line=...` (or `?error=...`).
4. **Frontend Completion (`src/app/(web)/auth/social/complete/page.tsx`):**
   - Extracts `badge`, `line`, `error`, and `next`/`returnTo`/`redirectPath`; immediately scrubs URL tokens via `window.history.replaceState` and clears legacy JS cookies (`clearAuthSessionCookies()`).
   - Resolves safe destination (`sanitizeInternalDestination` -> stored auth return context -> cart context -> `/learner`).
   - On error or missing tokens: classifies safely via `classifyGoogleAuthError()`, writes short-lived `socialError` cookie (`SameSite=Lax; Secure` on HTTPS), and redirects to `/sign-in?returnTo=...`.
   - On credentials present: sends `POST /api/auth/session` with `credentials: "include"`.
5. **Session Establishment (`POST /api/auth/session`):**
   - Enforces CSRF (`validateSameOriginRequest`), validates `line`/`badge` against backend current-user endpoint (`buildCurrentUserEndpointPath()`) fail-closed, sanitizes user via `sanitizeAuthUser()`, sets `HttpOnly`/`SameSite=Lax`/`Secure` (prod) cookies (`nurvia_casto_line`, `nurvia_casto_badge`, `nurvia_casto_dashboard`), and clears `nurvia_oauth_tx`.
   - Completion page binds `subscriptionCart`, redirects unverified users to `/auth/validate?reason=verification&returnTo=...`, or redirects verified users to `safeNext`.

---

## 5. Evidence Classification
- **Observed Directly:** Git state, file contents, repository grep results, and live read-only HTTP headers from `quiznurse.com`, `www.quiznurse.com`, and `explicitbackend.com`.
- **Pending External Dependencies:** Vercel Production environment variable audit/update, deployment authorization for Phase F + G2 changes, `.NET` backend OAuth `state`/PKCE/`nonce` hardening, and authorized live Google test-account execution.
