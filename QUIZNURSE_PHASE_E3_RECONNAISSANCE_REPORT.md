# QUIZNURSE — PHASE E3 RECONNAISSANCE REPORT
## Pre-Implementation Repository Audit & Root-Cause Analysis

**Repository:** `C:\Users\gitau\Documents\Nurvia-Prep`  
**Branch:** `main` (`main...upstream/main`)  
**Baseline Commit (HEAD):** `15cec0d8e031a7bcecc97294064ec6ed1d1bfe66` (`feat(quiznurse): complete learner UX and responsive experience`)  
**Git Remotes:**
- `origin`: `https://github.com/de-scientist/Nurvia-Prep.git`
- `upstream`: `https://github.com/rhenisstate-stack/Nurvia-Prep.git`

---

## 1. Working-Tree State (Preserved Intact)

No files were modified, discarded, reset, or cleaned during reconnaissance. Current uncommitted Phase E2-B work in the working tree:

- **Tracked modifications (5 E2-B files):**
  - `src/components/exam/ContextualTutorWorkspace.tsx`
  - `src/components/exam/ReviewWorkspace.tsx`
  - `src/components/exam/RichQuestionContent.tsx`
  - `src/components/exam/TutorModePanel.tsx`
  - `src/components/exam/renderers/ReviewRationaleBox.tsx`
- **Untracked files (2 E2-B files):**
  - `QUIZNURSE_PHASE_E2B_VERIFICATION_AND_CLOSURE_REPORT.md`
  - `tests/phase-e2b-rationale-and-explanation-panels.test.mjs`

---

## 2. Defect-by-Defect Forensic Root-Cause Analysis

### Priority 1 — Clinical Answer Classification (Highest Priority)
- **Reported Symptom:** Correct answer options are labeled `"Distractor"` in `Option & Distractor Breakdown` (`ReviewRationaleBox` and `TutorModePanel`) because `opt.isCorrect` arrives as `false`.
- **Traced Data Flow:**
  1. Strata/LexmaCasto backend returns `q.questionOptions[]` (where `opt.isCorrect` is `false` or omitted) alongside `q.questionCorrectAnswers[]` (which carries `{ questionOptionId, isCorrect: true, description }`).
  2. `src/lib/content/html-normalizer.ts` (`extractQuestionOptions`, lines 338–345):
     ```ts
     const isCorrect = Boolean(
       opt.isCorrect ??
         opt.correct ??
         opt.isAnswer ??
         opt.state === 'correct' ??
         matchingCorrectRecord?.isCorrect ??
         false
     );
     ```
     **Root Cause #1 (BFF/Normalization Defect):**
     - `opt.state === 'correct'` evaluates to a boolean (`false`), never `null`/`undefined`, so the nullish coalescing chain `??` **always short-circuits before `matchingCorrectRecord?.isCorrect` is ever evaluated** (dead code).
     - Even earlier in the chain, when Strata sets `opt.isCorrect: false` on `questionOptions[]`, `false ?? ...` short-circuits immediately to `false` and ignores `questionCorrectAnswers[]`.
  3. `src/lib/attempts/live-exam-loader.ts` (`mapStrataQuestion`, lines 480–550):
     `hydrateCorrectAnswerMeta()` correctly reads `q.questionCorrectAnswers[]` into `correctAnswerMeta.correctOptionIds`, **but never synchronizes `options[i].isCorrect = true`** back onto `StoredAttemptQuestion.options`.
  4. `SingleChoiceRenderer.tsx` (lines 72–75) and `MultipleResponseRenderer.tsx` (lines 135–138) check `opt.isCorrect === true || correctIds.includes(opt.id)`, so inline option cards showed `"Correct Answer ✓"`, whereas `ReviewRationaleBox.tsx` (lines 249–302) and `TutorModePanel.tsx` (lines 474–522) checked only `opt.isCorrect`, labeling correct keys as `"Distractor"`.
- **Responsible Layer:** BFF question-normalization layer (`html-normalizer.ts` + `live-exam-loader.ts`), with defense-in-depth alignment in `ReviewRationaleBox.tsx` and `TutorModePanel.tsx`.
- **Planned Fix:**
  - Fix `extractQuestionOptions` to check explicit truthy flags (`opt.isCorrect === true || opt.correct === true || opt.isAnswer === true || opt.state === 'correct' || matchingCorrectRecord?.isCorrect === true`) and match `questionCorrectAnswers` by `numericId`, `canonicalId`, or `guidId`.
  - Synchronize `options[i].isCorrect` from `correctAnswerMeta.correctOptionIds` in `live-exam-loader.ts` (`mapStrataQuestion`).
  - Add consistent `correctAnswerMeta.correctOptionIds` fallback checks in `ReviewRationaleBox.tsx` and `TutorModePanel.tsx`.

