# QUIZNURSE PHASE O6.10 — PUBLIC QUESTIONS AND STUDY GUIDES

**Phase:** O6.10

---

## 1. Public Questions (`/questions` & `/questions/[slug]`)

- **Repository:** `src/lib/content/public-questions-repository.ts`
- **Current Inventory:** 8 approved, published public sample questions (`isPublic: true`, `publicationStatus: "Published"`, `visibility: "public"`).
- **Security Boundary:** `isPubliclyIndexableQuestion()` strictly blocks `Draft`, `Protected`, `isPublic: false`, and non-`public` visibility records. Missing slugs invoke `notFound()`.
- **Backend Dependency Status:** **Static repository (backend public-question endpoint not yet wired).** Public questions are served from `PUBLIC_QUESTION_RECORDS` rather than a live .NET backend endpoint; protected assessment banks remain isolated behind authenticated `/api/nexus/*` and `/exam-session/*` routes.

---

## 2. Study Guides (`/study-guides`, `[subject]`, `[topic]`)

- **Repository:** `src/lib/content/study-guides-repository.ts`
- **Current Inventory:** 10 nursing subjects and 14 topic hubs with structured `keyConcepts`, `clinicalPriorities`, `nclexAlerts`, `comparisonTable`, and `notes`.
- **SEO & AEO:** Server-rendered with `buildPageMetadata`, `ArticleJsonLd` (`["Article", "LearningResource"]`), `BreadcrumbList`, `ClinicalReviewerCard`, and cross-links to related public questions.
- **Protection:** Auth-gated Mark K. lectures (4–12) remain excluded from `sitemap.ts` and marked `noIndex` in `src/app/mark-k/[slug]/page.tsx`.
