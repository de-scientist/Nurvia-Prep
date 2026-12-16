# QUIZNURSE — PHASE O6: BROADER NEXUS BFF AUDIT

**Audit Date:** 2026-12-16  
**Repository:** `C:\Users\gitau\Documents\Nurvia-Prep`  
**Branch / HEAD:** `main` @ `b338971` (`fix(community): stabilize forum runtime and offline sync`)  
**Phase:** O6 (Workstream A — Read-Only Audit prior to social auth consolidation)  
**Scope:** Complete inventory, caller/dependency mapping, security review, and classification of all `src/app/api/nexus/**` routes and legacy replicated BFF routes.

---

## 1. Executive Summary & Total Legacy Routes Discovered

QuizNurse currently operates two parallel BFF architectures:

1. **Hardened CastoLine BFF Layer (`src/lib/lexmacasto/*`)**: Centralized `lexmaCastoRequest`, `validateSameOriginRequest`, `getServerCastoSession`, `setServerCastoSession`, `buildSiteHeaders`, `contracts.ts`, and `proxy-allowlist.ts`, powering `/api/auth/login`, `/api/auth/register`, `/api/auth/logout`, `/api/auth/session`, `/api/auth/social/google`, `/api/auth/social/onetap`, `/api/strata/[resource]`, `/api/subscriptions/[resource]`, `/api/attempts/*`, `/api/community/*`, `/api/seek`, and `/api/system/debug/routes`.
2. **Legacy SkewBlanc / Qlex-Replicated BFF Layer (39 routes total)**:
   - **28 routes under `src/app/api/nexus/**`** (`dominion/subscription/*`, `strata/assessment/*`, `strata/content/*`, `strata/institution/*`, `strata/learning/*`, `strata/main/*`).
   - **3 routes under `src/app/api/system/{license,privilege,role}`**.
   - **3 routes under `src/app/api/users/controls/{registration/control,registration/option,session}`**.
   - **5 non-Google social authentication routes under `src/app/api/auth/social/{apple,facebook,github,linkedin,microsoft}`**.

All 39 legacy routes bypass `lexmaCastoRequest` and `contracts.ts`, instead calling `getBackendBaseUrl()` + `getSiteHeaders()` + raw `fetch()`. Many also lack `validateSameOriginRequest` CSRF protection, log raw payloads/responses, or forward client-supplied `x-casto-line`/`x-casto-badge` headers.

---

## 2. Complete Nexus BFF Route Inventory & Classifications (`src/app/api/nexus/**` — 28 Routes)

### Legend: Classifications
- `ACTIVE_REQUIRED` — currently used by active frontend/assessment/subscription flows and required to remain operational.
- `ACTIVE_CANDIDATE_FOR_CONSOLIDATION` — active and eligible for future migration to `lexmaCastoRequest` / `/api/strata/[resource]` / `/api/subscriptions/[resource]`.
- `REDUNDANT_VERIFIED` — proven redundant with a hardened equivalent and verified callers.
- `UNUSED_UNVERIFIED` — no direct non-nexus caller found, but complete proof of obsolescence is unavailable.
- `CONTRACT_UNVERIFIED` — upstream request or response contract is not sufficiently known (or does not exist in `routes.json`).
- `ADMIN_OR_INTERNAL` — institutional/admin CRUD outside learner-facing social auth migration.
- `OUT_OF_SCOPE` — not authorized for Phase O6 migration.

### 2.1 Dominion / Subscription Routes (2 Routes)

