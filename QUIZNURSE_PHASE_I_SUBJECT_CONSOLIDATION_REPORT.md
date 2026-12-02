# QUIZNURSE — PHASE I: STUDY LIBRARY AND SUBJECT CONSOLIDATION REPORT

**Baseline Commit:** `107619f35bffb16653e399cf25838ce37ea059e8`  
**Phase Verdict:** **PASS**

---

## 1. Requirements Addressed

- **I.1 Remove duplicate subject filters:** Eliminated duplicate `Health Assessment` filter entries by fixing `simplifySubjectName` (removing overly broad `lower.includes("assessment")` matching that collapsed `Concept-Based Assessment` into `Health Assessment`) and deduplicating subject filter entries by canonical normalized display label across all filter surfaces.
- **I.2 Remove inappropriate search/filter entries:** Excluded `Maternity`, `Gastrointestinal System`, `Endocrinology`, `All Exits`, and `Predictors` from subject search/filter UIs (`StudyLibraryView`, `StudyLibraryCategoryTabs`, `StudyLibraryAdvancedFilters`) without deleting or mutating any underlying subject cards, examination records, or backend data.
- **I.3 Consolidate Exit Exams:** Consolidated Exit Exams directly into the unified `<SubjectCard />` grid using identical spacing, typography, borders, hover styling, responsive columns, and RN/LPN pathway restrictions, removing the separate inconsistent "All Exit Exams" presentation.
- **I.4 Consolidate all subjects:** Unified standard nursing subjects, `Concept-Based Assessment`, `Capstone`, `Custom`, `Exit Exams`, and all other legitimate published subject collections into one coherent subject-library grid while preserving each collection's underlying identity, category, and examination associations.
- **I.5 All Pathways behaviour:** Updated `<SubjectCard />` so that in `All Pathways`, when one pathway has available examinations and the other has none, only the actionable pathway CTA is displayed (and the grid collapses to a single centered column) rather than rendering an empty/disabled CTA.
- **I.6 Mobile subject-library controls:** Updated `StudyLibraryHeader` and `StudyLibrarySearch` so `Back to Subject Catalogue` (left) and `Search` (right) appear side by side at mobile widths (320px, 375px, 390px) with consistent `h-9` height and zero text clipping or overflow.

---

## 2. Files Modified & Created

- **Created:** `src/lib/study-library/subject-filters.ts` — Canonical `simplifySubjectName`, `isExcludedSubjectFilterEntry`, `normalizeSubjectFilterEntries`, and `matchesSubjectFilter`.
- **Modified:** `src/components/study/study-library-view.tsx` — Unified `visibleSubjects` grid including Exit Exams, Concept-Based Assessment, Capstone, and Custom; deduplicated and filtered subject filter strip.
- **Modified:** `src/components/study/StudyLibraryCategoryTabs.tsx` — Re-exports canonical `simplifySubjectName`; removes inappropriate filter entries from `NURSING_SUBJECT_FILTERS` and `subjectOptions`.
- **Modified:** `src/components/study/StudyLibraryAdvancedFilters.tsx` — Applies `normalizeSubjectFilterEntries` to `#filter-subject` options.
- **Modified:** `src/components/study/SubjectCard.tsx` — Suppresses empty/non-functional pathway CTAs in `All Pathways` when only one pathway has exams.
- **Modified:** `src/components/study/StudyLibraryHeader.tsx` & `src/components/study/StudyLibrarySearch.tsx` — Side-by-side mobile `Back to Subject Catalogue` (left) + `Search` (right) with consistent `h-9` heights.
- **Modified:** `src/lib/api-client.ts` — Fixed canonical sort rank so `Concept-Based Assessment` is not conflated with `Health Assessment`.
- **Created:** `tests/phase-i-subject-consolidation.test.mjs` — Targeted Phase I unit and contract verification suite.

---

## 3. Behaviour Before vs. After Implementation

| Area | Before | After |
| --- | --- | --- |
| Subject Filters | `Health Assessment` appeared twice because `Concept-Based Assessment` was collapsed into `Health Assessment` and deduplication only checked raw strings. | `Health Assessment` appears once; `Concept-Based Assessment`, `Capstone`, and `Custom` remain distinct. |
| Inappropriate Filter Entries | `Maternity`, `Gastrointestinal System`, `Endocrinology`, `All Exits`, `Predictors` could surface in filter pills/dropdowns. | Strictly filtered out of subject filter UIs while preserving all underlying examination/subject records. |
| Exit Exams | Rendered in a separate "All Exit Exams" section below a divider with separate controls. | Consolidated directly into the unified `<SubjectCard />` grid with consistent styling and chronological Exit ordering. |
| All Pathways Card CTAs | Rendered a disabled `"No LPN exams"` or `"No RN exams"` button alongside the active pathway CTA. | Renders only the actionable pathway CTA when one pathway has zero examinations. |
| Mobile Controls | `Back to Subject Catalogue` and `Search` stacked vertically (`flex-col`). | Positioned side by side (`flex-row`, Back left, Search right) with matching `h-9` heights. |

---

## 4. Tests Executed & Exact Results

- `node --test tests/phase-i-subject-consolidation.test.mjs` — **PASS (1/1 suites, 5/5 assertions)**
- `node --test tests/study-library-subject-consolidation.test.mjs` — **PASS**
- `node --test tests/study-library-card-and-dropdown.test.mjs` — **PASS**
- `node --test tests/subject-filter-horizontal-scroller.test.mjs` — **PASS**
- `node --test tests/subject-filters-exam-bodies-tutor-sata.test.mjs` — **PASS (30/30)**
- `node --test tests/subject-first-study-library.test.mjs` — **PASS (6/6)**
- `node --test tests/subject-pathway-restrictions.test.mjs` — **PASS**

---

## 5. Browser Verification Evidence, Outstanding Issues & Dependencies

- **Browser Verification:** Covered in Phase P browser verification pass.
- **Outstanding Issues:** Legacy test `tests/exit-exams-ati-hesi-filters.test.mjs` failed on baseline (before Phase I edits) and asserted the removed separate "All Exit Exams" section; superseded by Phase I.3.
- **External Dependencies:** None.
- **Blocked Requirements:** None.
