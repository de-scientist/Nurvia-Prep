# QuizNurse — Unified Learner Dashboard
## Phase 1.1: Read-Only Acceptance and Release-Readiness Audit Report

**Release Classification:** **C — NOT READY; MATERIAL ISSUES**  
**Audit Date:** 2026-12-23  
**Audited Branch:** `feat/unified-learner-dashboard` (`461d33592268d30726d4ffb9b0dd8b251d8471b3`)  
**Main Baseline:** `f5d0339004a6da582836a007603a5a1e1843ecf9`  
**Audit Mode:** Strictly read-only (no source, test, commit, branch, push, or deploy changes made)

---

## 1. Executive Summary

The `feat/unified-learner-dashboard` branch (`461d335`) cleanly removes the 4 retired `/dashboards/*` trees (`364` files under `src/app/dashboards/**` plus `4` dashboard-exclusive support files), adds permanent `308` redirects from `/dashboards` and `/dashboards/:path*` to `/learner`, updates landing-page CTAs (`Start Practice`, `Go to Dashboard`, `AuthModal.redirectPath`) to converge on `/learner`, and compiles/lints/builds cleanly.

However, **read-only verification of runtime contracts uncovered a material functional defect in the new Program Tracks section on `/learner`**:
- **HESI A2** (`/learner/library?category=HESI`) and **ATI TEAS** (`/learner/library?category=ATI`) do **not** serve HESI A2 or ATI TEAS admission exams. In `src/lib/api-client.ts` (`classifyAuthoritativePathway`, lines 319–331), pre-nursing admission programs (`HESI A2`, `ATI TEAS`, `ACCUPLACER`) are explicitly excluded (`eligible: false`), and `category=HESI` / `category=ATI` in `getStudyLibrary` (lines 2004–2007) filter to **RN/LPN nursing-program** HESI and ATI exams instead.

Additional non-blocking findings include residual `/dashboards/*` links/`router.push` calls inside `src/app/web/(livexams)/**`, `AuthModal.handleSocialClick` hardcoding `/pages/entrance` instead of `redirectPath`, `git diff --check` failing on 3 trailing-whitespace lines in the consolidation report, and 3 pre-existing test failures on `main`.

---

## 2. Audit 1 — Git Baseline and Branch Integrity

- **Current Branch:** `feat/unified-learner-dashboard`
- **HEAD SHA:** `461d33592268d30726d4ffb9b0dd8b251d8471b3` (`461d335` — *Consolidate learner dashboard around /learner and remove legacy dashboards*)
- **Main Baseline:** `main`, `origin/main`, and `upstream/main` were fetched and all resolve to `f5d0339004a6da582836a007603a5a1e1843ecf9` (`f5d0339`).
- **Merge Base (`git merge-base main HEAD`):** `f5d0339004a6da582836a007603a5a1e1843ecf9` (clean single-commit fast-forwardable delta over `main`, no divergence).
- **Working Tree:** Clean except for the preserved untracked file `QUIZNURSE_REPOSITORY_CLEANUP_RELEASE_SYNCHRONIZATION_REPORT.md` (untouched).
- **Implementation Report:** `QUIZNURSE_UNIFIED_LEARNER_DASHBOARD_CONSOLIDATION_REPORT.md` is present and committed in `461d335`.

### Changed Files Classified by Feature (`390` files changed: `368` insertions, `134,006` deletions)

| Classification | Count | Files |
|---|---|---|
| Retired `/dashboards/**` tree deleted | 364 | `src/app/dashboards/{ati-teas,hesi-a2,lpn-nursing,rn-nursing,shared}/**` *(Note: consolidation report states 383; actual `git diff` count under `src/app/dashboards/` is 364)* |
| Retired dashboard-only helpers/constants deleted | 4 | `src/components/common/dashboards/modals/{AccessReminderModals.tsx,DashboardsAccessGate.tsx,useExamAccessGuard.tsx}`, `src/lib/constants/dashboards/nexus/vista/quotes.ts` |
| Redirect configuration | 1 | `next.config.ts` |
| Unified `/learner` dashboard enhancement | 1 | `src/app/learner/page.tsx` |
| CTA, auth, program & search navigation updates | 12 | `src/app/(web)/pages/exams/{ati-teas,hesi-a2,lpn-nursing,rn-nursing}/page.tsx`, `src/app/(web)/pages/actions/page.tsx`, `src/app/(web)/pages/(more)/blogs/page.tsx`, `src/app/(web)/pages/notes/page.tsx`, `src/app/(web)/pages/shop/page.tsx`, `src/app/(web)/auth/update/2fa/page.tsx`, `src/app/web/(nexus)/programs/absolute/overview/page.tsx`, `src/components/search/seekBrandConfig.ts`, `src/lib/programs/programRegistry.ts` |
| Test suite additions & updates | 7 | Added `tests/unified-learner-dashboard-consolidation.test.mjs`; updated `tests/{global-search-parity,next-phase-enhancements,phase-o6-15-1-cross-page-acceptance,phase-o6-15-backend-year-season,phase-o6-6-footer,ui-alignment-regression}.test.mjs` |
| Consolidation report added | 1 | `QUIZNURSE_UNIFIED_LEARNER_DASHBOARD_CONSOLIDATION_REPORT.md` |

