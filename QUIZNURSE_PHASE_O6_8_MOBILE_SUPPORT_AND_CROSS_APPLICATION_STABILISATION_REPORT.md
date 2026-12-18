# QUIZNURSE PHASE O6.8 — MOBILE SUPPORT ACCESSIBILITY, PUBLICSHELL REGRESSION & CROSS-APPLICATION STABILISATION REPORT

## 1. Baseline Commit & Initial Working-Tree Status

- **Repository:** `C:\Users\gitau\Documents\Nurvia-Prep`
- **Branch:** `main`
- **Baseline commit:** `c72ffdeac5fe0a4eec2689d172022f388269d9cf` (`docs(o6.7): add learner experience and messaging implementation report`)
- **Initial remote alignment:** `HEAD`, `origin/main`, and `upstream/main` all matched `c72ffdeac5fe0a4eec2689d172022f388269d9cf`
- **Initial working tree:** Clean (`git status --short` produced no output)

---

## 2. Workstream A — Mobile Message Support / Footer Overlap

### Root Cause
`FloatingSupportButton` (`src/components/support/NavbarSupportMessaging.tsx`) is rendered on `/` as a `fixed` bottom-right pill (`bottom-[calc(1rem+env(safe-area-inset-bottom))] right-4 sm:right-6 z-40`, `min-h-[44px]`). Meanwhile, `SiteFooter` (`src/components/layout/SiteFooter.tsx`) only reserved extra bottom padding when `compact` was passed (`LearnerShell` mobile bottom-nav clearance). On `/` at mobile and tablet widths (`320px`–`768px`), the `footer-disclaimer` spans the container width down to the bottom padding (`py-6`), causing the fixed `Message Support` pill to overlap the bottom-right lines of the disclaimer when scrolled to the bottom.

### Fix & Files Changed
- **`src/components/layout/SiteFooter.tsx`**: Added an optional `reserveFloatingSupportSpace?: boolean` prop to `SiteFooterProps`. When true (and `compact` is false), `SiteFooter` applies `py-6 pb-[calc(5.25rem+env(safe-area-inset-bottom))] xl:pb-6`, reserving `5.25rem` + safe-area inset below `xl` (`< 1280px`) while keeping desktop (`1280px+`) padding unchanged at `pb-6` and preserving `compact` (`pb-20 lg:pb-6`) for `LearnerShell`.
- **`src/components/layout/public-shell.tsx`**: Passed `reserveFloatingSupportSpace={pathname === "/"}` to `<SiteFooter />` so clearance is applied only on `/` where `FloatingSupportButton` mounts.
- **`tests/o6-8-mobile-support-footer-clearance.test.mjs`**: Added focused unit tests verifying `SiteFooter` clearance, `LearnerShell` `compact` preservation, `PublicShell` wiring, and `FloatingSupportButton` safe-area positioning.

---

## 3. Workstream B — PublicShell Support-Messaging Regression

### Root Cause
`tests/quiznurse-enhancement-regression.test.mjs` asserted `publicShell.includes('<NavbarSupportMessaging />')` (`PublicShell must expose NavbarSupportMessaging`). In commit `ec99ac1d7286412da4070b4eb688e4a01943695c`, `PublicShell` was refactored to delegate its header to the shared `<Navbar />` (`src/app/(web)/includes/navbar/index.tsx`), which mounts `<NavbarSupportMessaging listenForOpenEvent />`, while `PublicShell` itself mounts `<FloatingSupportButton />` (which dispatches `OPEN_SUPPORT_MESSAGING_EVENT` to `NavbarSupportMessaging`). Thus, `PublicShell` still exposes `NavbarSupportMessaging` without duplicating widgets or messaging clients; the regression was an outdated string-matching assertion in the test.

### Fix & Files Changed
- **`tests/quiznurse-enhancement-regression.test.mjs`**: Updated Track B to verify the actual composition contract across `src/components/layout/public-shell.tsx`, `src/app/(web)/includes/navbar/index.tsx`, and `src/components/support/NavbarSupportMessaging.tsx`:
  - `PublicShell` renders `<Navbar />` and `Navbar` mounts `<NavbarSupportMessaging listenForOpenEvent />`.
  - `PublicShell` renders `<FloatingSupportButton />` wired via `OPEN_SUPPORT_MESSAGING_EVENT`.

---

## 4. Workstream C — Support Messaging, Navigation & Footer Regression Findings

### Support Surfaces
- `NavbarSupportMessaging` (`src/components/support/NavbarSupportMessaging.tsx`) remains the single shared support dialog (`role="dialog"`, `z-50`, above `FloatingSupportButton` at `z-40`), serving both the navbar trigger and the homepage `FloatingSupportButton`.
- `tests/o6-7-support-messaging.test.mjs` and `tests/support-message-mobile-redesign.test.mjs` pass, confirming compact intro copy, shared `SupportChatShared` components, Enter-to-send / Shift+Enter newline behavior, reply deduplication, polling, and smart auto-scroll.
- **Browser observation on `/pages/heed/relative` (unauthenticated):** Renders `"QuizNurse Support"` with a `"Need help?"` prompt linking to `"Sign In"` (`/sign-in?returnTo=%2Fpages%2Fheed%2Frelative`) and `"Submit Guest Inquiry"` (`/auth/support`), and logs 2 expected unauthenticated 401 console errors (`GET /api/auth/me` and `GET /api/users/user?fetchtype=current`).

