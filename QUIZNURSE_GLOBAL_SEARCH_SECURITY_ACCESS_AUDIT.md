# QuizNurse Global Search — Security & Access Audit (Phase 6)

**Date:** 2026-12-18  
**Scope:** `/api/seek`, `SeekModal.tsx`, `pages/seek/page.tsx`, `seekBrandConfig.ts`, and `/api/search/*`.

---

## 1. Authentication & Session Enforcement

- **`GET /api/seek?fetchtype=suggest` & `GET /api/seek?fetchtype=history`:**
  - Enforced in `src/app/api/seek/route.ts` via `getServerCastoSession()`. Unauthenticated requests return `401 Unauthorized` (`{ errorCode: 'UNAUTHORIZED' }`).
  - `SeekModal.tsx` and `pages/seek/page.tsx` also skip `seekService.suggest()` and `seekService.history()` when `user` is not authenticated, preventing unnecessary 401 calls.
- **`DELETE /api/seek?fetchtype=history`:**
  - Enforced via `validateSameOriginRequest(request)` (CSRF protection, `403 FORBIDDEN` on cross-origin) AND `getServerCastoSession()` (`401 UNAUTHORIZED`).
  - Rejects any `fetchtype !== 'history'` with `400 VALIDATION_ERROR`.

---

## 2. Parameter Allowlist & Injection Protection

- `src/app/api/seek/route.ts` strictly validates all query parameters against `ALLOWED_SEEK_QUERY_PARAMS` using `CANONICAL_PARAM_MAP` (case-insensitive canonicalization, `.slice(0, 200)` length cap).
- Unsupported `fetchtype` or unknown parameters return `400 VALIDATION_ERROR`.
- `Cache-Control: no-store` is set on all `/api/seek` responses.

---

## 3. RN / PN Pathway & Protected Question Controls

- **Protected Questions:** `src/app/api/seek/route.ts` enforces `reqScope !== 'question'` so question results are NEVER supplemented from client/catalog indexes and come exclusively from the authenticated/authorized backend `/seek` endpoint.
- **Authorized Catalog Supplement:** Exam supplementation in `/api/seek` uses `getAuthorizedStudyLibraryIndex(siteMeta, session)`, which enforces the authorized RN (`9`) and LPN (`6`) program allowlist and fails closed on unverified items.
- **Pathway-Aware Routing:** `resolveSeekDashboard(item)` in `src/components/search/seekBrandConfig.ts` routes LPN/PN items to `/dashboards/lpn-nursing` and `/web/lpn-nursing/...`, and RN items to `/dashboards/rn-nursing` and `/web/rn-nursing/...`. Backend authorization remains authoritative when opening any route.
- **PrepFord Isolation:** Zero PrepFord branding, colors, or copy exist in QuizNurse search components.
