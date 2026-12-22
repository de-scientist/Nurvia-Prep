# QUIZNURSE / NURVIA-PREP — PHASE 0 REPOSITORY CLEANUP AUDIT REPORT

**Date:** 2026-12-22  
**Repository:** `C:\Users\gitau\Documents\Nurvia-Prep`  
**Phase:** Phase 0 — Strictly Read-Only Reconnaissance & Baseline Audit  
**Baseline Commit:** `94a323cac586f6b7f734fad43a25c1876741bb6d` (`main`)

---

## 1. Repository Baseline and Git State

- **Current Branch:** `main`
- **HEAD Commit:** `94a323cac586f6b7f734fad43a25c1876741bb6d` (`docs(o6.15.1): record authenticated acceptance and cross-page consistency`)
- **Working Tree:** Clean (`git status --short` returned empty; `git diff --stat` and `git diff --check` returned 0 issues).
- **Remotes:**
  - `origin`: `https://github.com/de-scientist/Nurvia-Prep.git` (synchronized at `94a323c`)
  - `upstream`: `https://github.com/rhenisstate-stack/Nurvia-Prep.git` (synchronized at `94a323c`)
- **Automated Baseline Quality Gates:**
  - `npx tsc --noEmit`: **0 errors** (Exit 0)
  - `npm run lint`: **0 errors** (Exit 0; pre-existing warnings only, e.g., `@typescript-eslint/no-unused-vars` in `HeedReplyBox.tsx`, `exam-session/page.tsx`, `learner/account/page.tsx`, `learner/profile/page.tsx`, `learner/settings/security/page.tsx`, `loginService.ts`, `systemSessionHeaders.ts`, plus `@typescript-eslint/no-explicit-any` and `react-hooks/exhaustive-deps` warnings).
- **Previous Cleanup History (`226384e`):**
  - Commit `226384e` (`chore(cleanup): remove verified unused imports, state, and dead handlers across pages and components`) removed 189 lines across 45 files.
  - Historical tooling paths verified: `tools/git/Feature-WorkFlow.ps1` (present), `.tmp-audit/` (present, gitignored), `docs/development/` (present), while `Invoke-FeatureWorkflow.ps1` and `Test-FeatureWorkflow.ps1` are absent from root.

---

## 2. Repository Structure Assessment

The repository currently contains **two coexisting frontend architectures**:
1. **Active QuizNurse / Nurvia-Prep Native Architecture:**
   - Public & Auth: `src/app/page.tsx`, `src/app/sign-in`, `src/app/sign-up`, `src/app/forgot-password`, `src/app/reset-password`, `src/app/exams`, `src/app/nclex`, `src/app/nclex/study`, `src/app/nursing-exams`, `src/app/teas`, `src/app/study`, `src/app/study-guides`, `src/app/care-plans`, `src/app/mark-k`, `src/app/qotd`, `src/app/community`, `src/app/groups`, `src/app/mentors`, `src/app/forum`, `src/app/insights`, `src/app/search`, `src/app/faq`, `src/app/terms`, `src/app/privacy`.
   - Learner App (`26` pages): `src/app/learner/**` (`/learner`, `/learner/library`, `/learner/history`, `/learner/performance`, `/learner/planner`, `/learner/exams`, `/learner/my-exams`, `/learner/custom-practice`, `/learner/ai-tutor`, `/learner/saved-questions`, `/learner/account`, etc.).
   - Unified Exam Runner: `src/app/exam-session/page.tsx` (supports Assessment, Tutor, Exam, and internal Review/Preview).
   - Admin Studio (`16` pages): `src/app/admin/**`.
2. **Legacy Cloned Qlex / Castoline / Vista Architecture:**
   - `src/app/dashboards/` (**270 pages** across 6 identical 45-page/90-file trees: `ati-teas`, `hesi-a2`, `lpn-nursing`, `nclex-pn`, `nclex-rn`, `rn-nursing`, plus 4 files in `src/app/dashboards/shared/`).
   - `src/app/web/(livexams)/` (**49 pages**: 8 themes × 6 programs = 48 pages + `[program]/vista/exam/[theme]/page.tsx`).
   - `src/app/(web)/` (**44 pages**: legacy auth, legacy `(more)` pages, legacy `/pages/exams/*`, and abandoned `src/app/(web)/pages/home/home.tsx`).

---

## 3. Complete Dashboard and Page Inventory (Summary by Route Group)

