# QUIZNURSE — PHASE K: EXAM MODE AND TUTOR MODE BEHAVIOUR REPORT

**Baseline Commit:** `107619f35bffb16653e399cf25838ce37ea059e8`  
**Phase Verdict:** **PASS**

---

## 1. Requirements Addressed

- **K.1 Tutor Mode: fresh examination attempts:** Updated attempt creation (`POST /api/attempts/start/[examId]`, `attemptStore.allocateFreshAttemptNumber`, `nurviaApi.startAttempt`, and `exam-session/page.tsx`) so launching Tutor Mode on a previously attempted examination allocates a distinct fresh attempt ID with empty `savedResponses: {}`, preventing stale selections from carrying over while preserving all historical attempts, scores, and review records.
- **K.2 Tutor Mode: remove duplicate rationales:** Created `src/lib/attempts/rationale-deduplication.ts` (`shouldSuppressDuplicateGeneralRationale`) and integrated it into `TutorModePanel.tsx`. When `Detailed Option Breakdown` already covers the general rationale text, the redundant `Official Examination Bank Rationale` panel is suppressed while retaining the complete option-by-option breakdown, correct/incorrect classifications, and clinical teaching.
- **K.3 Exam Mode: strict examination integrity:** Removed `isAssessmentRevealed(q)` from `src/app/exam-session/page.tsx` and enforced `isActiveExamMode = deliveryMode === "Exam" && !isSubmitted && !isReviewContent` so `reviewStateFor(q)` ALWAYS returns `false` during an active Exam Mode session. Learners can select and change answers across SingleChoice, SATA (with exact-selection-count validation preserved), Matrix, and all other question types without seeing any correctness colour, indicator, answer key, hint, or rationale until after submission in Results/Review.
- **K.4 Assessment Mode & existing workflows:** Preserved post-submission Results, Review, and Tutor stage transitions and backend permission rules (`resolveExamModePermissions`, `allowReview`).

---

## 2. Files Modified & Created

- **Created:** `src/lib/attempts/rationale-deduplication.ts` — Pure rationale normalization and duplicate-detection utility.
- **Modified:** `src/components/exam/TutorModePanel.tsx` — Suppresses duplicated general rationale panel when already covered by `Detailed Option Breakdown`.
- **Modified:** `src/lib/attempts/attempt-store.ts` — Added `allocateFreshAttemptNumber` to guarantee fresh Tutor attempts never overwrite historical attempts.
- **Modified:** `src/app/api/attempts/start/[examId]/route.ts` — Supports `freshAttempt` / `resumeAttempt` distinction, allocates distinct fresh attempt IDs for Tutor Mode, and clears `savedResponses` for the new attempt only.
- **Modified:** `src/lib/api-client.ts` — Forwards `freshAttempt` / `resumeAttempt` options in `startAttempt`.
- **Modified:** `src/app/exam-session/page.tsx` — Enforces strict `isActiveExamMode` guard (no correctness/rationale leakage before submission) and passes `freshAttempt: modeParam === "Tutor"`.
- **Created:** `tests/phase-k-exam-and-tutor-behaviour.test.mjs` — Verification suite for K.1, K.2, and K.3.

---

## 3. Behaviour Before vs. After Implementation

| Area | Before | After |
| --- | --- | --- |
| Active Exam Mode | `isAssessmentRevealed(q)` flipped `isReview={true}` immediately upon selecting an answer, leaking correctness/rationale styling. | `reviewStateFor(q)` strictly returns `false` while `isActiveExamMode` is true; zero correctness/rationale leakage until after submission. |
| Reopening Tutor Mode | `POST /api/attempts/start/[examId]` reused `loaded.attemptNumber` and pre-populated `loaded.savedResponses` from the previous attempt. | Allocates a new distinct `attemptNumber`/`attemptId` with clean `savedResponses: {}`; historical attempts remain intact. |
| Tutor Mode Rationales | Always rendered both `Official Examination Bank Rationale` and `Detailed Option Breakdown`, even when identical. | Suppresses redundant general rationale when duplicated in the option breakdown; preserves distinct general rationales when unique. |

---

## 4. Tests Executed & Exact Results

- `node --test tests/phase-k-exam-and-tutor-behaviour.test.mjs` — **PASS (3/3 sections)**
- `node --test tests/tutor-mode-integrity.test.mjs` — **PASS (10/10)**
- `node --test tests/tutor-learning-interface-and-sata.test.mjs` — **PASS (17/17)**
- `node --test tests/exam-lifecycle-modes-and-security.test.mjs` — **PASS (5/5)**
- `node --test tests/phase-e3-clinical-accuracy-and-exam-integrity.test.mjs` — **PASS (17/17)**

---

## 5. Browser Verification Evidence, Outstanding Issues & Dependencies

- **Browser Verification:** Covered in Phase P browser verification pass.
- **Outstanding Issues:** None.
- **External Dependencies:** `explicitbackend.com` manages backend attempt history; local BFF `attemptStore` preserves all historical attempts without destructive resets.
- **Blocked Requirements:** None.