---

### Priority 2 — Examination Scoring Integrity (Critical Priority)
- **Reported Symptom:** *RN Comfort Rest and Sleep Assessment* (24 `SingleChoice` items, backend score `45.8%` = 11/24) displays `Correct 0 · Incorrect 24` and `0 / 1 pt · Incorrect Response` on items marked `Your Answer · Correct ✓`.
- **Traced Data Flow:**
  1. Because Priority 1 left `opt.isCorrect === false` on every option whose answer key came from `q.questionCorrectAnswers[]`, `attemptStore.computeGradedResultForAttempt()` invokes `scoreCanonicalQuestion()` → `evaluateCanonicalQuestion()` (`src/lib/attempts/strata-answer-core.mjs`).
  2. In `strata-answer-core.mjs` lines 914–930 (`SingleChoice` / default evaluation):
     ```js
     if (parsed.SelectedOptionId || parsed.selectedOptionId) {
       const selectedId = String(parsed.SelectedOptionId || parsed.selectedOptionId);
       const opt = options.find((o) => o.id === selectedId || String(o.numericId) === selectedId);
       return Boolean(opt?.isCorrect);
     }
     ```
     **Root Cause #2 (Scoring Engine Defect):** Unlike SATA (`baseType === 'multipleselect'`, line 708) and Matrix (`line 642`), `SingleChoice` (and `TrueFalse`) in `evaluateCanonicalQuestion()` ONLY inspected `opt?.isCorrect` and **never consulted `meta?.correctOptionIds`**.
  3. Consequently, all 24 `SingleChoice` items evaluated to `isCorrect: false` (`pointsAwarded: 0`), causing `ReviewWorkspace` (`computeReviewCounts`) to display `Correct 0 · Incorrect 24`, while `reconstructCompletedAttempt` overwrote `scorePercentage` from the backend result (`45.8%`), creating a direct contradiction between overall percentage and per-question scoring.
- **Responsible Layer:** Normalization (`html-normalizer.ts`, `live-exam-loader.ts`) + Scoring Core (`strata-answer-core.mjs`).
- **Planned Fix:**
  - Fix authoritative `opt.isCorrect` propagation at source (Priority 1).
  - Update `evaluateCanonicalQuestion()` in `strata-answer-core.mjs` so SingleChoice, TrueFalse, and scalar fallback also check `meta?.correctOptionIds` (matching both `opt.id` and `String(opt.numericId)`).
  - Verify `computeGradedResultForAttempt` and `reconstructCompletedAttempt` preserve unanswered vs incorrect separation and reconcile totals across attempt summary and `ReviewWorkspace`.

---

### Priority 3 — Exam Mode Initialization
- **Reported Symptom:** Navigating to `/exam-session?...&mode=Exam` initializes in `Tutor Mode · Immediate Feedback` instead of Exam Mode.
- **Traced Data Flow:**
  1. `src/lib/attempts/live-exam-loader.ts` (`ensureAttemptLoaded`):
     - **Cache hit (lines 910–915):** Switches `owned.deliveryMode = 'Tutor'` when `preferredMode === 'Tutor'`, but **never switches back to `'Exam'`** when `preferredMode === 'Exam'`.
     - **Cache miss (lines 1103–1108):**
       ```ts
       const deliveryMode: 'Exam' | 'Tutor' =
         persistedModeToken === 'tutor' ||
         inferredDelivery === 'Tutor' ||
         (preferredMode === 'Tutor' && canUseTutorMode)
           ? 'Tutor'
           : 'Exam';
       ```
       **Root Cause #3:** `persistedModeToken === 'tutor'` (from prior `examActions` or `exam.selectedMode`) and `inferredDelivery === 'Tutor'` override an explicit `preferredMode === 'Exam'`!
  2. `src/app/api/attempts/[attemptId]/route.ts` (lines 37–38): Case-sensitive comparison (`modeParam === 'Tutor' ? 'Tutor' : modeParam === 'Exam' ? 'Exam' : undefined`) fails for lowercase `?mode=exam` or `?mode=tutor`.
  3. `src/app/exam-session/page.tsx` (lines 209, 229, 339, 408, 696–707):
     - Case-sensitive `modeParam` checks fail for `?mode=exam`, `?mode=tutor`, `?mode=review`.
     - `hydrateFromAttempt` checks `(data.deliveryMode === "Tutor" || modeParam === "Tutor") ? "Tutor" : ...`, allowing stale server `data.deliveryMode === "Tutor"` to override explicit `?mode=Exam`.
