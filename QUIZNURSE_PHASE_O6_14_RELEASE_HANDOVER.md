# QUIZNURSE — PHASE O6.14 / O6.14.1 / O6.14.2 / O6.15 RELEASE HANDOVER

> **Note:** Superseded for Phase O6.15 by [`QUIZNURSE_PHASE_O6_15_BACKEND_DRIVEN_EXAM_YEARS_AND_SEASONS_REPORT.md`](./QUIZNURSE_PHASE_O6_15_BACKEND_DRIVEN_EXAM_YEARS_AND_SEASONS_REPORT.md) and for Phase O6.15.1 by [`QUIZNURSE_PHASE_O6_15_1_AUTHENTICATED_LEARNER_ACCEPTANCE_AND_CROSS_PAGE_CONSISTENCY_REPORT.md`](./QUIZNURSE_PHASE_O6_15_1_AUTHENTICATED_LEARNER_ACCEPTANCE_AND_CROSS_PAGE_CONSISTENCY_REPORT.md) (baseline `ccc405a` + O6.15.1 commits `88ec16b`, `0c4a7c7`).

**Date:** 2026-12-22
**Branch:** `main`
**Final Release SHA (`main` == `origin/main` == `upstream/main`):** `22d0736a8d03e5a5512413c1fc73021e0e78b806` (`22d0736`)
**Classification:**
- **Implementation & Test Completeness:** **COMPLETE (37/37 PASS; 30/30 Tutor/SATA PASS; Build Exit 0)**
- **Synchronization Status:** **SYNCHRONIZED (`main == origin/main == upstream/main == 22d0736`)**
- **Production Status:** **B — RELEASE SYNCHRONIZED; SOME PRODUCTION ACCEPTANCE BLOCKED** (Hostinger deployment verified live on `https://www.quiznurse.com`; public/unauthenticated checks PASS; authenticated H1–H4 & O6.13 Google OAuth remain pending owner credentials/configuration)

## 1. Synchronized Release Commits (after `dfad12b`)

All eight commits are committed and synchronized on `main`, `origin/main`, and `upstream/main`:

- `477841d` — `fix(search): route global search exams and questions to QuizNurse-native /exam-session`
- `614422f` — `feat(modes): standardize three-mode launch handling on StudySetDetails and StudySetCard`
- `92b8d75` — `fix(performance): preserve free learner completed attempts, charts, and single-attempt rendering`
- `839946e` — `feat(highlight): restore Click-to-Highlight across shared question renderers and exam session`
- `406e80a` — `feat(hero): update homepage second hero CTA to Go to Learner Dashboard (/learner)`
- `009af5a` — `test(o6.14): add regression coverage and update hero and search parity tests`
- `9c57980` — `docs(o6.14): add Phase O6.14 implementation report and release handover`
- `22d0736` — `test(o6.14.1): close tutor SATA regression and finalize release readiness`

## 2. Local Verification Summary

- `node --test` (11 O6.14 regression suites): **37/37 passed** (`0` failed, exit code `0`)
- `node tests/subject-filters-exam-bodies-tutor-sata.test.mjs`: **30/30 passed** (exit code `0`)
- `npx tsc --noEmit`: exit code `0`
- `npm run lint`: exit code `0`
- `git diff --check`: exit code `0`
- `npm run build`: exit code `0` (`612/612` static pages)

## 3. Post-Deploy Status & Remaining Gates

1. **Dual-Remote Synchronization & Hostinger Deployment:** **COMPLETE** (`https://www.quiznurse.com` verified serving O6.14.2 build).
2. **Public Live Browser Acceptance (H1, H2, H5, H6):** **PASS** (Homepage CTA `"Go to Learner Dashboard"` -> `/learner`, Global Search `"D444"` / `"d444"` -> `/exam-session`, 3-mode selector & auth-gate redirects, Desktop `1440×900` & Mobile `390×844` zero horizontal overflow).
3. **Authenticated Live Browser Acceptance (H1–H4):** **BLOCKED** — Requires an authorized free-tier and subscribed learner account to verify in-session question target jump, email-verification/subscription gates, Free Learner Performance charts after 10-question exhaustion, and Click-to-Highlight across renderers.
4. **O6.13 Google OAuth Owner Gate:** **PENDING — GOOGLE CLOUD CONSOLE OWNER CONFIGURATION AND REAL OAUTH ACCEPTANCE** (`https://www.quiznurse.com` origin, `https://sanstom.tech/api/castoline/auth/social/google/callback` redirect URI, Client ID `412898203377-jh8iqfs4esnuc9f6q9nfn6v718trf5uf.apps.googleusercontent.com`).
   - Sign in as an unsubscribed learner with 10/10 free questions used -> verify `/learner/performance` and `/learner/history` display Completed Attempts and all 4 charts, while question 11+ remains gated.
