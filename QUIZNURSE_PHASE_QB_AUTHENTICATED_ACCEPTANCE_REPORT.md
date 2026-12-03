# QUIZNURSE — PHASE QB: AUTHENTICATED RN/LPN ACCEPTANCE REPORT

- **Date:** 2026-12-03
- **Project:** QuizNurse (`https://www.quiznurse.com`)
- **Repository:** `C:\Users\gitau\Documents\Nurvia-Prep`
- **Starting Baseline Commit:** `23962c11fbf020b7c614b1eb8fc5f7f7a288f0fe`
- **RN Authenticated Subscriber Acceptance Verdict:** **BLOCKED** (no authorized RN subscriber test account available)
- **LPN Authenticated Subscriber Acceptance Verdict:** **BLOCKED** (no authorized LPN subscriber test account available)
- **Unauthenticated Auth-Continuity & Automated Gate Verification:** **PARTIAL PASS** (automated tests PASS; Phase Q live homepage verified; live `/learner/library` browser walkthrough timed out in AUIT webview)

---

## 1. Account Availability & Governance Determination

Inspection of workspace environment definitions (`.env.example`, `.env.local`, `.env.local.example`) confirmed **zero authorized RN or LPN subscriber test-account credentials** are provisioned in the workspace.

Per Phase Q governance rules:
- No fake production users were created.
- No authentication, email-verification, or subscription gates were bypassed or weakened.
- No browser storage was manipulated to simulate subscription status.
- No authenticated live-browser acceptance evidence was fabricated.

Accordingly, **authenticated live-browser acceptance for both RN and LPN subscriber journeys remains explicitly BLOCKED** until authorized RN and LPN subscriber test accounts are provided for execution against `https://www.quiznurse.com` / `https://explicitbackend.com`.

---

## 2. Authentication Continuity Verification (Static + Automated + Available Live Evidence)

Verified via `src/middleware.ts`, `src/components/auth/auth-provider.tsx`, `src/app/sign-in/page.tsx`, `src/components/study/StudySetCardActions.tsx`, `src/lib/attempts/auth-helper.ts`, `src/app/api/attempts/start/[examId]/route.ts`, and `tests/phase-l-subscription-and-auth-continuity.test.mjs`:

| Continuity Requirement | Verification Method | Status | Evidence |
|---|---|---|---|
| **Email verification is authoritative** | Code + Automated Tests | **PASS (Automated)** | `auth-provider.tsx` (`SESSION_CHECK_TIMEOUT_MS = 15000`, fail-closed on timeout/error), `StudySetCardActions.tsx:129-139`, `start/[examId]/route.ts:39-48`, `responses/route.ts:45-54`, `submit/route.ts:37-46` all reject `emailVerified === false` (`403 UNVERIFIED_EMAIL`). |
| **Unverified users cannot bypass protected access** | Code + Automated Tests | **PASS (Automated)** | `entitlement-service.ts:504-511` returns `allowed: false, errorCode: 'UNVERIFIED'`; BFF attempt routes enforce `403 UNVERIFIED_EMAIL` server-side. |
| **Return URLs preserve exact intended destination** | Code + Automated Tests | **PASS (Automated)** | `middleware.ts:74-76` encodes full `pathname + search` into `/sign-in?returnTo=...`; `StudySetCardActions.tsx:108-112` saves `destination` (`/exam-session?examId=...&mode=...&layout=...`) and redirects directly to `/sign-in?returnTo=...` (verified by `phase-l-subscription-and-auth-continuity.test.mjs`). |
| **Selected subject / exam / mode preserved** | Code + Automated Tests | **PASS (Automated)** | `StudySetCardActions.tsx:93-106` persists `examId`, `requiredMode`, `pathway`, `subject`, `layout` via `saveAuthReturnContext`; `sign-in/page.tsx:31-57` sanitizes and restores `returnTo` + `track`. |
| **Subscription gates do not appear prematurely** | Code + Automated Tests | **PASS (Automated)** | Unauthenticated mode clicks route to `/sign-in?returnTo=/exam-session...` rather than `/learner/subscription`; subscription check runs only after authenticated & verified state (`StudySetCardActions.tsx:143`). |
| **Expired sessions handled safely** | Code + Automated Tests | **PASS (Automated)** | `auth-provider.tsx:159-172` transitions `401` responses cleanly to `unauthenticated`; `responses/route.ts:263-275` forwards upstream `401`/`403` cleanly without leaking stack traces. |
| **Live unauthenticated homepage check** | Phase Q Live Browser (`http://localhost:3099/`) | **PASS** | Host-verified (`BROWSER_HOST_FACTS: visited_origins: http://localhost:3099`): HTTP 200, Quick Practice present, `0px` overflow at `1440x900`, header renders `Licensure` (no `"NCLEX"` label). |
| **Live unauthenticated `/learner/library` & mode-click redirects** | Phase Q Live Browser | **BLOCKED (Env Timeout)** | AUIT webview timed out after 60s on `/learner/library` and in a second fresh browser session (`WEBVIEW_BROWSER_TIMEOUT`). Prior Phase P host-verified run on the same UI confirmed 45 subjects, 341 Med-Surg RN exams, and `/sign-in?returnTo=%2Fexam-session...` redirects, but Phase Q re-execution in AUIT webview could not complete. |