- **Responsible Layer:** Full-stack URL/mode normalization (`exam-session/page.tsx`, `api/attempts/[attemptId]/route.ts`, `live-exam-loader.ts`).
- **Planned Fix:**
  - Introduce a shared, case-insensitive `normalizeExamModeParam()` helper supporting `Exam`/`exam`, `Tutor`/`tutor`, `Review`/`review`, `Preview`/`preview` with deterministic fallback to `'Exam'` for unspecified/invalid values.
  - Ensure explicit `preferredMode === 'Exam'` (when `canExam !== false`) takes precedence over stale `persistedModeToken` / cached `'Tutor'` mode in `ensureAttemptLoaded` and `hydrateFromAttempt`.

---

### Priority 4 — Matrix Question Responsiveness
- **Reported Symptom:** Matrix tables (`322.58px`) clip the `"Not Indicated"` column at `320px` viewport; literal `"CellDataAbsent"` sentinel strings appear in matrix cells.
- **Traced Data Flow:**
  1. `src/components/exam/renderers/CaseStudyRenderer.tsx` (lines 83, 129): Grid columns lack `min-w-0`, preventing inner `overflow-x-auto` containers from shrinking below table `min-content` width on narrow viewports.
  2. `src/components/exam/renderers/MatrixGridRenderer.tsx` (lines 105–211, 245–312):
     - Row header `min-w-[140px]` + `whitespace-nowrap` column headers exceed `320px` card width.
     - No mobile-adapted layout or accessible horizontal-scroll cue; row headers use `<td>` instead of `<th scope="row">`.
  3. `src/lib/attempts/live-exam-loader.ts` (line 302) & `MatrixGridRenderer.tsx` (line 182): Backend sentinel `"CellDataAbsent"` is rendered verbatim.
- **Responsible Layer:** Frontend renderers (`MatrixGridRenderer.tsx`, `CaseStudyRenderer.tsx`) + BFF matrix hydration (`live-exam-loader.ts`).
- **Planned Fix:**
  - Strip `"CellDataAbsent"` sentinel in `hydrateMatrix` and guard in `MatrixGridRenderer.tsx`.
  - Add `min-w-0` to `CaseStudyRenderer.tsx` grid columns and `MatrixGridRenderer.tsx` wrappers.
  - Render an accessible stacked mobile card layout (`sm:hidden`) below `640px` (preserving all rows, columns, labels, 44px touch targets, selection state, and review feedback with zero clipping/overflow at `320px`) while preserving the full semantic `<table>` (`hidden sm:block`, with `scope="col"`, `scope="row"`, and contained `overflow-x-auto`) at `>= 640px`.

---

### Priority 5 — Duplicate Exhibit Tabs
- **Reported Symptom:** Duplicate Clinical Case Exhibit tabs (`10 Exhibits` / `8 Exhibits`) appear in `CaseStudyRenderer`; literal `"CaseBasedData"` sentinel appears in exhibit content.
- **Traced Data Flow:**
  1. `src/lib/attempts/live-exam-loader.ts` (lines 497–510):
     - Appends `c.prerequisites` even when it is the Strata sentinel `"CaseBasedData"`.
     - Fabricates synthetic `id: String(c.guidId || c.id || 'exh-${cIdx + 1}')` before `normalizeExhibits`, masking missing IDs.
  2. `src/lib/content/case-study-normalizer-core.mjs` (`normalizeExhibits`, lines 139–155):
     - When `authorId` is present, only `seenAuthoritativeIds` is checked; `seenSignatures` is skipped. When Strata returns repeated exhibit rows with distinct join-table IDs/GUIDs that carry **identical title AND identical normalized content**, duplicates are not collapsed.
     - Also appends `"CaseBasedData"` from `ex.prerequisites`.
- **Responsible Layer:** Normalization core (`case-study-normalizer-core.mjs`) + BFF loader (`live-exam-loader.ts`).
- **Planned Fix:**
  - Filter out `"CaseBasedData"` sentinel from `prerequisites` in `live-exam-loader.ts` and `case-study-normalizer-core.mjs`.
  - Do not fabricate synthetic `exh-*` IDs before `normalizeExhibits`.
  - In `normalizeExhibits`, deduplicate by both authoritative ID (`seenAuthoritativeIds`) AND exact normalized `(title, non-empty content)` signature (`seenSignatures`), while strictly preserving distinct exhibits that share a title but have different content.

---

