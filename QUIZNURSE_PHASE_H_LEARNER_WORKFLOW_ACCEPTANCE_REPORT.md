# QUIZNURSE — PHASE H: LEARNER WORKFLOW ACCEPTANCE REPORT

**Date (UTC):** 2026-12-02  
**Production Domain:** `https://www.quiznurse.com`  
**External Backend:** `https://explicitbackend.com`  
**Deployed Commit:** `107619f35bffb16653e399cf25838ce37ea059e8`

> **Reporting Discipline:** Every workflow below is strictly categorized as **Passed**, **Failed**, **Blocked by external dependency**, or **Not tested**. No untested or blocked workflow is marked as passed. Google OAuth is explicitly excluded from Phase H. No real payments or unauthorized test account creations were performed.

---

## 1. Authentication Boundaries

| Workflow / Requirement | Status | Observed Evidence |
|---|---|---|
| Google OAuth login/signup | **Not tested (Excluded)** | Explicitly excluded from Phase H scope. No Google OAuth buttons were clicked; `/api/health` reports `auth.googleClientConfigured: false`. |
| Sign-in page (`/sign-in`) loads | **Passed** | `HTTP 200`; renders `"Candidate Sign-In / Welcome back to QuizNurse"` with email, password, `"Keep me signed in on this device"`, `"Forgot password?"`, and `"Sign In to Study Workspace"`. |
| Sign-up page (`/sign-up`) loads | **Passed** | `HTTP 200`; renders `"Candidate Registration / Begin your nursing journey"` with full name, email, phone (`+254`), password, confirm password, Terms/Privacy checkbox, and `"Create Candidate Account"`. |
| Authentication errors handled safely | **Passed (Minor Notes)** | Submitting `invalid-phase-h-test@example.invalid` / `WrongPassword123!` via `POST https://www.quiznurse.com/api/auth/login` returned `HTTP 401` and rendered a clean `[role="alert"]` message (`"Your Account Does not Exist in our System ⚓"`) with no crash or stack trace. *Notes: minor click friction on submit button vs `Enter` key; message reveals account non-existence (backend-sourced wording).* |
| Unauthenticated users cannot bypass protected learner actions | **Passed** | Direct unauthenticated requests redirect cleanly: `/learner/dashboard` -> `307` `/sign-in?returnTo=%2Flearner%2Fdashboard`; `/learner` -> `/sign-in?returnTo=%2Flearner`; `/exam-session` -> `/sign-in?returnTo=%2Fexam-session`; `/learner/subscription` -> `/sign-in?returnTo=%2Flearner%2Fsubscription`. |
| Return-to navigation remains intact | **Passed** | Both direct protected route redirects and guest exam launches preserve full `returnTo` query chains. Additionally, the `"Create your learner account"` link on `/sign-in` propagates `?returnTo=...`. |
| Valid email/password sign-in | **Not tested (Blocked)** | No authorized production test account credentials were supplied for Phase H. |
| Backend email-verification enforcement | **Not tested (Blocked)** | Requires an authorized unverified test account against `https://explicitbackend.com`; not tested to avoid creating unauthorized production accounts. |

---

## 2. Examination Workflows

