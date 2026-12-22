# QUIZNURSE — PHASE O6.15: BACKEND-DRIVEN EXAM YEARS & SEASONS REPORT

## A. Executive Summary

- **Overall Classification:** **B — IMPLEMENTED AND SYNCHRONIZED; LIVE VERIFICATION PARTIALLY BLOCKED** *(Public production UI, live backend contract, and all automated quality gates verified; authenticated `/learner/history`, `/learner/performance`, and `/dashboards/*/vista/...` browser acceptance requires an authorized learner account).*
- **Scope Completed:**
  - Audited all year and season data flows across `api-client.ts`, `year-season-filters.ts`, `strata-filters.ts`, `study-library-view.tsx`, `useAttemptYearSeasonFilters.ts`, `AttemptYearSeasonFilters.tsx`, `learner/history`, `learner/performance`, and all 6 `dashboards/*/vista/assessment/exams/distinct/overview` pages.
  - Hardened backend year validation (`1900..2100`), case-insensitive season deduplication/reconciliation, explicit curriculum-failure surfacing, `forceRefresh` cache bypass on retry, and context-scoped year/season availability (by pathway, category, subject, course, and program).
  - Synchronized dependent season options and stale selection clearing in `StudyLibraryView`, `useAttemptYearSeasonFilters`, and all 6 Vista exam overview pages, plus added Retry buttons and explicit empty/unavailable states.
  - Verified live backend responses, passed all quality gates, pushed feature-scoped commits to `origin/main` and `upstream/main`, and verified production behavior on `https://www.quiznurse.com/learner/library`.
- **Release Date and Time:** `2026-12-22` (~`10:38 UTC` / `13:38 EAT`)

---

## B. Root Cause

1. **Masked backend failures & unvalidated year bounds (`src/lib/api-client.ts`):**
   - `getStudyLibraryFilters()` only returned `success: false` when *all four* parallel calls (`curriculum`, `schools`, `topics`, `sections`) failed. If `curriculum.catalogLoaded` was `false` while `schools` or `topics` succeeded, it returned `success: true` with `academicYears: []` and `seasons: []`, causing `ExaminationYearSeasonFilters` to hide itself (`return null`) instead of surfacing an error state.
   - Year extraction in `getStudyLibraryFilters()`, `resolveAvailableYears()`, and `fetchStrataFilterOptions()` accepted any finite number (including `0` or `-1`) without enforcing `1900..2100`.
2. **Global-only year/season availability (`src/lib/api-client.ts`, `src/components/study/study-library-view.tsx`):**
   - `StudyLibraryView` fetched `getStudyLibraryFilters()` once on mount without scoping to the active `pathway`, `category`, `subject`, `course`, or `program`. Entering a specific subject still displayed global years/seasons from unrelated subjects, leading to empty filter results.
   - `getStudyLibrarySubjects()` checked `item.academicYear` / `item.season` on consolidated `SubjectCardDto` summaries instead of checking the subject's underlying backend exams.
3. **Missing retry & explicit empty states, and case-sensitive reconciliation:**
   - `reconcileYearSeasonSelection()` matched `selectedSeason` case-sensitively, clearing valid URL parameters like `?season=fall` when the backend returned `Fall`.
   - `ExaminationYearSeasonFilters` and `AttemptYearSeasonFilters` lacked Retry controls on error, and `ExaminationYearSeasonFilters` returned `null` on empty metadata instead of rendering an explicit empty/unavailable state.
   - All 6 `dashboards/*/vista/assessment/exams/distinct/overview/page.tsx` views computed `availableSeasons` across all exams rather than scoping to `activeYear`, and did not clear an incompatible `activeSeason` when `activeYear` changed.

**Intended Backend Contract:**
- Backend (`https://sanstom.tech` via `/api/strata/curriculum-index` and `/api/castoline/strata/assessment/exams/list/*`) supplies `year` and `season` attributes on exam records (`StudyLibraryFiltersDto` / `YearSeasonAvailabilityDto` with `academicYears`, `seasons`, and `seasonsByYear`). No separate `AcademicYear` or `Season` backend endpoints exist.

---

## C. Implementation

- **Year & Season Normalization (`src/lib/study-library/year-season-filters.ts`, `src/lib/lexmacasto/strata-filters.ts`):**
  - Added `parseValidExamYear()` enforcing integer 4-digit years in `1900..2100`.
  - Updated `resolveAvailableYears()`, `extractYearSeasonAvailabilityFromRecords()`, and `fetchStrataFilterOptions()` to use `parseValidExamYear()`.
  - Updated `resolveAvailableSeasons()` to deduplicate case-insensitively while preserving first-seen backend casing and ordering.
  - Updated `reconcileYearSeasonSelection()` to match `selectedSeason` case-insensitively and normalize to the backend's exact casing.
- **Backend Data Service (`src/lib/api-client.ts`):**
  - Updated `getStudyLibraryFilters(params?)` to accept `{ forceRefresh, pathway, category, subject, subjectIds, programId, course, program }`, clear caches on `forceRefresh`, fail explicitly when `!curriculum.catalogLoaded`, and scope `academicYears`, `seasons`, and `seasonsByYear` to the active exam discovery context.
  - Updated `getStudyLibrarySubjects()` to match `academicYear` and `season` against each subject's underlying backend exams in `curriculum.examsBySubjectKey`.
