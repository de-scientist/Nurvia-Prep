# QUIZNURSE — PHASE O6.3: ALLOWANCE RELIABILITY REPORT

**Project:** QuizNurse  
**Repository:** `C:\Users\gitau\Documents\Nurvia-Prep`  
**Phase:** O6.3 — Live Integration Verification & Community Allowance Reliability  

---

## 1. Shared Allowance Rules Verified

- **Pool Size:** 10 successful participation interactions per authenticated unsubscribed learner, shared across RN and LPN Communities.
- **Qualifying Interactions:**
  - `POST /api/community/spaces/[guid]/messages` (`casto_msg:<guid>`)
  - `POST /api/community/messages/[guid]/reactions` (`casto_react:<guid>:<reaction>`)
  - `POST /api/community/direct` (`casto_direct:<guid>`)
  - Local community store participation actions (`posts`, `replies`, `vote`).
- **Excluded Interactions (0 units consumed):**
  - All reads (`forum-context`, `spaces`, `spaces/[guid]`, `messages`, `members`, `users`)
  - `markForumSpaceRead`, `starForumMessage`, `joinForumSpace`, `leaveForumSpace`
  - `updateForumMessage` (edit) and `deleteForumMessage` (delete)
  - Moderation reports (`flagForumMessage` and local `report`) — remain permitted even when the 10-interaction pool is exhausted
  - Failed backend operations (`4xx`/`5xx`)
  - Duplicate retries (`Idempotency-Key`) and unchanged toggles/duplicate `interactionKey`.

---

## 2. Phase O6.3 Hardening Applied

1. **Idempotent Retry Short-Circuit (`forum-permissions.ts` + `community-allowance-service.ts`):**
   - Previously, `executeCommunityMutationWithAllowance` ran `checkForumParticipationPermission` and `mutate()` before checking `processedIdempotencyKeys`. A retry of the 10th interaction after `remaining` reached `0` would be rejected with `403 SUBSCRIPTION_REQUIRED`, and earlier retries would re-invoke `mutate()`.
   - Now, inside `withUserAllowanceLock`, if `hasProcessedCommunityIdempotencyKey(userId, idempotencyKey)` is true, `executeCommunityMutationWithAllowance` short-circuits immediately with the cached status (or `200`) and `deduplicated: true` without re-invoking `mutate()` or consuming another unit.
2. **Temp-File Collision Prevention (`community-allowance-service.ts`):**
   - Updated `saveAll()` temp-file naming to include `crypto.randomUUID()` alongside `process.pid` and `Date.now()` so concurrent writes for different users in the same millisecond cannot collide before `fs.renameSync`.
3. **Consistent `Idempotency-Key` Forwarding (`castoline-forum-client.ts` + `direct/route.ts`):**
   - `openCastoForumDirect` now forwards `Idempotency-Key` to CastoLine just like `createCastoForumMessage` and `reactCastoForumMessage`.

---

## 3. Single-Instance vs. Multi-Instance Reliability

### Architecture Investigation
- Inspected `package.json` and `src/` for any shared transactional persistence layer (PostgreSQL, Prisma, Redis, MongoDB, SQLite).
- **Finding:** QuizNurse Next.js has no attached database or Redis driver; all PostgreSQL references in `src/app/admin/*` describe the remote CastoLine backend.
- **Persistence Mechanism:** `.data/quiznurse-community-allowance.json` with per-user in-process Promise lock (`withUserAllowanceLock`) and atomic temp-file + `fs.renameSync`.

### Status Summary
| Dimension | Status | Evidence & Notes |
|---|---|---|
| Single-instance atomicity & concurrency | `PASS` | `withUserAllowanceLock` serializes 20-request concurrent bursts to exactly 10 consumed units (`phase-o6-3-verification-and-allowance.test.mjs`). |
| Idempotency & duplicate retries | `PASS` | Duplicate `Idempotency-Key` short-circuits before `mutate()`, preserves status, and consumes 0 extra units even at `remaining === 0`. |
| Unchanged toggle & failure exclusion | `PASS` | Failed `502`/`400` responses and duplicate `interactionKey` reactions consume 0 units. |
| Moderation report exemption | `PASS` | `checkForumModerationPermission` allows flagging at `remaining === 0` and consumes 0 units. |
| Shared RN/LPN pool | `PASS` | 5 RN + 5 LPN interactions exhaust the single 10-unit pool; 11th returns `403 SUBSCRIPTION_REQUIRED`. |
| Multi-instance reliability | `BLOCKED` | `multiInstanceSafe: false` honestly retained on `local-json` adapter. Cross-instance coordination requires either a CastoLine backend allowance endpoint or a shared transactional store (e.g., Redis/PostgreSQL) attached to the BFF. |
