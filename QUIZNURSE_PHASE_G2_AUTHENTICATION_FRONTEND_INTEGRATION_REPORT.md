# QUIZNURSE — PHASE G2 AUTHENTICATION FRONTEND INTEGRATION REPORT

**Date:** 2026-12-02  
**Frontend Domain:** `https://www.quiznurse.com`  
**External Backend Dependency:** `https://explicitbackend.com` (unmodified)

---

## 1. Existing Backend Authentication Contract Audit

All frontend authentication routes were audited against the existing `.NET` / LexmaCasto backend contract without inventing endpoints, request fields, response shapes, or cookie names:

| Capability | Frontend BFF Route | Backend Contract Endpoint | Credentials / Cookies | Status |
|---|---|---|---|---|
| **Google OAuth Initiation** | `GET /api/auth/social/google` | `GET /api/castoline/auth/social/google` | `x-site-domain: https://www.quiznurse.com`, sets `HttpOnly` `nurvia_oauth_tx` | **VERIFIED** |
| **Google OAuth Callback (External)** | Backend-owned callback -> redirects to `/auth/social/complete` | `https://explicitbackend.com/api/castoline/auth/social/google/callback` | Backend redirects with `#badge=...&line=...` or `?error=...` | **OBSERVED IN LIVE INITIATION** |
| **Google One Tap** | `POST /api/auth/social/onetap` | `POST /api/castoline/auth/social/onetap` | CSRF + pre-flight OIDC claim check + `role: "Learner"`, `dashboardName: "web"` | **VERIFIED IN CODE & TESTS** |
| **Session Creation** | `POST /api/auth/session` | `GET` current-user endpoint (`buildCurrentUserEndpointPath()`) | Fail-closed verification; sets `HttpOnly`/`SameSite=Lax`/`Secure` (prod) `nurvia_casto_line`, `nurvia_casto_badge`, `nurvia_casto_dashboard`; clears `nurvia_oauth_tx` | **VERIFIED IN CODE & TESTS** |
| **Session Retrieval** | `GET /api/auth/session` & `GET /api/auth/me` | `GET` current-user endpoint | Reads `HttpOnly` cookies only; returns `sanitizeAuthUser()` output; clears cookies only on authoritative `401` | **VERIFIED IN CODE & TESTS** |
| **Email/Password Login** | `POST /api/auth/login` | `LEXMACASTO_AUTH_ENDPOINTS.LOGIN` | CSRF + `application/json` + server-enforced `role: "Learner"`, `dashboardName: "web"` + `HttpOnly` cookies | **PRESERVED & VERIFIED** |
| **Email/Password Registration** | `POST /api/auth/register` | `LEXMACASTO_AUTH_ENDPOINTS.REGISTER` | CSRF + phone/email/password validation + verification email dispatch | **PRESERVED & VERIFIED** |
| **Email Verification** | `/auth/validate` (`ValidateClient.tsx`) + `/api/auth/support/email` | Existing verification & resend endpoints | Backend-authoritative `emailVerified` via `/api/auth/me`; never trusts `localStorage` | **PRESERVED & VERIFIED** |
| **Logout** | `POST /api/auth/logout` & `DELETE /api/auth/session` | `LOGOUT_DISTINCT` / `LOGOUT_RELATIVE` | CSRF + clears `HttpOnly` cookies; does not disguise backend revocation failure | **PRESERVED & VERIFIED** |

---

## 2. Google Authentication Frontend Integration Audit

