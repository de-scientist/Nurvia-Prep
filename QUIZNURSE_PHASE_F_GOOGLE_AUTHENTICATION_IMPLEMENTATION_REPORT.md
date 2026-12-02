# QUIZNURSE — PHASE F GOOGLE AUTHENTICATION IMPLEMENTATION REPORT

**Date:** 2026-12-02  
**Repository:** `C:\Users\gitau\Documents\Nurvia-Prep`  
**Base Commit:** `82e893d6f0f54b119581c1a05114612f7f0c0d14`

---

## 1. Architecture Summary

QuizNurse uses a **Next.js 15 App Router BFF** backed by the remote **.NET / LexmaCasto (SkewLine)** authentication service (`SKEW_LINE_ACTIVE_BACKEND=dotnet`). Phase F preserved this single authoritative architecture (no duplicate auth stack created) and hardened the end-to-end Google OAuth / OIDC lifecycle across initiation, callback completion, One Tap, session establishment, email verification, and redirect continuity.

---

## 2. Files Created & Modified for Google Authentication

| File | Role & Changes |
|---|---|
| `src/lib/auth/google-oauth.ts` *(new)* | Centralized Google OAuth/OIDC security module: strict upstream Google OAuth redirect URL allowlisting (`isAllowedGoogleProviderRedirectUrl`), `HttpOnly` OAuth transaction state serialization/TTL validation (`serializeOAuthTransaction` / `parseOAuthTransaction`), pre-flight OIDC ID token claim validation (`validateGoogleIdTokenClaims` covering `iss`, `aud`, `exp`, `sub`, `nonce`, and explicit `email_verified` handling), and safe learner-facing error classification (`classifyGoogleAuthError`) covering all 15 Google Auth UX states without exposing raw OAuth error codes or internal stack traces. |
| `src/app/api/auth/social/google/route.ts` | Removed insecure `getBackendBaseUrl()` fallback so `resolveBackendBaseUrl(process.env)` strictly enforces HTTPS in production; validated upstream `Location` against `isAllowedGoogleProviderRedirectUrl`; sanitized `redirectPath` via `sanitizeInternalDestination`; set `HttpOnly`, `SameSite=Lax`, `Secure` (prod) `nurvia_oauth_tx` transaction cookie (10-minute TTL); added `Cache-Control: no-store` and `Secure` attribute on `socialError` cookie in production. |
| `src/app/api/auth/social/onetap/route.ts` | Enforced `resolveBackendBaseUrl(process.env)` strictly; added pre-flight OIDC claim validation (`iss`, `aud`, `exp`, `sub`, `nonce`) before forwarding ID tokens for backend JWKS signature verification; locked server-side role to `Learner` and dashboard to `web`; required both `creds && safeUser` before returning 200; explicitly passed `process.env.NODE_ENV === "production"` to `setServerCastoSession`; eliminated raw `err.message` disclosure on 500 errors. |
| `src/app/api/auth/session/route.ts` | **Critical fail-closed fix:** Removed the exemption that allowed `POST /api/auth/session` to set `HttpOnly` cookies when backend verification returned `CONFIGURATION_ERROR` or `MISSING_APP_IDENTITY`. Added mandatory `sanitizedUser` validation before issuing cookies, cleared `nurvia_oauth_tx` upon session establishment, and hardened `GET /api/auth/session` to read only server `HttpOnly` cookies and return `sanitizeAuthUser` output. |
| `src/app/(web)/auth/social/complete/page.tsx` | Replaced raw error echo with `classifyGoogleAuthError` covering all 15 Google Auth UX states (cancelled, expired/state, account-linking required, already linked elsewhere, unverified email, provider config failure, network interruption, session failure); preserved `returnTo` across success, email-verification, and failure redirects; added `; Secure` flag on `socialError` cookie over HTTPS; added `role="status"` and `aria-live="polite"`. |
| `src/app/sign-in/page.tsx` | Updated visual hierarchy divider to `"Or continue with email"`; added accessible loading spinner and `aria-busy={socialLoading}` on `Continue with Google`. |
| `src/app/sign-up/page.tsx` | Updated visual hierarchy divider to `"Or create an account with email"`; added `socialError` cookie consumption on OAuth return; added accessible loading spinner and `aria-busy={socialLoading}` on `Continue with Google`. |
| `src/app/(web)/auth/login/page.tsx` & `src/app/(web)/auth/register/page.tsx` | Aligned divider text (`"Or continue with email"` / `"Or create an account with email"`); fixed already-authenticated redirect to preserve `returnTo` (`resolveLandingPath()` / `resolveReturnPath()`) instead of hardcoding `/dashboards`. |
| `src/components/auth/auth-shell.tsx` | Updated badge terminology from `RN & PN • ATI • HESI` to `RN & LPN • ATI • HESI`. |

