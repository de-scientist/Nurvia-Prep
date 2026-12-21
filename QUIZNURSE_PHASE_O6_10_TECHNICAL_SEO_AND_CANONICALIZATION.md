# QUIZNURSE PHASE O6.10 — TECHNICAL SEO AND CANONICALIZATION

**Canonical Production Domain:** `https://www.quiznurse.com`  
**Phase:** O6.10

---

## 1. Canonical Domain & Redirect Architecture (Preserved)

1. **`src/middleware.ts`**:
   - Enforces a single-hop HTTP `308` permanent redirect in production (`NODE_ENV === "production" && VERCEL_ENV !== "preview"`, excluding `localhost` and `127.0.0.1`) whenever `rawHost === "quiznurse.com"` (apex) or `forwardedProto === "http"`.
   - Preserves path and query string (`${req.nextUrl.pathname}${req.nextUrl.search}`) on `https://www.quiznurse.com`.
   - Preserves server-side authentication gating for `/exams/*`, `/exam-session/*`, and `/learner/*` (except `/learner/library` guest discovery).
2. **`next.config.ts`**:
   - Sets `SKEW_LINE_APP_DOMAIN` production fallback to `https://www.quiznurse.com`.
   - Enforces permanent redirect `/study-guide` → `/study-guides`, matching `src/app/study-guide/page.tsx` (`permanentRedirect("/study-guides")`).
   - Configures security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, and `Strict-Transport-Security` in production).

---

## 2. Canonical URL Helpers & Enhancements

- **Preserved helpers in `src/lib/seo/quiznurse-seo.ts`**:
  - `buildCanonicalUrl(path)` normalizes `/` and relative paths against `https://www.quiznurse.com` without trailing slash inconsistencies.
  - `buildPageMetadata(...)` sets `alternates.canonical`, `robots`, `openGraph.url`, `openGraph.images`, and `twitter` metadata consistently.
- **Enhancements applied in Phase O6.10**:
  - Added `buildPageMetadata` canonical URLs to `/community` (`src/app/community/layout.tsx`), `/forum` (`src/app/forum/layout.tsx`), `/privacy` (`src/app/privacy/page.tsx`), and `/terms` (`src/app/terms/page.tsx`).
  - Added `noIndex: true` layouts for non-public utility/auth routes: `src/app/(web)/auth/layout.tsx`, `src/app/forgot-password/layout.tsx`, `src/app/reset-password/layout.tsx`, `src/app/access-denied/layout.tsx`, and `src/app/system/debug/routes/view/layout.tsx`.
  - Removed duplicate metadata default/template from `src/app/(web)/layout.tsx` so `src/app/layout.tsx` remains the single authoritative root metadata configuration.
- **Preserved client-component constraint on `/`**:
  - `src/app/page.tsx` remains `"use client"` because 15+ existing regression tests inspect `src/app/page.tsx` directly. `src/app/layout.tsx` provides `metadataBase` and `openGraph.url: https://www.quiznurse.com`.