| Route | Method(s) | Purpose | Provider / Domain | Callers | Backend Target | Client | Authentication | Security | Request Contract | Response Contract | Dependencies | Status | Recommendation |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `/api/nexus/dominion/subscription/item` | `GET, POST, PUT, DELETE` | Proxy subscription item CRUD & listing | Subscription / Billing | `src/lib/services/nexus/dominion/dominionService.ts` -> `src/lib/hooks/nexus/subscription/items/*` (`SubscriptionItem.tsx`) | `/api/castoline/nexus/subscription/items/{fetchtype,store,update,delete}` | Raw `fetch` + `getBackendBaseUrl()` | `getNurviaCastoSessionHeaders()` + forwarded `x-casto-*` | Uses `validateSameOriginRequest` | Unverified for mutations | Unverified for items DTOs | `siteHeaders.ts`, `qlexSessionBridge.ts`, `session.ts` | `OUT_OF_SCOPE` (`CONTRACT_UNVERIFIED` for writes) | Defer to future subscription/admin phase; do not touch in O6 |
| `/api/nexus/dominion/subscription/package` | `GET, POST, PUT, DELETE` | Proxy subscription package listing & checkout initiation | Subscription / Billing | `dominionService.ts` -> `useDiscreteDominionSubscriptionPackages` (used across exam pages, dashboards, `DashboardsAccessGate`, `useExamAccessGuard`, tests) | `/api/castoline/nexus/subscription/packages/*` | Raw `fetch` + `resolveSafeBackendOrigin()` | `getNurviaCastoSessionHeaders()` | Uses `validateSameOriginRequest`, `sanitizeCheckoutPayload`, RN/LPN pathway guard, `returnUrl` allowlist | Partially verified (`packages/list/discrete`) | Partially verified (`packages/list/discrete`) | `api-config.mjs`, `siteHeaders.ts`, `qlexSessionBridge.ts`, `session.ts` | `ACTIVE_REQUIRED` / `OUT_OF_SCOPE` | Preserve untouched in O6; future candidate to align with `lexmaCastoRequest` |

### 2.2 Strata Assessment Routes (7 Routes)

