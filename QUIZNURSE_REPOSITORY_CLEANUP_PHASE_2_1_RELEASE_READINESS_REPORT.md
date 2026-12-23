# QUIZNURSE REPOSITORY CLEANUP — PHASE 2.1 RELEASE READINESS REPORT

**Date:** 2026-12-23
**Repository:** `C:\Users\gitau\Documents\Nurvia-Prep`
**Branch:** `main`
**HEAD:** `f3683509115f6fab9d3b59033390a6f33e24477f` (`f368350`)
**Phase 1 Commit:** `32cabe5` (`chore(cleanup): phase 1 dead code, unused deps, and asset removal`)
**Phase 2 Commit:** `f368350` (`chore(cleanup): phase 2 remove legacy nclex dashboards and coupled exam runners`)
**Pre-Cleanup Baseline:** `94a323c` (`94a323cac586f6b7f734fad43a25c1876741bb6d`)
**Production:** `https://www.quiznurse.com`
**Backend:** `https://sanstom.tech`

---

## Final Classification

**B — IMPLEMENTED; MINOR ISSUES**

Phases 1 and 2 are cleanly implemented, verified, and **safe for release and remote synchronization** once authorized. No release blockers or cleanup regressions were found. Two minor, non-blocking items remain documented for optional follow-up:
1. A pre-existing outdated assertion in `tests/phase-qlex-full-replication.test.mjs` (line 85) that predates Phase 1/Phase 2.
2. Unreachable `NCLEX_RN` / `NCLEX_PN` entries in local `SEGMENT_DASHBOARD_MAP` objects across 8 non-NCLEX files.

---

## 1. Git Baseline

- **Current branch:** `main`
- **Current `HEAD`:** `f3683509115f6fab9d3b59033390a6f33e24477f`
- **Recent commit history (`git log -5 --oneline --decorate`):**
  - `f368350` (`HEAD -> main`) `chore(cleanup): phase 2 remove legacy nclex dashboards and coupled exam runners`
  - `32cabe5` `chore(cleanup): phase 1 dead code, unused deps, and asset removal`
  - `94a323c` (`upstream/main`, `upstream/HEAD`, `origin/main`, `origin/HEAD`) `docs(o6.15.1): record authenticated acceptance and cross-page consistency`
  - `0c4a7c7` `test(filters): add O6.15.1 cross-page year/season acceptance suite`
  - `88ec16b` `fix(filters): reconcile invalid Vista year and attempt season selections`
- **Working tree status (`git status --short`):** Clean prior to generating this report; no accidental source modifications or uncommitted changes exist.

---

## 2. Commit Integrity

- **Phase 1 (`32cabe5`):** 50 files changed (`263 insertions(+), 2664 deletions(-)`). Scoped strictly to:
  - Removing abandoned `src/app/(web)/pages/home/home.tsx` and updating 3 dependent test files to assert against `src/app/page.tsx`.
  - Removing ESLint-flagged unused imports/variables in 7 source files.
  - Removing 4 verified dead components (`floating-study-chat.tsx`, `study-set-preview-modal.tsx`, `ThemeToggleButton.tsx`, `SeoHeader.tsx`) and updating 2 dependent tests to verify `src/app/layout.tsx`.
  - Removing 5 git-tracked temporary outputs (`output*.txt`).
  - Uninstalling 13 unused dependencies (`package.json` and `package-lock.json`).
  - Removing 24 unreferenced `public/` assets.
  - Adding `QUIZNURSE_REPOSITORY_CLEANUP_PHASE_0_AUDIT_REPORT.md` and `QUIZNURSE_REPOSITORY_CLEANUP_PHASE_1_REPORT.md`.
- **Phase 2 (`f368350`):** 436 files changed (`119 insertions(+), 168229 deletions(-)`). Scoped strictly to:
  - Removing `src/app/dashboards/nclex-rn/**`, `src/app/dashboards/nclex-pn/**`, `src/app/web/(livexams)/nclex-rn/**`, and `src/app/web/(livexams)/nclex-pn/**`.
  - Repointing `src/app/(web)/pages/exams/nclex-rn/page.tsx` (`/exams?track=RN`) and `src/app/(web)/pages/exams/nclex-pn/page.tsx` (`/exams?track=PN_LPN`).
  - Updating `src/lib/programs/programRegistry.ts`, `src/lib/config/public-navigation.ts`, and `next.config.ts`.
  - Updating 7 test files for the removed NCLEX dashboard/livexam trees.
  - Adding `QUIZNURSE_REPOSITORY_CLEANUP_PHASE_2_REPORT.md` and `QUIZNURSE_REPOSITORY_CLEANUP_REGISTER.md`.
