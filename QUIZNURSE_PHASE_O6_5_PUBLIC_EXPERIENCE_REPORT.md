# QUIZNURSE — PHASE O6.5: PUBLIC EXPERIENCE REPORT

## 1. Workstream 4 & 5 — Public Navbar "More" Dropdown & Footer Redesign

### Single Source of Truth (`src/lib/config/public-navigation.ts`)
- Replaced legacy `PUBLIC_MORE_LINKS` (which contained `/pages/blogs`, `/pages/social-groups`, `/pages/terms-of-service`, `/pages/privacy-policy`, `/pages/seek`, etc.) with `FOOTER_LINK_GROUPS` as the single source of truth (`PUBLIC_MORE_LINKS = FOOTER_LINK_GROUPS.flatMap(g => g.links)`).
- **4 Grouped Footer Columns (15 verified QuizNurse routes, zero duplicates, zero dead links):**
  - **Explore:** `RN Exam Prep` (`/nursing-exams/rn`), `LPN Exam Prep` (`/nursing-exams/lpn`), `Question Bank` (`/nursing-qbank`), `Study Guides` (`/study-guides`), `Blog` (`/blog`)
  - **QuizNurse:** `About Us` (`/pages/about-us`), `How It Works` (`/pages/documentation`), `Editorial Policy` (`/editorial-policy`), `Reviews` (`/pages/reviews`)
  - **Support:** `Message Support` (`/pages/heed/relative`), `Community Forum` (`/forum`), `FAQs` (`/pages/faqs`), `Contact Us` (`/pages/contact-us`)
  - **Legal:** `Privacy Policy` (`/privacy`), `Terms of Service` (`/terms`)

### Footer Redesign (`src/components/layout/SiteFooter.tsx`)
- Added QuizNurse brand block with auth-aware Learner Dashboard CTA (`data-testid="footer-dashboard-cta"`): `"Go to Dashboard"` (`/learner`) when authenticated, `"Start Learning"` (`/sign-in?returnTo=%2Flearner`) when unauthenticated.
- Added 4-column responsive link grid with consistent Lucide icons (`FooterLinkIcon`) on every link.
- Preserved `data-testid="site-footer"`, `data-testid="footer-disclaimer"`, `"ATI, HESI, or NCSBN"` disclaimer, and `compact` mode (`pb-20 lg:pb-6`) for `LearnerShell`.
- Updated `MoreLinkIcon` in `src/app/(web)/includes/navbar/index.tsx` to render matching Lucide icons.

---

## 2. Workstream 6 — Footer-Linked Public Pages Inventory & Enhancements

### Shared Auth-Aware Dashboard CTA (`src/components/shared/LearnerDashboardCta.tsx`)
- Created `LearnerDashboardCta` (`data-testid="page-dashboard-cta"`) using `useOptionalAuth()`:
  - Authenticated learners route directly to `/learner` (or track-specific `returnTo`).
  - Unauthenticated visitors route through `/sign-in?returnTo=...` without bypassing authentication or entitlements.

### Page-by-Page Summary
| Route | File | Enhancements Applied |
| :--- | :--- | :--- |
| `/blog` | `src/app/blog/page.tsx` | Added `LearnerDashboardCta` ("Start Learning with QuizNurse"), preserved search, categories, featured/recent cards, and SEO JSON-LD. |
| `/nursing-qbank` | `src/app/nursing-qbank/page.tsx` | Added `LearnerDashboardCta` ("Explore Your Learning Dashboard"), preserved search, sample questions, FAQs, and `ClinicalReviewerCard`. |
| `/nursing-exams/rn` | `src/app/nursing-exams/rn/page.tsx` | Migrated from hardcoded `slate-50`/`white` to QuizNurse semantic tokens (`bg-background`, `bg-surface`, `border-border`, dark mode) + added `LearnerDashboardCta`. |
| `/nursing-exams/lpn` | `src/app/nursing-exams/lpn/page.tsx` | Migrated from hardcoded `slate-50`/`white` to QuizNurse semantic tokens + added `LearnerDashboardCta`. |
| `/study-guides` | `src/app/study-guides/page.tsx` | Migrated outer shell to `bg-background text-foreground` + added `LearnerDashboardCta`. |
| `/pages/about-us` | `src/app/(web)/pages/(more)/about-us/page.tsx` | Added `LearnerDashboardCta` ("Start Your QuizNurse Journey"), preserved About/FAQ JSON-LD. |
| `/editorial-policy` | `src/app/editorial-policy/page.tsx` | Added `LearnerDashboardCta` ("Start Learning with QuizNurse"), preserved `EditorialReviewJsonLd`. |
| `/pages/contact-us` | `src/app/(web)/pages/contact-us/page.tsx` | Added `LearnerDashboardCta` ("Go to Learner Dashboard") below recovery links. |
| `/privacy` | `src/app/privacy/page.tsx` | Added `LearnerDashboardCta`. |
| `/terms` | `src/app/terms/page.tsx` | Added `LearnerDashboardCta`. |
| `/pages/documentation` | `src/app/(web)/pages/(more)/documentation/page.tsx` | Added `LearnerDashboardCta`. |
| `/pages/faqs` | `src/app/(web)/pages/(more)/faqs/page.tsx` | Fixed page `<title>`/`description` metadata + added `LearnerDashboardCta`. |
| `/pages/reviews` | `src/app/(web)/pages/(more)/reviews/page.tsx` | Fixed page `<title>`/`description` metadata + added `LearnerDashboardCta`. |
| `/forum` | `src/app/forum/page.tsx` | Added `LearnerDashboardCta` at bottom of feed. |