| Route | Method(s) | Purpose | Provider / Domain | Callers | Backend Target | Client | Authentication | Security | Request Contract | Response Contract | Dependencies | Status | Recommendation |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `/api/nexus/strata/assessment/assessment` | `GET, POST, PUT, DELETE` | Assessment taxonomy CRUD & listing | Assessment | `strataService.ts` -> `hooks/nexus/strata/assessment/assessments/*` | `/api/castoline/strata/assessment/assessments/*` | Raw `fetch` + `getBackendBaseUrl()` | Forwards client `x-casto-*` only (no `getNurviaCastoSessionHeaders()`) | No `validateSameOriginRequest` | `list/absolute` via `/api/strata/[resource]`; writes unverified | Unverified for writes | `api.ts`, `siteHeaders.ts` | `ADMIN_OR_INTERNAL` / `OUT_OF_SCOPE` | Defer; `/api/strata/assessments` already handles hardened GETs |
| `/api/nexus/strata/assessment/exam` | `GET, POST, PUT, DELETE` | Exam listing (`live`, `nominal`, `diy`, etc.) & CRUD | Assessment / Exam Engine | `examService.ts`, `strataService.ts`, `src/lib/api-client.ts:3268` (`?fetchtype=diy`), `useLiveStrataExamsHook`, `useNominalStrataExams` | `/api/castoline/strata/assessment/exams/*` | Raw `fetch` + `getBackendBaseUrl()` | `getNurviaCastoSessionHeaders()` + client `x-casto-*` | No `validateSameOriginRequest`; logs request/response bodies | Verified for `list/{absolute,current,live}` | Verified for `list/{absolute,current,live}` | `api.ts`, `siteHeaders.ts`, `qlexSessionBridge.ts` | `ACTIVE_REQUIRED` / `OUT_OF_SCOPE` | Preserve in O6; future consolidation candidate (O8) |
| `/api/nexus/strata/assessment/exam/diy` | `POST` | Store DIY learning exam | Assessment / DIY | `strataService.ts` (`DiyStore`) | `/api/castoline/strata/assessment/exams/diy/learning/store` | Raw `fetch` + `getBackendBaseUrl()` | `getNurviaCastoSessionHeaders()` + client `x-casto-*` | No `validateSameOriginRequest` | Verified (`LEXMACASTO_EXTRA_ENDPOINTS.DIY_EXAM_STORE`) | Verified | `api.ts`, `siteHeaders.ts`, `qlexSessionBridge.ts` | `OUT_OF_SCOPE` (superseded by `/api/exams/diy`) | Defer; verify no active callers before future removal |
| `/api/nexus/strata/assessment/exam/upserts` | `POST` | Upsert live exam answers, actions, question actions, lifecycle, preferences | Assessment / Exam Engine | `examService.ts` -> `useLiveExamActionsHook`, `useLiveExamActionContext.tsx`, `strata-answer-adapter.ts` | `/api/castoline/strata/assessment/exams/upsert/*` | Raw `fetch` + `getBackendBaseUrl()` | `getNurviaCastoSessionHeaders()` + client `x-casto-*` | No `validateSameOriginRequest` | Verified (`LEXMACASTO_EXTRA_ENDPOINTS.EXAM_UPSERT_BASE`) | Verified | `api.ts`, `siteHeaders.ts`, `qlexSessionBridge.ts` | `ACTIVE_REQUIRED` / `OUT_OF_SCOPE` | Preserve untouched in O6; critical to live exam submission |
| `/api/nexus/strata/assessment/question` | `GET, POST, PUT, DELETE` | Question listing & CRUD | Assessment | `strataService.ts` -> `hooks/nexus/strata/assessment/questions/*` | `/api/castoline/strata/assessment/questions/*` | Raw `fetch` + `getBackendBaseUrl()` | `getNurviaCastoSessionHeaders()` + client `x-casto-*` | No `validateSameOriginRequest` | `list/absolute` via `/api/strata/questions` | Unverified for writes | `api.ts`, `siteHeaders.ts`, `qlexSessionBridge.ts` | `ADMIN_OR_INTERNAL` / `OUT_OF_SCOPE` | Defer to future admin/strata cleanup |
| `/api/nexus/strata/assessment/result` | `GET, DELETE` | Exam results listing & deletion | Assessment / Results | `assessmentService.ts` -> `useRelativeStrataAssessmentResults` (`dashboards/ati-teas/page.tsx`) | `/api/castoline/strata/assessment/exams/results/*` | Raw `fetch` + `getBackendBaseUrl()` | `getNurviaCastoSessionHeaders()` + client `x-casto-*` | No `validateSameOriginRequest` | Verified for `results/list/{relative,distinct}` | Verified for standard results | `api.ts`, `siteHeaders.ts`, `qlexSessionBridge.ts` | `ACTIVE_REQUIRED` / `OUT_OF_SCOPE` | Preserve in O6; future O8 candidate |
| `/api/nexus/strata/assessment/section` | `GET, POST, PUT, DELETE` | Assessment section listing & CRUD | Assessment | `strataService.ts` -> `hooks/nexus/strata/assessment/sections/*` | `/api/castoline/strata/assessment/sections/*` | Raw `fetch` + `getBackendBaseUrl()` | Client `x-casto-*` only | No `validateSameOriginRequest` | `list/absolute` via `/api/strata/sections` | Unverified for writes | `api.ts`, `siteHeaders.ts` | `ADMIN_OR_INTERNAL` / `OUT_OF_SCOPE` | Defer to future admin/strata cleanup |

### 2.3 Strata Content Routes (2 Routes)

| Route | Method(s) | Purpose | Provider / Domain | Callers | Backend Target | Client | Authentication | Security | Request Contract | Response Contract | Dependencies | Status | Recommendation |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `/api/nexus/strata/content/cognition` | `GET, POST, PUT, DELETE` | Legacy multipart/JSON proxy for `cognition` | Content | `strataService.ts` (no non-nexus callers found) | `/api/castoline/strata/cognition/*` (**NOT in `routes.json`**) | Raw `fetch` + `getBackendBaseUrl()` | Client `x-casto-*` only | No `validateSameOriginRequest` | `CONTRACT_UNVERIFIED` (target missing in `routes.json`) | `CONTRACT_UNVERIFIED` | `api.ts`, `siteHeaders.ts` | `CONTRACT_UNVERIFIED` / `UNUSED_UNVERIFIED` | Do not migrate; investigate/deprecate in a future cleanup phase |
| `/api/nexus/strata/content/document` | `GET, POST, PUT, DELETE` | Legacy multipart/JSON proxy for `document` | Content | `strataService.ts` (no non-nexus callers found) | `/api/castoline/strata/document/*` (**NOT in `routes.json`**) | Raw `fetch` + `getBackendBaseUrl()` | Client `x-casto-*` only | No `validateSameOriginRequest` | `CONTRACT_UNVERIFIED` (target missing in `routes.json`) | `CONTRACT_UNVERIFIED` | `api.ts`, `siteHeaders.ts` | `CONTRACT_UNVERIFIED` / `UNUSED_UNVERIFIED` | Do not migrate; investigate/deprecate in a future cleanup phase |

