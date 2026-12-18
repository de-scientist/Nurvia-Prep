# QUIZNURSE — BACKEND-DRIVEN EXAM YEAR & SEASON FILTERS REPORT

## 1. Existing Filter Architecture

Prior to this change:
- **Study Library (`/learner/exams`, `/learner/library`)**: Already used backend-driven year/season filter helpers in `src/lib/study-library/year-season-filters.ts` (`resolveAvailableYears`, `resolveAvailableSeasons`, `reconcileYearSeasonSelection`) integrated into `StudyLibraryView` (`src/components/study/study-library-view.tsx`) and `StudyLibraryAdvancedFilters` (`src/components/study/StudyLibraryAdvancedFilters.tsx`).
- **Assessment History (`/learner/history`)**: Had no Year or Season filter controls, and `ExamAttemptSummaryDto` did not include `academicYear` or `season`.
- **Performance Analytics (`/learner/performance`)**: Had status (`All` / `Completed` / `InProgress`) and subject filters on `#attempt-history`, with no Year or Season filter controls.
- **BFF Attempt History Endpoint (`/api/attempts/history`)**: Mapped `LexmaCastoExamResultRaw` items to `ExamAttemptSummaryDto` without extracting or enriching `academicYear` / `season`, without filtering by year/season query parameters, and without returning availability metadata.

## 2. Backend Endpoint & Availability Source

The LexmaCasto/Strata backend does **not** expose dedicated `/AcademicYear` or `/Season` endpoints (documented in `src/lib/lexmacasto/contracts.ts`). Instead, year and season availability is derived server-side/BFF-side from the authoritative examination records:
- **Server-side BFF (`/api/attempts/history`)**: Calls `getAuthorizedStudyLibraryIndex(siteMeta, learner.session)` (`src/lib/lexmacasto/study-library-index.ts`) to read `index.allAuthorizedExams` and `index.examsById`, extracting `filterMetadata: { academicYears, seasons, seasonsByYear }` via `extractYearSeasonAvailabilityFromRecords()`.
- **Client fallback (`nurviaApi.getStudyLibraryFilters()`)**: If `filterMetadata` is absent from an `/api/attempts/history` response, `useAttemptYearSeasonFilters` queries `nurviaApi.getStudyLibraryFilters()` through the existing BFF/Strata integration.

## 3. Actual Backend Contract & Relevant Fields

- **Examination record fields**: `academicYear` / `year` (4-digit integer or string) and `season` / `term` (string).
- **Attempt result fields (`LexmaCastoExamResultRaw`)**: `academicYear`, `year`, `season`, `term`, or nested `examDetail.academicYear`, `examDetail.year`, `examDetail.season`, `examDetail.term`, enriched against `index.examsById` by `examId` when absent on the attempt result.
- **BFF Response Contract (`GET /api/attempts/history`)**:
  - Query parameters added: `academicYear` (or `year`) and `season`.
  - Response DTO fields added to `ExamAttemptSummaryDto`: `academicYear?: number | null`, `season?: string | null`.
  - Response envelope field added to `ApiResponse<T>`: `filterMetadata?: YearSeasonAvailabilityDto` (`{ academicYears: number[]; seasons: string[]; seasonsByYear?: Record<string, string[]> }`).

## 4. Current Available Years

- **Backend-confirmed current exam years (per specification)**: `2019, 2022, 2024, 2025, 2026` (rendered descending as `2026, 2025, 2024, 2022, 2019`; `2020`, `2021`, `2023` are not generated).
- **Live local environment note**: In this local environment, upstream Strata endpoints returned `502 Bad Gateway` / `503 Service Unavailable`, so live year/season lists could not be retrieved from the remote backend during local browser verification.

## 5. Current Available Seasons

- **Backend-confirmed current seasons (per specification)**: `Fall, Spring, Summer`.
- The frontend does not hardcode these values; any season returned by the backend (including new seasons) is rendered dynamically in backend order.

## 6. Year-Specific Season Availability

- **Supported**: `extractYearSeasonAvailabilityFromRecords()` and `nurviaApi.getStudyLibraryFilters()` build `seasonsByYear: Record<string, string[]>` from actual backend examination records.
- `resolveAvailableSeasons({ seasons, seasonsByYear, selectedYear })` filters seasons to `seasonsByYear[selectedYear]` when `seasonsByYear` is supplied (returning `[]` if the selected year has no seasons in `seasonsByYear`), and falls back to global `seasons` only when `seasonsByYear` is not supplied.
- `reconcileYearSeasonSelection()` automatically clears an incompatible selected season when the user switches to a year where that season is unavailable.

## 7. Frontend Components, Hooks & Routes Changed

