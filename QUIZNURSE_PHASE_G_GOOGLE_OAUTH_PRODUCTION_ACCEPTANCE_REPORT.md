# QUIZNURSE — PHASE G GOOGLE OAUTH PRODUCTION ACCEPTANCE REPORT

**Date:** 2026-12-02  
**Product:** QuizNurse (`https://www.quiznurse.com`)  
**Repository:** `C:\Users\gitau\Documents\Nurvia-Prep`  
**External Infrastructure Mutations Performed:** **None** (read-only verification; no Google Cloud changes; no secrets exposed).

---

## 1. Live Production OAuth Configuration Status

A read-only probe of live `GET https://www.quiznurse.com/api/auth/social/google?context=login` returned `HTTP/1.1 302 Found` with an active Google OAuth 2.0 authorization redirect:

| Parameter | Live Observed Value | Status |
|---|---|---|
| **Authorization Endpoint** | `https://accounts.google.com/o/oauth2/v2/auth` | Verified (HTTPS, allowlisted) |
| **Google Web Client ID** | `412898203377-jh8iqfs4esnuc9f6q9nfn6v718trf5uf.apps.googleusercontent.com` | **Real credential active on `.NET` backend** |
| **Verified Callback URI (`redirect_uri`)** | `https://explicitbackend.com/api/castoline/auth/social/google/callback` | Verified (HTTPS, exact backend callback) |
| **Response Type** | `code` (Authorization Code flow) | Verified |
| **Scopes** | `openid email profile` | Minimal required scopes verified |
| **Access Type & Prompt** | `access_type=online&prompt=select_account` | Verified |
| **Client Secret** | Managed server-side on `.NET` backend (not present in frontend repo or browser) | Properly isolated |
| **Frontend `SKEW_LINE_GOOGLE_CLIENT_ID`** | Local `.env.local` still has placeholder `your-google-oauth-client-id.apps.googleusercontent.com`; Vercel production value cannot be inspected without Vercel CLI/dashboard access | **Must verify/set in Vercel** to match `412898203377-jh8iqfs4esnuc9f6q9nfn6v718trf5uf.apps.googleusercontent.com` for One Tap & `/api/health` |

---

## 2. Security Audit of Live OAuth Flow & Phase F Code

### 2.1 In-Repository Phase F Hardening (Verified by Code Audit & Automated Tests)
- **Upstream Redirect Allowlist:** `src/app/api/auth/social/google/route.ts` enforces `isAllowedGoogleProviderRedirectUrl` (`https://accounts.google.com`, `https://oauth2.googleapis.com`, or canonical `/auth/social/complete`).
- **Pre-Flight OIDC Claim Validation (`One Tap`):** `src/lib/auth/google-oauth.ts` (`validateGoogleIdTokenClaims`) validates `iss`, `aud`, `exp`, `sub`, `nonce`, and explicitly evaluates `email_verified === true` (never assuming verified).
- **Session Establishment (`POST /api/auth/session`):** Strictly fail-closed on all backend errors; verifies credentials against backend current-user endpoint; sets `HttpOnly`, `SameSite=Lax`, `Secure` (prod) cookies; clears `nurvia_oauth_tx`.
- **Safe Error Classification:** `classifyGoogleAuthError` handles cancellation, state/expiry, account-linking required, already linked elsewhere, unverified email, config error, network error, and session error without echoing raw OAuth codes.
- **Automated Coverage:** `tests/phase-f-google-authentication.test.mjs` — **14/14 internal assertions PASS**.

