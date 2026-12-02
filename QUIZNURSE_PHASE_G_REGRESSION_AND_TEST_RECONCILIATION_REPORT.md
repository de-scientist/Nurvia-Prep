# QUIZNURSE — PHASE G REGRESSION AND TEST RECONCILIATION REPORT

**Date:** 2026-12-02  
**Product:** QuizNurse (`https://www.quiznurse.com`)  
**Repository:** `C:\Users\gitau\Documents\Nurvia-Prep`  
**Base Commit:** `82e893d6f0f54b119581c1a05114612f7f0c0d14` (+ uncommitted Phase F changes)

---

## 1. Phase F Test-Count Reconciliation (Discrepancy Resolved)

The Phase F final report contained two reporting ambiguities:
1. It stated `65/81 = 60/76 baseline + 5/5 new Phase F suites`, which appeared inconsistent with the 37+ individual assertions inside the five Phase F files.
2. It reported `tests/phase-f-google-authentication.test.mjs` as `13/13` when it actually executes **14** internal assertions.

### Evidence-Backed Arithmetic

| Metric Layer | Baseline (`82e893d`) | Phase F Additions | Combined Total | Explanation |
|---|---:|---:|---:|---|
| **Test Files (`tests/*.test.mjs`)** | `76` files (`60` pass, `16` fail/timeout) | `5` files (`5/5` pass) | **`81` files (`65` pass, `16` fail)** | `node --test` counts standalone script files (without `node:test` `test()` blocks) as **1 top-level entry per file**. All 5 Phase F files are standalone assertion scripts. |
| **`node --test tests/*.test.mjs` Runner Output** | `185` runner entries (`169` pass, `16` fail) | `5` runner entries (`5/5` pass) | **`190` runner tests (`174` pass, `16` fail, `29` suites)** | Some baseline files use `node:test`'s `describe()`/`test()` API (expanding into multiple runner entries and 29 suites), while standalone script files count as 1 runner entry each. |
| **Phase F Internal Assertions** | — | **`38` assertions (`38/38` pass)** | **`38/38` pass** | `14` (google-authentication) + `7` (auth-session-security) + `6` (auth-redirect-continuity) + `6` (production-configuration) + `5` (subscription-readiness) = **`38`** (not 37). |

`QUIZNURSE_PHASE_F_FINAL_VERIFICATION_AND_ACCEPTANCE_REPORT.md` has been updated with these exact reconciled figures.

---

## 2. Exact Commands Executed & Results

### 2.1 Static Analysis, Diff Hygiene & Production Build

| Command | Exit Code | Result | Notes |
|---|---:|---|---|
| `git diff --check` | `0` | **PASS** | Zero whitespace errors (only CRLF/LF git warnings on Windows) |
| `npm run lint` | `0` | **PASS** | 0 ESLint errors (pre-existing warnings only) |
| `$env:SKEW_LINE_DOTNET_BASE_URL="https://explicitbackend.com"; $env:SKEW_LINE_APP_DOMAIN="https://www.quiznurse.com"; npm run build` | `0` | **PASS** | Compiled in 5.6 min, linted, typechecked, and prerendered cleanly |
| `npx tsc --noEmit` *(pre-build, stale `.next/types`)* | `2` | **FAIL (stale cache)** | `TS6053` missing `.next/types/...` before `next build` regenerated types |
| `npx tsc --noEmit` *(post-build, fresh `.next/types`)* | `0` | **PASS** | **0 TypeScript errors** |

### 2.2 Targeted Phase F Suites

Command:
```powershell
node --test tests/phase-f-google-authentication.test.mjs tests/phase-f-auth-session-security.test.mjs tests/phase-f-auth-redirect-continuity.test.mjs tests/phase-f-production-configuration.test.mjs tests/phase-f-subscription-readiness.test.mjs
```
- **Exit Code:** `0`
- **Runner Summary:** `tests 5`, `suites 0`, `pass 5`, `fail 0`, `duration_ms 8836.7`
- **Internal Assertions:**
  - `tests/phase-f-google-authentication.test.mjs`: **14/14 PASS**
  - `tests/phase-f-auth-session-security.test.mjs`: **7/7 PASS**
  - `tests/phase-f-auth-redirect-continuity.test.mjs`: **6/6 PASS**
  - `tests/phase-f-production-configuration.test.mjs`: **6/6 PASS**
  - `tests/phase-f-subscription-readiness.test.mjs`: **5/5 PASS**
  - **Total:** **38/38 internal assertions PASS**

### 2.3 Full Node Test Suite

Command:
```powershell
node --test tests/*.test.mjs
```
- **Exit Code:** `1` (due to 16 pre-existing baseline failures)
- **Runner Summary:** `tests 190`, `suites 29`, `pass 174`, `fail 16`, `cancelled 0`, `skipped 0`, `todo 0`, `duration_ms 147573.1`
- **File-Level Summary:** `65/81` test files passed (`60/76` baseline + `5/5` Phase F); `16` pre-existing baseline files failed; **`0` new failures introduced**.