### Priority 6 — Reference Note Presentation
- **Reported Symptom:** Raw JSON metadata (`{"assessment_id": ...}`) renders verbatim in `Reference Note:` inside `ReviewRationaleBox`.
- **Traced Data Flow:**
  - `live-exam-loader.ts` line 579 passes `q.resources` through `cleanWordHtml`, and `ReviewRationaleBox.tsx` line 384 renders `<RichQuestionContent content={question.resources} as="span" />` directly.
- **Responsible Layer:** Frontend presentation layer (`ReviewRationaleBox.tsx` + new pure formatter `src/lib/content/reference-note-formatter.mjs`).
- **Planned Fix:**
  - Build a pure, safe `parseReferenceNote()` helper that detects structured JSON objects/arrays in `resources`, converts snake_case/camelCase keys into readable labels, preserves all fields/values without fabricating data, safely formats multiline text and valid `http(s)://` URLs, and falls back gracefully for plain text, HTML, or malformed JSON.
  - Render structured reference entries in `ReviewRationaleBox.tsx` as a clean semantic `<dl>` definition list.

---

### Priority 7 — Desktop Header Overlap
- **Reported Symptom:** In `ExamShell` (`src/components/layout/exam-shell.tsx`), the top banner's `Exam / Review / Tutor` mode switcher overlaps the Exit button and `Question 1 / 48` at `1024px–1280px`.
- **Traced Data Flow:**
  - Lines 299–582 place brand/title/badges (`lg:flex-initial`), Mode Switcher + Layout Switcher (`lg:flex shrink-0`), Progress bar (`xl:flex w-40 shrink-0`), and 8 right-hand action controls (`shrink-0`) on a single horizontal flex row totaling `~1250–1390px` inside `1024px–1280px`.
- **Responsible Layer:** Frontend layout component (`src/components/layout/exam-shell.tsx`).
- **Planned Fix:**
  - Refactor desktop (`lg+`) header in `ExamShell` into a clean two-tier structure:
    - **Primary bar:** Brand + Exam Title + Question counter + Mode Badge (bounded `min-w-0 flex-1 overflow-hidden`) on the left; Timer + Autosave + Grid + ThemeToggle + Account Menu + Exit + Finish Exam (`shrink-0`) on the right.
    - **Secondary compact desktop toolbar (`hidden lg:flex`):** Mode Switcher + Layout Switcher + Calc + Flag on the left; Progress bar on the right.
  - Preserves 100% of existing actions, mobile `<lg` tools drawer, keyboard accessibility, and zero horizontal overflow.

---

### Priority 8 — Accessibility Defects (Reproducible E3 Scope)
- **Traced Gaps (from E2-B Final Report):**
  1. Missing `<h1>` in `/exam-session` (`ExamShell` renders `examTitle` as `<span>`, causing `<main>` to begin at `<h3>` in Review Mode and `<h2>` in Tutor Mode). → Render `examTitle` as semantic `<h1>` in `ExamShell`, and use `<h2>` for question card headers in `ReviewWorkspace` (`h1 → h2 → h3 → h4`).
  2. `ContextualTutorWorkspace.tsx` line 585: Official Examination Bank Rationale toggle has `aria-expanded` but omits `aria-controls`. → Add `aria-controls` pointing to a matching `id` on the rationale container.
  3. `src/components/ui/theme-toggle.tsx`: Multiple mounted `ThemeToggle` instances drift out of sync, causing lagging `aria-label`. → Sync `isDark` via `MutationObserver` on `document.documentElement` class changes + `storage` event.
  4. `MatrixGridRenderer.tsx`: Add `scope="col"` / `scope="row"` semantics and accessible labels.
  5. `ReviewWorkspace.tsx`: Ensure mobile tap targets on secondary header buttons (`Ask Tutor`, `Results Summary`) meet comfortable mobile sizing (`min-h-[40px] sm:min-h-[28px]`).

---

## 3. Existing Test Coverage Baseline

Key existing suites covering these areas (will be preserved and extended):
- `tests/exam-question-types-and-scoring.test.mjs`
- `tests/clinical-case-study-and-exhibit-normalization.test.mjs`
- `tests/exam-identity-and-modes-remediation.test.mjs`
- `tests/phase-e2a-renderers-and-two-col-cards.test.mjs`
- `tests/phase-e2b-rationale-and-explanation-panels.test.mjs`
- `tests/batch-2-learner-and-exam-responsive-nav.test.mjs`
- `tests/tutor-mode-integrity.test.mjs`
- `tests/unified-assessment-review-tutor.test.mjs`

A dedicated Phase E3 regression suite (`tests/phase-e3-clinical-accuracy-and-exam-integrity.test.mjs`) will be added to cover all 8 remediated priorities.