### 2.2 HIGH-SEVERITY Finding on Live `.NET` Backend OAuth `state` Parameter
Decoding the Base64 `state` parameter returned by the live `.NET` backend revealed:
- `state` is an **unsigned, unencrypted Base64 JSON payload** containing `Provider`, `Context`, `Role`, `DashboardName`, `Challenge`, `RedirectPath`, `Fingerprint`, `IpAddress`, `FrontendDomain` (`https://www.quiznurse.com`), and **`FrontendKey`** *(redacted — application key value intentionally omitted from this report)*.
- **Security Weaknesses Identified on the `.NET` Backend:**
  1. **Application Key Exposure in Public URL:** Embedding `FrontendKey` in the browser-visible `state` query parameter leaks the application key in browser history, referrer logs, and Google redirect logs.
  2. **Lack of Cryptographic CSRF State Binding:** `state` contains no high-entropy random token bound to an `HttpOnly` cookie or server-side store, and no HMAC signature to prevent tampering (`Role`, `FrontendDomain`, `RedirectPath`).
  3. **Missing OIDC `nonce` & PKCE (`code_challenge`):** The authorization URL sent to Google does not include `nonce` or `code_challenge`/`code_challenge_method=S256`.
  4. **Pre-Phase F Live Deployment:** Live `https://www.quiznurse.com/api/auth/social/google` does not yet set the Phase F `nurvia_oauth_tx` cookie or `Cache-Control: no-store` (live header is `Cache-Control: public, max-age=0, must-revalidate`) because Phase F is not yet deployed.

---

## 3. Production Acceptance Scenario Matrix

| Scenario | Automated / Code Verification | Live Production Google Test-Account Verification | Status |
|---|---|---|---|
| **Scenario 1 — New Google learner registration** | Code path & `Learner` role lock verified | **NOT EXECUTED** (no authorized Google test-account credentials in workspace) | **PENDING LIVE TEST** |
| **Scenario 2 — Existing Google learner login** | Code path & session flow verified | **NOT EXECUTED** (requires authorized Google test account) | **PENDING LIVE TEST** |
| **Scenario 3 — Existing email/password account linking** | `classifyGoogleAuthError` conflict/linking UX verified (`14/14` unit checks); backend enforces linking policy | **NOT EXECUTED** (requires authorized test account + backend verification) | **PENDING LIVE TEST** |
| **Scenario 4 — Google cancellation** | `classifyGoogleAuthError('access_denied')` + `returnTo` preservation verified | **NOT EXECUTED** against live production callback | **PENDING LIVE TEST** |
| **Scenario 5 — Invalid auth (state/nonce/expired/aud/iss/unverified)** | Pre-flight OIDC claim checks (`3.1–3.7`) & fail-closed session verified | Backend-side `state` lacks CSRF/HMAC signature & PKCE (see Section 2.2) | **PARTIAL / BACKEND HARDENING REQUIRED** |
| **Scenario 6 — Session persistence & logout** | `HttpOnly`/`Secure`/`SameSite=Lax` + `DELETE /api/auth/session` + `POST /api/auth/logout` verified in unit tests | **NOT EXECUTED** with live Google session | **PENDING LIVE TEST** |

---

## 4. Required Actions to Reach Full Google OAuth PASS

1. **Vercel Environment Variable:** Verify/set `SKEW_LINE_GOOGLE_CLIENT_ID=412898203377-jh8iqfs4esnuc9f6q9nfn6v718trf5uf.apps.googleusercontent.com` in Vercel Production (confirming it matches the `.NET` backend client ID).
2. **Google Cloud Console Verification:** Confirm Authorized JavaScript origins include `https://www.quiznurse.com` (and `https://quiznurse.com` if apex is kept), and Authorized Redirect URI matches `https://explicitbackend.com/api/castoline/auth/social/google/callback` exactly.
3. **`.NET` Backend OAuth Hardening (Recommended Before Full Production Sign-Off):** Remove `FrontendKey` from the Base64 `state` parameter, sign or store `state` server-side with a cryptographic CSRF nonce, and enable PKCE (`S256`) + OIDC `nonce`.
4. **Deploy Phase F** to Vercel so `nurvia_oauth_tx`, `Cache-Control: no-store`, upstream redirect allowlisting, fail-closed `POST /api/auth/session`, and safe error classification are active in production.
5. **Execute Scenarios 1–6 Live** using authorized Google test accounts against production and record evidence.
