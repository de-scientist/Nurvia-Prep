# QUIZNURSE — PHASE F SECURITY AND PRODUCTION READINESS REPORT

**Date:** 2026-12-02  
**Domain:** `https://quiznurse.com`  
**Repository:** `C:\Users\gitau\Documents\Nurvia-Prep`  
**Base Commit:** `82e893d6f0f54b119581c1a05114612f7f0c0d14`

---

## 1. Application Security Audit Findings & Remediations

| ID | Severity | Area | Finding | Resolution Status |
|---|---|---|---|---|
| SEC-01 | **Critical** | Session Establishment (`src/app/api/auth/session/route.ts`) | `POST /api/auth/session` skipped failing closed when `verifyResult.errorCode` was `CONFIGURATION_ERROR` or `MISSING_APP_IDENTITY`, allowing unverified `HttpOnly` session cookies to be issued during a misconfiguration. | **FIXED** — Always fails closed on any `!verifyResult.ok` or missing `sanitizedUser`. |
| SEC-02 | **Critical** | Developer Seed Endpoint (`src/app/api/users/seed/route.ts`) | Unauthenticated, un-CSRF-protected `POST /api/users/seed` proxied directly to `/api/castoline/system/user/developer/seed`, bypassed production HTTPS enforcement, logged full request/response bodies, and leaked raw error messages. | **FIXED** — Blocked in production (`403 FORBIDDEN`); requires CSRF + authenticated `Superadmin` session in non-production; routes through `lexmaCastoRequest`; removed body logging and raw error exposure. |
| SEC-03 | **High** | Production HTTPS Bypass (`social/google`, `session`, `social/onetap`) | `resolveSafeBackendOrigin()` caught `resolveBackendBaseUrl()` HTTPS errors and fell back to `getBackendBaseUrl()` (HTTP); `onetap/route.ts` called `getBackendBaseUrl()` directly. | **FIXED** — All three routes strictly call `resolveBackendBaseUrl(process.env)` or `lexmaCastoRequest` with zero HTTP fallback in production. |
| SEC-04 | **High** | OAuth Open Redirect (`src/app/api/auth/social/google/route.ts`) | Blindly redirected browser to upstream `Location` header without allowlisting Google OAuth hosts. | **FIXED** — Enforces `isAllowedGoogleProviderRedirectUrl` (`https://accounts.google.com`, `https://oauth2.googleapis.com`, or canonical `/auth/social/complete`). |
| SEC-05 | **High** | OAuth Error Disclosure & Transaction Binding (`/auth/social/complete`, `social/google`) | Raw `error` query/hash parameter was echoed directly to users; no `HttpOnly` OAuth transaction cookie bound initiation to completion. | **FIXED** — Added `classifyGoogleAuthError` (safe mapped messages for all 15 UX states) and `HttpOnly` `nurvia_oauth_tx` cookie (10-minute TTL, cleared on session establishment). |
| SEC-06 | **Medium** | Session Inspection (`GET /api/auth/session`) | Accepted caller-supplied `x-casto-line`/`x-casto-badge` headers and returned raw backend JSON without `sanitizeAuthUser`. | **FIXED** — Uses server `HttpOnly` cookie session exclusively and sanitizes response via `sanitizeAuthUser`. |
| SEC-07 | **Medium** | One Tap Hardening (`POST /api/auth/social/onetap`) | Leaked raw `err.message` on 500 error, trusted client `role`/`dashboardName`, and did not enforce pre-flight OIDC claim validation. | **FIXED** — Added pre-flight OIDC `iss`/`aud`/`exp`/`sub`/`nonce` checks, locked `role: "Learner"` & `dashboardName: "web"`, required `creds && safeUser`, sanitized 500 errors. |
| SEC-08 | **Medium** | Missing HTTP Security Headers & Cookie `Secure` Flag | `next.config.ts` lacked `headers()`; `x-site-session` cookie in `src/middleware.ts` lacked `secure` in production. | **FIXED** — Added `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, and production `Strict-Transport-Security` in `next.config.ts`; added `secure: process.env.NODE_ENV === "production"` to `x-site-session` and `socialError`. |
| SEC-09 | **High (External / Dependency)** | `npm audit --omit=dev` | Production dependency tree reported 19 vulnerabilities (2 critical, 14 high, 3 moderate) in transitive/upstream packages. | **DOCUMENTED** — Preserved locked dependency versions in Phase F to avoid breaking changes; schedule targeted dependency upgrade PR after verifying Next.js/TipTap/Lexical compatibility. |

---

## 2. Production Environment & Backend Connectivity (`503 CONFIGURATION_ERROR` Root Cause)

### Root Cause Confirmed
- `src/lib/api-config.mjs` (`resolveBackendBaseUrl`) enforces `parsed.protocol === 'https:'` when `NODE_ENV=production`, throwing `BackendConfigurationError('INSECURE_PRODUCTION_ORIGIN')` -> `503 CONFIGURATION_ERROR`.
- `.env.local` currently specifies `SKEW_LINE_DOTNET_BASE_URL=http://108.61.9.189:8008` (plain HTTP IPv4 address).
- **Security Policy Preserved:** Phase F did **not** weaken or bypass production HTTPS enforcement; in fact, Phase F closed three bypasses (`social/google`, `session`, `social/onetap`) so production HTTPS enforcement is now 100% consistent across all BFF routes.
- **Added Readiness Endpoint:** `GET /api/health` (`src/app/api/health/route.ts`) returns non-secret readiness status (`200 ok` when properly configured, `503 degraded/error` when HTTPS backend or identity is missing) with `Cache-Control: no-store`.

