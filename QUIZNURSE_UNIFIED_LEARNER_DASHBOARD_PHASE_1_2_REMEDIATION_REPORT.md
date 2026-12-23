# QuizNurse — Unified Learner Dashboard
## Phase 1.2: Acceptance Audit Remediation Report

**Release Classification:** **A — ALL MATERIAL FINDINGS RESOLVED; READY FOR MERGE**
**Date:** 2026-12-23
**Branch:** `feat/unified-learner-dashboard` (based on `461d33592268d30726d4ffb9b0dd8b251d8471b3`)
**Main Baseline:** `f5d0339004a6da582836a007603a5a1e1843ecf9`
**Git Remote Action:** None (no merge, push, or deploy performed)

---

## 1. Original Findings (from Phase 1.1 Audit)

1. **Material Defect — HESI A2 & ATI TEAS Program Tracks:** `/learner` Program Tracks linked HESI A2 to `/learner/library?category=HESI` and ATI TEAS to `/learner/library?category=ATI`, which filtered RN/LPN `{6, 9}` nursing-school exams while `classifyAuthoritativePathway` excluded HESI A2 and ATI TEAS admission exams.
2. **Stale `/dashboards/*` Navigation:** `src/app/web/(livexams)/**` contained `router.push("/dashboards/...")`, `<Link href="/dashboards/...">`, and `BASE_TOGGLE_ROUTE = "/dashboards/..."` references; `src/lib/utils/auth-utils.ts` and `src/lib/utils/navigation-utils.ts` returned non-existent `/learner/dashboard`.
3. **Authentication Redirect Gap:** `AuthModal.handleSocialClick` (`src/app/(web)/auth/modals/auth.tsx`) hardcoded `DEFAULT_LANDING_PATH` (`/pages/entrance`) instead of `/learner` and ignored `redirectPath` (same pattern in `Login.tsx`, `Annex.tsx`, and `src/app/(web)/auth/page.tsx`).
4. **Qlex Bridge Disposition:** `src/lib/lexmacasto/qlexSessionBridge.ts` remained in `src/lib/lexmacasto/` and required verification of runtime necessity.
5. **Diff Hygiene:** `QUIZNURSE_UNIFIED_LEARNER_DASHBOARD_CONSOLIDATION_REPORT.md` had trailing whitespace on lines 3–5 causing `git diff --check` to fail.

---

## 2. Exact Remediation Performed

- **Admission Program Isolation & Indexing:**
  - Created `src/lib/study-library/admission-programs.ts` defining `ATI_TEAS_PROGRAM_ID = 3` and `HESI_A2_PROGRAM_ID = 5` without modifying the RN/LPN `{6, 9}` allowlist in `curriculum-consolidation.ts`.
  - Created `src/lib/lexmacasto/admission-library-index.ts` and `src/app/api/strata/admission-index/route.ts` to load and cache verified admission-program courses, subjects, and nominal examinations for `programId = 3` and `programId = 5` (enforcing authenticated session and `emailVerified !== false`).
  - Updated `src/lib/api-client.ts` (`fetchAdmissionIndex`, `getStudyLibrary`, `getStudyLibraryFilters`, `getStudySetDetail`) and `src/lib/study-library/exam-body-filters.ts` (`filterCoursesForPathway`) to serve `HESI_A2` and `ATI_TEAS` natively.
  - Updated `src/app/learner/page.tsx`, `src/app/learner/exams/page.tsx`, `src/lib/programs/programRegistry.ts`, `src/components/study/study-library-view.tsx`, and `src/components/study/Verified2026ExamsSection.tsx` to route HESI A2 and ATI TEAS to `/learner/exams?track=HESI_A2` and `/learner/exams?track=ATI_TEAS`.
- **Stale Dashboard Removal:** Eliminated all 293 non-import `/dashboards` route references across `src/app/web/(livexams)/**` (including `[program]/vista/exam/[theme]/page.tsx`, `partials/subscription/AlertModal.tsx`, and the 4 program `includes/` + `vista/exam/(layout)/` trees) and updated `/learner/dashboard` to `/learner` in `auth-utils.ts` and `navigation-utils.ts`.
- **Auth Redirect Alignment:** Updated `DEFAULT_LANDING_PATH` to `"/learner"` and applied `sanitizeInternalDestination(redirectPath) || DEFAULT_LANDING_PATH` across `auth.tsx`, `Login.tsx`, `Annex.tsx`, and `src/app/(web)/auth/page.tsx` for both email/password and social authentication.
- **Formatting Cleanup:** Trimmed trailing whitespace in `QUIZNURSE_UNIFIED_LEARNER_DASHBOARD_CONSOLIDATION_REPORT.md`.

