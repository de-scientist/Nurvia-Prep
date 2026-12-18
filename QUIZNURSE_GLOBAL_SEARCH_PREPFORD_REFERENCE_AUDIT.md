# QuizNurse Global Search — PrepFord Reference Audit (Phase 1)

**Date:** 2026-12-18  
**Reference Repository:** `C:\Users\gitau\Documents\PrepFord-N` (branch `main`, commit `a666b78`)  
**Scope:** Behavioral and architectural audit of PrepFord global search (excluding PrepFord branding/copy).

---

## 1. Inspected Reference Files

- `PREPFORD_N_SHARED_GLOBAL_SEARCH_IMPLEMENTATION_REPORT.md`
- `src/components/search/seekBrandConfig.ts`
- `src/components/search/SeekResultCard.tsx`
- `src/components/common/modals/seek/SeekModal.tsx`
- `src/app/(web)/pages/seek/page.tsx`
- `src/components/dashboards/learner/PrepFordWorkspaceNav.tsx`
- `src/lib/services/seek/seekService.ts`
- `src/app/api/seek/route.ts`
- `tests/shared-global-search.test.ts`

---

## 2. Core Search Engine & BFF Contract (`seekService.ts` & `/api/seek`)

- **Service:** `src/lib/services/seek/seekService.ts`
  - **Modes (`SeekMode`):** `"core"` (Exams & Questions), `"absolute"` (Everywhere), `"distinct"` (Specific item scope).
  - **28 Scopes (`SEEK_GROUPS`):** `program`, `course`, `subject`, `unit`, `topic`, `lesson`, `concept`, `fact`, `exam`, `assessment`, `section`, `question`, `diy_exam`, `content`, `category`, `subcategory`, `domain`, `institution`, `school`, `department`, `division`, `cohort`, `class`, `chat`, `event`, `media`, `space`, `forum_user`.
  - **Sort (`SeekSort`):** `"relevance" | "name" | "newest" | "rating"`.
  - **Filters (`SeekFilters`):** `sort`, `featured`, `free`, `status`, `type`, `level`, `difficulty`.
  - **Methods:**
    - `seekService.search(params)` — calls `/api/seek` with `fetchtype` (`absolute` or `distinct`), `Query`, `Scope`, `SkewPage`, `SkewPerPage`, `SortBy`, filter params, `record`, plus 60s in-memory cache (`CACHE_MAX = 120`).
    - `seekService.suggest(q, limit)` — calls `/api/seek?fetchtype=suggest&q=...&limit=...` with 60s cache.
    - `seekService.history()` — calls `GET /api/seek?fetchtype=history`.
    - `seekService.clearHistory()` — calls `DELETE /api/seek?fetchtype=history`.
  - **Response Metadata (`SeekResponse`):** `seekType`, `query`, `skewTotal`, `skewPage`, `skewPerPage`, `tookMs`, `totals` (per-scope counts), `didYouMean`, `suggestions`, `groups`, and top-level scope arrays (`items`, `courses`, `subjects`, `units`, `topics`, `lessons`, `concepts`, `facts`, `exams`, `assessments`, `sections`, `questions`).

---

## 3. Shared Brand Config & Pathway Routing (`seekBrandConfig.ts`)

- **Constants:**
  - `SEEK_DEBOUNCE_MS = 250`
  - `SEEK_SUGGEST_DEBOUNCE_MS = 120`
  - `SEEK_PER_PAGE = 20`
  - `SEEK_MIN_RECORD_LENGTH = 3`
  - `SEEK_LATEST_SENTINEL = "__latest__"`
  - `SEEK_LATEST_WORDS` (30+ phrases like `"new"`, `"latest"`, `"new exam"`, `"new questions"`, etc.)
  - `SEEK_EXAM_MODES = ["Tutor", "Practice", "Exam", "Test", "Adaptive"]`