| Route Group / Path | Page Count | Classification | Notes |
|---|---:|---|---|
| `src/app/page.tsx`, `src/app/exams/**`, `src/app/nclex/**`, `src/app/nursing-exams/**`, `src/app/teas/**`, `src/app/study/**`, `src/app/care-plans/**`, `src/app/mark-k/**`, `src/app/qotd/**`, `src/app/community/**`, `src/app/groups/**`, `src/app/mentors/**`, `src/app/forum/**`, `src/app/insights/**`, `src/app/search/**`, `src/app/faq/**`, `src/app/terms/**`, `src/app/privacy/**`, `src/app/sign-in/**`, `src/app/sign-up/**` | 35 | **ACTIVE / PRESERVE** | Canonical QuizNurse public, SEO, community, and auth pages (`src/lib/routes.ts`). |
| `src/app/learner/**` | 26 | **ACTIVE / PRESERVE** | Canonical QuizNurse learner experience (`/learner`, `/learner/library`, `/learner/history`, `/learner/performance`, etc.). |
| `src/app/exam-session/**` | 1 | **ACTIVE / PRESERVE** | Canonical QuizNurse exam runner (Assessment, Tutor, Exam, internal Review). |
| `src/app/admin/**` | 16 | **ACTIVE / PRESERVE** | Admin management studio. |
| `src/app/dashboards/nclex-rn/**` | 45 | **OBSOLETE / REMOVE** | Mandatory Product-Owner Directive (Section 2). Legacy NCLEX-RN Vista dashboard tree (90 files). |
| `src/app/dashboards/nclex-pn/**` | 45 | **OBSOLETE / REMOVE** | Mandatory Product-Owner Directive (Section 2). Legacy NCLEX-PN Vista dashboard tree (90 files). |
| `src/app/web/(livexams)/nclex-rn/**` | 8 | **OBSOLETE / REMOVE** | Legacy NCLEX-RN Vista exam runner; redirects to `/dashboards/nclex-rn/vista/assessment/exams/results/distinct`. |
| `src/app/web/(livexams)/nclex-pn/**` | 8 | **OBSOLETE / REMOVE** | Legacy NCLEX-PN Vista exam runner; redirects to `/dashboards/nclex-pn/vista/assessment/exams/results/distinct`. |
| `src/app/(web)/pages/exams/nclex-rn/**`, `nclex-pn/**` | 2 | **HOLD / NEEDS PRODUCT-OWNER DECISION** | Legacy landing pages that redirect/link to `/dashboards/nclex-rn` and `/dashboards/nclex-pn`. Can be removed or repointed to `/nclex` & `/exams?track=RN|PN_LPN`. |
| `src/app/dashboards/{ati-teas,hesi-a2,lpn-nursing,rn-nursing}/**` | 180 | **HOLD / NEEDS PRODUCT-OWNER DECISION** | 4 non-NCLEX Vista dashboard trees (45 pages each). Per Section 2.4, do not silently expand deletion beyond NCLEX without PO decision; `hesi-a2` is still referenced by `ROUTES.hesiA2` (`/pages/exams/hesi-a2`). |
| `src/app/web/(livexams)/{ati-teas,hesi-a2,lpn-nursing,rn-nursing}/**` | 32 | **HOLD / NEEDS PRODUCT-OWNER DECISION** | Legacy exam runner trees for non-NCLEX programs. |
| `src/app/(web)/pages/home/home.tsx` | 0 (no `page.tsx`) | **UNREACHABLE / REMOVE AFTER VERIFICATION** | Abandoned 1,223-line legacy homepage; not imported by `src/app/page.tsx` or any route. Only referenced by old tests. |
| `src/app/design-system/page.tsx`, `src/app/system/page.tsx` | 2 | **HOLD / NEEDS PRODUCT-OWNER DECISION** | Internal/dev utility pages. |

---

## 4. Complete NCLEX Dashboard Removal Inventory (Mandatory Scope)

### 4.1 Routes & Files to Remove
1. **All 45 pages & 90 files under `src/app/dashboards/nclex-rn/**`:**
   - `layout.tsx`, `page.tsx`
   - `auth/**` (13 pages: `login`, `logout`, `register`, `account/{edit,show,support,recovery/{password,social},security/{2fa,password,profile},verify/{email,phone}}`)
   - `vista/assessment/**` (13 pages: `assessments/{absolute,distinct}/{outline,overview}`, `exams/{absolute,distinct}/{outline,overview}`, `exams/progress/absolute`, `exams/reports/{absolute,distinct,relative}`, `exams/results/distinct`)
   - `vista/learning/**` (12 pages: `{courses,programs,subjects}/{absolute,distinct}/{outline,overview}`)
   - `vista/pages/**` (4 pages: `about-us`, `contact-us`, `support`, `terms-of-service`)
   - `vista/subscriptions/**` (2 pages: `items`, `packages`)
   - `includes/**` (sidebar/navbar/footer partials exclusive to `nclex-rn`)