- [`src/lib/study-library/year-season-filters.ts`](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/lib/study-library/year-season-filters.ts) — Refined `resolveAvailableSeasons` for year-specific maps; added `extractYearSeasonAvailabilityFromRecords` and `filterAttemptsByYearAndSeason`.
- [`src/lib/api-types.ts`](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/lib/api-types.ts) — Added `YearSeasonAvailabilityDto`, `ApiResponse.filterMetadata`, and `ExamAttemptSummaryDto.academicYear` / `season`.
- [`src/app/api/attempts/history/route.ts`](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/app/api/attempts/history/route.ts) — Extracted/enriched `academicYear` and `season` on attempts, attached `filterMetadata` from `getAuthorizedStudyLibraryIndex`, and filtered by `academicYear`/`season` query params.
- [`src/lib/api-client.ts`](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/lib/api-client.ts) — Added optional `academicYear` and `season` parameters to `getAttemptHistory`.
- [`src/components/analytics/AttemptYearSeasonFilters.tsx`](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/components/analytics/AttemptYearSeasonFilters.tsx) — Shared accessible Year & Season filter UI with loading, empty, error, and clear states.
- [`src/hooks/useAttemptYearSeasonFilters.ts`](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/hooks/useAttemptYearSeasonFilters.ts) — Shared filter state hook with selection reconciliation and stale-response guards.
- [`src/app/learner/history/page.tsx`](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/app/learner/history/page.tsx) — Integrated `AttemptYearSeasonFilters` and `useAttemptYearSeasonFilters` with sequence-guarded re-fetching and year/season metadata display.
- [`src/app/learner/performance/page.tsx`](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/app/learner/performance/page.tsx) — Integrated `AttemptYearSeasonFilters` and `useAttemptYearSeasonFilters`, sequence-guarded fetching, and empty-filter recovery state.

## 8. Hardcoded Filter Configuration Removed / Verified Absent

- Verified via repository-wide search and automated tests that `AttemptHistoryPage`, `PerformancePage`, `AttemptYearSeasonFilters`, `useAttemptYearSeasonFilters`, `StudyLibraryView`, and `StudyLibraryAdvancedFilters` contain no hardcoded year arrays, no `Array.from()` year ranges, no hardcoded season lists (`Fall`/`Spring`/`Summer`), and no fabricated fallback options.

## 9. Error and Empty-State Handling

- **Loading**: Year and Season `<select>` controls are disabled with `"Loading…"` while metadata is being retrieved.
- **Empty availability**: Displays `"No years available"` / `"No seasons available"` on disabled controls without fabricating options.
- **API failure**: Displays `Year and season filters are temporarily unavailable.` (`data-testid="attempt-year-season-filters-error"`) without fabricating options.
- **No matching attempts**: Displays an understandable empty state with a `Clear Filters` button.
- **Historical record preservation**: Clearing filters (`''`, `''`) returns all historical records, including `InProgress`/`Created` attempts and records outside current availability metadata.

## 10. Automated Test Results

- `node --test tests/backend-driven-year-season-filters.test.mjs` — **6/6 passed** (mocked/deterministic unit & contract tests).
- `node --test tests/o6-7-backend-filters.test.mjs tests/o6-7-dashboard-and-performance.test.mjs tests/o6-9-production-readiness-and-journey.test.mjs` — **8/8 passed**.
- `npx tsc --noEmit` — **Passed** (exit code 0, 0 errors).
- `npm run lint` — **Passed** (exit code 0, 0 errors; pre-existing warnings in unrelated files only).
- `npm run build` — **Passed** (exit code 0, production build succeeded).
- `git diff --check` — **Passed** (exit code 0).

## 11. Browser Verification Results

- Verified against local production server (`npm run start` at `http://localhost:3000`):
  - `/learner/exams`, `/learner/history`, and `/learner/performance` correctly enforce authentication and redirect unauthenticated requests to `/sign-in` (`GET /api/auth/me -> 401`).
  - `/learner/library` (guest-accessible) rendered without console errors, and when upstream `/api/strata/*` endpoints returned `502`/`503` in this local environment, no fabricated year or season options appeared.

## 12. Live Backend Verification Status

- **Not live-verified in this session**: Unauthenticated browser navigation could not access authenticated `/learner/history` or `/learner/performance` pages, and upstream Strata endpoints returned `502`/`503` from the local environment. All functional filter assertions in automated tests used deterministic mocked data, clearly separated from live backend verification.

## 13. Outstanding Backend Limitations

1. The LexmaCasto/Strata backend does not expose dedicated `/AcademicYear` or `/Season` metadata endpoints; availability is derived from authorized examination records (`getAuthorizedStudyLibraryIndex`).
2. `examResults` records may not always carry `year`/`season` directly on every result item; `/api/attempts/history` enriches them from `index.examsById` when available.

## Distinction Summary

- **Backend-confirmed availability**: `[2019, 2022, 2024, 2025, 2026]` and `['Fall', 'Spring', 'Summer']` per current backend specification; derived dynamically from backend examination records.
- **Mocked test data**: Used in `tests/backend-driven-year-season-filters.test.mjs` and `tests/o6-7-backend-filters.test.mjs` for deterministic regression testing.
- **Historical records**: Preserved intact in `/api/attempts/history`, `/learner/history`, and `/learner/performance` regardless of current availability metadata.
- **Unsupported/unavailable backend functionality**: Dedicated `/AcademicYear` and `/Season` endpoints do not exist; local upstream Strata calls returned 502/503 during unauthenticated local browser testing.
