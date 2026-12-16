# QUIZNURSE — PHASE O6: SOCIAL AUTHENTICATION CONSOLIDATION & NEXUS BFF MIGRATION REPORT

**Date:** 2026-12-16  
**Repository:** `C:\Users\gitau\Documents\Nurvia-Prep`  
**Branch:** `main`  
**Starting HEAD:** `b338971` (`fix(community): stabilize forum runtime and offline sync`)  
**Phase:** O6 (Authorized Scope: Broader Nexus BFF Audit + Sequential Assessment & Consolidation of Apple, Facebook, GitHub, LinkedIn, Microsoft)  
**Completion Outcome:** **O6 PARTIALLY COMPLETE — CONTRACTS OR TESTS BLOCKED** *(All 5 initiation routes consolidated, hardened, and verified via mocked/unit/build checks; live end-to-end provider round-trips and backend callback DTOs remain `NOT_EXECUTED` due to unavailable live provider credentials in the local environment.)*

---

## 1. Executive Summary

Phase O6 audited the entire legacy SkewBlanc/Qlex-replicated BFF layer (39 routes total: 28 under `src/app/api/nexus/**`, 3 under `src/app/api/system/*`, 3 under `src/app/api/users/controls/*`, and 5 under `src/app/api/auth/social/*`) and consolidated the five non-Google social authentication initiation routes (`apple`, `facebook`, `github`, `linkedin`, `microsoft`) onto QuizNurse's hardened server-side configuration, site-header, challenge, and destination-sanitization infrastructure (`src/lib/auth/social-oauth.ts`).

All existing working authentication paths—including **Google OAuth** (`/api/auth/social/google`), **Google OneTap** (`/api/auth/social/onetap`), email/password login, registration, logout, and `/auth/social/complete` session establishment—were preserved untouched and verified with regression tests.

---

## 2. Verified Starting Git State

- **Branch:** `main`
- **Starting HEAD:** `b3389719ddd6f3e5ecf201f3f553af8048fdea1a` (`b338971 fix(community): stabilize forum runtime and offline sync`)
- **Remote Divergence:** Ahead of `origin/main` by `5` commits (`0 5`); even with `upstream/main` (`0 0`)
- **Working Tree at Start:** Untracked `docs/audits/QuizNurse_Phase_05.md` (preserved untouched throughout Phase O6)
- **Baseline Phase O Regression Suite:** `33/33` passing (`phase-o1` through `phase-o4-1`)

---

## 3. O5 Findings Reviewed

Reviewed `docs/audits/QuizNurse_Phase_05.md` and `C:\Users\gitau\Downloads\routes.json` (`930` total routes across `70` controllers: `264` CastoLine API routes, `503` SkewLine admin/dashboard routes, `163` other routes). Confirmed:
- `CastoLineSystemUserAccount` exposes `GET /api/castoline/auth/social/{provider}` (`ActionInitiateSocialAuth`) and `GET /api/castoline/auth/social/{provider}/callback` (`ActionSocialAuthCallback`), plus `POST /api/castoline/auth/social/onetap` (`ActionSocialOneTap`).
- `routes.json` reports `hasAuthorization: false` on `894/930` routes (including `255/264` CastoLine routes) and provides zero request/response DTOs.
- All `28` `/api/nexus/**` routes and `11` other legacy routes (`system/*`, `users/controls/*`, `auth/social/{apple,facebook,github,linkedin,microsoft}`) were verified directly in `src/app/api/**`.

---

## 4. Nexus Audit Summary

