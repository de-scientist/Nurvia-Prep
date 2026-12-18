# QuizNurse Global Search — Interactive Browser Verification Report (Phase 9)

**Date:** 2026-12-18  
**Target:** `http://localhost:3099` (`npx next start -p 3099`)  
**Visited Origin (Host-Verified):** `http://localhost:3099` (blocked origins: none)

---

## 1. Verified UI & Interaction Flows

| Check | Result | Observed Behavior |
|---|---|---|
| 1. Homepage & QuizNurse Branding | **PASS** | Loaded HTTP 200 with QuizNurse branding (`QuizNurse | RN & LPN Nursing Practice Exams and Exam Preparation`, QuizNurse logo). Zero PrepFord text branding. |
| 2. Open Search Modal (`Ctrl+K` & Navbar) | **PASS** | Modal opened via `Ctrl+K` and navbar `"Search exams and study resources (Ctrl+K)"` button. |
| 3. Modal Styling, History & Advanced Toggle | **PASS** | `#193B42` header, `#0D9488` / `#0A6265` accents, `"Kindly Log In for Better Search Experience"` banner, `"🕘 Recent Searches"`, and `"Advanced"` toggle rendered. |
| 4. Advanced Modes, Filters & 28 Scopes | **PASS** | Revealed 3 modes (`Exams & Questions`, `Everywhere`, `Specific item`), `Sort` (`Relevance`, `Name`, `Newest`, `Rating`), `★ Featured`, `Free Only`, and all 28 scope chips (`Programs` through `People`). |
| 5. `"What's New"` Intent Prompt | **PASS** | Typing `"new"` opened `"Looking For What's New?"` with `New Exams`, `New Questions`, and `No, Just Search For “new”`; dismissing worked cleanly. |
| 6. Escape to Close | **PASS** | Pressing `Escape` closed the Search modal (`dialogCountAfterEsc: 0`). |
| 7. Dedicated `/pages/seek` Page | **PASS** | Loaded HTTP 200 with `"QuizNurse Advanced Search"`, QuizNurse branding, search input, `"Advanced"` toggle, and `"🕘 Recent searches"`. |
| 8. Mobile Viewport (`390x844`) | **PASS** | Search modal opened cleanly with zero horizontal overflow (`dialog` width `383 <= 390`). |

---

## 2. Live Backend Limitation on `localhost` Production Server

- When submitting `"pharmacology"` or `"new"` in `next start` (`NODE_ENV=production`) on `http://localhost:3099`, `GET /api/seek` returned **HTTP 503 Service Unavailable** with QuizNurse's intentional production domain guard message:
  `Production application domain cannot be localhost. Configure canonical production domain "https://www.quiznurse.com".`
- **UI Resilience:** `SeekModal` caught the 503 cleanly and rendered the `role="alert"` banner without crashing.
- **Unverified in Browser (Blocked by `localhost` Domain Guard & Unauthenticated State):** Live backend result cards (`Open`/`Share`/`Copy` with real server items), live `tookMs`/`skewTotal` counts, authenticated `suggest` dropdown items, and authenticated `history` persistence/clearing must be verified against a deployed/canonical `https://www.quiznurse.com` (or staging) environment with a signed-in learner session.