### 2.4 Strata Institution Routes (6 Routes)

| Route | Method(s) | Purpose | Provider / Domain | Callers | Backend Target | Client | Authentication | Security | Request Contract | Response Contract | Dependencies | Status | Recommendation |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `/api/nexus/strata/institution/cohort` | `GET, POST, PUT, DELETE` | Institution cohort CRUD | Institution | `strataService.ts` | `/api/castoline/strata/institution/cohorts/*` | Raw `fetch` + `getBackendBaseUrl()` | Client `x-casto-*` only | No `validateSameOriginRequest` | Unverified for writes | Unverified | `api.ts`, `siteHeaders.ts` | `ADMIN_OR_INTERNAL` / `OUT_OF_SCOPE` | Defer |
| `/api/nexus/strata/institution/department` | `GET, POST, PUT, DELETE` | Institution department CRUD | Institution | `strataService.ts` | `/api/castoline/strata/institution/departments/*` | Raw `fetch` + `getBackendBaseUrl()` | Client `x-casto-*` only | No `validateSameOriginRequest` | Unverified for writes | Unverified | `api.ts`, `siteHeaders.ts` | `ADMIN_OR_INTERNAL` / `OUT_OF_SCOPE` | Defer |
| `/api/nexus/strata/institution/division` | `GET, POST, PUT, DELETE` | Institution division CRUD | Institution | `strataService.ts` | `/api/castoline/strata/institution/divisions/*` | Raw `fetch` + `getBackendBaseUrl()` | Client `x-casto-*` only | No `validateSameOriginRequest` | Unverified for writes | Unverified | `api.ts`, `siteHeaders.ts` | `ADMIN_OR_INTERNAL` / `OUT_OF_SCOPE` | Defer |
| `/api/nexus/strata/institution/institution` | `GET, POST, PUT, DELETE` | Institution CRUD | Institution | `strataService.ts` | `/api/castoline/strata/institution/institutions/*` | Raw `fetch` + `getBackendBaseUrl()` | Client `x-casto-*` only | No `validateSameOriginRequest` | Unverified for writes | Unverified | `api.ts`, `siteHeaders.ts` | `ADMIN_OR_INTERNAL` / `OUT_OF_SCOPE` | Defer |
| `/api/nexus/strata/institution/school` | `GET, POST, PUT, DELETE` | School CRUD | Institution | `strataService.ts` | `/api/castoline/strata/institution/schools/*` | Raw `fetch` + `getBackendBaseUrl()` | Client `x-casto-*` only | No `validateSameOriginRequest` | Unverified for writes | Unverified | `api.ts`, `siteHeaders.ts` | `ADMIN_OR_INTERNAL` / `OUT_OF_SCOPE` | Defer |
| `/api/nexus/strata/institution/strataclass` | `GET, POST, PUT, DELETE` | Class CRUD (`STRATA_NAME = "classes"` internally) | Institution | `strataService.ts` | `/api/castoline/strata/institution/classes/*` | Raw `fetch` + `getBackendBaseUrl()` | Client `x-casto-*` only | No `validateSameOriginRequest` | Unverified for writes | Unverified | `api.ts`, `siteHeaders.ts` | `ADMIN_OR_INTERNAL` / `OUT_OF_SCOPE` | Defer |

### 2.5 Strata Learning Routes (8 Routes)