---

## 3. RN Subscriber Acceptance Journey Results Table

| Test ID | Programme | User State | Journey Step | Expected Result | Actual Result | Evidence | Verdict | Notes |
|---|---|---|---|---|---|---|---|---|
| `RN-01` | RN | Guest | Visit production-facing application (`/`) | Homepage loads cleanly with Clinical Warmth header, Quick Practice, no `"NCLEX"` header label | HTTP 200, Quick Practice rendered, `0px` overflow at `1440x900`, `hasNCLEXInHeader: false` | Phase Q browser `3f093bc0` (`BROWSER_HOST_FACTS: http://localhost:3099`) | **PASS** | Minor console CORS warning on `/nclex` RSC prefetch noted in Phase QC. |
| `RN-02` | RN | Guest | Open learner library (`/learner/library`) | Published subjects load from backend | Not re-completed in Phase Q due to AUIT webview 60s timeout | `3f093bc0` / `d6375ab5` timeout logs | **BLOCKED** | Previously passed in Phase P (`45 of 45 published subjects`); needs live re-run in responsive browser. |
| `RN-03` | RN | Guest | Confirm published RN subjects are discoverable | RN subjects listed in unified SubjectCard grid | Verified in automated tests (`phase-i`); live browser blocked by webview timeout | `tests/phase-i-subject-consolidation.test.mjs` | **BLOCKED** | Automated PASS; live Phase Q browser BLOCKED. |
| `RN-04` | RN | Guest | Select an RN subject | Opens RN subject examination listing | Live browser blocked by webview timeout | — | **BLOCKED** | Execute with live browser checklist below. |
| `RN-05` | RN | Guest | Confirm authentication is required at mode launch | Clicking Tutor/Exam Mode redirects to `/sign-in?returnTo=/exam-session...` | Automated PASS (`phase-l`); live browser blocked by webview timeout | `tests/phase-l-subscription-and-auth-continuity.test.mjs` | **BLOCKED** | Automated PASS; live Phase Q browser BLOCKED. |
| `RN-06` | RN | Authenticating | Complete authentication & email verification | Verified RN subscriber session established | Not executed — no authorized RN subscriber account | `.env*` inspection | **BLOCKED** | Requires authorized RN test account. |
| `RN-07` | RN | Authenticated RN | Confirm return to exact selected RN subject / exam | Returns directly to selected RN destination | Not executed — no authorized RN subscriber account | Code verified in `sign-in/page.tsx` | **BLOCKED** | Requires authorized RN test account. |
| `RN-08` | RN | Authenticated RN | Open relevant RN examination listing | Chronologically sorted RN exams displayed | Not executed — no authorized RN subscriber account | `tests/phase-j-exam-card-and-sorting.test.mjs` | **BLOCKED** | Requires authorized RN test account. |
| `RN-09` | RN | Authenticated RN | Select an RN examination | Exam card actions (`Tutor Mode`, `Exam Mode`) available | Not executed — no authorized RN subscriber account | — | **BLOCKED** | Requires authorized RN test account. |
| `RN-10` | RN | Authenticated RN | Confirm subscription enforcement at launch boundary | `/api/subscriptions/status` checked on mode launch | Not executed live; verified in `StudySetCardActions.tsx` | `tests/workstream-5-6...` | **BLOCKED** | Requires authorized RN test account. |
| `RN-11` | RN | Authenticated RN | Verify authorized RN subscription access | Active RN subscription grants RN access without cross-pathway modal | Not executed live; unit-verified in `entitlement-service.ts` | `tests/workstream-5-6...` | **BLOCKED** | Requires authorized RN test account. |
| `RN-12` | RN | Authenticated RN | Launch Exam Mode | Exam session opens in Exam Mode | Not executed live | — | **BLOCKED** | Requires authorized RN test account. |
| `RN-13` | RN | Authenticated RN | Verify Exam Mode integrity | Zero correctness feedback, hints, rationales, or green/red indicators during active exam; answers changeable | Automated PASS (`phase-k`); live not executed | `tests/phase-k-exam-and-tutor-behaviour.test.mjs` | **BLOCKED** | Requires authorized RN test account. |
| `RN-14` | RN | Authenticated RN | Complete and submit examination | Attempt submits once, grades, and persists | Not executed live | `submit/route.ts` | **BLOCKED** | Requires authorized RN test account. |
| `RN-15` | RN | Authenticated RN | Verify results and permitted review | Score and allowed post-submission review display | Not executed live | — | **BLOCKED** | Requires authorized RN test account. |
| `RN-16` | RN | Authenticated RN | Return to learner dashboard (`/learner`) | Dashboard displays attempt history and RN track | Not executed live | `tests/phase-m-n-o...` | **BLOCKED** | Requires authorized RN test account. |
| `RN-17` | RN | Authenticated RN | Launch Tutor Mode separately | Tutor Mode opens with instructional panel | Not executed live | — | **BLOCKED** | Requires authorized RN test account. |
| `RN-18` | RN | Authenticated RN | Verify instructional feedback and deduplicated rationales | Immediate feedback and option breakdown shown without duplicate general rationale | Automated PASS (`phase-k`); live not executed | `tests/phase-k-exam-and-tutor-behaviour.test.mjs` | **BLOCKED** | Requires authorized RN test account. |
| `RN-19` | RN | Authenticated RN | Start a fresh Tutor attempt | Fresh attempt ID allocated; prior selections cleared | Automated PASS (`phase-k`); live not executed | `tests/phase-k-exam-and-tutor-behaviour.test.mjs` | **BLOCKED** | Requires authorized RN test account. |
| `RN-20` | RN | Authenticated RN | Verify historical attempts remain intact | Prior attempts, scores, and reviews preserved | Automated PASS (`phase-k`); live not executed | `tests/phase-k-exam-and-tutor-behaviour.test.mjs` | **BLOCKED** | Requires authorized RN test account. |

