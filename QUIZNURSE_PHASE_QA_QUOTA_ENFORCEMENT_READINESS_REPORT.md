# QUIZNURSE — PHASE QA: CROSS-PATHWAY FREE-TRIAL QUOTA ENFORCEMENT READINESS REPORT

- **Date:** 2026-12-03
- **Project:** QuizNurse (`https://www.quiznurse.com`)
- **Repository:** `C:\Users\gitau\Documents\Nurvia-Prep`
- **Starting Baseline Commit:** `23962c11fbf020b7c614b1eb8fc5f7f7a288f0fe`
- **External Backend:** `https://explicitbackend.com` (frontend/BFF scope only; backend source unavailable)
- **Workstream Verdict:**
  - **Frontend / BFF Quota Boundary & Hardening:** **PASS**
  - **Backend-Native Multi-Instance Cross-Pathway Quota Enforcement:** **BLOCKED** (external backend dependency on `explicitbackend.com`)

---

## 1. Executive Summary

QuizNurse enforces a shared, account-wide 10-question free learning allowance across Registered Nursing (RN) and Licensed Practical Nursing (LPN) pathways through the Next.js BFF (`src/lib/subscriptions/free-trial-service.ts`). The frontend never uses `localStorage` as the authority for quota enforcement.

During Phase Q inspection, we verified all BFF entry points, identified and remediated two frontend/BFF defects (fail-open behavior on empty learner identity and premature quota consumption prior to backend persistence confirmation), and documented remaining architectural risks — most notably single-instance local disk persistence (`.data/quiznurse-trial-records.json`) and a quota-enforcement gap on `POST /api/attempts/[attemptId]/tutor/evaluate`.

**Deployment Constraint:** The current BFF persistence layer can remain **only** as a temporary single-instance deployment constraint on persistent storage. Reliable multi-instance or stateless horizontal scaling remains **BLOCKED** until `https://explicitbackend.com` provides an authoritative, atomic, backend-native quota service.

---

## 2. Verified Existing Behavior

### 2.1 Files & Entry Points Audited
- `src/lib/subscriptions/free-trial-service.ts` — Core 10-question allowance engine (`FREE_QUESTION_ALLOWANCE = 10`).
- `src/lib/subscriptions/entitlement-service.ts` — Authoritative subscription package evaluation against `explicitbackend.com` (`/api/castoline/nexus/subscription/packages/list/discrete`).
- `src/app/api/subscriptions/status/route.ts` — Pre-launch subscription, cross-pathway mismatch, and remaining free-trial status check.
- `src/app/api/attempts/start/[examId]/route.ts` — Examination/Tutor launch gate (`403 TRIAL_EXHAUSTED` when unsubscribed or cross-pathway and allowance exhausted).
- `src/app/api/attempts/[attemptId]/responses/route.ts` — Answer autosave gate (`canLearnerAnswerQuestion`) and usage recording (`recordValidAnsweredQuestion`).
- `src/app/api/attempts/[attemptId]/submit/route.ts` — Examination submission gate (requires active subscription via `verifyLearnerEntitlement`; does not bypass for trial).
- `src/app/api/attempts/[attemptId]/tutor/evaluate/route.ts`, `tutor/hint/route.ts`, `tutor/assist/route.ts` — Tutor interaction routes.
- `src/components/study/StudySetCardActions.tsx`, `src/components/study/CrossPathwayNoticeModal.tsx`, `src/components/exam/TrialSubscriptionGateModal.tsx`, `src/app/exam-session/page.tsx` — Client UI gates.

### 2.2 Technical Assessment Against Required Criteria