---

## 3. Google Authentication Lifecycle & Scenarios

1. **Scenario A — New Learner:** `Continue with Google` -> `GET /api/auth/social/google` sets `nurvia_oauth_tx` and redirects only to allowlisted `https://accounts.google.com/...` -> backend validates OAuth code & Google JWKS signature, creates Learner account, redirects to `/auth/social/complete#badge=...&line=...` -> client immediately scrubs URL hash (`window.history.replaceState`), calls `POST /api/auth/session` -> BFF verifies credentials against authoritative backend current-user endpoint -> sets `HttpOnly` cookies -> checks `emailVerified` -> returns learner to exact `returnTo` destination.
2. **Scenario B — Existing Google-Linked Learner:** Backend locates existing linked account, preserves profile/history/subscriptions, establishes `HttpOnly` session, returns to exact `returnTo`.
3. **Scenario C — Existing Email/Password Account (Account Linking):** Backend enforces account-linking policy rather than unsafe silent merge; if backend rejects with linking/conflict status, `classifyGoogleAuthError` presents a clear message directing the learner to sign in with email/password first to securely link Google while preserving `returnTo`.
4. **Scenario D — Google Account Linked Elsewhere:** `classifyGoogleAuthError` detects provider collision (`already_linked`, `linked_to_another`, `provider_in_use`) and directs the learner to sign in to the linked account or recover access without overwriting provider mappings.
5. **Scenario E — Unverified Google Email:** `validateGoogleIdTokenClaims` and `sanitize-user.mjs` never assume `email_verified: true`. If backend reports `emailVerified === false`, `/auth/social/complete` redirects to `/auth/validate?reason=verification&email=...&returnTo=...`, preserving the selected subject/exam until verification completes.

---

## 4. Google Cloud Console & External Configuration Requirements

Because `.env.local` currently contains a placeholder `SKEW_LINE_GOOGLE_CLIENT_ID=your-google-oauth-client-id.apps.googleusercontent.com` and the `.NET` backend owns the Google Client Secret and callback URI, the following external configuration must be completed before declaring live production Google Authentication operational:

### Required Google Cloud Console Settings
- **Authorized JavaScript origins:**
  - `https://quiznurse.com`
  - `https://www.quiznurse.com` *(currently live Vercel canonical target via 308 redirect)*
- **Authorized redirect URIs (no wildcards):**
  - The `.NET` backend's HTTPS Google OAuth callback endpoint (e.g., `https://api.quiznurse.com/api/castoline/auth/social/google/callback` — confirm exact route on the `.NET` backend)
- **OAuth Consent Screen Scopes:** Minimal required scopes only: `openid`, `email`, `profile`.

### Required Environment Variables
| Variable | Scope | Secret? | Required Production Value |
|---|---|---|---|
| `SKEW_LINE_GOOGLE_CLIENT_ID` | Next.js & `.NET` backend | No | Provisioned Google OAuth 2.0 Web Client ID (`*.apps.googleusercontent.com`) |
| Google Client Secret *(on `.NET` backend)* | `.NET` backend only (never exposed to browser) | **Yes** | Provisioned Google OAuth 2.0 Client Secret |
| `SKEW_LINE_APP_DOMAIN` | Next.js (Vercel) | No | `https://quiznurse.com` (or `https://www.quiznurse.com` aligned with Vercel canonical domain) |
| `SKEW_LINE_DOTNET_BASE_URL` | Next.js (Vercel) | No | Valid HTTPS backend origin (e.g., `https://api.quiznurse.com`) |