---

## 4. LPN Subscriber Acceptance Journey Results Table

| Test ID | Programme | User State | Journey Step | Expected Result | Actual Result | Evidence | Verdict | Notes |
|---|---|---|---|---|---|---|---|---|
| `LPN-01` | LPN | Guest | Visit production-facing application (`/`) | Homepage loads cleanly | HTTP 200, `0px` overflow at `1440x900` | Phase Q browser `3f093bc0` | **PASS** | Shared entry point. |
| `LPN-02` – `LPN-05` | LPN | Guest | Open `/learner/library`, confirm LPN subjects discoverable, select LPN subject, confirm auth gate at launch | LPN pathway distinct from RN; unauthenticated mode launch redirects to `/sign-in?returnTo=/exam-session...` | Automated PASS (`phase-i`, `phase-l`, `workstream-5-6`); live browser timed out in AUIT webview | `tests/phase-l-subscription-and-auth-continuity.test.mjs` | **BLOCKED** | Execute with live browser checklist below. |
| `LPN-06` – `LPN-20` | LPN | Authenticated LPN | Authenticate & verify email, return to LPN subject/exam, verify LPN subscription access, run Exam Mode & submit, review results, return to dashboard, run Tutor Mode & fresh attempt, verify history preserved | Full LPN subscriber journey succeeds; RN and LPN pathways remain separate while cross-pathway access respects shared 10-question free trial | Not executed — no authorized LPN subscriber account | `.env*` inspection; unit-verified in `workstream-5-6` & `phase-q` | **BLOCKED** | Requires authorized LPN test account. |
| `XP-01` | RN -> LPN & LPN -> RN | Authenticated Subscriber | Cross-pathway selection (RN subscriber selects LPN exam, and vice versa) | `CrossPathwayNoticeModal` appears with Return / Continue (if trial remaining) / Upgrade; Escape & backdrop dismiss modal; shared 10-question limit enforced | Automated PASS (`phase-l`, `phase-q`); live browser not executed | `tests/phase-l...`, `tests/phase-q-production-readiness.test.mjs` | **BLOCKED** | Requires authorized RN and LPN subscriber accounts. |

