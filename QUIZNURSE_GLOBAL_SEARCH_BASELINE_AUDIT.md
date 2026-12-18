# QuizNurse Global Search — Baseline Audit (Phase 0)

**Date:** 2026-12-18  
**Repository:** `C:\Users\gitau\Documents\Nurvia-Prep`  
**Branch:** `main` (`dab29e3`, ahead 5 of `upstream/main`)

---

## 1. Git & Workspace Reconciliation

- **Active Branch:** `main` (`dab29e3 docs(o6.9.1): add final regression, integration verification, and release readiness report`)
- **Remotes:**
  - `origin`: `https://github.com/de-scientist/Nurvia-Prep.git` (fetch/push)
  - `upstream`: `https://github.com/rhenisstate-stack/Nurvia-Prep.git` (fetch/push)
- **Fetch Status:** `git fetch --all --prune` completed without overwriting local work.
- **Working Tree:** Clean at baseline (no uncommitted changes, no untracked files, `.env*` files untouched).
- **Available npm Scripts (`package.json`):**
  - `dev`: `next dev --turbopack`
  - `build`: `next build`
  - `start`: `next start`
  - `lint`: `next lint`
  - Note: No `test` script is defined in `package.json`; existing regression tests live under `tests/*.test.mjs` and `tests/e2e/*.spec.ts`.

---

## 2. Reference Repository Availability

- **PrepFord Reference Repository:** `C:\Users\gitau\Documents\PrepFord-N`
- **Status:** Available locally (`main` at `a666b78`).
- **Remotes:** `origin` (`de-scientist/PrepFord-N.git`), `upstream` (`rhenisstate-stack/PrepFord.git`).

---

## 3. Existing QuizNurse Global Search Architecture

QuizNurse currently has **two** parallel search surfaces:

1. **Seek Engine (`/web/(web)/pages/seek` & `SeekModal`):**
   - `src/app/(web)/pages/seek/page.tsx` (851 lines) — Full Seek page using `seekService` (`/api/seek`).
   - `src/components/common/modals/seek/SeekModal.tsx` (233 lines) — Modal dialog querying `/api/seek` (`fetchtype=absolute` or `distinct`).
   - `src/lib/services/seek/seekService.ts` (282 lines) — Client service for `/api/seek` (`absolute`, `distinct`, `suggest`, `history`, `clearHistory`, `recordHistory`, `core`).
   - `src/app/api/seek/route.ts` (210 lines) — BFF route proxying `/seek/*` to LexmaCasto backend and supplementing results with `getAuthorizedStudyLibraryIndex`.
   - `src/lib/search/search-normalization.ts` (183 lines) — Normalization, scoring, and item extraction (`extractSeekItems`).
   - `src/lib/utils/data/SearchBar.tsx` — Legacy/utility search bar component.

2. **QuizNurse Public/Global Search (`/search` & `GlobalSearchAutocomplete`):**
   - `src/app/search/page.tsx` (335 lines) & `src/app/search/layout.tsx` — Dedicated `/search` page backed by `/api/search/global` (`searchGlobalContent` in `src/lib/search/search-service.ts`).
   - `src/components/search/GlobalSearchAutocomplete.tsx` (299 lines) — Autocomplete input backed by `/api/search/suggestions` (`src/app/api/search/suggestions/route.ts`).
   - `src/app/api/search/global/route.ts` — Global search API route.
   - `src/app/api/search/suggestions/route.ts` — Suggestions API route.

3. **Existing Search Tests:**
   - `tests/navigation-search-keyboard-branding.test.mjs`
   - `tests/phase-m-n-o-workspace-dashboard-search.test.mjs`

---

## 4. Baseline Observations

- QuizNurse already has a substantial Seek backend integration (`/api/seek` + `seekService` + `src/app/(web)/pages/seek/page.tsx`) **and** a public `/search` + `GlobalSearchAutocomplete` system.
- `SeekModal.tsx` in QuizNurse is currently a 233-line modal that calls `/api/seek` directly without `seekBrandConfig`, `SeekResultCard`, search history/recent searches, suggestions, or advanced controls.
- `src/app/(web)/pages/seek/page.tsx` in QuizNurse has `DEFAULT_DASHBOARD = "ati-teas"` hardcoded (and lacks `seekBrandConfig.ts` / `SeekResultCard.tsx` shared architecture).
- Next step (Phase 1): Audit the PrepFord reference implementation in `C:\Users\gitau\Documents\PrepFord-N` to document exact functional parity targets.