| Criterion | Verified Behavior |
|---|---|
| **How allowance is calculated** | Tracks a deduplicated `Set<string>` of distinct `questionId`s answered with a valid non-empty response (`isResponseAnswered(responseJson) === true`) per normalized learner key (`normalizeLearnerKey`). `remaining = Math.max(0, 10 - totalAnswered)`; `isExhausted = totalAnswered >= 10`. |
| **Shared RN & LPN allowance** | **Yes.** Quota is keyed solely by learner identity (`learner.userId` — canonical backend `guidId`/`id`), never partitioned by `pathway`. Questions answered in RN and LPN share one 10-question pool. |
| **Enforcement boundary coverage** | Enforced on `GET /api/subscriptions/status`, `POST /api/attempts/start/[examId]`, and `PUT`/`POST /api/attempts/[attemptId]/responses`. **Gap identified:** `POST /api/attempts/[attemptId]/tutor/evaluate` does not invoke `verifyLearnerEntitlement` or `canLearnerAnswerQuestion` / `recordValidAnsweredQuestion` (documented in Section 3). |
| **Repeated requests / Idempotency** | **Idempotent per `questionId`.** `canLearnerAnswerQuestion` allows re-saving an already-counted `questionId` even at 10/10, and `recordValidAnsweredQuestion` checks `state.answeredQuestions.has(qId)` so retries or answer edits never double-count. |
| **Concurrent requests** | Within a single Node.js process, `canLearnerAnswerQuestion` and `recordValidAnsweredQuestion` are synchronous on an in-memory `Map`. However, because `responses/route.ts` performs an `await` to `explicitbackend.com` between `canLearnerAnswerQuestion` (pre-check) and `recordValidAnsweredQuestion` (post-sync confirmation), two simultaneous requests for distinct questions at `9/10` can both pass the pre-check before the first writes; `recordValidAnsweredQuestion` caps the set at 10, so the second answer could still be persisted to `explicitbackend.com` without being blocked at `403`. True atomic check-and-increment requires backend-native transaction locking. |
| **Multi-instance consistency** | **Not supported.** `globalTrialScope.__quiznurseTrialRegistry` loads `.data/quiznurse-trial-records.json` once at process startup and writes via non-atomic `fs.writeFileSync`. Across multiple containers/instances, each instance holds an independent in-memory `Map` and overwrites or diverges from other instances; on ephemeral/serverless disks, `.data/` is lost on redeploy or cold start. |
| **Failure default (fail-open vs fail-closed)** | **Entitlement service:** Fail-closed (`verifyLearnerEntitlement` returns `allowed: false, status: 'Error'` on network/API errors). **Free-trial service (prior to Phase Q):** Failed **open** when `userIdOrEmail` was empty (`isAllowed: true`). **Fixed in Phase Q:** Now fails **closed** (`isAllowed: false, isExhausted: true, remaining: 0`) on empty/unresolved learner identity. |
| **`localStorage` authority check** | **Verified clean.** `git grep localStorage src/` confirms `localStorage` is used only for UI preferences (theme, font size, sidebar state, last route, subscription cart) — **never** for free-trial quota counts, eligibility, or entitlement authorization. |

---

## 3. Identified Risks

1. **Multi-Instance / Stateless Persistence Risk (HIGH — External Backend Blocker):** Local file `.data/quiznurse-trial-records.json` + in-memory `Map` cannot synchronize across multiple Next.js instances or survive ephemeral container restarts.
2. **Non-Atomic Disk Persistence (MEDIUM — Temporary Single-Instance Constraint):** `fs.writeFileSync` writes directly to `.data/quiznurse-trial-records.json` and swallows disk write errors silently (`catch {}`), risking partial writes on crash or silent loss in read-only filesystems.
3. **Concurrent 9-to-10 Race Window (MEDIUM — External Backend Blocker):** Two parallel distinct-question requests at `9/10` can both pass `canLearnerAnswerQuestion` before backend sync resolves. Atomic database-level reservation/increment is required.
4. **Tutor Evaluate Route Enforcement Gap (MEDIUM — Architectural / Backend Contract):** `POST /api/attempts/[attemptId]/tutor/evaluate` validates authentication and `canTutor` policy, and serves post-submission review, but does not enforce active subscription or 10-question quota during active Tutor sessions if invoked directly without `/responses`. A unified backend quota & entitlement guard should cover both response persistence and active Tutor evaluation.
5. **Learner Key Fallback Divergence (LOW):** `GET /api/subscriptions/status` computes `learner?.userId || learner?.email || session.castoBadge || ''`, whereas `start/[examId]` and `[attemptId]/responses` strictly use `learner.userId`. If `resolveAttemptLearner` ever failed to resolve `learner` while `session` existed, the status endpoint would query a different key (`castoBadge`).

---

## 4. Frontend / BFF Improvements Completed in Phase Q

1. **Fail-Closed Empty Learner Key (`src/lib/subscriptions/free-trial-service.ts`):**
   - `getLearnerTrialStatus("")` and `recordValidAnsweredQuestion("", ...)` now return `{ isAllowed: false, isExhausted: true, remaining: 0 }` instead of failing open with 10 free questions.
2. **Post-Sync Quota Accounting (`src/app/api/attempts/[attemptId]/responses/route.ts`):**
   - Moved `recordValidAnsweredQuestion(learner.userId, questionId, responseJson)` so it executes **only after** `explicitbackend.com` confirms answer persistence (no longer decrementing quota on 401/403/502 sync failures).
3. **Regression Coverage (`tests/phase-q-production-readiness.test.mjs`):**
   - Added automated assertions verifying fail-closed empty-key handling, shared RN/LPN 10-question consumption & idempotency, and post-sync quota recording order.

---

## 5. Temporary Deployment Constraint Assessment

- **Single-instance Node.js host with persistent writable disk:** The hardened BFF implementation may operate as a **temporary** constraint with known limitations (no horizontal scaling, process-local state).
- **Multi-instance / serverless / auto-scaled production:** **NOT READY.** Deploying multiple instances without the backend-native quota service will allow learners to bypass the 10-question limit across instances or lose quota state on restart.

---

## 6. Exact Backend Dependency & Capabilities Requiring Confirmation

**External Dependency:** `https://explicitbackend.com` (LexmaCasto / Castoline .NET backend).

Confirmed from `src/lib/lexmacasto/contracts.ts` that `explicitbackend.com` currently exposes:
- Subscription package discovery: `GET /api/castoline/nexus/subscription/packages/list/discrete`
- Subscription items: `GET /api/castoline/nexus/subscription/items/list/discrete`
- Answer persistence: `POST /api/castoline/strata/assessment/exams/upsert/user/answers`