---

## 3. Audit 2 — Single Dashboard Architecture

- **Single Independent Dashboard:** `/learner` (`src/app/learner/page.tsx`, `src/app/learner/layout.tsx`, `LearnerShell`) is the only independent learner dashboard in `src/app/**` and in the production `.next/server/app-paths-manifest.json` route manifest.
- **Retired Routes & Redirects (`next.config.ts` lines 110–118):**
  - `/dashboards` → `/learner` (`permanent: true`, HTTP 308)
  - `/dashboards/:path*` → `/learner` (`permanent: true`, HTTP 308)
- **Middleware & Loop Check (`src/middleware.ts`):**
  - Does not reference `/dashboards`.
  - Protects `/learner` and `/learner/*` (except public `/learner/library`), redirecting unauthenticated requests to `/sign-in?returnTo=...`. No redirect loops exist.
- **Residual Internal `/dashboards` References:**
  - Active landing pages, public navbar, footer, and `/learner` contain **zero** `/dashboards` links.
  - **Exception (Legacy `livexams` exam-player shell):** `src/app/web/(livexams)/[program]/vista/exam/[theme]/page.tsx` (lines 213, 225, 261) and the 32 static theme pages/sidebars/navbars under `src/app/web/(livexams)/{ati-teas,hesi-a2,lpn-nursing,rn-nursing}/` still contain `router.push("/dashboards/.../vista/assessment/exams/results/distinct")` and `<Link href="/dashboards/...">`. While `next.config.ts` 308-redirects `/dashboards/:path*` to `/learner` (preventing 404s), submitting an exam inside `(livexams)` will redirect to `/learner` rather than an exam results page.
  - **Dead/Unused Helper Reference:** `src/lib/utils/auth-utils.ts` (line 41) and `src/lib/utils/navigation-utils.ts` (line 63) still return `"/learner/dashboard"` (a non-existent route); `navigateToDashboard` has no callers in `src/`.

---

## 4. Audit 3 — Program Tracks Destination Verification

Verified against `src/app/learner/page.tsx` (lines 418–423), `src/app/learner/exams/page.tsx`, `src/components/study/study-library-view.tsx`, `src/lib/programs/programRegistry.ts`, and `src/lib/api-client.ts`:

| Track Label | Destination URL | Routing & Query Parsing | Backend / `api-client` Contract | Status |
|---|---|---|---|---|
| **RN Nursing** | `/learner/exams?track=RN` | `LearnerExamsPage` → `StudyLibraryView(initialTrack="RN")` | `classifyAuthoritativePathway` + `isPathwayMatch(..., "RN")` supported | **PASS** |
| **LPN Nursing** | `/learner/exams?track=PN_LPN` | `LearnerExamsPage` → `StudyLibraryView(initialTrack="PN_LPN")` | `classifyAuthoritativePathway` + `isPathwayMatch(..., "PN_LPN")` supported | **PASS** |
| **NCLEX-RN** | `/learner/exams?track=RN_Exit` | `LearnerExamsPage` → `StudyLibraryView(initialTrack="RN_Exit")` | Supported for `RN_Exit` (RN Exit & NCLEX Predictor exams) | **PASS** |
| **NCLEX-PN** | `/learner/exams?track=PN_Exit` | `LearnerExamsPage` → `StudyLibraryView(initialTrack="PN_Exit")` | Supported for `PN_Exit` (LPN Exit & Benchmark Predictor exams) | **PASS** |
| **HESI A2** | `/learner/library?category=HESI` | `StudyLibraryView` maps `category=HESI` → `"HESI"` | **Unsupported for HESI A2:** `classifyAuthoritativePathway` (`src/lib/api-client.ts` lines 319–331) explicitly excludes `HESI A2` (`eligible: false`), and `category=HESI` (lines 2006–2007) filters to RN/LPN nursing-program HESI exams, not HESI A2 admission exams | **FAIL (Material)** |
| **ATI TEAS** | `/learner/library?category=ATI` | `StudyLibraryView` maps `category=ATI` → `"ATI"` | **Unsupported for ATI TEAS:** `classifyAuthoritativePathway` (`src/lib/api-client.ts` lines 319–331) explicitly excludes `ATI TEAS` (`eligible: false`), and `category=ATI` (lines 2004–2005) filters to RN/LPN nursing-program ATI exams, not ATI TEAS admission exams | **FAIL (Material)** |

