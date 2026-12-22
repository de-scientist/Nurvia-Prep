# QUIZNURSE — PHASE O6.14 / O6.14.1 RELEASE HANDOVER

**Date:** 2026-12-22
**Branch:** `main`
**Classification:**
- **Implementation Completeness:** **COMPLETE (LOCAL)**
- **Test Completeness:** **COMPLETE (37/37 PASS)**
- **Synchronization Status:** **NOT SYNCHRONIZED (PENDING RELEASE AUTHORIZATION)**

## 1. Ready-to-Push Feature Commits

Local `main` is ahead of `origin/main` and `upstream/main` (both at `dfad12b`) by the following feature-scoped commits (plus the O6.14.1 test & release-readiness closure updates):

- `477841d` — `fix(search): route global search exams and questions to QuizNurse-native /exam-session`
- `614422f` — `feat(modes): standardize three-mode launch handling on StudySetDetails and StudySetCard`
- `92b8d75` — `fix(performance): preserve free learner completed attempts, charts, and single-attempt rendering`
- `839946e` — `feat(highlight): restore Click-to-Highlight across shared question renderers and exam session`
- `406e80a` — `feat(hero): update homepage second hero CTA to Go to Learner Dashboard (/learner)`
- `009af5a` — `test(o6.14): add regression coverage and update hero and search parity tests`
- `9c57980` — `docs(o6.14): add Phase O6.14 implementation report and release handover`
- *(Working tree O6.14.1 closure)* — `tests/subject-filters-exam-bodies-tutor-sata.test.mjs`, `QUIZNURSE_PHASE_O6_14_1_RELEASE_READINESS_AND_REGRESSION_CLOSURE_REPORT.md`, `QUIZNURSE_PHASE_O6_14_RELEASE_HANDOVER.md`

## 2. Local Verification Summary

- `node --test` (all 11 suites): **37/37 passed** (`0` failed, exit code `0`)
- `node tests/subject-filters-exam-bodies-tutor-sata.test.mjs`: **30/30 passed** (exit code `0`)
- `npx tsc --noEmit`: exit code `0`
- `npm run lint`: exit code `0`
- `git diff --check`: exit code `0`
- `npm run build`: exit code `0`

## 3. Release & Post-Deploy Checklist

1. **Commit O6.14.1 closure changes** and await explicit release authorization before pushing.
2. **Synchronize remotes (triggers Hostinger deployment):**
   ```powershell
   git push origin main
   git push upstream main
   ```
3. **Verify Hostinger build & live deployment** at `https://www.quiznurse.com`.
4. **Execute Live Browser Acceptance (1440×900 & 390×844, Light & Dark):**
   - Click `"Go to Learner Dashboard"` on `/` -> verify `/learner` (and sign-in redirect when unauthenticated).
   - Open Global Search (`SeekModal`), search `"D444"` and `"d444"`, select `Assessment` / `Tutor` / `Exam`, open result -> verify `/exam-session` (not `/web/.../vista/exam/...`).
   - Verify `Click to Highlight` in `/exam-session`: light yellow for highlighted options, dark yellow for selected+highlighted options, answer selection unaffected.
   - Sign in as an unsubscribed learner with 10/10 free questions used -> verify `/learner/performance` and `/learner/history` display Completed Attempts and all 4 charts, while question 11+ remains gated.