- **Theme Contract (`SeekBrandTheme`):**
  - Separates `brandName`, `primaryButtonClass`, `secondaryHoverClass`, `focusBorderClass`, `accentTextClass`, `accentBadgeClass`, `headerBgClass`, `activeChipClass`.
  - PrepFord uses `#0A6265` / `#193B42` / `#F1F6F4` / `#D6E9E3` (not to be copied into QuizNurse).
- **Pathway-Aware Destination Resolution (`resolveSeekDashboard` & `buildSeekHref`):**
  - Inspects `item.programName`, `item.segment`, `item.name` for PN vs RN indicators so PN items route to PN dashboards/exams and RN items route to RN dashboards/exams.
  - Builds routes for `program`, `course`, `subject`, `exam`, and `question` (using `examGuidId` + `target=${id}` and selected `mode`).

---

## 4. Result Card (`SeekResultCard.tsx`)

- **Visual & Metadata:**
  - Featured indicator (`item.isFeatured` → amber Star).
  - `New` badge for exams created within the last 14 days (`item.createdAt`).
  - Question count pill (`item.totalQuestions` → `${count} Questions`).
  - Breadcrumb trail (`programName` → `courseName` → `subjectName` → `examTitle` for questions) with horizontal scroll.
  - Description (for non-exam/non-question items) and metadata chips (`season`, `year`, `difficulty`, `status`, `segment`, `fragment`).
- **Actions:**
  - Exam mode selector (`Tutor`, `Practice`, `Exam`, `Test`, `Adaptive`) on desktop (`md:block`) for `exam` and `question` scopes.
  - `Open` button (navigates to `href`, also card click & `Enter` key + `router.prefetch` on hover).
  - `Share` button (`navigator.share` with clipboard fallback).
  - `Copy` button (copies full URL with `Copied` feedback state).

---

## 5. Search Modal (`SeekModal.tsx`) & Dedicated Page (`pages/seek/page.tsx`)

- **Global Access:**
  - Triggered from `PrepFordWorkspaceNav.tsx` (`data-testid="workspace-search-trigger"`).
  - Supports both `open` and `isOpen` props, `theme` prop, Escape-to-close (closing the `"new"` intent modal first if open), body scroll lock, and auto-focus on input.
- **Live Search & Suggestions:**
  - 250ms debounced search; 120ms debounced live suggestions (`seekService.suggest(q, 8)`).
  - Clicking a suggestion populates query and switches to `distinct` mode + suggested `scope` when valid.
  - Request sequence counter (`reqId.current`, `suggestReq.current`) + `lastKey.current` deduplication prevent stale responses and duplicate requests.
  - Distinct loading, error, empty (with `didYouMean` clickable pills), and unauthenticated prompt states.
- **Search History / Recent Searches:**
  - Loaded via `seekService.history()` on open/mount; displayed when query is empty.
  - History button in header clears query to return to Recent Searches.
  - `Clear all` button calls `seekService.clearHistory()`.
  - Clicking a history entry restores `query`, `seekType` (`distinct` vs `core`), and `scope`.
- **"What's New" Intent Prompt:**
  - Typing `"new"`, `"latest"`, `"new exams"`, etc. opens a sub-dialog offering `New Exams` (Newest First), `New Questions` (Newest First), or `No, Just Search For "<query>"`.
- **Advanced Search:**
  - `advanced` toggle reveals mode pills: `📝 Exams & Questions` (`core`), `🌐 Everywhere` (`absolute`), `🎯 Specific item` (`distinct`).
  - When `distinct` is active, reveals all 28 `SEEK_GROUPS` scope chips.
- **Result Counts, Duration & Pagination:**
  - Header summary: `{skewTotal} result(s) · {tookMs} ms · {mode/scope}`.
  - Per-group counts (`totals[g.scope]`) and `Show all in {label} →` refine button in `absolute` mode.
  - `Prev` / `Next` pagination in `distinct` mode (`Page X of Y`).