> **Note:** Actual HESI A2 and ATI TEAS 2026 admission exam banks are rendered via `Verified2026ExamsSection` on `/pages/exams/hesi-a2` and `/teas` (and `/pages/exams/ati-teas`), which is also how `QUIZNURSE_NAV_DESTINATIONS` in `src/lib/config/public-navigation.ts` (lines 202–203) routes them.

---

## 5. Audit 4 — CTA and Authentication Verification (HESI A2 & ATI TEAS)

Traced across `src/app/(web)/pages/exams/hesi-a2/page.tsx`, `src/app/(web)/pages/exams/ati-teas/page.tsx`, `src/app/(web)/auth/modals/auth.tsx`, `src/components/search/seekBrandConfig.ts`, and `src/lib/programs/programRegistry.ts`:

- **Start Practice (`handleStartPractice`):**
  - Authenticated users: `router.push("/learner")` on both `hesi-a2` (line 363) and `ati-teas` (line 354), as well as `rn-nursing` and `lpn-nursing`.
  - Unauthenticated users: opens `AuthModal` with `initialTab="login"` and `redirectPath="/learner"`.
- **Go to Dashboard (`ActiveSubscriptionCard`):**
  - Links directly to `href="/learner"` on `hesi-a2` (line 267) and `ati-teas` (line 257).
- **AuthModal (`src/app/(web)/auth/modals/auth.tsx`):**
  - Email/password login (`handleLogin`, line 155): routes to `redirectPath || DEFAULT_LANDING_PATH`, converging on `/learner`.
  - Registration (`handleRegister`, line 245): switches to login tab so subsequent sign-in uses `redirectPath` (`/learner`).
  - **Minor pre-existing gap:** `handleSocialClick` (line 108) hardcodes `redirectPath: DEFAULT_LANDING_PATH` (`"/pages/entrance"`) rather than `redirectPath || DEFAULT_LANDING_PATH`.
- **Program Registry & Seek Search:**
  - `programRegistry.ts`: `dashboardHref` is `"/learner"` for `rn-nursing`, `lpn-nursing`, `ati-teas`, `hesi-a2` (and `"/nclex"` for `nclex-rn`, `nclex-pn`).
  - `seekBrandConfig.ts`: `program` → `"/learner"`, `course`/`subject` → `"/learner/library..."`, `exam`/`question` → `"/exam-session..."`.

---

## 6. Audit 5 — Qlex Residual Audit

Searched `package.json`, `public/`, `src/`, and `tests/` for `qlex`:

| Category | Findings | Assessment |
|---|---|---|
| **Active user-facing branding** | None (`0` matches in `src/app/**` pages/UI or `src/components/**`) | **Clean** |
| **Active Qlex-specific features** | None (all 4 Vista dashboard trees and `DashboardsAccessGate`/`useExamAccessGuard`/`AccessReminderModals`/`VISTA_QUOTES` removed) | **Clean** |
| **Shared infrastructure** | `src/lib/lexmacasto/qlexSessionBridge.ts` (`getNurviaCastoSessionHeaders`) imported by 11 server-side `src/app/api/**` BFF routes | **Internal server-side BFF bridge only** |
| **Dead code / comments** | Docstring/comment references in `src/lib/api-client.ts`, `src/lib/api-config.mjs`, `src/lib/auth/temporaryChallenge.ts`, `src/lib/content/html-normalizer.ts`, `src/lib/lexmacasto/contracts.ts`, `src/lib/services/auth/loginService.ts`, `src/lib/services/partial/helper/systemSessionHeaders.ts` | **Non-functional comments only** |
| **Test-only references** | 11 test files in `tests/` asserting Qlex absence or parity | **Test assertions only** |

