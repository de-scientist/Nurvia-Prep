# QUIZNURSE — PHASE L: SUBSCRIPTION, FREE ACCESS AND AUTHENTICATION CONTINUITY REPORT

**Baseline Commit:** `107619f35bffb16653e399cf25838ce37ea059e8`  
**Phase Verdict:** **CONDITIONAL PASS** (All frontend and BFF server-side enforcement complete; native external `explicitbackend.com` cross-pathway 10-question quota endpoint does not exist and is documented as an external backend boundary)

---

## 1. Requirements Addressed

- **L.1 Cross-pathway subscription notification:** Implemented `<CrossPathwayNoticeModal />` and extended `/api/subscriptions/status` to detect `crossPathwayMismatch` (active RN subscriber selecting LPN, or active LPN subscriber selecting RN). Displays a clear notification explaining the covered vs. selected pathway with two explicit actions: **Return to RN/LPN** and **Continue to LPN/RN** (or **Upgrade to LPN/RN** when exhausted).
- **L.2 Free-question allowance (10 questions):** Extended the existing server-side persisted 10-question free allowance engine (`src/lib/subscriptions/free-trial-service.ts`, persisted in `.data/quiznurse-trial-records.json`, never in `localStorage`) across `/api/subscriptions/status`, `/api/attempts/start/[examId]`, and `/api/attempts/[attemptId]/responses` to enforce the 10-question limit for cross-pathway learners as well as unsubscribed learners. Usage cannot be reset by refreshing, changing routes, or reopening an examination.
- **L.3 Subscription upgrade prompt:** When the 10-question free allowance is exhausted, both `<CrossPathwayNoticeModal />` and `<TrialSubscriptionGateModal />` present a professional upgrade prompt identifying the required pathway while preserving the learner's intended examination and mode return context.
- **L.4 Authentication & email verification continuity:** Fixed `StudySetCardActions.tsx` so unauthenticated and unverified learners pass the direct examination + mode destination (`/exam-session?examId=...&mode=...&layout=...`) as `returnTo` instead of `/learner/subscription?...`. After sign-in and email verification, the learner returns directly to the exact examination and mode originally selected without being unnecessarily redirected to the subscription page. Open-redirect validation in `sign-in/page.tsx` and `ValidateClient.tsx` remains strictly enforced.

---

## 2. Files Modified & Created

- **Created:** `src/components/study/CrossPathwayNoticeModal.tsx` — Cross-pathway notification and exhaustion upgrade dialog.
- **Modified:** `src/app/api/subscriptions/status/route.ts` — Detects and returns `crossPathwayMismatch`, `subscribedPathway`, `requestedPathway`, and `crossPathwayTrialEligible`.
- **Modified:** `src/app/api/attempts/start/[examId]/route.ts` — Enforces server-side 10-question trial eligibility for cross-pathway mismatch alongside unsubscribed learners.
- **Modified:** `src/app/api/attempts/[attemptId]/responses/route.ts` — Enforces and records server-side answered-question usage for cross-pathway trial learners.
- **Modified:** `src/components/study/StudySetCardActions.tsx` — Wires `<CrossPathwayNoticeModal />` and fixes `returnTo` on sign-in and email verification to return directly to the selected examination and mode.
- **Created:** `tests/phase-l-subscription-and-auth-continuity.test.mjs` — Phase L verification suite.

---

## 3. Behaviour Before vs. After Implementation

| Area | Before | After |
| --- | --- | --- |
| Cross-Pathway Subscriber | Immediately redirected to `/learner/subscription` with generic warning toast; no Return to RN/LPN vs Continue to LPN/RN choice. | Receives `<CrossPathwayNoticeModal />` explaining active vs selected pathway with **Return to RN/LPN** and **Continue to LPN/RN** (using server-enforced 10-question allowance) or **Upgrade** when exhausted. |
| Auth / Verification Return | `StudySetCardActions` passed `subDestination` (`/learner/subscription?...`) as `returnTo`, causing unnecessary redirects to the subscription page after login/verification. | Passes direct `destination` (`/exam-session?examId=...&mode=...`) as `returnTo`; learner returns straight to the selected exam and mode. |

---

## 4. Tests Executed & Exact Results

- `node --test tests/phase-l-subscription-and-auth-continuity.test.mjs` — **PASS (3/3 sections)**
- `node --test tests/workstream-5-6-ten-question-free-allowance-and-entitlement.test.mjs` — **PASS**
- `node --test tests/phase-f-auth-redirect-continuity.test.mjs` — **PASS (6/6)**
- `node --test tests/learner-access-gates-and-subscriptions.test.mjs` — **18/20 PASS** (2 pre-existing baseline failures in untouched `LearnerVerificationModal` and `ValidateClient` assertions).

---

## 5. External Backend Boundary & Dependencies

- **External Backend (`https://explicitbackend.com`):** Remains authoritative for user authentication, email verification, and active subscription package lookup (`verifyLearnerEntitlement`).
- **Missing External Backend Capability:** `explicitbackend.com` does not expose a native API endpoint to store/enforce a cross-pathway 10-question free allowance. The Next.js BFF enforces this allowance server-side via `src/lib/subscriptions/free-trial-service.ts` (persisted on server disk, never in `localStorage`). If multi-region/stateless deployment requires database-backed quota sync across instances, an external backend entitlement-usage endpoint on `explicitbackend.com` is required.
- **Google OAuth:** Explicitly left untouched per Phase L.4 scope.