2. **All 45 pages & 90 files under `src/app/dashboards/nclex-pn/**`** (identical 45-page / 90-file structure).
3. **All 8 pages & associated partials under `src/app/web/(livexams)/nclex-rn/**`** (`atlas`, `cascade`, `classic`, `generic`, `glacial`, `orbit`, `pulse`, `zen`), which are coupled to `/dashboards/nclex-rn/vista/assessment/exams/results/distinct`.
4. **All 8 pages & associated partials under `src/app/web/(livexams)/nclex-pn/**`**, coupled to `/dashboards/nclex-pn/vista/assessment/exams/results/distinct`.

### 4.2 Internal References & Entry Points to Clean Up
- `src/lib/programs/programRegistry.ts`: `nclex-rn` and `nclex-pn` entries define `dashboardHref: '/dashboards/nclex-rn'` / `'/dashboards/nclex-pn'` and `examEntryHref: '/web/nclex-rn/vista/exam/generic'` / `'/web/nclex-pn/vista/exam/generic'`. Must be updated to QuizNurse-native routes (`/nclex`, `/exams?track=RN|PN_LPN`, `/exam-session`) or removed if `programRegistry` is only for `web/(livexams)`.
- `src/lib/config/public-navigation.ts`: `SEGMENT_DASHBOARD_MAP` still contains `NCLEX_RN: "nclex-rn"` and `NCLEX_PN: "nclex-pn"`. (Note: `FALLBACK_DASHBOARDS` and `QUIZNURSE_NAV_DESTINATIONS` already exclude NCLEX dashboards.)
- `src/app/(web)/pages/exams/nclex-rn/page.tsx` & `nclex-pn/page.tsx`: `DASHBOARD_NAME = "nclex-rn"` / `"nclex-pn"`, `router.push('/dashboards/${DASHBOARD_NAME}')`, `redirectPath='/dashboards/${DASHBOARD_NAME}'`.
- `src/app/(web)/pages/home/home.tsx`: Lines 100-101, 241, 253, 840, 850 reference `/dashboards/nclex-rn` and `/dashboards/nclex-pn` (file itself is abandoned/unreferenced).
- `next.config.ts`: Lines 100-101 expose `SKEW_LINE_NCLEX_RN_URL` and `SKEW_LINE_NCLEX_PN_URL` under `// DASHBOARD REDIRECT URLS`.
- `src/app/(web)/pages/resources/page.tsx`: References `/pages/exams/nclex`, `/pages/exams/nclex-rn`, `/pages/exams/nclex-pn`, plus non-existent `/pages/exams/{pre-nursing,cna,ged,certifications}`.

### 4.3 Protected NCLEX Learning Capabilities (MUST PRESERVE)
- `src/app/nclex/page.tsx` and `src/app/nclex/study/page.tsx` (QuizNurse-native NCLEX learning pages)
- `src/app/exams/page.tsx` (`?track=RN` and `?track=PN_LPN`)
- `src/app/nursing-exams/rn/page.tsx` and `src/app/nursing-exams/lpn/page.tsx`
- `src/app/learner/**` and `src/app/exam-session/page.tsx` (all NCLEX question banks, Assessment/Tutor/Exam modes, Highlight, rationales, history, performance charts)
- `src/lib/community/community-store.ts`, `src/lib/community/forum-permissions.ts`, `src/lib/groups/groups-store.ts` (community NCLEX-RN and NCLEX-PN groups/categories)

---

## 5. Dead Code, Components, and API Findings

- **Unused ESLint-flagged symbols** (from `npm run lint`):
  - `src/app/(web)/pages/heed/partials/HeedReplyBox.tsx:20` (`ISSUE_TEMPLATES`)
  - `src/app/exam-session/page.tsx:77-78` (`isSataQuestion`, `validateSataSelection`, `feedback`)
  - `src/app/learner/account/page.tsx:13` (`Loader2`)
  - `src/app/learner/profile/page.tsx:14` (`Loader2`)
  - `src/app/learner/settings/security/page.tsx:12` (`Loader2`)
  - `src/lib/services/auth/loginService.ts:8` (`getCookie`)
  - `src/lib/services/partial/helper/systemSessionHeaders.ts:5` (`getCookie`)
- **Unreferenced Components (candidates to verify before removal):**
  - `src/components/home/floating-study-chat.tsx`
  - `src/components/home/study-set-preview-modal.tsx`
  - `src/components/common/SeoHeader.tsx`
  - `src/components/common/ThemeToggleButton.tsx`
  - `src/components/layout/exam-shell.tsx`
  - `src/components/ui/responsive-drawer.tsx`
  - *(Note: `practice-question-preview.tsx` and `student-testimonial-carousel.tsx` ARE actively imported by `src/app/page.tsx` and must be preserved.)*