---

## 5. Operator Execution Checklist for Authenticated Live Acceptance

When authorized RN and LPN subscriber accounts (plus one unverified account and one unsubscribed account) are available, execute against `https://www.quiznurse.com` (or staging connected to `https://explicitbackend.com`) in a clean browser profile:

1. **Unverified Account Check:** Sign in with an unverified account -> attempt to launch RN Exam Mode -> verify redirect to `/auth/validate?...&returnTo=...` and `403 UNVERIFIED_EMAIL` on direct `POST /api/attempts/start/[examId]`.
2. **RN Subscriber Full Journey (`RN-01`–`RN-20`):**
   - Start signed out on `/learner/library`, select an RN subject (e.g., Medical-Surgical Nursing RN), click `Exam Mode` -> confirm `/sign-in?returnTo=%2Fexam-session...`.
   - Sign in as verified RN subscriber -> confirm automatic return to the exact RN exam in Exam Mode.
   - Answer 3+ questions (including a SATA question with wrong count first to verify exact-count validation), change an answer, confirm zero green/red indicators, zero hints, zero rationales.
   - Submit exam -> confirm results/score & permitted review -> return to `/learner` dashboard.
   - Launch same exam in `Tutor Mode` -> confirm immediate feedback + deduplicated rationales -> launch fresh Tutor attempt -> confirm clean selections and intact prior attempt history.
3. **LPN Subscriber Full Journey (`LPN-01`–`LPN-20`):** Repeat Step 2 using an LPN subscriber account and an LPN subject/examination.
4. **Cross-Pathway & Shared 10-Question Quota Check (`XP-01`):**
   - Using the RN subscriber, click an LPN exam -> confirm `CrossPathwayNoticeModal` displays remaining free allowance, Escape key closes it, `Return to RN` navigates to `/learner/exams?track=RN`, and `Continue to LPN` enters trial mode.
   - Answer questions up to the 10-question limit -> confirm 11th distinct question triggers `403 TRIAL_EXHAUSTED` and `TrialSubscriptionGateModal`.
5. **Session Expiry Check:** Clear/invalidate `nurvia_casto_line` cookie mid-session -> attempt autosave -> confirm safe `401` handling without stack trace exposure.