- **UI Filter Integration & States (`src/components/study/study-library-view.tsx`, `src/hooks/useAttemptYearSeasonFilters.ts`, `src/components/analytics/AttemptYearSeasonFilters.tsx`, `src/app/learner/history/page.tsx`, `src/app/learner/performance/page.tsx`, and 6 `dashboards/*/vista/assessment/exams/distinct/overview/page.tsx`):**
  - Scoped `getStudyLibraryFilters()` in `StudyLibraryView` to active pathway/category/subject/course/program and reconciled selections automatically.
  - Added Retry buttons (`onRetry`) to `ExaminationYearSeasonFilters` and `AttemptYearSeasonFilters`, and an explicit empty state (`examination-year-season-filters-empty`) when no years/seasons are available.
  - Scoped `availableSeasons` by `activeYear` and auto-cleared incompatible `activeSeason` on year change across all 6 Vista exam overview pages.

---

## D. Live Backend Verification

Inspected live response from `https://www.quiznurse.com/api/strata/curriculum-index` (backed by `https://sanstom.tech`):

- **Total Exams:** `1813`
- **Returned Years:** `2019, 2022, 2023, 2024, 2025, 2026`
- **Returned Seasons:** `Fall, Spring, Summer`
- **Year-to-Season Breakdown:**
  - `2019`: `7` exams, seasons `[Fall, Spring, Summer]`
  - `2022`: `4` exams, seasons `[Fall, Spring]`
  - `2023`: `8` exams, seasons `[Fall, Spring, Summer]`
  - `2024`: `13` exams, seasons `[Fall, Spring, Summer]`
  - `2025`: `1289` exams, seasons `[Fall, Spring, Summer]`
  - `2026`: `492` exams, seasons `[Fall, Spring]`
- **Combined Filter Sample (`2025` + `Fall`):** `682` matching exams.
- **Backend Limitation:** `https://sanstom.tech` exposes `year` and `season` on exam/section records rather than dedicated `AcademicYear`/`Season` endpoints. Authenticated `/api/attempts/history` live verification was not run without learner credentials.

---

## E. Automated Quality Gates

| Gate | Command | Result | Exit Code |
|---|---|---|---|
| Focused Year/Season & Library Suites (4 suites) | `node --test tests/phase-o6-15-backend-year-season.test.mjs tests/backend-driven-year-season-filters.test.mjs tests/o6-7-backend-filters.test.mjs tests/study-library-card-and-dropdown.test.mjs` | **13/13 passed** (`0` failed) | `0` |
| TypeScript | `npx tsc --noEmit` | **0 errors** | `0` |
| ESLint | `npm run lint` | **0 errors** (pre-existing warnings only) | `0` |
| Diff Check | `git diff --check` | **0 issues** | `0` |
| Production Build | `npm run build` | **Succeeded** (`Next.js 15.5.19`) | `0` |

---

## F. Commit History

1. `1d65926` — `docs(o6.14.2): record release execution and production verification` *(preserved and cleanly separated prior O6.14.2 docs)*
2. `779f506` — `fix(exams): harden backend year and season normalization and scoped availability` (`src/lib/study-library/year-season-filters.ts`, `src/lib/lexmacasto/strata-filters.ts`, `src/lib/api-client.ts`)
3. `ce00f9a` — `fix(filters): synchronize backend year/season scoping, retry, and empty states` (`src/components/study/study-library-view.tsx`, `src/hooks/useAttemptYearSeasonFilters.ts`, `src/components/analytics/AttemptYearSeasonFilters.tsx`, `src/app/learner/history/page.tsx`, `src/app/learner/performance/page.tsx`, and 6 `src/app/dashboards/*/vista/assessment/exams/distinct/overview/page.tsx` files)
4. `48e4455` — `test(exams): cover backend-driven year and season behavior` (`tests/phase-o6-15-backend-year-season.test.mjs`)

---

## G. Synchronization

- **Local `main` SHA:** `48e445560cc709c71829d859b3e8e6553a564e0d` *(updated with this report commit)*
- **`origin/main` SHA:** `48e445560cc709c71829d859b3e8e6553a564e0d`
- **`upstream/main` SHA:** `48e445560cc709c71829d859b3e8e6553a564e0d`
- **Working-tree status:** Clean after final documentation commit.

---

## H. Production Verification (`https://www.quiznurse.com/learner/library`)

- **Deployment Status:** Live on `https://www.quiznurse.com` (verified subject-scoped year/season narrowing behavior).
- **Year Filter Acceptance:** Entering **Fundamentals of Nursing** (`175` exams) settled `#exam-filter-year` to `["All Years", "2026", "2025"]`. Selecting `2026` narrowed results to `59 of 59` published examinations.
- **Season Filter Acceptance:** Selecting `2026` dynamically narrowed `#exam-filter-season` to `["All Seasons", "Spring", "Fall"]` (excluding `Summer`).
- **Combined Filter Acceptance:** Selecting `2026` + `Fall` narrowed results to `8 of 8` published examinations, all matching `Fall 2026`. Clearing both restored `100 of 175` (`Page 1 of 2`).
- **Regression Acceptance:** Pathway tabs (`All` 34, `RN` 22, `LPN` 17, `RN EXIT` 8), Category tabs (`ATI Exams-RN` 93, `Examplify-RN` 64), and Exam Search (`"NR226"` -> 6) all functioned without non-auth `>= 400` errors.

---

## I. Outstanding Blockers

1. **Authenticated Routes (`/learner/history`, `/learner/performance`, `/dashboards/*/vista/...`):** Redirected unauthenticated guests to `/sign-in` during public production verification; requires an authorized learner account to verify live authenticated attempt year/season filtering in production.
2. **`StudyLibraryAdvancedFilters` Component:** Not currently mounted in `StudyLibraryView` on `/learner/library` (inline `ExaminationYearSeasonFilters` and `StudyLibraryCategoryTabs` are used instead).

---

## J. Final Classification

**B — IMPLEMENTED AND SYNCHRONIZED; LIVE VERIFICATION PARTIALLY BLOCKED**
