# QUIZNURSE — PHASE O6.4: COMMUNITY ALLOWANCE RELIABILITY REPORT

**Project:** QuizNurse  
**Repository:** `C:\Users\gitau\Documents\Nurvia-Prep`  
**Branch:** `main`  
**Phase:** O6.4 — Production Readiness Hardening & Development Continuity  

---

## 1. Established Business Rules Preserved

- **Shared 10-Interaction Cap:** `COMMUNITY_FREE_INTERACTION_LIMIT = 10` per authenticated unsubscribed learner, shared across RN and LPN Communities (`sharedAcrossPathways: true`).
- **Exclusions Preserved:** Reads, views, searches, navigation, failed upstream operations, duplicate idempotent retries, unchanged toggles, and moderation reports (`flag/route.ts`) do not consume allowance units.
- **O6.3 Protections Preserved:**
  - `hasProcessedCommunityIdempotencyKey` short-circuits before `mutate()` even when remaining allowance is `0`.
  - `withUserAllowanceLock` serializes concurrent mutations per `userId`.
  - `Idempotency-Key` is extracted (`extractIdempotencyKey`) and forwarded to CastoLine client calls.
  - `saveAll` writes to collision-resistant temp files using `crypto.randomUUID()` and atomically replaces `.data/quiznurse-community-allowance.json` via `fs.renameSync(tmpPath, filePath)`.

---

## 2. Multi-Instance Persistence Investigation

Checked `package.json`, `.env.example`, and `src/` for any existing shared transactional persistence mechanism:
- **ORM / SQL Database (Prisma, PostgreSQL, MySQL):** None present.
- **Distributed Cache / KV (Redis, ioredis, Upstash, Vercel KV):** None present.
- **CastoLine Backend Allowance Endpoint:** Not yet exposed by CastoLine.

### Decision
Per Phase O6.4 rules:
- No unauthorized database or invented backend endpoint was introduced.
- `multiInstanceSafe: false` is preserved honestly on `createLocalJsonAllowanceAdapter()` in `src/lib/community/community-allowance-service.ts`.
- Single-instance atomic JSON persistence continues to operate reliably for single-process deployments.
- **Required Infrastructure for Multi-Instance Scaling:** Provision either a CastoLine backend community allowance endpoint or a shared transactional store (PostgreSQL or Redis) before scaling Next.js horizontally across multiple instances.

---

## 3. Verification

- `tests/phase-o6-3-verification-and-allowance.test.mjs`: Passed (idempotent retry short-circuit at 0 remaining, concurrent burst serialization at 10-unit cap, `Idempotency-Key` forwarding).
- `tests/phase-o6-4-production-hardening.test.mjs`: Passed (verifies `multiInstanceSafe: false`, `crypto.randomUUID()`, `fs.renameSync`, 10-unit cap, RN/LPN isolation, and moderation report exemption).
