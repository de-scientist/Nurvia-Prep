# QUIZNURSE PHASE O6.10 — PUBLIC CONTENT AND INTERNAL LINKING

**Phase:** O6.10

---

## 1. Public Route Discovery & Content Hierarchy

QuizNurse's public educational architecture is organized into clear, crawlable hubs:
- **Core Entry:** `/` (Homepage with Quick Practice preview & pathway cards)
- **Q-Bank & Exams:** `/nursing-qbank`, `/nursing-exams`, `/nursing-exams/rn`, `/nursing-exams/lpn`, `/nursing-exams/rn-exit`, `/nursing-exams/lpn-exit`, `/nclex`, `/teas`
- **Practice & Study Hubs:** `/questions`, `/questions/[slug]`, `/qotd`, `/study`, `/study-guides`, `/study-guides/[subject]`, `/study-guides/[subject]/[topic]`, `/care-plans`, `/care-plans/[slug]`, `/mark-k`, `/mark-k/[slug]` (Lectures 1–3 public)
- **Editorial & Trust:** `/blog`, `/blog/[slug]`, `/blog/category/[slug]`, `/pages/about-us`, `/editorial-policy`, `/faq`, `/pages/contact-us`, `/community`, `/forum`, `/privacy`, `/terms`, `/sign-up`

---

## 2. Internal Linking & Navigation Preservation

- **Preserved:** `PUBLIC_NAV_ITEMS` (7 primary items) and `FOOTER_LINKS` (15 approved items) in `src/lib/config/public-navigation.ts`, `SiteFooter.tsx`, and `PublicShell`.
- **Observations & Recommendations:**
  - `FOOTER_LINKS` currently links to `/pages/faqs` (`src/app/(web)/pages/(more)/faqs/page.tsx`), which renders an About-style template rather than the structured FAQ hub at `/faq`. Preserved without breaking existing footer tests; flagged in the Defect Register for future route consolidation.
  - Removed unsupported `"Over 40,000 vetted items"` claim on `src/app/study/page.tsx`, replacing it with `"RN, LPN, ATI & HESI subject banks"`.