### Required Production Environment Variables

| Variable | Purpose | Secret? | Current Local State | Production Requirement |
|---|---|---|---|---|
| `SKEW_LINE_ACTIVE_BACKEND` | Selects active backend (`dotnet`) | No | `dotnet` | `dotnet` |
| `SKEW_LINE_DOTNET_BASE_URL` | Authoritative `.NET` backend origin | No | `http://108.61.9.189:8008` *(HTTP — invalid for prod)* | Valid HTTPS reverse-proxy endpoint (e.g., `https://api.quiznurse.com`) with trusted TLS certificate |
| `SKEW_LINE_APP_DOMAIN` | Canonical application origin | No | `http://localhost:3000` | `https://quiznurse.com` (aligned with Vercel canonical domain) |
| `SKEW_LINE_APP_KEY` | Dedicated QuizNurse backend app key (`x-site-key`) | **Yes** | Configured in `.env.local` | Provisioned production key in Vercel Environment Variables (Server-only) |
| `SKEW_LINE_GOOGLE_CLIENT_ID` | Google OAuth 2.0 Web Client ID | No | Placeholder (`your-google-oauth-client-id...`) | Real Google Cloud OAuth Client ID |
| `SKEW_LINE_APP_DEBUG` | Debug flag | No | `true` | `false` in production |
| Google Client Secret *(backend)* | OAuth code exchange on `.NET` server | **Yes** | Managed on `.NET` server | Provisioned on `.NET` backend (never in Next.js client env) |

---

## 3. Domain, HTTPS, DNS & Deployment Readiness (`quiznurse.com`)

Live non-destructive inspection performed on 2026-12-02:
- **DNS (`quiznurse.com`):** A records resolve to Vercel anycast IPs (`216.198.79.65`, `64.29.17.1`).
- **HTTP -> HTTPS Redirect:** `http://quiznurse.com` -> `308` -> `https://quiznurse.com/`.
- **Apex -> `www` Redirect:** `https://quiznurse.com/` -> `308` -> `https://www.quiznurse.com/`.
- **Live TLS & HSTS:** `https://www.quiznurse.com/` returns `200 OK`, `Server: Vercel`, `Strict-Transport-Security: max-age=63072000`.
- **Action Required Before Launch:** Align Vercel primary canonical domain (`quiznurse.com` vs `www.quiznurse.com`) with `SKEW_LINE_APP_DOMAIN` and register the exact canonical origin(s) in Google Cloud Console & `.NET` backend CORS/callback allowlists.

---

## 4. Subscription, Email Verification & RN/LPN Content Integrity

- **Subscription Enforcement:** `GET /api/subscriptions/status` and `verifyLearnerEntitlement` (`src/lib/subscriptions/entitlement-service.ts`) remain strictly backend-authoritative and fail-closed on unauthenticated (`UNAUTHORIZED`), unverified (`UNVERIFIED`), expired (`SUBSCRIPTION_EXPIRED`), pending (`SUBSCRIPTION_PENDING`), missing (`NO_SUBSCRIPTION`), or pathway-mismatched (`ENTITLEMENT_LACKING`) requests. Verified via `tests/phase-f-subscription-readiness.test.mjs`.
- **Email Verification:** Backend state (`GET /api/auth/me` -> `sanitize-user.mjs`) remains sole authority; `localStorage` is never trusted for verification status; `ValidateClient` preserves `returnTo` and rechecks backend authoritatively.
- **RN/LPN Content & Exam Workflows:** Zero changes to Assessment Mode, Tutor Mode, Review Mode, SATA exact-selection-count validation, clinical answer classification, or question banks. `tests/phase-e2b-rationale-and-explanation-panels.test.mjs` and `tests/phase-e3-clinical-accuracy-and-exam-integrity.test.mjs` pass 100%.
