# QUIZNURSE — PHASE G RECONNAISSANCE REPORT

**Date:** 2026-12-02  
**Product:** QuizNurse (`https://quiznurse.com` / `https://www.quiznurse.com`)  
**Repository:** `C:\Users\gitau\Documents\Nurvia-Prep`  
**Branch:** `main` (tracking `upstream/main`)  
**HEAD Commit:** `82e893d6f0f54b119581c1a05114612f7f0c0d14` (`feat(quiznurse): complete phases E2-B and E3`)  
**External Infrastructure Mutations Performed:** **None** (read-only reconnaissance only; awaiting explicit authorization for any external/production changes).

---

## 1. Repository & Working-Tree State

- **Git Remotes:**
  - `origin`: `https://github.com/de-scientist/Nurvia-Prep.git`
  - `upstream`: `https://github.com/rhenisstate-stack/Nurvia-Prep.git`
- **Working Tree Status:** Phase F engineering changes are **present locally and uncommitted** on top of `82e893d6f0f54b119581c1a05114612f7f0c0d14`:
  - **12 modified tracked files:** `next.config.ts`, `src/middleware.ts`, `src/app/api/auth/session/route.ts`, `src/app/api/auth/social/google/route.ts`, `src/app/api/auth/social/onetap/route.ts`, `src/app/api/users/seed/route.ts`, `src/app/(web)/auth/social/complete/page.tsx`, `src/app/(web)/auth/login/page.tsx`, `src/app/(web)/auth/register/page.tsx`, `src/app/sign-in/page.tsx`, `src/app/sign-up/page.tsx`, `src/components/auth/auth-shell.tsx`.
  - **Untracked Phase F & prior files:** `src/lib/auth/google-oauth.ts`, `src/app/api/health/route.ts`, five `tests/phase-f-*.test.mjs` files, four `QUIZNURSE_PHASE_F_*.md` reports, and `QUIZNURSE_PHASE_E2B_E3_GIT_CLOSURE_AND_SYNCHRONIZATION_REPORT.md`.
- **Staged Changes:** None. All user working-tree files preserved intact.
- **Local Infrastructure CLIs Available:** `curl.exe` and `ssh.exe` are present; `vercel`, `gcloud`, and `gh` CLIs are **not installed** in this environment. No `.vercel/` directory or `vercel.json` exists in the repository.

---

## 2. Phase F Implementation Audit

Direct code inspection of the uncommitted Phase F implementation confirmed:

| Component | File(s) | Audit Result |
|---|---|---|
| Google OAuth Initiation | `src/app/api/auth/social/google/route.ts` | Enforces `resolveBackendBaseUrl(process.env)` (no HTTP fallback in production), validates upstream `Location` via `isAllowedGoogleProviderRedirectUrl`, sets `HttpOnly`/`SameSite=Lax`/`Secure` (prod) `nurvia_oauth_tx` cookie (10-min TTL), sets `Cache-Control: no-store`. |
| Google One Tap | `src/app/api/auth/social/onetap/route.ts` | Enforces CSRF (`validateSameOriginRequest`), pre-flight OIDC claim validation (`iss`, `aud`, `exp`, `sub`, `nonce`), `resolveBackendBaseUrl`, locks `role: "Learner"` and `dashboardName: "web"`, requires `creds && safeUser`, sanitizes 500 errors. |
| OAuth Completion | `src/app/(web)/auth/social/complete/page.tsx` | Scrubs hash/query tokens via `window.history.replaceState`, validates `returnTo` via `sanitizeInternalDestination`, establishes server session via `POST /api/auth/session`, routes unverified users to `/auth/validate`, classifies errors safely via `classifyGoogleAuthError` without echoing raw OAuth codes. |
| Session Management | `src/app/api/auth/session/route.ts` | `POST` fails closed on **all** backend errors (no `CONFIGURATION_ERROR` bypass), requires valid `sanitizedUser`, sets `HttpOnly`/`SameSite=Lax`/`Secure` (prod) cookies, clears `nurvia_oauth_tx`. `GET` uses server `HttpOnly` cookies exclusively and returns `sanitizeAuthUser` output. `DELETE` enforces CSRF and clears cookies. |
| Developer Seed Lock-down | `src/app/api/users/seed/route.ts` | Blocked (`403 FORBIDDEN`) in production; requires CSRF + authenticated `Superadmin` in non-production. |
| Security Headers & Middleware | `next.config.ts`, `src/middleware.ts` | Adds `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy`, `Permissions-Policy`, and prod `Strict-Transport-Security`. `middleware.ts` protects `/exams/*`, `/exam-session*`, `/learner`, `/learner/*` (excluding public `/learner/library`) and sets `Secure` on `x-site-session` in production. |
| Health Endpoint | `src/app/api/health/route.ts` | Non-secret readiness endpoint (`Cache-Control: no-store`) reporting boolean configuration flags without exposing `SKEW_LINE_APP_KEY` or backend IPs. *(Minor note: `catch` block returns `err.message`, which could echo a malformed `SKEW_LINE_DOTNET_BASE_URL` if invalid; no secrets are exposed.)* |

---

## 3. Actual Live Production Topology Discovered

Non-destructive live probes on 2026-12-02 revealed a **critical distinction** between `.env.local` and live production:

| Layer | Live Production State (Observed 2026-12-02) | Local `.env.local` State |
|---|---|---|
| **Frontend Hosting** | **Vercel** (`Server: Vercel`, `X-Vercel-Id: bom1::...`) | Local Next.js dev server (`http://localhost:3000`) |
| **Frontend Deployment Version** | **Pre-Phase F** — `GET https://www.quiznurse.com/api/health` returns `404 Not Found`; `x-site-session` cookie lacks `Secure`; Phase F security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`) are not yet present on live responses. | Uncommitted Phase F changes in working tree |
| **Canonical Production Domain** | `https://www.quiznurse.com` (`http://quiznurse.com` -> `308` -> `https://quiznurse.com/` -> `308` -> `https://www.quiznurse.com/` -> `200 OK`) | `SKEW_LINE_APP_DOMAIN=http://localhost:3000`; `api-config.mjs` default is `https://quiznurse.com` |
| **Frontend TLS Certificate** | Valid Let's Encrypt wildcard cert (`CN=*.quiznurse.com`, Issuer `CN=YR2, O=Let's Encrypt, C=US`, valid `2026-11-27` to `2027-02-25`) | N/A |
| **.NET Backend Public HTTPS Origin** | **`https://explicitbackend.com`** (resolves to `108.61.9.189`, same host as local `.env.local` IP!) | `SKEW_LINE_DOTNET_BASE_URL=http://108.61.9.189:8008` |
| **.NET Backend Reverse Proxy & TLS** | **Caddy** (`Via: 1.1 Caddy`, `Server: Kestrel`, `Alt-Svc: h3=":443"`), valid Let's Encrypt cert (`CN=explicitbackend.com`, Issuer `CN=YE2, O=Let's Encrypt, C=US`, valid `2026-11-25` to `2027-02-23`) | Direct HTTP to Kestrel on `:8008` |
| **Unintended Raw Port Exposure** | `http://108.61.9.189:8008` is **still publicly reachable** over plain HTTP (`405 Method Not Allowed`, `Server: Kestrel`) | Used in `.env.local` |
| **Subdomain `api.quiznurse.com`** | Resolves to Vercel IPs (`216.198.79.65`, `64.29.17.65`) and returns `404 DEPLOYMENT_NOT_FOUND` (not mapped to backend) | Not configured |
| **Google OAuth Production Client** | **Active on live `.NET` backend:** `GET https://www.quiznurse.com/api/auth/social/google?context=login` redirects (`302`) to `https://accounts.google.com/o/oauth2/v2/auth` with real `client_id=412898203377-jh8iqfs4esnuc9f6q9nfn6v718trf5uf.apps.googleusercontent.com` | Placeholder `your-google-oauth-client-id.apps.googleusercontent.com` |
| **Verified Google OAuth Callback URI** | `https://explicitbackend.com/api/castoline/auth/social/google/callback` | Owned by `.NET` backend |

---

## 4. Newly Discovered Risks & External Dependencies

1. **HIGH — `.NET` Backend OAuth `state` Parameter Security Defect:** Live inspection of the `302 Location` returned by `https://www.quiznurse.com/api/auth/social/google?context=login` revealed that the `.NET` backend encodes `state` as an **unsigned Base64 JSON object** containing `FrontendDomain` (`https://www.quiznurse.com`) and **`FrontendKey`** (the application key) directly in the public redirect URL, with **no cryptographic CSRF nonce/HMAC signature**, **no OIDC `nonce`**, and **no PKCE (`code_challenge`)**.
2. **HIGH — Phase F Security Fixes Not Yet Deployed to Production:** Live production (`https://www.quiznurse.com`) is still running pre-Phase F code (missing `/api/health`, missing security headers, missing `Secure` on `x-site-session`, and still vulnerable to the pre-Phase F `POST /api/auth/session` fail-open and `/api/users/seed` issues until Phase F is committed and deployed).
3. **MEDIUM — Public Exposure of Raw HTTP Backend Port (`108.61.9.189:8008`):** Although Caddy serves HTTPS on `https://explicitbackend.com`, Kestrel port `8008` remains directly reachable over unencrypted HTTP on the public IP.
4. **MEDIUM — Canonical Domain Mismatch (`quiznurse.com` vs `www.quiznurse.com`):** Live Vercel redirects `https://quiznurse.com/` (`308`) to `https://www.quiznurse.com/`, and the live OAuth `state` payload carries `FrontendDomain: "https://www.quiznurse.com"`. However, repository defaults (`src/lib/api-config.mjs` `CANONICAL_PRODUCTION_ORIGIN`, `next.config.ts` fallback, and OpenGraph `og:url`) still reference `https://quiznurse.com`.
5. **EXTERNAL BLOCKER — Live Real Google Test-Account E2E Execution:** No authorized Google test-account credentials or Vercel/Google Cloud/backend server credentials are available in this workspace, so real end-to-end Google account registration, login, and account-linking flows could not be executed live.

---

## 5. Required External Authorizations Before Any Infrastructure Mutation

No external changes were performed. Explicit user authorization is required for:
1. **Git Commit, Push & Vercel Production Deployment** of the Phase F security/auth hardening changes.
2. **Vercel Production Environment Alignment** (`SKEW_LINE_DOTNET_BASE_URL=https://explicitbackend.com`, `SKEW_LINE_APP_DOMAIN`, `SKEW_LINE_GOOGLE_CLIENT_ID`).
3. **Backend Firewall / Reverse-Proxy Hardening** (restricting public access to `108.61.9.189:8008` so traffic must traverse Caddy HTTPS on `https://explicitbackend.com`).
4. **`.NET` Backend OAuth Hardening** (removing `FrontendKey` from the public `state` parameter, adding cryptographic CSRF state + HMAC/server-side state storage, OIDC `nonce`, and PKCE).
5. **Canonical Domain Decision** (confirming `https://www.quiznurse.com` vs `https://quiznurse.com` across Vercel, `SKEW_LINE_APP_DOMAIN`, Google Cloud Console, and `.NET` CORS).
6. **Live Google Test-Account Execution** (interactive or authorized test-account run against production).