- **`git diff <commit>^ <commit> --check`:** Zero issues in source, config, or test files. Trailing whitespace warnings appear only in the newly added markdown cleanup reports/register.

---

## 3. NCLEX Residual-Reference Findings

Full-repository `git grep` searches were performed for `/dashboards/nclex-rn`, `/dashboards/nclex-pn`, `nclex-rn/vista`, `nclex-pn/vista`, `SKEW_LINE_NCLEX_RN_URL`, `SKEW_LINE_NCLEX_PN_URL`, `NCLEX_RN`, `NCLEX_PN`, and legacy NCLEX dashboard/livexam paths.

### 3.1 Zero Active Dashboard / Livexam / Env References
- **0 matches** in `src/`, `tests/`, `next.config.ts`, and `package.json` for:
  - `/dashboards/nclex-rn`
  - `/dashboards/nclex-pn`
  - `nclex-rn/vista`
  - `nclex-pn/vista`
  - `SKEW_LINE_NCLEX_RN_URL`
  - `SKEW_LINE_NCLEX_PN_URL`
  - `dashboards/nclex`, `web/nclex-rn`, `web/nclex-pn`, `(livexams)/nclex`

### 3.2 Classification of All Remaining Matches

| Location | Match | Classification | Notes |
| --- | --- | --- | --- |
| `src/lib/programs/programRegistry.ts:27,44` | `segment: 'NCLEX_RN'`, `'NCLEX_PN'` | **1. Legitimate native QuizNurse NCLEX functionality** | `dashboardHref` is `/nclex` and `examEntryHref` is `/exams?track=RN` / `/exams?track=PN_LPN`. |
| `src/lib/subscriptions/subscription-entitlements.ts:179` | `clusterSeg === 'NCLEX_RN'` | **1. Legitimate native QuizNurse NCLEX functionality** | Backend entitlement segment matching for RN/PN pathways. |
| `src/app/(web)/pages/exams/nclex-rn/page.tsx:45` & `nclex-pn/page.tsx:45` | `PARENT_NAME = "NCLEX_RN"` / `"NCLEX_PN"` | **1. Legitimate native QuizNurse NCLEX functionality** | Backend program `Segment` identifier for subscription context; practice CTA and `redirectPath` point to `/exams?track=RN` and `/exams?track=PN_LPN`. |
| `src/app/(web)/pages/(more)/blogs/page.tsx:52-53`, `notes/page.tsx:52-53`, `shop/page.tsx:52-53` | `NCLEX_RN: 'nclex-rn'`, `NCLEX_PN: 'nclex-pn'` in local `SEGMENT_DASHBOARD_MAP` | **3. Obsolete dashboard reference (non-blocking)** | `SEGMENT_ORDER` in all three files excludes `NCLEX_RN` and `NCLEX_PN`, so these map entries are unreachable at runtime. |
| `src/app/(web)/pages/create/page.tsx:110-111` | `NCLEX_RN: "nclex-rn"`, `NCLEX_PN: "nclex-pn"` in local `SEGMENT_DASHBOARD_MAP` | **3. Obsolete dashboard reference (non-blocking)** | Scoped to `TARGET_SEGMENT` (`ATI_TEAS`); fallback is `TARGET_PANEL`. |
| `src/app/dashboards/{ati-teas,hesi-a2,lpn-nursing,rn-nursing}/includes/sidebar/partials/left/vista/outline/VistaHierarchyProgramOutline.tsx:16-17` | `NCLEX_RN: 'nclex-rn'`, `NCLEX_PN: 'nclex-pn'` in local `SEGMENT_DASHBOARD_MAP` | **3. Obsolete dashboard reference (non-blocking)** | Matched against `pathname.startsWith('/dashboards/' + slug)`, which cannot match removed NCLEX dashboards. |
| `src/app/dashboards/{ati-teas,hesi-a2,lpn-nursing,rn-nursing}/page.tsx:66-67` | Commented-out `NCLEX_RN` / `NCLEX_PN` lines | **2. Historical / commented code** | Inactive comments. |
| `tests/global-search-parity.test.mjs:27`, `tests/pre-phase-o-refinements.test.mjs:51`, `tests/subject-first-study-library.test.mjs:102-103`, `tests/testimonials-integration-and-eligibility.test.mjs:113` | `NCLEX_RN` / `NCLEX_PN` segment fixtures and exclusion assertions | **1. Legitimate native QuizNurse NCLEX functionality** | Tests verify native search routing (`NCLEX_PN` -> `lpn-nursing`), entrance exclusion, and testimonial filtering. |
| `QUIZNURSE_*.md`, `audit_reports/**`, `docs/replication/**`, `docs/reports/**`, `docs/ui-alignment/**`, `tools/git/integration-manifest.json` | Various historical references to removed dashboard/livexam paths | **2. Historical documentation** | Archival reports, registers, and git integration manifest; not imported or executed at runtime. |