Verified against all 10 Phase G2-C requirements:
1. **Uses existing backend endpoint:** `GET /api/auth/social/google` proxies to `${backendBaseUrl}/api/castoline/auth/social/google` with `x-site-domain: canonicalOrigin` (`https://www.quiznurse.com`). No duplicate OAuth flow exists in the frontend.
2. **Minimal contract parameters:** Forwards `context`, `role`, `dashboardName`, `challenge`, `redirectPath` (sanitized), and optional `fingerprint`/`ipAddress`.
3. **Allowlisted redirect handling:** `isAllowedGoogleProviderRedirectUrl()` permits only `https://accounts.google.com`, `https://oauth2.googleapis.com`, or canonical `https://www.quiznurse.com/auth/social/complete`.
4. **Completion & URL scrubbing:** `/auth/social/complete` immediately calls `window.history.replaceState(null, "", window.location.pathname)` and `clearAuthSessionCookies()` so `badge`/`line` never persist in browser history or JS-readable cookies.
5. **Cancellation handling:** `access_denied`, `cancel`, `popup_closed`, `user_denied` map via `classifyGoogleAuthError()` to a safe learner-facing message while preserving `returnTo`.
6. **Account-linking preservation:** `email_exists_password_account` / `conflict` / `already_linked` errors display safe guidance instructing learners to sign in with password first or recover access; accounts are **never** auto-merged client-side on email match.
7. **Expired/invalid transaction handling:** `state`/`nonce`/`expired`/`invalid_grant` map to `STATE_OR_EXPIRED` with retry guidance; `POST /api/auth/session` fails closed on all backend rejections.
8. **Destination preservation:** `returnTo` is preserved across initiation, completion, email-verification redirect, and error recovery.
9. **Session synchronization:** `POST /api/auth/session` establishes `HttpOnly` cookies and `AuthProvider` synchronizes authoritative user state via `GET /api/auth/me` with a 15s abort timeout.
10. **Loading & failure states:** Both `/sign-in` and `/sign-up` render `aria-busy={socialLoading}`, spinner indicators, disabled controls during submission, and accessible `role="alert"` banners.

---

## 3. Frontend Security & Error Handling Audit (Phase G2-G)

- **No tokens in `localStorage`:** Access tokens / `castoLine` / `castoBadge` are stored strictly in server-managed `HttpOnly` cookies.
- **No client identity spoofing:** `POST /api/auth/session` and `GET /api/auth/me` always validate credentials against the backend; `POST /api/auth/login` and `POST /api/auth/social/onetap` hard-lock `role: "Learner"` and `dashboardName: "web"` server-side.
- **No internal error leakage:**
  - `classifyGoogleAuthError()` sanitizes all unknown/backend errors so raw stack traces or OAuth error codes are never echoed to learners.
  - `src/app/api/health/route.ts` was tightened in Phase G2 so `catch` returns a static `"Backend production configuration is incomplete."` message instead of `err.message`.
- **Fail-closed behavior:** Backend errors never grant access to protected routes or premium entitlements.
- **Hydration safety:** `/sign-in` (`src/app/sign-in/page.tsx`) updated to manage `signUpHref` via state in `useEffect` (matching `/sign-up`), preventing SSR/client attribute mismatches when `?returnTo=` is present.

---

## 4. Verification Status Distinction (Observed vs. Pending)

| Stage | Status | Evidence |
|---|---|---|
| **Frontend initiation verified** | **VERIFIED** | Live `GET https://www.quiznurse.com/api/auth/social/google?context=login&redirectPath=%2Flearner%2Flibrary` returned `302 Found` |
| **Backend redirect observed** | **VERIFIED** | Redirected to `https://accounts.google.com/o/oauth2/v2/auth` with `redirect_uri=https://explicitbackend.com/api/castoline/auth/social/google/callback`, `scope=openid email profile`, `FrontendDomain=https://www.quiznurse.com` |
| **Frontend completion & error classification verified** | **VERIFIED (UNIT/CODE)** | `tests/phase-f-google-authentication.test.mjs` (`14/14` internal assertions PASS) & `tests/google-oauth-redirect-production.test.mjs` (`23/23` PASS) |
| **Session establishment verified** | **VERIFIED (UNIT/CODE)** | `tests/phase-f-auth-session-security.test.mjs` (`7/7` internal assertions PASS) |
| **Real Google test-account login verified** | **PENDING EXTERNAL TEST** | Not executed; no authorized Google test-account credentials provided in workspace |

---

## 5. Documented External Backend Findings (Not Modified — Out of Scope)

1. **Unsigned OAuth `state` parameter on `https://explicitbackend.com`:** During live read-only initiation probing (`2026-12-02`), the backend-generated `state` query parameter remained an unsigned Base64 JSON payload containing `FrontendKey` *(value redacted)* and lacked cryptographic CSRF binding, OIDC `nonce`, and PKCE (`code_challenge`). This must be remediated on the `.NET` backend.
2. **Public raw HTTP port exposure:** `http://108.61.9.189:8008` remains reachable alongside Caddy HTTPS (`https://explicitbackend.com`) and should be restricted to loopback/Caddy by backend infrastructure ops.
