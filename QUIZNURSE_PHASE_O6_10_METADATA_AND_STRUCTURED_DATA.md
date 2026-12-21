# QUIZNURSE PHASE O6.10 — METADATA AND STRUCTURED DATA

**Phase:** O6.10

---

## 1. Duplicate JSON-LD Defect Resolved

- **Finding:** `src/app/layout.tsx` already emits global `Organization` (`@id: https://www.quiznurse.com/#organization`), `WebSite` (`@id: https://www.quiznurse.com/#website`), and `ItemList` (`PRIORITY_SEARCH_DESTINATIONS`) JSON-LD. `src/app/(web)/layout.tsx` was emitting a **second** `Organization`, **second** `WebSite`, and a stale `SiteNavigationElement` `ItemList` referencing non-existent/legacy routes (`/rn-nursing`, `/pages/entrance/pricing`, `/auth/login`, `/auth/register`).
- **Resolution:** Removed the duplicate `siteJsonLd` script and duplicate `metadata` export from `src/app/(web)/layout.tsx`.

---

## 2. Route-Specific Metadata & Schema Enhancements

| Route | Metadata / Schema Change |
|---|---|
| `/blog/[slug]` (`src/app/blog/[slug]/page.tsx`) | Added `publishedTime` and `modifiedTime` to `buildPageMetadata`; enriched `BlogPosting` JSON-LD with `image: QUIZNURSE_OG_IMAGE_URL`, `author: { "@type": "Organization", name: "QuizNurse Nursing Editorial Team" }`, and `publisher: { "@id": "https://www.quiznurse.com/#organization" }`. |
| `/community` (`src/app/community/layout.tsx`) | Added `buildPageMetadata` + `WebPage` and `BreadcrumbList` JSON-LD. |
| `/forum` (`src/app/forum/layout.tsx`) | Added `buildPageMetadata` + `WebPage` and `BreadcrumbList` JSON-LD. |
| `/privacy` & `/terms` | Upgraded from bare `Metadata` objects to `buildPageMetadata` with canonical URLs, Open Graph, and Twitter cards. |
| `/faq` (`src/lib/seo/quiznurse-seo.ts`) | Expanded `AEO_FAQS` from 8 to 13 items, enriching both visible FAQ content and `FAQPage` JSON-LD. |
| `/auth/*`, `/forgot-password`, `/reset-password`, `/access-denied`, `/system/debug/routes/view` | Added `noIndex: true` layouts via `buildPageMetadata`. |

---

## 3. Preserved Structured Data Inventory

- **Root (`/` and all routes):** `Organization`, `WebSite` (with `SearchAction`), `ItemList` (`PRIORITY_SEARCH_DESTINATIONS`).
- **`/pages/about-us`:** `AboutPage`, `FAQPage`.
- **`/editorial-policy`:** `WebPage` (`publishingPrinciples`), `BreadcrumbList`.
- **`/questions/[slug]`:** `LearningResource` + `Question` (`suggestedAnswer`, `acceptedAnswer`), `BreadcrumbList`.
- **`/study-guides/[subject]` & `[topic]`:** `["Article", "LearningResource"]`, `BreadcrumbList`.
- **`/blog/[slug]`:** `BlogPosting`, `BreadcrumbList`.
- **`/nursing-qbank`, `/nursing-exams/rn-exit`, `/nursing-exams/lpn-exit`, `/faq`:** `WebPage`, `BreadcrumbList`, `FAQPage`.
