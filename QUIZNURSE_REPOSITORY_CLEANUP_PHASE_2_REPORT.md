# QUIZNURSE / NURVIA-PREP — PHASE 2 REPOSITORY CLEANUP REPORT

**Date:** 2026-12-22  
**Phase 1 Commit:** `32cabe5` (`chore(cleanup): phase 1 dead code, unused deps, and asset removal`)  
**Phase:** Phase 2 — Mandatory NCLEX Dashboard & Route Removal  

---

## 1. Summary of Completed Actions

### 1.1 Mandatory Removal of Legacy NCLEX Dashboards & Coupled Exam Runners
Removed all 4 legacy NCLEX trees completely from disk and Git:
- `src/app/dashboards/nclex-rn/**` (45 pages / 90 files)
- `src/app/dashboards/nclex-pn/**` (45 pages / 90 files)
- `src/app/web/(livexams)/nclex-rn/**` (8 themed exam runner pages + partials)
- `src/app/web/(livexams)/nclex-pn/**` (8 themed exam runner pages + partials)

### 1.2 Legacy NCLEX Landing Pages Preserved & Repointed (Decision 1)
Preserved both SEO landing pages and updated all dashboard/auth destinations to native QuizNurse routes:
- `src/app/(web)/pages/exams/nclex-rn/page.tsx`: Replaced `/dashboards/nclex-rn` CTA, `handleStartPractice` navigation, and `AuthModal` `redirectPath` with `/exams?track=RN`.
- `src/app/(web)/pages/exams/nclex-pn/page.tsx`: Replaced `/dashboards/nclex-pn` CTA, `handleStartPractice` navigation, and `AuthModal` `redirectPath` with `/exams?track=PN_LPN`.

### 1.3 Registry, Navigation & Config Cleanup
- `src/lib/programs/programRegistry.ts`: Repointed `nclex-rn` (`dashboardHref: '/nclex'`, `examEntryHref: '/exams?track=RN'`) and `nclex-pn` (`dashboardHref: '/nclex'`, `examEntryHref: '/exams?track=PN_LPN'`).
- `src/lib/config/public-navigation.ts`: Removed `NCLEX_RN` and `NCLEX_PN` entries from `SEGMENT_DASHBOARD_MAP`.
- `next.config.ts`: Removed `SKEW_LINE_NCLEX_RN_URL` and `SKEW_LINE_NCLEX_PN_URL` env exposures.

### 1.4 Non-NCLEX Dashboards & Native NCLEX Capabilities Preserved (Decision 2)
- Retained `src/app/dashboards/{ati-teas,hesi-a2,lpn-nursing,rn-nursing}/**` (180 pages) and `src/app/web/(livexams)/{ati-teas,hesi-a2,lpn-nursing,rn-nursing}/**` (32 pages) untouched.
- Retained all native QuizNurse NCLEX capabilities (`/nclex`, `/nclex/study`, `/exams`, `/nursing-exams`, `/learner/**`, `/exam-session`, community/groups).
- Recorded unrelated cleanup opportunities (such as `tests/phase-qlex-full-replication.test.mjs` line 85 `SeekModal` pre-existing mismatch and non-NCLEX Vista dashboard consolidation) for separate review.

---

## 2. Phase 2 Verification Results

- `npx next typegen` + `npx tsc --noEmit`: **PASS** (0 errors)
- `npm run lint`: **PASS** (0 errors; pre-existing warnings only)
- `git diff --check`: **PASS** (0 issues)
- `npm run build`: **PASS** (compiled and built cleanly; verified `/dashboards/nclex-rn/**`, `/dashboards/nclex-pn/**`, `/web/nclex-rn/**`, `/web/nclex-pn/**` are absent from the production route manifest while `/pages/exams/nclex-rn`, `/pages/exams/nclex-pn`, `/nclex`, `/exams`, and the 4 retained non-NCLEX Vista trees are built)
- Focused Test Suites:
  - `tests/phase-e-exam-engine.test.mjs`: **PASS (7/7)**
  - `tests/phase-o6-15-1-cross-page-acceptance.test.mjs`: **PASS (5/5)**
  - `tests/phase-o6-15-backend-year-season.test.mjs`: **PASS (4/4)**
  - `tests/phase-o6-6-footer.test.mjs`: **PASS (3/3)**
  - `tests/quiznurse-enhancement-regression.test.mjs`: **PASS (8/8)**
  - `tests/quiznurse-qn-monogram-integration.test.mjs`: **PASS (10/10)**
  - `tests/ui-alignment-regression.test.mjs`: **PASS (6/6)**
  - `tests/phase-qlex-full-replication.test.mjs`: Checks 1–3 **PASS** (including explicit assertion that `nclex-rn` and `nclex-pn` dashboards & livexams do not exist); fails at line 85 on a pre-existing `PublicShell` / `SeekModal` assertion unrelated to Phase 2.

---

## 3. Remote & Release Readiness Status

- `origin` (`https://github.com/de-scientist/Nurvia-Prep.git`) and `upstream` (`https://github.com/rhenisstate-stack/Nurvia-Prep.git`) inspected via `git fetch --dry-run`.
- Local `main` is ahead of `origin/main` and `upstream/main` with the Phase 1 and Phase 2 commits; **not pushed** to deployment-connected `main` pending release authorization.