---

## 3. Classification of All 16 Failing Baseline Test Files

All 16 failing files are tracked baseline files from commit `82e893d` (verified via `git ls-files`) and reflect pre-existing test drift prior to Phase F:

1. `tests/auth-handlers-integration.test.mjs` *(147.2s — corresponds to the historical "1 timed out" in per-file timeout runs; failed assertions 5b, 7, 7a, 7b, 7c, 8, 10)*
2. `tests/authoritative-learner-access-control-50-matrix.test.mjs` *(pre-existing static source regex assertions on `SubjectCard` / subscription checks)*
3. `tests/authoritative-learner-journey-50-specification.test.mjs` *(pre-existing static assertions 14, 28)*
4. `tests/exit-exam-provider-grouping-and-ordering.test.mjs` *(pre-existing pagination reset assertion)*
5. `tests/exit-exams-ati-hesi-filters.test.mjs` *(pre-existing `'All'` filter chip assertion)*
6. `tests/guest-access-and-examination-security.test.mjs` *(pre-existing static assertions A5, C3, C5)*
7. `tests/learner-access-gates-and-subscriptions.test.mjs` *(pre-existing `LearnerVerificationModal` / `ValidateClient` assertions 5, 7)*
8. `tests/mandatory-user-journey-regression-34.test.mjs` *(pre-existing `SubjectCard` assertion 10)*
9. `tests/phase-3-10-learner-filters-and-menu.test.mjs` *(pre-existing `ExitPredictor` regex assertion)*
10. `tests/phase-3-9-dashboard-and-public-routes.test.mjs` *(pre-existing `rawUser.profile.profilePicture` regex assertion)*
11. `tests/phase-e-exam-engine.test.mjs` *(pre-existing `nurvia_casto_` regex assertion)*
12. `tests/quiznurse-brand-and-regression-60.test.mjs` *(pre-existing assertions 2, 3, 39, 45)*
13. `tests/remote-api-config.test.mjs` *(pre-existing error-message regex `/NURVIA backend URL is not configured/` vs updated `"QuizNurse backend URL is not configured"`)*
14. `tests/targeted-functional-corrections.test.mjs` *(pre-existing assertion expecting Assessment mode not to show immediate feedback, superseded by Phase E2-B)*
15. `tests/ui-alignment-regression.test.mjs` *(pre-existing `--brand-navy: #142B4A` CSS token assertion)*
16. `tests/workstream-2-exam-body-all-filter-and-tutor-mode-styling.test.mjs` *(pre-existing `h-7.5` styling assertion)*

---

## 4. Live Production Browser Acceptance Results (`https://www.quiznurse.com`)

Verified read-only on `https://www.quiznurse.com` (host-verified origin: `https://www.quiznurse.com`, `blocked_origins: none`):

| Area | Result | Evidence |
|---|---|---|
| **Homepage (`/`)** | **PASS** | HTTP `200`, title `QuizNurse — Nursing Examination Preparation Platform`, Quick Practice interactive widget (Pharmacology warfarin Q1/3), RN/LPN/Exit track cards, study modes (`Review`, `Exam`, `Tutor`), NGN section visible. |
| **Public Learner Library (`/learner/library`)** | **PASS** | HTTP `200` for guests, `All Pathways`, `RN`, `LPN`, `RN Exit`, `LPN Exit` tabs visible, 30 published subjects populated with RN & LPN exam counts, `/api/strata/*` endpoints returned `200`. *(Minor copy notes: duplicate `"published published"`, `"1 exams"` pluralization; guest 401 auth checks log 3 console errors.)* |
| **Protected-Route Redirect Continuity** | **PASS** | Guest navigation to `/exam-session?examId=101&mode=Tutor` redirected cleanly to `/sign-in?returnTo=%2Fexam-session%3FexamId%3D101%26mode%3DTutor`; `Create your learner account` link preserved the exact `returnTo`. |
| **Sign-In Page (`/sign-in`)** | **PASS** | `Continue with Google`, email/password inputs, remember-me checkbox, and submit CTA visible and unclipped. Light/dark theme toggle verified. *(Minor UI notes: at 320–375px the `QuizNurse Learner Sanctuary` badge wraps onto 3 lines near the wordmark; dark-mode link contrast on teal links is low; `/nclex` RSC prefetch logs a CORS preflight error before falling back to browser navigation.)* |
| **Responsive Layout (8 Viewports)** | **PASS** | `0px` horizontal overflow across all 8 required viewports: `320px`, `375px`, `390px`, `430px`, `768px`, `1024px`, `1280px`, `1440px`. |
| **Live Authenticated Flows (Google / Email / Exam / Tutor / Subscription)** | **NOT EXECUTED** | No authorized live test-account credentials available in workspace; preserved as unverified live acceptance items. |