- **API & Hooks:**
  - `src/lib/hooks/nexus/` contains 109 hook files; only 2 (`useRelativeStrataPrograms`, `useDiscreteDominionSubscriptionPackages`) are used outside `dashboards/` and `(web)/` (via `DashboardsAccessGate.tsx` and `useExamAccessGuard.tsx`).
  - **O6.15 & O6.15.1 Backend-Driven Year/Season Filtering:** Verified intact across `src/lib/api-client.ts`, `src/lib/study-library/year-season-filters.ts`, `src/lib/lexmacasto/strata-filters.ts`, `src/components/study/study-library-view.tsx`, `src/hooks/useAttemptYearSeasonFilters.ts`, `src/components/analytics/AttemptYearSeasonFilters.tsx`, `src/app/learner/history/page.tsx`, and `src/app/learner/performance/page.tsx`. Must be preserved untouched during cleanup.

---

## 6. Dependency Audit (`package.json`)

The following 13 packages in `dependencies` have **zero string matches** across `src/`:
- `@lexical/headless`, `@lexical/history`, `@lexical/markdown`, `@lexical/utils`
- `@react-jvectormap/core`, `@react-jvectormap/world`
- `apexcharts`, `react-apexcharts`
- `html2canvas`
- `js-cookie` (plus `@types/js-cookie` in `devDependencies`)
- `next-auth`
- `photoswipe`
- `react-select`
- Also `"crypto": "^1.0.1"` is a deprecated npm stub for Node's built-in `crypto` module.

*(Verification required against `next.config.ts`, dynamic imports, and `tests/` before removal in Phase 5.)*

---

## 7. Asset Audit (`public/`)

Of 67 files in `public/`, 29 have no direct reference in `src/`:
- **Template/Boilerplate SVGs:** `/globe.svg`, `/next.svg`, `/vercel.svg`, `/window.svg`
- **Legacy Homepage/Exam Images:** `/hero-image.jpeg`, `/images/home/foto{a,b,c,d}.webp`, `/images/home/image{6,7,8,9}.webp`, `/images/home/nursing-banner.avif`, `/images/home/whyus.webp`, `/images/pages/exams/{ati-teas,certification,cna,ged,nclex-pn,nclex-rn,pre-nursing}/atiteas.png`, `/images/pages/exams/lpn-nursing/lpnnurse.png`, `/images/pages/exams/rn-nursing/rnnursing.PNG`, `/logo/QuizNurse-logo.jpg`
- **Preserve (manifest/SEO):** `/icons/icon-512.png`, `/icons/icon-maskable-192.png`, `/icons/icon-maskable-512.png`, `/llms.txt`

---

## 8. Temporary Files & Documentation Findings

- **Git-tracked temp/output files in root:** `output.txt`, `output2.txt`, `output3.txt`, `output5.txt`, `output7.txt`, `implementation-report.md`, `implementation-report-final.md`, `implementation-report-full.md`.
- **Untracked/gitignored temp/backup files:** `build_output.log`, `_build_output.log`, `.tmp-orig-build.log`, `fix-routes.js`, `run-build.bat`, `run-build.cmd`, `run-build.ps1`, `src/lib/hooks/useAsyncOperation.ts.backup`, `.gitignore.pre-cleanup.backup`, `.tmp-audit/`, `tools/git/*.txt`, `tools/git/*.json`.

---

## 9. Risks & Outstanding Product-Owner Decisions

1. **Decision 1 — Legacy `/pages/exams/nclex-rn` and `/pages/exams/nclex-pn`:** Should these 2 pages be removed or updated to link to `/nclex` and `/exams?track=RN|PN_LPN` instead of `/dashboards/nclex-*`?
2. **Decision 2 — Non-NCLEX Vista Dashboards (`ati-teas`, `hesi-a2`, `lpn-nursing`, `rn-nursing`) & `src/app/web/(livexams)/`:** Should the remaining 4 Vista dashboard trees (180 pages) and 4 `web/(livexams)` trees (32 pages) be retained for now or scheduled for a separate Phase 2B removal?
3. **Decision 3 — `src/app/(web)/pages/home/home.tsx`:** Confirm removal of this abandoned 1,223-line file and updating/removing the 3 legacy tests that read it directly.

---

## 10. Recommended Cleanup Phases

- **Phase 1:** Remove ESLint-flagged unused variables/imports, git-tracked root `output*.txt` files, and verified dead components.
- **Phase 2:** Execute mandatory removal of `src/app/dashboards/nclex-rn/**`, `src/app/dashboards/nclex-pn/**`, `src/app/web/(livexams)/nclex-rn/**`, `src/app/web/(livexams)/nclex-pn/**`, and update `programRegistry.ts`, `public-navigation.ts`, and any broken tests.
- **Phase 3:** Consolidate duplicate components/utilities where safe.
- **Phase 4:** Clean up unused `nexus` hooks/API routes while preserving O6.15 backend-driven year/season filtering.
- **Phase 5:** Remove verified unused `package.json` dependencies and `public/` assets.
- **Phase 6:** Final structural review, `tsc`, `lint`, `build`, regression suite, and final report.
