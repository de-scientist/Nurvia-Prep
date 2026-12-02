# QUIZNURSE — PHASE G2 SESSION AND REDIRECT CONTINUITY REPORT

**Date:** 2026-12-02  
**Canonical Domain:** `https://www.quiznurse.com`  
**Backend Dependency:** `https://explicitbackend.com`

---

## 1. Session & Cookie Architecture Verification (Phase G2-D)

QuizNurse uses a **same-origin Next.js App Router BFF** (`https://www.quiznurse.com/api/*` -> server-to-server HTTPS -> `https://explicitbackend.com`). Because the browser communicates same-origin with the BFF, third-party cross-origin cookie issues are avoided while keeping backend credentials strictly server-side:

| Cookie | Owner | Attributes | Purpose |
|---|---|---|---|
| `nurvia_casto_line` | Server BFF (`session.ts`) | `HttpOnly`, `SameSite=Lax`, `Secure` (prod), `Path=/` | Authoritative backend session line credential |
| `nurvia_casto_badge` | Server BFF (`session.ts`) | `HttpOnly`, `SameSite=Lax`, `Secure` (prod), `Path=/` | Authoritative backend session badge credential |
| `nurvia_casto_dashboard` | Server BFF (`session.ts`) | `HttpOnly`, `SameSite=Lax`, `Secure` (prod), `Path=/` | Dashboard routing hint |
| `nurvia_oauth_tx` | Server BFF (`social/google`) | `HttpOnly`, `SameSite=Lax`, `Secure` (prod), `Max-Age=600` | Short-lived OAuth initiation transaction cookie (cleared on `POST /api/auth/session`) |
| `x-site-session` | Middleware (`src/middleware.ts`) | `HttpOnly`, `SameSite=Lax`, `Secure` (prod), `Path=/` | Anonymous request-correlation session ID *(requires deployment to activate `Secure` on live prod)* |
| `socialError` | Server/Client (`social/google`, `complete`) | `SameSite=Lax`, `Secure` (HTTPS), `Max-Age=45` | Short-lived safe learner-facing auth error banner message (consumed and cleared immediately on `/sign-in` or `/sign-up`) |

### Session Lifecycle Behaviors Verified
- **Browser Refresh & Session Restoration:** `AuthProvider` calls `nurviaApi.getCurrentUser()` (`GET /api/auth/me`) on load with a 15-second `AbortController` timeout and deduplicates concurrent checks via `inFlightCheckRef` + `authGenerationRef`.
- **Transient Backend Outage Resilience:** `GET /api/auth/me` and `GET /api/auth/session` clear `HttpOnly` cookies **only** on authoritative `401` responses — transient `5xx` or network outages do not destroy an existing valid session, while fail-closed gates still refuse unverified access.
- **Expired Sessions:** Backend `401` clears `nurvia_casto_*` cookies, invalidates the server learner identity cache, and transitions `AuthProvider` cleanly to `unauthenticated`.
- **Protected-Route Middleware (`src/middleware.ts`):** Enforces presence of `nurvia_casto_line` and `nurvia_casto_badge` on `/exams/*`, `/exam-session`, `/exam-session/*`, `/learner`, and `/learner/*` (explicitly preserving public guest access to `/learner/library`). Missing cookies redirect to `/sign-in?returnTo=<encoded path+query>`.
- **Logout (`POST /api/auth/logout` & `DELETE /api/auth/session`):** Enforces same-origin CSRF (`validateSameOriginRequest`), revokes upstream session, and always clears local `HttpOnly` cookies.

---

## 2. Authentication Redirect Continuity Matrix (Phase G2-E)