See [QUIZNURSE_PHASE_O6_NEXUS_BFF_AUDIT.md](file:///C:/Users/gitau/Documents/Nurvia-Prep/QUIZNURSE_PHASE_O6_NEXUS_BFF_AUDIT.md) for the complete 14-field inventory of all `28` `/api/nexus/**` routes and `11` non-Nexus legacy routes (`39` total).

Key findings:
- **Zero `/api/nexus/**` routes were modified or deleted in O6** because active exam, curriculum, and subscription hooks/services (`src/lib/hooks/nexus/**`, `src/lib/services/nexus/**`) depend on `/api/nexus/strata/assessment/{exam,exam/upserts,result}`, `/api/nexus/dominion/subscription/package`, and `/api/nexus/strata/learning/{program,course,subject}`.
- Two Nexus content routes (`/api/nexus/strata/content/{cognition,document}`) target `/api/castoline/strata/{cognition,document}`, which do not exist in `routes.json`.

---

## 5. Five-Provider Assessment & Completion Matrix

| Provider | Contract Verified | Migration Status | Regression Tests | Final Decision |
|---|---|---|---|---|
| **Apple** | Initiation (`GET /api/castoline/auth/social/apple`) verified in `routes.json` & `socialService.ts`; backend callback handled by CastoLine -> `/auth/social/complete`; live provider round-trip `NOT_EXECUTED` | `MIGRATED_AND_VERIFIED` (initiation hardened via `social-oauth.ts`; callback preserved on CastoLine) | Mocked initiation + open-redirect + error-cookie `PASS`; live OAuth `NOT_EXECUTED` | Consolidated & preserved |
| **Facebook** | Initiation (`GET /api/castoline/auth/social/facebook`) verified; backend callback handled by CastoLine -> `/auth/social/complete`; live provider round-trip `NOT_EXECUTED` | `MIGRATED_AND_VERIFIED` (initiation hardened; fixed `FaFacebookF` cookie typo to `Facebook`) | Mocked initiation + open-redirect + error-cookie `PASS`; live OAuth `NOT_EXECUTED` | Consolidated & preserved |
| **GitHub** | Initiation (`GET /api/castoline/auth/social/github`) verified; backend callback handled by CastoLine -> `/auth/social/complete`; live provider round-trip `NOT_EXECUTED` | `MIGRATED_AND_VERIFIED` (initiation hardened via `social-oauth.ts`) | Mocked initiation + open-redirect + error-cookie `PASS`; live OAuth `NOT_EXECUTED` | Consolidated & preserved |
| **LinkedIn** | Initiation (`GET /api/castoline/auth/social/linkedin`) verified; backend callback handled by CastoLine -> `/auth/social/complete`; live provider round-trip `NOT_EXECUTED` | `MIGRATED_AND_VERIFIED` (initiation hardened via `social-oauth.ts`) | Mocked initiation + open-redirect + error-cookie `PASS`; live OAuth `NOT_EXECUTED` | Consolidated & preserved |
| **Microsoft** | Initiation (`GET /api/castoline/auth/social/microsoft`) verified; backend callback handled by CastoLine -> `/auth/social/complete`; live provider round-trip `NOT_EXECUTED` | `MIGRATED_AND_VERIFIED` (initiation hardened via `social-oauth.ts`) | Mocked initiation + open-redirect + error-cookie `PASS`; live OAuth `NOT_EXECUTED` | Consolidated & preserved |

---

## 6. Individual Provider Findings

### 6.1 Apple (`/api/auth/social/apple`)
- **Assessment:** Legacy route used `getBackendBaseUrl()` + `getSiteHeaders()` + raw `searchParams.toString()` forwarding without `Location` validation or `no-store` headers.
- **Contract Evidence:** `GET /api/castoline/auth/social/apple` (`ActionInitiateSocialAuth`) returns `302 Location` to `https://appleid.apple.com/...` (or `/auth/social/complete?error=...`).
- **Changes:** Replaced legacy plumbing in `src/app/api/auth/social/apple/route.ts` with `handleSocialAuthInitiation(req, "apple")`.
- **Tests:** `phase-o6-social-auth-consolidation.test.mjs` (`PASS` on mocked initiation, `appleid.apple.com` allowlist, open-redirect rejection, and `socialError` cookie).
- **Outcome:** `MIGRATED_AND_VERIFIED` (live Apple round-trip `NOT_EXECUTED`).

### 6.2 Facebook (`/api/auth/social/facebook`)
- **Assessment:** Same legacy plumbing as Apple, plus `socialError` cookie contained `"Failed Sign In with FaFacebookF - Kindly Continue with Email."`.
- **Contract Evidence:** `GET /api/castoline/auth/social/facebook` (`ActionInitiateSocialAuth`) returns `302 Location` to `https://{www.,m.,}facebook.com/...`.
- **Changes:** Replaced legacy plumbing in `src/app/api/auth/social/facebook/route.ts` with `handleSocialAuthInitiation(req, "facebook")`; normalized `socialError` label to `Facebook`.
- **Tests:** `phase-o6-social-auth-consolidation.test.mjs` (`PASS`).
- **Outcome:** `MIGRATED_AND_VERIFIED` (live Facebook round-trip `NOT_EXECUTED`).

### 6.3 GitHub (`/api/auth/social/github`)
- **Assessment:** Same legacy plumbing as Apple.
- **Contract Evidence:** `GET /api/castoline/auth/social/github` (`ActionInitiateSocialAuth`) returns `302 Location` to `https://github.com/...`.
- **Changes:** Replaced legacy plumbing in `src/app/api/auth/social/github/route.ts` with `handleSocialAuthInitiation(req, "github")`.
- **Tests:** `phase-o6-social-auth-consolidation.test.mjs` (`PASS`).
- **Outcome:** `MIGRATED_AND_VERIFIED` (live GitHub round-trip `NOT_EXECUTED`).

### 6.4 LinkedIn (`/api/auth/social/linkedin`)
- **Assessment:** Same legacy plumbing as Apple.
- **Contract Evidence:** `GET /api/castoline/auth/social/linkedin` (`ActionInitiateSocialAuth`) returns `302 Location` to `https://{www.,}linkedin.com/...`.
- **Changes:** Replaced legacy plumbing in `src/app/api/auth/social/linkedin/route.ts` with `handleSocialAuthInitiation(req, "linkedin")`.
- **Tests:** `phase-o6-social-auth-consolidation.test.mjs` (`PASS`).
- **Outcome:** `MIGRATED_AND_VERIFIED` (live LinkedIn round-trip `NOT_EXECUTED`).

### 6.5 Microsoft (`/api/auth/social/microsoft`)
- **Assessment:** Same legacy plumbing as Apple.
- **Contract Evidence:** `GET /api/castoline/auth/social/microsoft` (`ActionInitiateSocialAuth`) returns `302 Location` to `https://login.microsoftonline.com/...` or `https://login.live.com/...`.
- **Changes:** Replaced legacy plumbing in `src/app/api/auth/social/microsoft/route.ts` with `handleSocialAuthInitiation(req, "microsoft")`.
- **Tests:** `phase-o6-social-auth-consolidation.test.mjs` (`PASS`).
- **Outcome:** `MIGRATED_AND_VERIFIED` (live Microsoft round-trip `NOT_EXECUTED`).

---

## 7. Exact Routes Migrated

- `src/app/api/auth/social/apple/route.ts` -> `handleSocialAuthInitiation(req, "apple")`
- `src/app/api/auth/social/facebook/route.ts` -> `handleSocialAuthInitiation(req, "facebook")`
- `src/app/api/auth/social/github/route.ts` -> `handleSocialAuthInitiation(req, "github")`
- `src/app/api/auth/social/linkedin/route.ts` -> `handleSocialAuthInitiation(req, "linkedin")`
- `src/app/api/auth/social/microsoft/route.ts` -> `handleSocialAuthInitiation(req, "microsoft")`

*(Note: `lexmaCastoRequest()` intentionally treats `3xx` responses as `404 NOT_FOUND`, so like `google/route.ts`, `social-oauth.ts` reuses `resolveBackendBaseUrl`, `resolveApplicationIdentity`, `resolveCanonicalOrigin`, `extractSiteMetadataFromRequestHeaders`, `buildSiteHeaders`, `getTemporaryChallenge`, and `sanitizeInternalDestination` with `fetch(..., { redirect: "manual" })`.)*

---

## 8. Contracts Verified & Evidence

- `GET /api/castoline/auth/social/{provider}` (`routes.json`: `CastoLineSystemUserAccount.ActionInitiateSocialAuth`) — verified from `routes.json`, `google/route.ts`, `socialService.ts`, and all 5 existing route handlers.
- `POST /api/auth/session` + `GET /api/castoline/system/user/list/current` — verified in `src/app/api/auth/session/route.ts` and `src/app/(web)/auth/social/complete/page.tsx`.

---

## 9. Contracts Still Unverified

- Live CastoLine OAuth provider configuration & callback behavior (`GET /api/castoline/auth/social/{provider}/callback`) for Apple, Facebook, GitHub, LinkedIn, and Microsoft (no live provider credentials in local environment).
- Request/response DTOs for all `CONTRACT_UNVERIFIED` `/api/nexus/**` routes (deferred per O6 scope).

---

## 10. Security Changes & Preserved Controls

- **Fail-closed configuration**: Replaced `getBackendBaseUrl()` + `getSiteHeaders()` with `resolveBackendBaseUrl()`, `resolveApplicationIdentity()`, and `resolveCanonicalOrigin()`.
- **Open-redirect protection**: Added `isAllowedSocialProviderRedirectUrl()` requiring HTTPS on each provider's official OAuth host (or `${canonicalOrigin}/auth/social/complete`), blocking `prepford.com`, `localhost` (in production), and embedded credentials.
- **Parameter & header hardening**: Enforced `role=Learner`, `dashboardName=web`, server-side `getTemporaryChallenge()`, `sanitizeInternalDestination(redirectPath)`, sanitized `fingerprint`/`ipAddress`, `15_000ms` timeout, `NO_STORE_HEADERS`, and `SameSite=Lax` + `Secure` (prod) on `socialError` cookie.
- **Preserved**: Zero browser-to-CastoLine direct calls; zero secrets or challenges exposed to browser; Google OAuth & OneTap untouched.

---

## 11. Backward-Compatibility Measures

- All five route URLs (`/api/auth/social/{apple,facebook,github,linkedin,microsoft}`) remain unchanged.
- `src/lib/services/auth/socialService.ts` (`SOCIAL_ROUTE_MAP`) and all login/register UI callers continue working without modification.
- `/auth/social/complete` and `POST /api/auth/session` continue handling session establishment identically.

---

## 12. Test Results

| Suite | Result | Scope / Notes |
|---|---|---|
| `tests/phase-o6-social-auth-consolidation.test.mjs` | **PASS (12/12)** | Simulated/mocked handler & allowlist tests for Apple, Facebook, GitHub, LinkedIn, Microsoft |
| `tests/domain-routing-and-google-oauth-integrity.test.mjs` | **PASS (8/8)** | Google OAuth & domain routing regression |
| `tests/google-oauth-redirect-production.test.mjs` | **PASS (23/23)** | Google OAuth production canonical origin & redirect regression |
| `tests/auth-route-remediation.test.mjs` | **PASS (7/7)** | Auth route & response parser unit tests |
| `tests/auth-handlers-integration.test.mjs` | **PASS (15/15)** | Login, PIN, register, logout, `/api/auth/me`, CSRF, error redaction |
| `tests/phase-o1` – `phase-o4-1` (5 files) | **PASS (33/33)** | Phase O community/forum/allowance baseline & regression |
| Live OAuth provider round-trips (Apple/FB/GitHub/LinkedIn/MS) | **NOT_EXECUTED** | Live provider credentials & production OAuth callbacks unavailable locally |

---

## 13. Google OAuth & OneTap Regression Results

- `src/app/api/auth/social/google/route.ts`, `src/lib/auth/google-oauth.ts`, and `src/app/api/auth/social/onetap/route.ts` were **not modified**.
- `domain-routing-and-google-oauth-integrity.test.mjs` (`8/8`) and `google-oauth-redirect-production.test.mjs` (`23/23`) both passed after all Phase O6 edits.

---

## 14. TypeScript, Lint, and Build Results

- `npx tsc --noEmit`: **PASS** (exit code `0`, `0` errors)
- `npm run lint`: **PASS** (exit code `0`, `0` errors; pre-existing warnings only in unrelated files)
- `npm run build`: **PASS** (exit code `0`, compiled and built production bundle)

---

## 15. Files Changed

- **Created:** `src/lib/auth/social-oauth.ts`
- **Modified:** `src/app/api/auth/social/apple/route.ts`
- **Modified:** `src/app/api/auth/social/facebook/route.ts`
- **Modified:** `src/app/api/auth/social/github/route.ts`
- **Modified:** `src/app/api/auth/social/linkedin/route.ts`
- **Modified:** `src/app/api/auth/social/microsoft/route.ts`
- **Created:** `tests/phase-o6-social-auth-consolidation.test.mjs`
- **Created:** `QUIZNURSE_PHASE_O6_NEXUS_BFF_AUDIT.md`
- **Created:** `QUIZNURSE_PHASE_O6_SOCIAL_AUTH_MIGRATION_REPORT.md`

---

## 16. Commit Hashes

*(Recorded in final response after staged commit verification; zero pushes or deployments performed.)*

---

## 17. Known Limitations, Risks & Deferred Work

- Live OAuth callbacks for the 5 providers are hosted on CastoLine (`/api/castoline/auth/social/{provider}/callback`) and could not be exercised live without provider credentials.
- If CastoLine uses a non-standard OAuth authorization subdomain for any of the 5 providers in production, `SOCIAL_PROVIDER_SPECS` in `src/lib/auth/social-oauth.ts` will fail closed and redirect to `/sign-in` with `socialError` (preventing open redirects, but requiring that subdomain to be allowlisted after live verification).

---

## 18. Nexus Future-Consolidation Register

| Route | Purpose | Existing Consumers | Dependencies | Contract Status | Risk | Proposed Phase | Reason Not Migrated in O6 |
|---|---|---|---|---|---|---|---|
| `/api/nexus/strata/assessment/exam` | Exam listing & CRUD | `examService.ts`, `strataService.ts`, `api-client.ts` | `api.ts`, `siteHeaders.ts`, `qlexSessionBridge.ts` | Verified for `list/{absolute,current,live}` | High (Exam/Tutor/Review) | O8 | Out of O6 scope; active exam dependency |
| `/api/nexus/strata/assessment/exam/upserts` | Live exam answer/lifecycle upserts | `examService.ts`, `useLiveExamActionContext.tsx` | `api.ts`, `siteHeaders.ts`, `qlexSessionBridge.ts` | Verified (`EXAM_UPSERT_BASE`) | Critical (scoring) | O8 | Out of O6 scope; critical live exam path |
| `/api/nexus/strata/assessment/result` | Exam results listing | `assessmentService.ts` (`ati-teas` dashboard) | `api.ts`, `siteHeaders.ts`, `qlexSessionBridge.ts` | Verified for standard results | Medium | O8 | Out of O6 scope |
| `/api/nexus/dominion/subscription/package` | Subscription packages & checkout | `dominionService.ts`, exam pages, `DashboardsAccessGate` | `api-config.mjs`, `session.ts`, `siteHeaders.ts` | Partially verified (`discrete`) | High (billing) | Future Billing Phase | Out of O6 scope; already has CSRF & pathway guards |
| `/api/nexus/strata/learning/{program,course,subject}` | Curriculum hierarchy reads | `strataService.ts`, navbar, dashboards, `create/page.tsx` | `api.ts`, `siteHeaders.ts` | Verified for `list/absolute` | Medium (RN/LPN) | O11 | Out of O6 scope |
| `/api/nexus/strata/content/{cognition,document}` | Legacy content proxy | `strataService.ts` (no UI callers) | `api.ts`, `siteHeaders.ts` | `CONTRACT_UNVERIFIED` (missing in `routes.json`) | Low | Cleanup Phase | Targets non-existent backend routes |

---

## 19. Recommended Next Steps

1. Verify live CastoLine OAuth initiation + callback round-trips for Apple, Facebook, GitHub, LinkedIn, and Microsoft in staging/production with real provider credentials.
2. Proceed only upon explicit authorization to Phase O7 (Search history clear) or Phase O8 (DIY/custom exam execution & Nexus exam consolidation).