---

## 7. Audit 6 — Investigation of Three Failing Tests

All 3 failures were reproduced on `feat/unified-learner-dashboard` and cross-checked against `main` (`f5d0339`) using read-only `git show`:

1. **`tests/next-phase-enhancements.test.mjs` — Case 3** (`Performance dashboard removes All Pathways and scopes to authoritative pathway`)
   - **Exact assertion:** `assert(!perfSrc.includes("All Pathways"), "All Pathways option must be removed")` (line 150).
   - **Failure mechanism:** `src/app/learner/performance/page.tsx` contains `"All Pathways Performance"` (line 221) and `"All Pathways (Unsubscribed View)"` (line 247).
   - **Changed in feature branch?** `src/app/learner/performance/page.tsx` is **unchanged** from `main`; case 3 in the test is **unchanged** from `main`.
   - **Baseline check:** `git show main:src/app/learner/performance/page.tsx` confirms both `"All Pathways"` strings exist identically on `main`.
   - **Classification:** **Pre-existing**.

2. **`tests/learner-access-gates-and-subscriptions.test.mjs` — Case 5** (`LearnerVerificationModal: provides email display, resend action, cooldown, and status check`)
   - **Exact assertion:** `assert.ok(modalSrc.includes('Email Verification Required'), 'Modal must announce verification requirement')` (line 165).
   - **Failure mechanism:** `src/components/auth/LearnerVerificationModal.tsx` renders `"One last step . . ."` / `"Verify your email address..."` / `"Verify your account"` (lines 335, 351) instead of `'Email Verification Required'`.
   - **Changed in feature branch?** Both `LearnerVerificationModal.tsx` and the test file are **unchanged** from `main`.
   - **Baseline check:** `git show main:src/components/auth/LearnerVerificationModal.tsx` confirms `'Email Verification Required'` is absent on `main`.
   - **Classification:** **Pre-existing**.

3. **`tests/learner-unified-catalog-and-modes.test.mjs` — Step 6** (`StudyLibraryCategoryTabs 4-Pathway Scope`)
   - **Exact assertion:** `assert.ok(categoryTabsSrc.includes('RN_Exit: "RN Exit"'), 'RN_Exit must be labeled "RN Exit"')` (line 140).
   - **Failure mechanism:** `src/components/study/StudyLibraryCategoryTabs.tsx` line 31 defines `RN_Exit: "RN EXIT"` (uppercase `EXIT`), failing the case-sensitive check for `"RN Exit"`.
   - **Changed in feature branch?** Both `StudyLibraryCategoryTabs.tsx` and the test file are **unchanged** from `main`.
   - **Baseline check:** `git show main:src/components/study/StudyLibraryCategoryTabs.tsx` confirms `RN_Exit: "RN EXIT"` on `main`.
   - **Classification:** **Pre-existing**.

---

## 8. Audit 7 — Preserved Functionality Assessment

All 27 `/learner` and `/learner/*` subroutes remain intact in `src/app/learner/**` and in the production build manifest:
- **Authentication & Sessions:** `src/middleware.ts`, `/sign-in`, `/sign-up`, `returnTo` continuity, and `/api/auth/session` preserved.
- **Subscriptions & Entitlements:** `NavbarSubscriptionButton`, `/learner/subscription`, and server-side `verifyLearnerEntitlement` preserved.
- **Free-Tier Limits & Gates:** Preserved (`learner-access-gates-and-subscriptions.test.mjs` cases 1–4, 6–20 pass).
- **Assessment/Review, Tutor, and Exam Modes:** Preserved in `/exam-session` (`phase-o6-14-regression.test.mjs` 5/5 pass, `phase-e-exam-engine.test.mjs` 7/7 pass).
- **Internal Review Flow:** `/learner/attempts/[id]?stage=review` preserved from `/learner` Recent Attempts and `/learner/history`.
- **Completed Attempts & Performance:** `/learner/history` and `/learner/performance` preserved (`o6-7-dashboard-and-performance.test.mjs` 3/3 pass).
- **Search & Examination Library:** `/learner/library`, `/learner/library/[id]`, `/pages/seek`, and `SeekModal` preserved (`global-search-parity.test.mjs` 5/5 pass).
- **Community & Groups:** `/learner/community` and `/community` preserved.
- **Backend-Driven Years & Seasons:** Preserved (`phase-o6-15-backend-year-season.test.mjs` 4/4 pass, `phase-o6-15-1-cross-page-acceptance.test.mjs` 5/5 pass).
- **Gap Identified:** Direct HESI A2 and ATI TEAS admission exam access from the `/learner` Program Tracks cards does not work as labeled because `/learner/library?category=HESI` and `/learner/library?category=ATI` exclude admission exams.