---

## 3. HESI A2 Authoritative Content Source and Verification Evidence

Verified directly against live backend strata endpoints (`https://www.quiznurse.com/api/strata/{programs,assessments,courses,subjects}` backed by `https://sanstom.tech`):
- **Program:** `id: 5`, `guidId: "7d956b51-1eb1-4817-a62a-3b05f5222967"`, `name: "HESI A2"`, `segment: "HESI_A2"`, `coursesCount: 7`.
- **Assessment Group:** `id: 4`, `name: "HESI A2 GROUP"`, `examsCount: 4`.
- **Courses (7):** `VOCABULARIES` (id 20), `READING Comprehension` (id 19), `MATH` (id 18), `GRAMMAR` (id 17), `Comprehensive HESI A2 Exams` (id 16), `BIOLOGY` (id 15), `Anatomy & Physiology` (id 14).
- **Subjects:** 25 backend subjects across 2023–2026.
- **Learner Entry:** `/learner` Program Tracks → **HESI A2** (`/learner/exams?track=HESI_A2`) → `/api/strata/admission-index` (strictly `programId = 5`).

---

## 4. ATI TEAS Authoritative Content Source and Verification Evidence

Verified directly against live backend strata endpoints:
- **Program:** `id: 3`, `guidId: "bc2ed31d-3e52-4480-b7af-c3e201706b24"`, `name: "ATI TEAS"`, `segment: "ATI_TEAS"`, `coursesCount: 5`.
- **Assessment Group:** `id: 2`, `name: "ATI TEAS GROUP"`, `examsCount: 8`.
- **Courses (5):** `SCIENCE` (id 9), `READING Comprehension.` (id 8), `MATH.` (id 7), `ENGLISH` (id 6), `Comprehensive ATI TEAS Tests` (id 5).
- **Subjects:** 16 backend subjects across 2023–2026.
- **Learner Entry:** `/learner` Program Tracks → **ATI TEAS** (`/learner/exams?track=ATI_TEAS`) → `/api/strata/admission-index` (strictly `programId = 3`).

---

## 5. Navigation References Corrected

- `src/app/web/(livexams)/[program]/vista/exam/[theme]/page.tsx`: exam submit → `/learner/history`, Dashboard link → `/learner`, Return to Exams → `/learner/exams?track=...`.
- `src/app/web/(livexams)/partials/subscription/AlertModal.tsx`: subscription action → `/learner/subscription`.
- `src/app/web/(livexams)/{ati-teas,hesi-a2,lpn-nursing,rn-nursing}/**` (164 files total across `(livexams)`): all `router.push("/dashboards/...")`, `BASE_TOGGLE_ROUTE`, `BASE_ROUTE`, `DEFAULT_LOGOUT_REDIRECT`, and `<Link href="/dashboards/...">` updated to `/learner`, `/learner/exams?track=...`, `/learner/history`, `/learner/support`, `/learner/settings`, `/learner/performance`, `/sign-in`, `/sign-up`, `/pages/contact`, or `/pages/about`.
- `src/lib/utils/auth-utils.ts` and `src/lib/utils/navigation-utils.ts`: `/learner/dashboard` → `/learner`.
- **Verification:** `git grep -n "/dashboards" src/` yields **0** non-import route/URL references. Permanent 308 redirects in `next.config.ts` (`/dashboards` and `/dashboards/:path*` → `/learner`) remain intact.

---

## 6. Authentication Redirect Corrections

- `src/app/(web)/auth/modals/auth.tsx`: `DEFAULT_LANDING_PATH` changed from `"/pages/entrance"` to `"/learner"`. `handleSocialClick` (both `login` and `register`) and `handleLogin` now both use `sanitizeInternalDestination(redirectPath) || DEFAULT_LANDING_PATH`.
- `src/app/(web)/auth/modals/Login.tsx`, `src/app/(web)/auth/modals/Annex.tsx`, and `src/app/(web)/auth/page.tsx`: aligned to `DEFAULT_LANDING_PATH = "/learner"` and `sanitizeInternalDestination`.
- Open-redirect protection: external URLs, protocol-relative `//` URLs, and `javascript:` URIs are rejected by `sanitizeInternalDestination` and fall back to `/learner`.

---

## 7. Qlex Bridge Disposition

