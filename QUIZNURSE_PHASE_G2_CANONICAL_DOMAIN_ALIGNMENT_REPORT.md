# QUIZNURSE — PHASE G2 CANONICAL DOMAIN ALIGNMENT REPORT

**Date:** 2026-12-02  
**Canonical Production Domain:** `https://www.quiznurse.com`  
**Secondary Domain:** `https://quiznurse.com` (preserves `308 Permanent Redirect` -> `https://www.quiznurse.com/`)  
**Production Backend Dependency:** `https://explicitbackend.com`  
**External Infrastructure Mutations Performed:** **None** (no Vercel dashboard or DNS changes made without authorization).

---

## 1. Objective & Alignment Summary

All frontend-owned production-domain references, metadata, SEO assets, OAuth origin resolution, checkout return-URL checks, and environment defaults have been standardized to `https://www.quiznurse.com`, eliminating the Phase G mismatch between live Vercel routing (`www.quiznurse.com`) and repository defaults (`quiznurse.com`).

---

## 2. Exact Frontend Files Aligned

| File | Changes Made | Verification |
|---|---|---|
| `src/lib/api-config.mjs` | Updated `CANONICAL_PRODUCTION_ORIGIN` from `https://quiznurse.com` to `https://www.quiznurse.com`; updated production localhost-rejection messages and JSDoc. | Verified via `phase-f-production-configuration.test.mjs` & `google-oauth-redirect-production.test.mjs` |
| `next.config.ts` | Updated production fallback for `SKEW_LINE_APP_DOMAIN` (when unset or containing `localhost`) to `https://www.quiznurse.com`. | Verified via `google-oauth-redirect-production.test.mjs` (4.4) & production `next build` |
| `src/app/layout.tsx` | Updated `metadata.metadataBase` and `metadata.openGraph.url` to `https://www.quiznurse.com`. | Verified via `workstream-7-monogram-logo-integration.test.mjs` |
| `src/app/sitemap.ts` | Updated `baseUrl` from `https://quiznurse.com` to `https://www.quiznurse.com`. | Verified via grep & production build |
| `public/robots.txt` | Updated `Sitemap:` directive to `https://www.quiznurse.com/sitemap.xml`. | Verified via file inspection & grep |
| `src/lib/config/config.ts` | Updated `APP_DOMAIN`, `CONTACT.CANONICALLINK`, `SEO.ogImage`, and `SEO.siteUrl` fallbacks to `https://www.quiznurse.com`. Preserved all `@quiznurse.com` email addresses. | Verified via grep & TypeScript check |
| `src/lib/config/siteLinks.ts` | Updated `SITE_URL` fallback to `https://www.quiznurse.com`. | Verified via grep & TypeScript check |
| `src/app/api/auth/social/google/route.ts` | Replaced hardcoded `"https://quiznurse.com"` fallbacks with imported `CANONICAL_PRODUCTION_ORIGIN` (`https://www.quiznurse.com`). | Verified via `google-oauth-redirect-production.test.mjs` & `phase-f-auth-session-security.test.mjs` |
| `src/app/api/nexus/dominion/subscription/package/route.ts` | Updated checkout `returnUrl` `configuredDomain` fallback to `https://www.quiznurse.com`. | Verified via TypeScript check & regression tests |
| `src/app/(web)/auth/validate/ValidateClient.tsx` | Aligned relative URL parsing base to `https://www.quiznurse.com`. | Verified via TypeScript check |
| `src/lib/subscriptions/subscriptionCart.ts` | Aligned relative URL parsing base & origin check to `https://www.quiznurse.com`. | Verified via `phase-f-auth-redirect-continuity.test.mjs` |
| `.env.example` | Updated template `SKEW_LINE_APP_DOMAIN='https://www.quiznurse.com'`. | Verified via file inspection |
| Test Suites (`tests/google-oauth-redirect-production.test.mjs`, `tests/phase-f-production-configuration.test.mjs`, `tests/phase-f-google-authentication.test.mjs`, `tests/workstream-7-monogram-logo-integration.test.mjs`) | Updated canonical-domain assertions to `https://www.quiznurse.com` and HTTPS backend assertions to `https://explicitbackend.com`. | All 4 suites pass (`0` failures) |

A post-edit `git grep -n "https://quiznurse\.com" -- src public next.config.ts .env.example` returned **zero matches**, confirming complete frontend canonical-domain alignment.

---

## 3. Environment Configuration & Separation

### 3.1 Production Configuration Contract
- `SKEW_LINE_DOTNET_BASE_URL=https://explicitbackend.com`
- `SKEW_LINE_APP_DOMAIN=https://www.quiznurse.com`
- `SKEW_LINE_ACTIVE_BACKEND=dotnet`
- `SKEW_LINE_APP_KEY=<provisioned server-only key>` *(never hardcoded in repository)*
- `SKEW_LINE_GOOGLE_CLIENT_ID=<provisioned Google Web Client ID matching backend>`

### 3.2 Fail-Closed Production Guards Verified
- `resolveBackendBaseUrl()` (`src/lib/api-config.mjs`) rejects HTTP backend URLs in production with `BackendConfigurationError('INSECURE_PRODUCTION_ORIGIN')`.
- `resolveCanonicalOrigin()` (`src/lib/api-config.mjs`) rejects `localhost`/`127.0.0.1` and `http://` in production (`INVALID_PRODUCTION_ORIGIN` / `INSECURE_PRODUCTION_ORIGIN`), defaults safely to `https://www.quiznurse.com`, and preserves trusted preview domains (`*.vercel.app`, `*.quiznurse.com`).
- Development configuration (`NODE_ENV=development`) remains cleanly separated and functional with `http://localhost:3000`.
- `GET /api/health` (`src/app/api/health/route.ts`) was hardened so configuration failures return `errorCode` and a static diagnostic message without leaking raw internal error strings or secrets.

---

## 4. Live Domain Behavior Verification (Read-Only, 2026-12-02)

| Probe Target | Observed Status | Observed Headers / Result | Status |
|---|---|---|---|
| `https://quiznurse.com/` | `HTTP/1.1 308 Permanent Redirect` | `Location: https://www.quiznurse.com/`, `Server: Vercel`, `Strict-Transport-Security: max-age=63072000` | **VERIFIED LIVE** |
| `https://www.quiznurse.com/` | `HTTP/1.1 200 OK` | `Server: Vercel`, `Strict-Transport-Security: max-age=63072000` | **VERIFIED LIVE** |
| `https://explicitbackend.com` | `HTTP/1.1 405 Method Not Allowed` | `Server: Kestrel`, `Via: 1.1 Caddy`, `Alt-Svc: h3=":443"; ma=2592000` | **VERIFIED LIVE** |
| Live HTML `<head>` `og:url` | Currently `https://quiznurse.com` | Pre-G2 Vercel deployment still active; will update to `https://www.quiznurse.com` upon authorized deployment | **PENDING DEPLOYMENT** |

---

## 5. Pending External Actions (Authorization Required)
1. Confirm Vercel Production environment variables are set to `SKEW_LINE_DOTNET_BASE_URL=https://explicitbackend.com` and `SKEW_LINE_APP_DOMAIN=https://www.quiznurse.com`.
2. Deploy Phase F + Phase G2 changes to Vercel Production so updated `metadataBase`, `og:url`, `sitemap.xml`, `robots.txt`, `/api/health`, and security headers go live.
