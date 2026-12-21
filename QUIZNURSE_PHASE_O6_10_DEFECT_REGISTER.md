# QUIZNURSE PHASE O6.10 — DEFECT REGISTER

**Phase:** O6.10

---

| ID | Area | Severity | Defect Description | Resolution Status |
|---|---|---|---|---|
| **D-01** | Structured Data / Metadata | High | `src/app/(web)/layout.tsx` emitted duplicate `Organization` and `WebSite` JSON-LD alongside `src/app/layout.tsx`, plus a `SiteNavigationElement` list with stale/broken routes (`/rn-nursing`, `/pages/entrance/pricing`, `/auth/login`, `/auth/register`) and a duplicate `metadata` export. | **Resolved** — Removed duplicate `siteJsonLd` and `metadata` from `src/app/(web)/layout.tsx`. |
| **D-02** | Sitemap / Redirects | High | `src/app/sitemap.ts` and `public/llms.txt` included `/exams`, which immediately executes a `307` `redirect("/learner/library")` (`src/app/exams/page.tsx`) to a `noindex` route. | **Resolved** — Removed `/exams` from `sitemap.ts` and updated `public/llms.txt` to link to `/nursing-exams`, `/blog`, and `/qotd`. |
| **D-03** | Blog Metadata & JSON-LD | Medium | `src/app/blog/[slug]/page.tsx` omitted `publishedTime` and `modifiedTime` in `buildPageMetadata`, and its `BlogPosting` JSON-LD lacked `author`, `image`, and `@id` publisher reference. | **Resolved** — Added `publishedTime`, `modifiedTime`, `author`, `image`, and `@id` publisher reference. |
| **D-04** | Missing Route Metadata | Medium | `/community` and `/forum` (`"use client"` pages) lacked `layout.tsx` metadata and canonicals; `/privacy` and `/terms` lacked `buildPageMetadata` canonicals. | **Resolved** — Added `community/layout.tsx`, `forum/layout.tsx`, and updated `privacy/page.tsx` & `terms/page.tsx` to use `buildPageMetadata`. |
| **D-05** | Non-Public `noindex` | Medium | `/auth/*`, `/forgot-password`, `/reset-password`, `/access-denied`, and `/system/debug/routes/view` lacked explicit `noIndex: true` metadata. | **Resolved** — Added `layout.tsx` with `noIndex: true` for each route group. |
| **D-06** | Unsupported Count Claim | Medium | `src/app/study/page.tsx` displayed `"Over 40,000 vetted items"`, an unsupported question count. | **Resolved** — Replaced with `"RN, LPN, ATI & HESI subject banks"`. |
| **D-07** | Pre-Existing Test Drift | Low | `tests/quiznurse-homepage-seo-navigation-enhancement.test.mjs` (Test 5) fails because `SiteFooter.tsx` moved `FOOTER_COPYRIGHT` and `FOOTER_DISCLAIMER` into `src/lib/config/public-navigation.ts` in an earlier phase. | **Documented** — Pre-existing test drift preserved untouched; `SiteFooter.tsx` verified rendering approved disclaimer. |
| **D-08** | Route Alias Duplication | Low | `src/app/(web)/pages/(more)/faqs/page.tsx` renders an About-style template without canonical, while `FOOTER_LINKS` links to `/pages/faqs` alongside canonical `/faq`. | **Documented** — Preserved footer/navigation contract without altering `public-navigation.ts`. |
| **D-09** | Public Questions Backend | Info | `public-questions-repository.ts` uses 8 static approved records; no live .NET backend public-question endpoint is wired. | **Blocked / External** — Documented backend dependency. |
