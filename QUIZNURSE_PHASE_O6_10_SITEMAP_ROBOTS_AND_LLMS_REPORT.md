# QUIZNURSE PHASE O6.10 — SITEMAP, ROBOTS AND LLMS.TXT REPORT

**Phase:** O6.10

---

## 1. `src/app/sitemap.ts`

- **Preserved:** Authoritative dynamic sitemap at `https://www.quiznurse.com/sitemap.xml` with `revalidate = 3600`, `MAX_SITEMAP_URLS = 45_000`, `Set<string>` deduplication, and strict exclusion of:
  - `/learner/*`, `/admin/*`, `/exam-session/*`, `/api/*`, `/sign-in`, `/search`, `/study-guide`, `/not-found`.
  - Draft blog article (`pediatric-developmental-milestones-draft`).
  - Auth-gated Mark K. lectures 4–12 (`lec.accessLevel === "Public"` filter).
- **Defect Resolved:** Removed `"/exams"` from `publicRoutes` in `src/app/sitemap.ts` because `src/app/exams/page.tsx` executes a `307` `redirect("/learner/library")` and `/learner/*` is `noindex`.

---

## 2. `src/app/robots.ts`

- **Preserved unchanged:**
  - Rules for `*`, `Googlebot`, `Bingbot`, `OAI-SearchBot`, `PerplexityBot`, `ClaudeBot`, `GPTBot`, and `Google-Extended`.
  - Disallows `/api/`, `/admin/`, `/learner/account/`, `/learner/settings/`, `/exam-session/`, `/system/`.
  - Declares `sitemap: https://www.quiznurse.com/sitemap.xml` and `host: https://www.quiznurse.com`.
  - Confirmed no conflicting `public/robots.txt` or `public/sitemap.xml`.

---

## 3. `public/llms.txt`

- **Preserved & Enhanced:**
  - Preserved canonical domain (`https://www.quiznurse.com`), contact (`support@quiznurse.com`), RN/LPN/Exit pathway descriptions, and independence disclaimer.
  - Replaced the redirecting `/exams` link with `/nursing-exams` (`Nursing Examinations Directory`).
  - Added `/qotd` (`Question of the Day`) and `/blog` (`Nursing Education Blog`) so AI discovery systems see all primary public educational hubs.
  - Excludes all private learner, assessment, admin, and API routes.