- **Disposition:** **Retained as internal server-side BFF helper (`src/lib/lexmacasto/qlexSessionBridge.ts`).**
- **Evidence:** Imported by 11 active server-side `src/app/api/**` routes (`auth/session`, `auth/social/onetap`, `subscription/item`, `subscription/package`, `exam/diy`, `exam`, `exam/upserts`, `question`, `result`, `program`, `system/role`) and asserted by `tests/quiznurse-brand-and-regression-60.test.mjs`. Reads `nurvia_casto_line` / `nurvia_casto_badge` cookies and forwards `x-casto-line` / `x-casto-badge` headers to LexmaCasto. Contains zero customer-facing Qlex branding and calls no legacy service.

---

## 8. Regression Tests and Results

| Suite | Result | Notes |
|---|---|---|
| `node tests/phase-1-2-remediation.test.mjs` | **PASS (5/5)** | New Phase 1.2 suite: Program tracks, HESI A2/ATI TEAS isolation, 0 `/dashboards` URLs, auth redirects, Qlex bridge |
| `node tests/unified-learner-dashboard-consolidation.test.mjs` | **PASS (5/5)** | Consolidation invariants |
| `node tests/auth-route-remediation.test.mjs` | **PASS (7/7)** | Auth route & response parsing |
| `node tests/global-search-parity.test.mjs` | **PASS (5/5)** | Global search parity |
| `node tests/phase-o6-14-regression.test.mjs` | **PASS (5/5)** | Exam modes, review, click-to-highlight |
| `node tests/phase-o6-15-1-cross-page-acceptance.test.mjs` | **PASS (5/5)** | History, performance, year/season filters |
| `node tests/phase-o6-15-backend-year-season.test.mjs` | **PASS (4/4)** | Backend year/season filters |
| `node tests/phase-o6-6-footer.test.mjs` | **PASS (3/3)** | Footer parity |
| `node tests/o6-7-dashboard-and-performance.test.mjs` | **PASS (3/3)** | Dashboard & performance |
| `node tests/phase-e-exam-engine.test.mjs` | **PASS (7/7)** | Exam engine |
| `node tests/study-library-subject-consolidation.test.mjs` | **PASS (19/19)** | Updated line 609 to reflect Phase 1.2 `ATI_TEAS`/`HESI_A2` support on `/learner/exams` |
| `node tests/subject-pathway-restrictions.test.mjs` | **PASS** | RN/LPN subject pathway restrictions |
| `node tests/quiznurse-brand-and-regression-60.test.mjs` | **PASS (60/60)** | Full 60-point brand & learner journey regression |
| `node tests/ui-alignment-regression.test.mjs` | **FAIL (pre-existing working-tree brand change)** | `globals.css` `--brand-navy` was updated to `#12353B` by concurrent brand-identity work (untouched by Phase 1.2) |
| Pre-existing `main` failures (unchanged) | **3 documented** | `next-phase-enhancements.test.mjs` (Case 3), `learner-access-gates-and-subscriptions.test.mjs` (Case 5), `learner-unified-catalog-and-modes.test.mjs` (Step 6) |

---

## 9. Quality-Gate Results

| Check | Command | Result |
|---|---|---|
| Route Typegen | `npx next typegen` | **PASS** (exit 0) |
| TypeScript | `npx tsc --noEmit` | **PASS** (exit 0, 0 errors) |
| ESLint | `npm run lint` | **PASS** (exit 0, 0 errors; pre-existing warnings only) |
| Production Build | `npm run build` | **PASS** (exit 0) |
| Diff Hygiene | `git diff --check` | **PASS** (exit 0) |
| Route Manifest | `.next/server/app-paths-manifest.json` | **305** routes, **0** `/dashboards/*` routes, **26** `/learner*` routes, `/api/strata/admission-index/route` present |

---

## 10. Remaining Backend or Access Limitations

- `/api/strata/admission-index` requires an authenticated, email-verified learner session (consistent with `/api/strata/exams` and `/api/strata/curriculum-index`). Unauthenticated visitors on public pages (`/teas`, `/pages/exams/hesi-a2`) see an empty/sign-in-gated state for live exam cards until signed in.
- Live authenticated browser execution against `https://www.quiznurse.com` was not run because changes are unpushed and local-only.

---

## 11. Final Git Status

- **Branch:** `feat/unified-learner-dashboard` (unpushed, no commits created)
- **Preserved Files:** `QUIZNURSE_REPOSITORY_CLEANUP_RELEASE_SYNCHRONIZATION_REPORT.md` (untouched, untracked), `QUIZNURSE_NEW_BRAND_IDENTITY_IMPLEMENTATION_REPORT.md`, and all pre-existing brand-identity working-tree changes remain intact.

---

## 12. Updated Release Classification

**A — ALL MATERIAL FINDINGS RESOLVED; READY FOR MERGE.**