| Route | Method(s) | Purpose | Provider / Domain | Callers | Backend Target | Client | Authentication | Security | Request Contract | Response Contract | Dependencies | Status | Recommendation |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `/api/nexus/strata/learning/program` | `GET, POST, PUT, DELETE` | Program listing & CRUD | Curriculum | `strataService.ts` -> `useRelativeStrataPrograms` (widely used in navbar, exam pages, dashboards, access gates) | `/api/castoline/strata/learning/programs/*` | Raw `fetch` + `getBackendBaseUrl()` | `getNurviaCastoSessionHeaders()` + client `x-casto-*` | No `validateSameOriginRequest` | `list/absolute` verified in `/api/strata/programs` | Verified for reads | `api.ts`, `siteHeaders.ts`, `qlexSessionBridge.ts` | `ACTIVE_REQUIRED` / `OUT_OF_SCOPE` | Preserve in O6; future consolidation to `/api/strata/programs` |
| `/api/nexus/strata/learning/course` | `GET, POST, PUT, DELETE` | Course listing & CRUD | Curriculum | `strataService.ts` -> `useDistinctStrataCourses` (`create/page.tsx`, `dashboards/ati-teas/page.tsx`) | `/api/castoline/strata/learning/courses/*` | Raw `fetch` + `getBackendBaseUrl()` | Client `x-casto-*` only | No `validateSameOriginRequest` | `list/absolute` verified | Verified for reads | `api.ts`, `siteHeaders.ts` | `ACTIVE_REQUIRED` / `OUT_OF_SCOPE` | Preserve in O6; future consolidation (O11) |
| `/api/nexus/strata/learning/subject` | `GET, POST, PUT, DELETE` | Subject listing & CRUD | Curriculum | `strataService.ts` -> `useDistinctStrataSubjects` (`create/page.tsx`) | `/api/castoline/strata/learning/subjects/*` | Raw `fetch` + `getBackendBaseUrl()` | Client `x-casto-*` only | No `validateSameOriginRequest` | `list/absolute` verified | Verified for reads | `api.ts`, `siteHeaders.ts` | `ACTIVE_REQUIRED` / `OUT_OF_SCOPE` | Preserve in O6; future consolidation (O11) |
| `/api/nexus/strata/learning/unit` | `GET, POST, PUT, DELETE` | Unit listing & CRUD | Curriculum | `strataService.ts` | `/api/castoline/strata/learning/units/*` | Raw `fetch` + `getBackendBaseUrl()` | Client `x-casto-*` only | No `validateSameOriginRequest` | `list/absolute` via `/api/strata/units` | Unverified for writes | `api.ts`, `siteHeaders.ts` | `OUT_OF_SCOPE` | Defer to O11 |
| `/api/nexus/strata/learning/lesson` | `GET, POST, PUT, DELETE` | Lesson listing & CRUD | Curriculum | `strataService.ts` | `/api/castoline/strata/learning/lessons/*` | Raw `fetch` + `getBackendBaseUrl()` | Client `x-casto-*` only | No `validateSameOriginRequest` | `list/absolute` via `/api/strata/lessons` | Unverified for writes | `api.ts`, `siteHeaders.ts` | `OUT_OF_SCOPE` | Defer to O11 |
| `/api/nexus/strata/learning/topic` | `GET, POST, PUT, DELETE` | Topic listing & CRUD | Curriculum | `strataService.ts` | `/api/castoline/strata/learning/topics/*` | Raw `fetch` + `getBackendBaseUrl()` | Client `x-casto-*` only | No `validateSameOriginRequest` | `list/absolute` via `/api/strata/topics` | Unverified for writes | `api.ts`, `siteHeaders.ts` | `OUT_OF_SCOPE` | Defer to O11 |
| `/api/nexus/strata/learning/concept` | `GET, POST, PUT, DELETE` | Concept listing & CRUD | Curriculum | `strataService.ts` | `/api/castoline/strata/learning/concepts/*` | Raw `fetch` + `getBackendBaseUrl()` | Client `x-casto-*` only | No `validateSameOriginRequest` | `list/absolute` via `/api/strata/concepts` | Unverified for writes | `api.ts`, `siteHeaders.ts` | `OUT_OF_SCOPE` | Defer to O11 |
| `/api/nexus/strata/learning/fact` | `GET, POST, PUT, DELETE` | Fact listing & CRUD | Curriculum | `strataService.ts` | `/api/castoline/strata/learning/facts/*` | Raw `fetch` + `getBackendBaseUrl()` | Client `x-casto-*` only | No `validateSameOriginRequest` | `list/absolute` via `/api/strata/facts` | Unverified for writes | `api.ts`, `siteHeaders.ts` | `OUT_OF_SCOPE` | Defer to O11 |