---

## 9. Audit 8 — Quality-Gate Results

All checks below were executed directly during this audit on `feat/unified-learner-dashboard` (`461d335`):

| Check | Command | Result | Notes |
|---|---|---|---|
| TypeScript | `npx tsc --noEmit` | **PASS** (exit 0) | 0 errors |
| ESLint | `npm run lint` | **PASS** (exit 0) | 0 errors; pre-existing warnings only |
| Production Build | `npm run build` | **PASS** (exit 0) | Compiled and generated `.next` route manifest; 0 `/dashboards/*` routes; all 27 `/learner/*` routes present |
| Consolidation Suite | `node tests/unified-learner-dashboard-consolidation.test.mjs` | **PASS** (5/5) | Exit 0 |
| UI Alignment & Qlex Scan | `node tests/ui-alignment-regression.test.mjs` | **PASS** (6/6) | Exit 0 |
| Focused Regression Suites | `global-search-parity`, `phase-o6-14-regression`, `phase-o6-15-1-cross-page-acceptance`, `phase-o6-15-backend-year-season`, `phase-o6-6-footer`, `auth-route-remediation`, `o6-7-dashboard-and-performance`, `phase-e-exam-engine` | **PASS** (39/39 across 8 suites) | Exit 0 on all 8 suites |
| Pre-existing Failing Suites | `next-phase-enhancements` (5/6), `learner-access-gates-and-subscriptions` (19/20), `learner-unified-catalog-and-modes` (5/6) | **FAIL** (exit 1) | 3 pre-existing failures verified on `main` (`f5d0339`) |
| Whitespace / Diff Hygiene | `git diff --check main...HEAD` | **FAIL** (exit 2) | 3 trailing-whitespace lines on lines 3–5 of `QUIZNURSE_UNIFIED_LEARNER_DASHBOARD_CONSOLIDATION_REPORT.md` |
| Live Production Verification | `https://www.quiznurse.com` | **NOT RUN** | Local unpushed branch; read-only audit |

---

## 10. Outstanding Risks & Final Release Recommendation

### Material Issues Blocking Merge
1. **Broken Program Track Destinations for HESI A2 and ATI TEAS:** Update the HESI A2 and ATI TEAS Program Track cards in `src/app/learner/page.tsx` (and `examEntryHref` in `src/lib/programs/programRegistry.ts`) to route to their working admission exam pages (`/pages/exams/hesi-a2` and `/teas` or `/pages/exams/ati-teas`), **or** add explicit admission-program support to `StudyLibraryView` and `classifyAuthoritativePathway`.

### Minor / Follow-Up Items
2. **Legacy `(livexams)` `/dashboards/` References:** Update `src/app/web/(livexams)/[program]/vista/exam/[theme]/page.tsx` (and legacy `(livexams)` layout/sidebar references if `(livexams)` remains active) so exam submission and navigation do not rely on 308 redirects to `/learner`.
3. **`AuthModal` Social Login `redirectPath`:** Pass `redirectPath || DEFAULT_LANDING_PATH` in `handleSocialClick` (`src/app/(web)/auth/modals/auth.tsx` line 108) to match `handleLogin`.
4. **Diff Hygiene & Report Accuracy:** Trim trailing whitespace in `QUIZNURSE_UNIFIED_LEARNER_DASHBOARD_CONSOLIDATION_REPORT.md` (lines 3–5) so `git diff --check` exits 0, and correct the deleted-file count (`364` under `src/app/dashboards/**`).
5. **Pre-existing Test Failures:** Resolve the 3 pre-existing test/source mismatches in a separate hygiene fix if full-suite green CI is required.

### Final Recommendation
**C — NOT READY; MATERIAL ISSUES.**  
Do not merge or deploy until the HESI A2 and ATI TEAS Program Track destinations on `/learner` are verified to route to working HESI A2 and ATI TEAS admission exam experiences.
