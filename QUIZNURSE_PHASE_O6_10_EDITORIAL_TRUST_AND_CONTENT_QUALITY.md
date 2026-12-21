# QUIZNURSE PHASE O6.10 — EDITORIAL TRUST AND CONTENT QUALITY

**Phase:** O6.10

---

## 1. Editorial & Trust Architecture

- **`/editorial-policy` (`src/app/editorial-policy/page.tsx`):** Documents the 4-pillar editorial methodology (Curriculum Alignment, Clinical Accuracy & Rationale Verification, Authoritative Reference Selection, Continuous Updates & Error Correction), independence disclaimer, and `EditorialReviewJsonLd` (`publishingPrinciples`).
- **`/pages/about-us` (`src/app/(web)/pages/(more)/about-us/page.tsx`):** Explains QuizNurse's mission, RN/LPN pathways, Exam/Tutor/Review modes, and Custom DIY Practice without fabricated clinical credentials or success-rate claims.
- **`ClinicalReviewerCard` (`src/components/seo/ClinicalReviewerCard.tsx`):** Displays editorial team attribution (`QuizNurse Nursing Editorial Team`), review dates, and authoritative external references (AHA, NCSBN, CDC, WHO) on public questions and study guides.
- **Blog Publication Integrity (`src/lib/content/blog-repository.ts`):** 10 published articles + 1 draft (`pediatric-developmental-milestones-draft`) strictly excluded from `getPublishedBlogArticles()`, `getBlogArticleBySlug()`, and `sitemap.ts`.
- **Legal Pages (`/privacy`, `/terms`):** Upgraded with canonical metadata via `buildPageMetadata`; both retain their transparent `"Draft Pending Owner & Legal Review"` notice until finalized by legal counsel.