### 2.6 Strata Main Taxonomy Routes (3 Routes)

| Route | Method(s) | Purpose | Provider / Domain | Callers | Backend Target | Client | Authentication | Security | Request Contract | Response Contract | Dependencies | Status | Recommendation |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `/api/nexus/strata/main/domain` | `GET, POST, PUT, DELETE` | Domain taxonomy CRUD | Taxonomy | `strataService.ts` | `/api/castoline/strata/main/domains/*` | Raw `fetch` + `getBackendBaseUrl()` | Client `x-casto-*` only | No `validateSameOriginRequest` | `list/absolute` via `/api/strata/domains` | Unverified for writes | `api.ts`, `siteHeaders.ts` | `ADMIN_OR_INTERNAL` / `OUT_OF_SCOPE` | Defer |
| `/api/nexus/strata/main/category` | `GET, POST, PUT, DELETE` | Category taxonomy CRUD | Taxonomy | `strataService.ts` | `/api/castoline/strata/main/categories/*` | Raw `fetch` + `getBackendBaseUrl()` | Client `x-casto-*` only | No `validateSameOriginRequest` | `list/absolute` via `/api/strata/categories` | Unverified for writes | `api.ts`, `siteHeaders.ts` | `ADMIN_OR_INTERNAL` / `OUT_OF_SCOPE` | Defer |
| `/api/nexus/strata/main/subcategory` | `GET, POST, PUT, DELETE` | SubCategory taxonomy CRUD | Taxonomy | `strataService.ts` | `/api/castoline/strata/main/subcategories/*` | Raw `fetch` + `getBackendBaseUrl()` | Client `x-casto-*` only | No `validateSameOriginRequest` | `list/absolute` via `/api/strata/subcategories` | Unverified for writes | `api.ts`, `siteHeaders.ts` | `ADMIN_OR_INTERNAL` / `OUT_OF_SCOPE` | Defer |

---

## 3. Non-Nexus Legacy BFF Routes (11 Routes)

### 3.1 System & User Controls Legacy Routes (6 Routes — `OUT_OF_SCOPE` for O6)
- `/api/system/license`, `/api/system/privilege`, `/api/system/role` (`GET, POST, PUT, DELETE`)
- `/api/users/controls/registration/control`, `/api/users/controls/registration/option`, `/api/users/controls/session` (`GET, POST, PUT, DELETE`)
All 6 use `getBackendBaseUrl()` + `getSiteHeaders()` + raw `fetch()`. Out of scope for Phase O6.

### 3.2 Legacy Non-Google Social Auth Initiation Routes (5 Routes — Phase O6 Workstream B Candidates)
- `/api/auth/social/apple` (`GET`) -> `${backendBaseUrl}/api/castoline/auth/social/apple?...`
- `/api/auth/social/facebook` (`GET`) -> `${backendBaseUrl}/api/castoline/auth/social/facebook?...`
- `/api/auth/social/github` (`GET`) -> `${backendBaseUrl}/api/castoline/auth/social/github?...`
- `/api/auth/social/linkedin` (`GET`) -> `${backendBaseUrl}/api/castoline/auth/social/linkedin?...`
- `/api/auth/social/microsoft` (`GET`) -> `${backendBaseUrl}/api/castoline/auth/social/microsoft?...`

**Callers:** All 5 are called exclusively via `SOCIAL_ROUTE_MAP` in `src/lib/services/auth/socialService.ts` (`redirectToSocialProvider` / `buildSocialRedirectUrl`), which is imported by login/register pages and modals (`/sign-in`, `/sign-up`, `/(web)/auth/*`, `/dashboards/*/auth/*`).  
**Callback Architecture:** CastoLine handles the OAuth provider callback on the backend (`/api/castoline/auth/social/{provider}/callback`) and redirects to QuizNurse's `/auth/social/complete` (`src/app/(web)/auth/social/complete/page.tsx`), which exchanges `badge`/`line` via `POST /api/auth/session` into HttpOnly cookies.