**Unconfirmed / Missing Backend Capabilities (Must Be Verified or Built on `explicitbackend.com`):**
1. No verified endpoint exists for reading or atomically consuming a cross-pathway learner free-trial allowance.
2. It is unconfirmed whether `POST /api/castoline/strata/assessment/exams/upsert/user/answers` currently enforces subscription or free-trial limits server-side.
3. It is unconfirmed whether `explicitbackend.com` maintains an authoritative learner-level quota ledger table across RN and LPN.

---

## 7. Recommended Backend Integration Contract (Proposed — Not Yet Implemented)

> [!IMPORTANT]
> The endpoints below are **proposed contracts** aligned with existing Castoline naming conventions (`src/lib/lexmacasto/contracts.ts`). They do **not** exist on `explicitbackend.com` today and must NOT be called by production frontend code until implemented and verified on the backend.

### 7.1 Proposed Endpoints
1. **Read Authoritative Quota Status:**
   `GET /api/castoline/nexus/subscription/trial/status?pathway={RN|PN_LPN}&mode={Exam|Tutor}`
2. **Atomic Quota Check & Consume (or integrated directly inside `upsert/user/answers`):**
   `POST /api/castoline/nexus/subscription/trial/consume`

### 7.2 Required Contract Guarantees

| Requirement | Contract Specification |
|---|---|
| **Authenticated Learner Identity** | Derived strictly from validated `CastoLine` + `CastoBadge` server session (`userGuidId` / canonical `userId`). Never trust client-supplied `userId` in request body. |
| **Shared RN & LPN Quota** | Single ledger keyed by `userGuidId` with `allowanceLimit = 10`. Consuming a question in `RN` or `PN_LPN` decrements the same learner-wide pool. |
| **Subscription Entitlement Precedence** | If the learner holds an active, paid, non-expired subscription covering the requested `pathway` and `mode`, the backend returns `entitled: true, quotaBypassed: true` and does **not** consume free-trial quota. |
| **Atomic Quota Consumption** | Single database transaction (`SERIALIZABLE` or row-level lock `SELECT ... FOR UPDATE` on learner quota ledger + unique constraint `(userGuidId, questionGuidId)`). |
| **Concurrent-Request Safety** | Two simultaneous requests for distinct questions at `9/10` serialize at the database lock: one succeeds (`remaining: 0`), the other receives HTTP `403` with `errorCode: "TRIAL_EXHAUSTED"`. |
| **Idempotency** | Accepts an `Idempotency-Key` header and deduplicates by `(userGuidId, questionGuidId)`. Retrying or updating an already-counted question returns HTTP `200` with `newlyCounted: false` without incrementing usage. |
| **Authoritative Remaining Allowance** | Response returns `{ entitled, isTrial, limit: 10, totalAnswered, remaining, isExhausted, crossPathwayMismatch, subscribedPathway, requestedPathway }`. |
| **Error & Retry Behavior** | Network/5xx errors fail **closed** on mutation (`503 SERVICE_UNAVAILABLE`); `401` on expired session; `403 UNVERIFIED_EMAIL` on unverified email; `403 TRIAL_EXHAUSTED` when quota is reached. Failed answer saves roll back quota consumption. |
| **Auditability** | Persists immutable ledger rows: `(id, userGuidId, questionGuidId, examGuidId, pathway, mode, idempotencyKey, createdAtUtc, requestId)`. |
| **Multi-Instance Consistency** | Backed by `explicitbackend.com`'s primary relational database (or distributed transactional store), eliminating local Next.js `.data/` disk storage completely. |

---

## 8. Tests Needed Once Backend Access Becomes Available

1. **Multi-Instance Consistency Test:** Run two Next.js BFF instances against `explicitbackend.com`; answer 6 RN questions via Instance A and 4 LPN questions via Instance B; verify 11th distinct question on either instance returns `403 TRIAL_EXHAUSTED`.
2. **Concurrency Race Test:** At `9/10` answered, dispatch 5 concurrent `PUT /api/attempts/[attemptId]/responses` calls for 5 distinct questions; assert exactly 1 succeeds and 4 return `403 TRIAL_EXHAUSTED`.
3. **Idempotency & Edit Test:** At `10/10`, update an already-counted question; assert HTTP `200` and `totalAnswered === 10`.
4. **Subscription Precedence Test:** Active RN subscriber answers 15 RN questions (quota remains `0/10` consumed), then switches to LPN cross-pathway (receives `CrossPathwayNoticeModal`, consumes up to 10 LPN questions, then blocked with `403 TRIAL_EXHAUSTED`).
5. **Rollback / Sync Failure Test:** Simulate backend persistence failure; assert quota counter is not incremented.
6. **Active Tutor Evaluation Enforcement Test:** Verify `POST /api/attempts/[attemptId]/tutor/evaluate` enforces the same backend quota boundary on active trial attempts.