### Public Navigation & Footer
- Verified via `tests/phase-o6-6-footer.test.mjs`, `tests/phase-o6-6-navigation.test.mjs`, `tests/footer-consistency-and-disclaimer.test.mjs`, `tests/public-navbar-and-2026-catalogue-standardisation.test.mjs`, and `tests/web-navbar-responsive-clipping.test.mjs`, plus live browser inspection:
  - Exact 15 footer links, exact order, exact copyright, and exact disclaimer preserved.
  - No duplicate shared footer.
  - No duplicate FAQ inside the `More` dropdown (`FAQ` is in primary nav; `More` contains the 14 unique entries).

---

## 5. Workstream D — Learner Experience Regression Results

- Verified via `tests/o6-7-dashboard-and-performance.test.mjs` and `tests/o6-7-backend-filters.test.mjs`:
  - Latest incomplete attempt selection, `attemptId` / `examId` resume continuity, uncapped attempt history before charts, and backend-driven year/season filters all pass with zero regressions.

---

## 6. Test Commands & Results

- `node --test tests/o6-8-mobile-support-footer-clearance.test.mjs tests/footer-consistency-and-disclaimer.test.mjs tests/phase-o6-6-footer.test.mjs` — **Exit 0** (6/6 tests passed)
- `node --test tests/quiznurse-enhancement-regression.test.mjs` — **Exit 0** (Tracks A–H passed)
- Consolidated regression run:
  `node --test tests/o6-7-support-messaging.test.mjs tests/support-message-mobile-redesign.test.mjs tests/phase-o6-6-footer.test.mjs tests/phase-o6-6-navigation.test.mjs tests/footer-consistency-and-disclaimer.test.mjs tests/public-navbar-and-2026-catalogue-standardisation.test.mjs tests/web-navbar-responsive-clipping.test.mjs tests/o6-7-dashboard-and-performance.test.mjs tests/o6-7-backend-filters.test.mjs tests/quiznurse-brand-and-regression-60.test.mjs tests/o6-8-mobile-support-footer-clearance.test.mjs tests/quiznurse-enhancement-regression.test.mjs`
  — **Exit 0** (27/27 tests passed across all suites, including 60/60 brand/regression checks)

---

## 7. TypeScript, Lint, Production Build & Diff-Check Results

- `npx tsc --noEmit` — **Exit 0**
- `npm run lint` — **Exit 0** (pre-existing warnings only; zero errors)
- `npm run build` — **Exit 0** (`next build` succeeded, static pages `612/612` generated)
- `git diff --check` — **Exit 0**

---

## 8. Browser Verification Summary (`http://localhost:3000`)

### Homepage (`/`) — All 8 Required Viewports
Verified initial viewport, scrolled-to-bottom footer, `scrollWidth <= innerWidth` (no horizontal overflow), and bounding-box non-intersection between `[data-testid="footer-disclaimer"]` and `[data-testid="floating-support-messaging-button"]`:
- `320 × 720`: PASS (`fab.top 660 >= disc.bottom 635.66`, `intersects: false`, no overflow)
- `360 × 800`: PASS (`fab.top 740 >= disc.bottom 716.03`, `intersects: false`, no overflow)
- `375 × 812`: PASS (`fab.top 752 >= disc.bottom 727.53`, `intersects: false`, no overflow; Message Support dialog opened & closed cleanly)
- `390 × 844`: PASS (`fab.top 784 >= disc.bottom 760.03`, `intersects: false`, no overflow)
- `430 × 932`: PASS (`fab.top 872 >= disc.bottom 848.31`, `intersects: false`, no overflow)
- `768 × 1024`: PASS (`fab.top 964 >= disc.bottom 939.55`, `intersects: false`, no overflow)
- `1280 × 800`: PASS (`intersects: false`, no overflow; Message Support dialog opened & closed cleanly; `More` dropdown verified without duplicate FAQ)
- `1440 × 900`: PASS (`intersects: false`, no overflow)

### Additional Routes (`1280 × 800` & `375 × 812`)
- `/pages/faqs`: PASS (HTTP 200, footer visible, no overflow, no console/hydration errors)
- `/privacy`: PASS (HTTP 200, footer visible, no overflow, no console/hydration errors)
- `/terms`: PASS (HTTP 200, footer visible, no overflow, no console/hydration errors)
- `/nursing-exams/rn`: PASS (HTTP 200, footer visible, no overflow, no console/hydration errors)
- `/nursing-exams/lpn`: PASS (HTTP 200, footer visible, no overflow, no console/hydration errors)
- `/forum`: PASS (HTTP 200, footer visible, no overflow, no console/hydration errors)
- `/pages/heed/relative`: PASS layout/footer/overflow (HTTP 200; unauthenticated state shows Sign In + Submit Guest Inquiry card and logs 2 expected 401 auth-check console errors)

---

## 9. Known Limitations

- Browser verification was performed unauthenticated against the local production build (`next start -p 3000`); authenticated `/pages/heed/relative` inline thread/composer interaction was verified via `tests/o6-7-support-messaging.test.mjs` and `tests/support-message-mobile-redesign.test.mjs` rather than a live authenticated session.

---

## 10. Commits, Synchronization & Deployment Confirmation

- **Commit A (`cff263558159fce43d0d6830a6fa260607583c27`)**: `fix(support,footer): reserve mobile clearance for floating support pill`
- **Commit B (`a54e2b81a946488637168311ea385b79f7d5c03c`)**: `test(public-shell): verify NavbarSupportMessaging composition via Navbar and FloatingSupportButton`
- **Commit D**: Phase O6.8 implementation and QA report (`QUIZNURSE_PHASE_O6_8_MOBILE_SUPPORT_AND_CROSS_APPLICATION_STABILISATION_REPORT.md`)
- **Synchronization:** Local `main`, `origin/main`, and `upstream/main` synchronized on the final commit with a clean working tree.
- **Deployment:** **No production deployment occurred.**