---

## 4. Duplicate / Parallel Infrastructure & Security Observations

1. **Duplicate Backend Clients**:
   - Hardened: `src/lib/lexmacasto/client.ts` (`lexmaCastoRequest`) + `src/lib/api-config.mjs` (`resolveBackendBaseUrl`, `resolveApplicationIdentity`, `resolveCanonicalOrigin`) + `src/lib/lexmacasto/headers.ts` (`buildSiteHeaders`, `buildCastoAuthHeaders`).
   - Legacy: `src/lib/api/api/api.ts` (`getBackendBaseUrl()`) + `src/lib/config/siteHeaders.ts` (`getSiteHeaders()`).
2. **Legacy Social Auth Security Gaps (Compared to `/api/auth/social/google`)**:
   - **No fail-closed config validation**: Uses `getBackendBaseUrl()` (returns `""` if env var missing) instead of `resolveBackendBaseUrl()` + `resolveApplicationIdentity()`.
   - **No upstream `Location` validation (Open Redirect risk)**: Forwards any `backendResponse.headers.get("location")` directly via `NextResponse.redirect(providerUrl, { status: 302 })` without checking HTTPS or allowlisted provider hosts.
   - **Unvalidated query param forwarding**: Forwards raw `searchParams.toString()` directly to CastoLine instead of rebuilding sanitized params (`context`, `role: "Learner"`, `dashboardName: "web"`, server-side `getTemporaryChallenge(...)`, `sanitizeInternalDestination(redirectPath)`, sanitized `fingerprint`/`ipAddress`).
   - **Insecure error cookie**: Sets `socialError` without `SameSite=Lax` or `Secure` in production, and redirects to `/auth/login` fallback instead of canonical `/sign-in` with `NO_STORE_HEADERS`.
   - **Typo in Facebook error message**: `"Failed Sign In with FaFacebookF - Kindly Continue with Email."` (leaks React icon component name).
3. **Nexus Security Observations (Deferred)**:
   - Most `strata/*` Nexus routes lack `validateSameOriginRequest` on `POST/PUT/DELETE`, accept client-supplied `x-casto-line`/`x-casto-badge` headers, and log request/response bodies.
   - `cognition` and `document` routes target non-existent CastoLine paths.

---

## 5. Routes Eligible for Consolidation vs. Untouched

### Eligible in Phase O6 (Subject to Individual Gate Verification)
- `/api/auth/social/apple`
- `/api/auth/social/facebook`
- `/api/auth/social/github`
- `/api/auth/social/linkedin`
- `/api/auth/social/microsoft`

### Must Remain Untouched in Phase O6
- `/api/auth/social/google` and `/api/auth/social/onetap` (regression-only)
- All 28 `/api/nexus/**` routes (active exam/curriculum/subscription dependencies or out-of-scope admin/content routes)
- All 6 `/api/system/{license,privilege,role}` and `/api/users/controls/**` routes

---

## 6. Recommended Migration Order & Risk Assessment

1. **Phase O6 (Current)**: Consolidate eligible non-Google social auth initiation routes (`apple`, `facebook`, `github`, `linkedin`, `microsoft`) onto the hardened `api-config.mjs` + `lexmacasto/headers.ts` + `lexmacasto/client.ts` metadata/redirect-validation pattern used by `google/route.ts`, while preserving exact backward-compatible URLs and error-cookie behavior. **Risk:** Low–Medium (initiation-only; callback is backend-owned; live provider credentials unavailable in local test env).
2. **Phase O8 (Future)**: Consolidate `/api/nexus/strata/assessment/{exam,exam/upserts,result}` onto `lexmaCastoRequest` alongside DIY exam support. **Risk:** High (Exam/Tutor/Review mode integrity).
3. **Phase O11 (Future)**: Consolidate active `/api/nexus/strata/learning/{program,course,subject}` consumers onto `/api/strata/[resource]` and retire unused `cognition`/`document`/`institution` proxies. **Risk:** Medium (RN/LPN pathway filtering).