---

## 4. Dependency Removal Verification

- **Removed dependencies (13 packages from `package.json`):** `@lexical/headless`, `@lexical/history`, `@lexical/markdown`, `@lexical/utils`, `@react-jvectormap/core`, `@react-jvectormap/world`, `apexcharts`, `react-apexcharts`, `html2canvas`, `js-cookie`, `@types/js-cookie`, `next-auth`, `photoswipe`, `react-select`, `crypto`.
- **Codebase search (`git grep`):** **0 matches** across `src/`, `tests/`, `next.config.ts`, and `package.json` for any of the removed packages (excluding Node's built-in `crypto` / Web Crypto API).
- **Lockfile & `node_modules` consistency:** `npm ls --depth=0` exited with code `0`, confirming `package.json` and `package-lock.json` / `node_modules` are consistent with zero missing or invalid dependencies.

---

## 5. Asset Removal Verification

- **Removed assets (24 files in `public/`):** `globe.svg`, `next.svg`, `vercel.svg`, `window.svg`, `hero-image.jpeg`, `images/home/{fotoa,fotob,fotoc,fotod,image6,image7,image8,image9}.webp`, `images/home/nursing-banner.avif`, `images/home/whyus.webp`, `images/pages/exams/{ati-teas,certification,cna,ged,nclex-pn,nclex-rn,pre-nursing}/atiteas.png`, `images/pages/exams/lpn-nursing/lpnnurse.png`, `images/pages/exams/rn-nursing/rnnursing.PNG`.
- **Reference search (`git grep`):** **0 matches** across `src/`, `tests/`, `next.config.ts`, and `package.json`.
- **QuizNurse logo & brand checks:** `public/logo/QuizNurse-logo.jpg` (`411,473` bytes) exists on disk, and `tests/quiznurse-brand-and-regression-60.test.mjs` (60/60) + `tests/quiznurse-qn-monogram-integration.test.mjs` (10/10) pass.

---

## 6. Preserved Functionality Verification

Verified both on disk (`src/app/**`) and in the `npm run build` production route manifest:

- **Native NCLEX & Exam Routes:** `/nclex`, `/nclex/study`, `/exams` (supporting `?track=RN` and `?track=PN_LPN`), `/nursing-exams/rn`, `/nursing-exams/lpn`, `/exam-session` — all present on disk and built.
- **Legacy NCLEX Landing Pages:** `/pages/exams/nclex-rn` (`src/app/(web)/pages/exams/nclex-rn/page.tsx`) and `/pages/exams/nclex-pn` (`src/app/(web)/pages/exams/nclex-pn/page.tsx`) — preserved, built, and repointed (`PRACTICE_DESTINATION = "/exams?track=RN"` and `"/exams?track=PN_LPN"` for CTA, `router.push`, and `AuthModal` `redirectPath`).
- **Learner Routes:** All 26 `src/app/learner/**/page.tsx` routes preserved (`account`, `ai-tutor`, `attempt`, `attempt/[id]`, `attempts/[id]`, `calculators`, `care-plans`, `community`, `custom-practice`, `exams`, `flashcards`, `guides`, `history`, `hub`, `library`, `library/[id]`, `my-exams`, `notifications`, `performance`, `planner`, `profile`, `saved-questions`, `settings`, `settings/security`, `subscription`, and root `learner`).
- **Community & Groups:** `/community`, `/forum`, `/groups`, `/pages/social-groups`, `/learner/community`, and `/api/community/**`, `/api/groups/**` preserved.
- **Retained Vista Dashboards & `web/(livexams)`:** `ati-teas`, `hesi-a2`, `lpn-nursing`, and `rn-nursing` dashboard trees and all 32 themed `web/(livexams)` routes (`atlas`, `cascade`, `classic`, `generic`, `glacial`, `orbit`, `pulse`, `zen` across the 4 retained programs) are present on disk and built.
- **Removed Trees Confirmed Absent:** `src/app/dashboards/nclex-rn`, `src/app/dashboards/nclex-pn`, `src/app/web/(livexams)/nclex-rn`, and `src/app/web/(livexams)/nclex-pn` do not exist on disk and are absent from the production build manifest.

---

## 7. Qlex Regression Failure Investigation

- **File:** `tests/phase-qlex-full-replication.test.mjs`
- **Observed behavior:** Checks 1–3 pass (confirming `nclex-rn` and `nclex-pn` dashboards & livexams do not exist, while the 4 retained programs and 32 livexams routes exist, and replicated API routes bridge `nurvia_casto_*` cookies). Fails at line 85 (`assert.match(publicShell, /SeekModal/)`).
- **Root-cause evidence:**
  - `git diff 94a323c HEAD -- src/components/layout/public-shell.tsx` produced **no diff** — `public-shell.tsx` is byte-for-byte identical to the pre-cleanup baseline `94a323c` (last modified in `cff2635`).
  - `PublicShell` delegates navigation rendering to `<Navbar />` (`src/app/(web)/includes/navbar/index.tsx`), which imports and renders `<SeekModal />` (lines 16 and 763). `SeekModal` is also active in `learner-shell.tsx` and the 4 retained Vista dashboard navbars.
- **Classification:** **Pre-existing failure at baseline `94a323c` caused by an outdated test expectation** in `tests/phase-qlex-full-replication.test.mjs:85-86`. **Not** a Phase 1 or Phase 2 regression.

---

## 8. Quality Gate Results

All non-mutating checks were executed against `HEAD` (`f368350`):

- **`npx tsc --noEmit`:** **PASS** (exit code `0`, 0 errors).
- **`npm run lint`:** **PASS** (exit code `0`, 0 errors; pre-existing warnings only).
- **`git diff --check`:** **PASS** (exit code `0`, 0 issues).
- **`npm run build`:** **PASS** (exit code `0`, compiled in 6.8 min, production route manifest verified).
- **Focused Phase 1 & Phase 2 Test Suites (10/10 passed):**
  - `tests/quiznurse-brand-and-regression-60.test.mjs`: **PASS (60/60)**
  - `tests/subject-filters-exam-bodies-tutor-sata.test.mjs`: **PASS**
  - `tests/targeted-functional-corrections.test.mjs`: **PASS**
  - `tests/quiznurse-qn-monogram-integration.test.mjs`: **PASS**
  - `tests/ui-alignment-regression.test.mjs`: **PASS (6/6)**
  - `tests/phase-e-exam-engine.test.mjs`: **PASS (7/7)**
  - `tests/phase-o6-15-1-cross-page-acceptance.test.mjs`: **PASS (5/5)**
  - `tests/phase-o6-15-backend-year-season.test.mjs`: **PASS (4/4)**
  - `tests/phase-o6-6-footer.test.mjs`: **PASS (3/3)**
  - `tests/quiznurse-enhancement-regression.test.mjs`: **PASS**
- *Note:* Only the focused suites above (plus `tests/phase-qlex-full-replication.test.mjs`) were executed in this audit; a full-suite claim is not made.

---

## 9. Remote Divergence

- **`HEAD`:** `f3683509115f6fab9d3b59033390a6f33e24477f`
- **`origin/main`:** `94a323cac586f6b7f734fad43a25c1876741bb6d`
- **`upstream/main`:** `94a323cac586f6b7f734fad43a25c1876741bb6d`
- **`git log --oneline --left-right origin/main...HEAD`:**
  - `> f368350 chore(cleanup): phase 2 remove legacy nclex dashboards and coupled exam runners`
  - `> 32cabe5 chore(cleanup): phase 1 dead code, unused deps, and asset removal`
- **`git log --oneline --left-right upstream/main...HEAD`:**
  - `> f368350 chore(cleanup): phase 2 remove legacy nclex dashboards and coupled exam runners`
  - `> 32cabe5 chore(cleanup): phase 1 dead code, unused deps, and asset removal`
- **Assessment:** Local `main` is strictly ahead of both `origin/main` and `upstream/main` by 2 commits (`32cabe5`, `f368350`). Neither remote contains independent commits, and there is **zero divergence**. Synchronization is a clean fast-forward with no merge, rebase, or force-push required.

---

## 10. Production Release Readiness

**Ready for release upon authorization.** TypeScript, ESLint, production `next build`, dependency/asset audits, and all 10 focused regression suites pass with zero cleanup-induced defects.

---

## 11. Remaining Blockers

**None.** No release blockers were identified.

---

## 12. Recommended Next Action

1. **Authorize and execute fast-forward synchronization** of local `main` (`f368350`) to `origin/main` and `upstream/main`:
   - `git push origin main`
   - `git push upstream main`
2. *(Optional, separate maintenance task)* Update `tests/phase-qlex-full-replication.test.mjs` lines 85–86 to check `src/app/(web)/includes/navbar/index.tsx` for `SeekModal`, and remove the unreachable `NCLEX_RN`/`NCLEX_PN` entries from the local `SEGMENT_DASHBOARD_MAP` objects in `blogs/page.tsx`, `notes/page.tsx`, `shop/page.tsx`, `create/page.tsx`, and the 4 `VistaHierarchyProgramOutline.tsx` files.