| Workflow / Requirement | Status | Observed Evidence |
|---|---|---|
| Guest launch gate for Tutor Mode & Exam Mode | **Passed** | Clicking `Tutor Mode` on `PN Custom Med-Surg II Exam-2C` redirected to `/sign-in?returnTo=%2Flearner%2Fsubscription%3FrequiredMode%3DTutor%26examId%3Dc388439c-0e05-4500-b025-5cbb86c0427a%26pathway%3DPN_LPN%26subject%3DMed-Surg%2520Exams-LPN%26layout%3DSequential%26returnTo%3D%252Fexam-session%253FexamId%253Dc388439c-0e05-4500-b025-5cbb86c0427a%2526mode%253DTutor%2526layout%253DSequential`. Clicking `Exam Mode` preserved the identical chain with `requiredMode=Exam` and `mode=Exam`. |
| Exam Mode launches when authorized | **Not tested (Blocked)** | Requires an authorized authenticated test account with active subscription entitlement. |
| Tutor Mode launches when authorized | **Not tested (Blocked)** | Requires an authorized authenticated test account with active subscription entitlement. |
| Assessment Mode immediate answer evaluation | **Not tested (Blocked)** | Requires an authenticated exam session. |
| Tutor Mode distinct behavior | **Not tested (Blocked)** | Requires an authenticated exam session. |
| SATA exact-selection-count validation | **Not tested (Blocked)** | Requires an authenticated exam session containing SATA items. |
| Question navigation and examination state | **Not tested (Blocked)** | Requires an authenticated exam session. |
| Review and rationale presentation (in-exam) | **Not tested (Blocked)** | Requires an authenticated exam session. *(Note: Homepage Quick Practice rationale rendering passed via keyboard activation.)* |

---

## 3. Subscription Workflows

| Workflow / Requirement | Status | Observed Evidence |
|---|---|---|
| No subscription bypass introduced | **Passed** | Unauthenticated `/learner/subscription` redirects to `/sign-in?returnTo=%2Flearner%2Fsubscription`. Unauthenticated `/exam-session` redirects to `/sign-in?returnTo=%2Fexam-session`. `GET /api/nexus/dominion/subscription/package` without valid parameters returns `HTTP 400` (`{"error":"Invalid Fetchtype"}`). |
| Exam Mode and Tutor Mode return paths preserved into subscription gate | **Passed** | Verified via guest clicks on both `Tutor Mode` and `Exam Mode` in `/learner/library`: `returnTo` encodes `/learner/subscription?requiredMode=<Tutor|Exam>&examId=...&returnTo=%2Fexam-session%3FexamId%3D...%26mode%3D<Tutor|Exam>...`. |
| Public pricing routes (`/pricing`, `/subscription`, `/plans`) | **Not present (Info)** | All three returned `HTTP 404`; subscription UI is gated behind `/learner/subscription`. |
| Subscription status display (authenticated) | **Not tested (Blocked)** | Requires authorized authenticated test accounts. |
| Active subscription retains entitlements | **Not tested (Blocked)** | Requires an authorized test account with an active subscription. |
| Inactive subscription encounters launch gate | **Not tested (Blocked)** | Requires an authorized test account with an inactive/expired subscription. |
| Post-subscription return path execution | **Not tested (Blocked)** | Requires authenticated test account; real payments/purchases explicitly prohibited in Phase H. |

---

## 4. Backend Integration Boundary (`https://explicitbackend.com`)

- **Reachability & TLS:** `https://explicitbackend.com/` responded `HTTP 200` via `Server: Kestrel` behind `Via: 1.1 Caddy` over HTTPS.
- **Verified Proxied Read Endpoints:**
  - `GET /api/strata/sections?fetchtype=absolute&page=1&perPage=100` -> `HTTP 200`
  - `GET /api/strata/topics?fetchtype=absolute&page=1&perPage=100` -> `HTTP 200`
  - `GET /api/strata/schools?fetchtype=absolute&page=1&perPage=250` -> `HTTP 200`
  - `GET /api/strata/curriculum-index` -> `HTTP 200` (4.79 MB)
- **Verified Proxied Auth Endpoints:**
  - `GET /api/auth/session` (guest) -> `HTTP 401` (`{"logged_in":false}`)
  - `GET /api/auth/me` (guest) -> `HTTP 401`
  - `POST /api/auth/login` (invalid credentials) -> `HTTP 401`
- **External Dependency Notes:**
  - `https://www.quiznurse.com/nclex` redirects (`307`) to external site `https://www.prepford.com/`, which rejects Next.js RSC preflight header `rsc`, causing a browser CORS console error.
  - No backend code, Caddy/Kestrel config, auth endpoints, or secrets were modified.