| Scenario | Mechanism Verified | Verification Evidence |
|---|---|---|
| **Guest `/learner/library` -> RN subject -> Tutor Mode -> `/sign-in`** | `SubjectCard` navigates guest to subject catalog; clicking Tutor Mode redirects to `/sign-in?returnTo=%2Flearner%2Fsubscription%3FrequiredMode%3DTutor...%26returnTo%3D%252Fexam-session...` | **VERIFIED LIVE (READ-ONLY)** on `https://www.quiznurse.com/learner/library` (Medical-Surgical Nursing -> RN Medical-Surgical November 2026 -> Tutor Mode) |
| **Guest `/exam-session?examId=101&mode=Tutor` -> `/sign-in`** | `src/middleware.ts` preserves full path & query in `returnTo` | **VERIFIED LIVE (READ-ONLY)** (`https://www.quiznurse.com/sign-in?returnTo=%2Fexam-session%3FexamId%3D101%26mode%3DTutor`) + Unit Test (`phase-f-auth-redirect-continuity.test.mjs`) |
| **Google OAuth Initiation & Completion** | `redirectToSocialProvider()` saves `returnTo` in `authReturnContext` and sends sanitized `redirectPath` to `/api/auth/social/google`; `/auth/social/complete` resolves URL param -> stored context -> cart context -> `/learner` | **VERIFIED** in live initiation (`RedirectPath: "/learner/library"`) + Unit Tests (`6/6` continuity assertions, `23/23` OAuth redirect assertions) |
| **Email/Password Sign-In & Sign-Up** | `/sign-in` and `/sign-up` preserve `returnTo` across sign-in/sign-up links, `saveAuthReturnContext`, and post-auth `router.replace(safeReturnTo() || defaultDestination(role))` | **VERIFIED IN CODE & UNIT TESTS** (`phase-f-auth-redirect-continuity.test.mjs`) |
| **Email Verification Continuation** | Unverified users route to `/auth/validate?reason=verification&email=...&returnTo=...`; `ValidateClient.tsx` recovers `returnTo` from query or stored context | **VERIFIED IN CODE & UNIT TESTS** |
| **Account-Linking & OAuth Error Recovery** | `/auth/social/complete` redirects to `/sign-in?returnTo=...` on `access_denied`, `email_exists_password_account`, `expired`, etc., preserving the learner's selected exam/subject | **VERIFIED IN CODE & UNIT TESTS** (`phase-f-google-authentication.test.mjs`, `phase-f-auth-redirect-continuity.test.mjs`) |
| **Open-Redirect Defense & Loop Prevention** | `sanitizeInternalDestination()` (`src/lib/subscriptions/subscriptionCart.ts`) rejects external origins (`https://evil.example`), protocol-relative (`//evil.example`), backslash (`/\evil.example`), dangerous schemes (`javascript:`, `data:`), CRLF injections, and disallowed auth loop paths (`/sign-in`, `/sign-up`, `/auth/social/complete`) | **VERIFIED** (`google-oauth-redirect-production.test.mjs` 3.1–3.7 & `phase-f-auth-redirect-continuity.test.mjs` 3) |

---

## 3. Learner Application Integrity (Phase G2-F)

- **Homepage (`/`):** Hero, Quick Practice interactive widget, RN/LPN/Exit track cards, and CTAs verified live on `https://www.quiznurse.com`.
- **Public Learner Library (`/learner/library`):** Guest access preserved; RN, LPN, RN Exit, and LPN Exit pathways render accurately with subject exam counts; duplicate `"published published"` and singular `"1 exam"` defects fixed in repository.
- **Authentication & Subscription Gates:** Guests remain blocked from `/exam-session` and protected `/learner/*` routes; `tests/phase-f-subscription-readiness.test.mjs` (`5/5` PASS) confirms fail-closed entitlement enforcement and RN/LPN isolation.
- **Examination Experience:** Zero changes made to clinical scoring, Exam Mode, Tutor Mode, Review Mode, SATA validation, or rationale panels.

---

## 4. Pending Live Authenticated Verification
- End-to-end authenticated round-trips (real Google login, real email/password login, live session persistence across refresh, live logout, and post-auth Exam/Tutor Mode launch) remain **pending authorized live test-account execution** after deployment.
