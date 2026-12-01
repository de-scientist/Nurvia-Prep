# QuizNurse — Comprehensive Mobile-First Responsive UX Repository Audit

> [!IMPORTANT]
> **Audit Scope & Verification Boundary**
> This is an **audit-only, source-code-verified blueprint**. Zero repository source files, configs, dependencies, or tests were modified.
> **Visual Verification Disclosure:** All findings below are **source-code-verified** across DOM structure, Tailwind CSS v4 utility classes, CSS rules, and component state/event logic. Live browser rendering and screenshot inspection across the 8-breakpoint viewport matrix (`320px`, `375px`, `390px`, `430px`, `768px`, `1024px`, `1280px`, `1440px+`) were **not** executed during this static audit and are explicitly scheduled in **Phase G (Regression & Visual Verification)**.

---

## 1. Executive Summary

### Overall Responsive Readiness
**Moderate-to-Low on small mobile (`320px–430px`); Moderate-to-Strong on desktop (`1024px–1440px+`).**

QuizNurse already has a solid Clinical Warmth design token system (`#0A6265`, `#193B42`, `#F1F6F4`, `#F5EDE2`, `#D6E9E3`, `#C58B43`), Tailwind CSS v4, and responsive multi-column grids on many content sections. However, mobile usability breaks down across the three primary shells (`PublicShell`, `LearnerShell`, `ExamShell`), mobile touch ergonomics, and dense clinical examination workflows:

### Most Serious Defects (P0 / P1)
1. **Learner top navbar clips core actions on `320px–430px` (`P0`)**: [learner-shell.tsx](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/components/layout/learner-shell.tsx#L517-L567) places 6+ `shrink-0` items (Subscription, Support, SuperadminSwitcher, ThemeToggle, AccountMenu/Auth, and an always-visible `ml-4` `Homepage` button) inside an `overflow-x-clip` header—silently clipping right-side controls off-screen on phones, with no mobile brand monogram and no persistent bottom navigation.
2. **Exam sticky header consumes 30–40% of mobile viewport height & collides with sticky sub-bars (`P0`)**: [exam-shell.tsx](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/components/layout/exam-shell.tsx#L218-L480) wraps 3 toolbars plus a 2-row `StageProgressBar` into ~200–260px of sticky chrome on mobile, while [exam-session/page.tsx](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/app/exam-session/page.tsx#L1957) hardcodes `sticky top-[62px]`, sliding behind the header.
3. **Exam Exit link has no confirmation dialog & Calculator overflows `320px` (`P0`/`P1`)**: [exam-shell.tsx](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/components/layout/exam-shell.tsx#L442-L452) navigates straight to `/learner` without flushing debounced answers or confirming exit; the floating calculator (`w-80 right-4`, `L484`) overflows `320px` viewports (`336px > 320px`).
4. **Homepage mobile header violates approved Sign In visibility & crowds `320px` (`P1`)**: [public-shell.tsx](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/components/layout/public-shell.tsx#L161-L207) hides `Sign In` below `640px` (`hidden sm:inline-flex`), leaves `Explore Exams` visible at `320px` alongside Search, Support, ThemeToggle, and Hamburger, and lacks `whitespace-nowrap` on auth/CTA controls.
5. **No mobile safe-area foundation or `viewportFit: "cover"` (`P1`)**: [layout.tsx](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/app/layout.tsx) omits Next.js `viewport` metadata (`viewportFit: "cover"`), and [globals.css](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/app/globals.css) lacks `env(safe-area-inset-*)` and `100dvh` utilities.
6. **Systemic iOS Safari auto-zoom (`font-size < 16px`) & sub-44px touch targets (`P1`)**: `Input`/`Textarea` (`text-sm`), raw `<input>`/`<select>` (`text-xs`), `Button` (`sm: h-8`), `MatrixGridRenderer` (`w-4 h-4` inputs), and `StudySetCardActions` (`h-7.5`) fail mobile touch standards.
7. **Horizontal overflow & text squeeze inside exam renderers & modals (`P1`)**: `MatchingRenderer` (`min-w-[200px]`), `ReviewWorkspace` sequential prev/next bar, `StudyLibraryHeader` double-wrapped search box, `SeekModal` scope tabs, and inline `shrink-0` review badges squeezing option text on `320px`.

### Highest-Risk Application Areas
- **Live Examination Engine** ([exam-shell.tsx](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/components/layout/exam-shell.tsx), [exam-session/page.tsx](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/app/exam-session/page.tsx), `src/components/exam/renderers/*`) — strict answer serialization, SATA count validation, debounced autosave, timer, and anti-key-leakage invariants.
- **Static Source-Contract Regression Tests** (`tests/*.test.mjs`) — 70+ Node test scripts assert exact JSX substrings (e.g., `<Logo size="md" variant="full"`, `data-testid="subject-card"`, `studySet.isNew &&`).
- **Pre-existing In-Flight User Changes** — 58 modified and 11 untracked files currently in the working tree (QN monogram integration + background email verification UX) that must be strictly preserved.

### Recommended Implementation Priorities
1. **Phase A (Foundations):** Viewport `viewportFit: "cover"`, safe-area CSS tokens, `100dvh`, reusable accessible `ResponsiveDrawer` / `ResponsiveModal` primitives, iOS-safe input sizing, mobile touch-target minimums.
2. **Phase B–D (Three Approved Navigations):** Homepage compact header + accessible drawer → Learner hybrid navigation (compact top bar + persistent bottom nav + full drawer) → Compact task-focused Exam header + exit confirmation.
3. **Phase E–F (App-Wide Reflow & A11y):** Study Library header/grid fixes, Exam renderers (`Matching`, `MatrixGrid`, `OrderedResponse`, review badge stacking), Learner tables→cards, Subscription cart bar, Charts, and ARIA/keyboard fixes.
4. **Phase G (Verification):** Full Node suite + `tsc` + `lint` + Playwright visual/overflow matrix at all 8 breakpoints.

---

## 2. Repository Baseline

| Field | Verified Value |
|---|---|
| **Repository Root** | `C:/Users/gitau/Documents/Nurvia-Prep` |
| **Current Git Branch** | `main` |
| **Working-Tree Condition** | **Dirty (Protected User Work Present):** 58 modified (`M`) files, 11 untracked (`??`) files, 0 staged changes |
| **Framework** | Next.js `15.5.19` (App Router, `--turbopack` in dev), React `18.3.1`, TypeScript `5.x` (`strict: true`) |
| **Styling System** | Tailwind CSS v4 (`@import "tailwindcss";` + `@tailwindcss/postcss` v4 + `@theme inline` in `globals.css`; legacy `tailwind.config.ts` also present) |
| **Icons / Motion / Charts** | `lucide-react`, `react-icons`, `framer-motion`, `recharts`, `apexcharts` |
| **Scripts (`package.json`)** | `dev` (`next dev --turbopack`), `build` (`next build`), `start` (`next start`), `lint` (`next lint`) |
| **Testing Infrastructure** | 70+ standalone Node ESM regression suites (`tests/*.test.mjs`) + 9 Playwright E2E specs (`tests/e2e/*.spec.ts`) |

### Protected Pre-Existing Working-Tree Changes (Must Not Be Overwritten)
The working tree contains two active user workstreams touching files directly relevant to this audit:
1. **Official QN Monogram Logo Integration:**
   - Modified: `public/brand/*`, `public/favicons/favicon.png`, `public/logo/*`, `public/manifest.json`, `src/app/favicon.ico`, `src/app/layout.tsx`, `src/components/brand/QuizNurseLogo.tsx`, `src/components/brand/logo.tsx`, `src/components/common/NurviaLogo.tsx`, `src/components/layout/public-shell.tsx`, `src/components/layout/learner-shell.tsx`, `src/app/exam-session/page.tsx`, `src/app/(web)/includes/navbar/index.tsx`, `src/app/(web)/includes/footer/index.tsx`, 6 legacy `(livexams)` navbars, `tests/workstream-7-monogram-logo-integration.test.mjs`.
   - Untracked: `public/brand/{apple-touch-icon,favicon-16x16,favicon-32x32,favicon-48x48,icon-192,icon-512,quiznurse-qn-monogram}.png`, `public/brand/quiznurse-qn-monogram.svg`, `tests/quiznurse-qn-monogram-integration.test.mjs`.
2. **Background Email Verification UX:**
   - Modified: `src/components/auth/auth-provider.tsx`, `src/components/auth/LearnerVerificationModal.tsx`, `src/components/auth/auth-shell.tsx`, `src/components/layout/user-account-menu.tsx`, `src/components/study/{StudySetCardActions,StudySetDetails,study-library-view}.tsx`, `src/app/sign-in/page.tsx`, `src/app/sign-up/page.tsx`, `src/app/(web)/auth/*`, `src/app/api/auth/*`, `src/lib/attempts/auth-helper.ts`, `src/lib/lexmacasto/*`.
   - Untracked: `src/lib/auth/verification-state.ts`, `tests/background-email-verification-ux.test.mjs`.

> [!WARNING]
> **Tailwind v4 Configuration Note:** [globals.css](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/app/globals.css#L186-L190) uses Tailwind v4 `@theme inline`, where `--color-brand-navy` is `#142B4A` and `--color-brand-teal` is `#0D9488`, whereas `:root` (`L13-L26`) defines `--brand-teal: #0A6265` and `--brand-navy: #193B42` (Clinical Warmth). Meanwhile `tailwind.config.ts` is not auto-loaded by Tailwind v4 unless `@config` is declared. Any token alignment in Phase A must also respect `tests/ui-alignment-regression.test.mjs`.

---

## 3. Route-by-Route Responsive Inventory

### A. Public-Facing Routes (`PublicShell`)
| Route | Page Purpose | Key Components | Existing Responsive Behavior | Identified Problems | Recommended Changes | Regression Risk |
|---|---|---|---|---|---|---|
| `/` | Homepage: Hero + Quick Practice, Testimonials, Pathways, Study Sets, 3 Modes, NGN, CTA | `PublicShell`, `PracticeQuestionPreview`, `StudentTestimonialCarousel`, `HeroBackgroundVideo`, `FloatingStudyChat` | `lg:grid-cols-12` hero, `md:grid-cols-2` pathways, `sm:grid-cols-2 lg:grid-cols-4` sets, `md:grid-cols-3` modes | Header hides `Sign In` `<640px`, keeps `Explore Exams` at `320px`; Hero H1 `text-[2.5rem]` tight on `320px`; NGN `grid-cols-2` tight on `320px`; `FloatingStudyChat` fixed `h-[500px]`; `PracticeQuestionPreview` global key hijack & 8px dots; Carousel hydration flash | Compact mobile header + accessible drawer; `text-3xl sm:text-5xl` H1; `grid-cols-1 min-[380px]:grid-cols-2` NGN; `max-h-[calc(100dvh-6rem)]` chat; scoped keydown & 44px dot hit areas | **High** (hero & nav tests assert exact elements) |
| `/exams`, `/exams/[id]` | Public exam catalog & study set detail | `PublicShell`, `StudyLibraryView`, `StudySetDetails`, `FloatingStudyChat` | `max-w-7xl px-4 sm:px-6 lg:px-8` | Inherits `StudyLibraryView` `grid-cols-2` mobile cramp & `StudyLibraryHeader` double-wrapped search; `FloatingStudyChat` can cover last card CTA on mobile | Fix Study Library grid/header; add `pb-20` clearance for floating chat | **Medium** |
| `/study`, `/study-guide`, `/study-guides` | Public study hub & guides | `PublicShell`, `Button`, `Card` | `grid-cols-1 md:grid-cols-2 lg:grid-cols-3` | Missing `aria-label` on search (`study/page.tsx:113`); non-wrapping section header (`L128`); nested `<Link><Button>`; `text-4xl` H1 on `320px` | Add `aria-label`, `flex-wrap gap-2`, `buttonVariants()` on `<Link>`, `text-3xl sm:text-4xl` | **Low** |
| `/care-plans`, `/care-plans/[slug]` | Clinical nursing care plans A–Z | `PublicShell` | Responsive card grid, `aria-label` on search | 27 tiny A–Z buttons (`px-2.5 py-1`) wrap into 4 dense rows; filter chips lack `aria-pressed`; nested `<Link><Button>` | Make A–Z horizontally scrollable on `<sm` with `min-h-[36px] min-w-[36px]`; add `aria-pressed` | **Low** |
| `/mark-k`, `/mark-k/[slug]` | Mark K. lectures directory & detail | `PublicShell` | `grid-cols-1 md:grid-cols-2 lg:grid-cols-3` | Sub-44px filter chips without `aria-pressed`; nested `<Link><Button>`; `text-4xl` H1 on `320px` | Raise mobile chip height, add `aria-pressed`, flatten `<Link><Button>` | **Low** |
| `/community`, `/community/categories`, `/forum`, `/groups`, `/groups/[id]`, `/mentors`, `/insights` | Community hub, forum, groups, mentors, pass-rate insights | `PublicShell` | Responsive grids | Missing search `aria-label` (`community/page.tsx:110`); 7 `size="sm"` quick-jump buttons wrap into 3 rows; non-wrapping header (`L164`); nested `<Link><Button>` | Add `aria-label`, horizontal scroll strip for quick jumps on mobile, `flex-wrap` | **Low** |
| `/faq` | Frequently asked questions | `PublicShell` | Accordion with `aria-expanded` | Missing search `aria-label` (`L132`); accordion lacks `aria-controls`/`id` & skips `<h2>` to `<h3>` (`L184`); nested `<Link><Button>` | Add `aria-label`, `aria-controls`, proper `<h2>`, flatten `<Link><Button>` | **Low** |
| `/teas`, `/nclex`, `/nclex/study` | ATI TEAS 7 & Licensure prep info (`/nclex` redirects in `next.config.ts`) | `PublicShell` | Responsive cards | `h-8` Practice Topic button (`teas/page.tsx:171`); nested `<Link><Button>` | Raise mobile button height to `min-h-[44px] sm:h-9`; flatten links | **Low** |
| `/nursing-exams`, `/nursing-exams/rn`, `/nursing-exams/lpn` | RN & LPN exam directory & specs | `PublicShell` | Track filter tabs | Hardcoded light colors (`bg-slate-50`, `bg-white`) break dark mode; `grid-cols-2` spec table (`L270`) cramps at `320px`; unwrapped badges (`L248`); `<div>` breadcrumb | Migrate to semantic tokens; `grid-cols-1 sm:grid-cols-2` specs; `<nav aria-label="Breadcrumb">`; `flex-wrap` | **Low** |
| `/qotd` | Question of the Day | `PublicShell` | `flex-col sm:flex-row` footer, `sm:grid-cols-2` archive, `aria-live` | Literal `|` separators dangle on mobile wrap (`L177, L181`); `Submit Answer` not full-width on `<sm` | Hide pipes on `<sm` (`hidden sm:inline`); `w-full sm:w-auto` submit CTA | **Low** |
| `/privacy`, `/terms`, `/search`, `/new`, `/design-system`, `/access-denied` | Legal, global search, showcase, access guard | `PublicShell` / standalone | Standard max-w containers | Standard touch-target & iOS input-zoom audit items | Inherit Phase A input/button foundations | **Low** |

### B. Authentication Routes (`AuthShell` & `(web)/auth/*`)
| Route | Page Purpose | Key Components | Existing Responsive Behavior | Identified Problems | Recommended Changes | Regression Risk |
|---|---|---|---|---|---|---|
| `/sign-in` | Primary learner/staff login | `AuthShell`, `PublicShell` | `lg:grid-cols-12` split, `h-11`/`h-12` inputs | Nested `<main>` inside `PublicShell`; `window.location.search` read in render (`L380`, hydration risk); small `Forgot password?` & checkbox targets; `AuthShell` mobile header (`L383`) lacks `flex-wrap` | Change `AuthShell` `<main>` to `<div>`; defer `window.location.search` to `useEffect`; add `flex-wrap gap-2` in mobile banner | **High** (auth & verification flows) |
| `/sign-up` | Learner registration + phone country picker | `AuthShell`, `PhoneCountryInput` | `grid-cols-1 sm:grid-cols-2` passwords, `h-11` inputs | `AuthShell` `overflow-hidden` (`L227`) clips `PhoneCountryInput` dropdown; **duplicate `#phone-error` DOM ID** (`sign-up/page.tsx:442-445` + `PhoneCountryInput:240`); password toggle `w-10` | Portal `PhoneCountryInput` dropdown; remove duplicate `<p id="phone-error">`; `w-11` toggle | **High** |
| `/forgot-password`, `/reset-password` | Password recovery & reset | `AuthShell` | `h-11` inputs & CTAs, `w-11` toggle | Decorative icons lack `aria-hidden="true"`; inherits `AuthShell` nested `<main>` & `100vh` | Add `aria-hidden="true"`, fix `AuthShell` wrapper & `100dvh` | **Medium** |
| `/auth/*` (`login`, `register`, `validate`, `onetap`, `recovery/*`, `social/complete`, `support`, `update/*`) | Legacy/deep-link auth & verification code validation | `(web)/layout.tsx`, `ValidateClient` | Single-column forms | `ValidateClient.tsx:516-683` has 8 `<label>`s without `htmlFor`/`id`; missing password visibility toggle; heading skip `<h1>`→`<h3>` (`L405`); `aria-live` missing on resend feedback | Add `htmlFor`/`id` pairs, password toggle, `aria-live="polite"`, fix heading level | **High** (email verification flow) |

### C. Learner Workspace Routes (`LearnerShell`)
| Route | Page Purpose | Key Components | Existing Responsive Behavior | Identified Problems | Recommended Changes | Regression Risk |
|---|---|---|---|---|---|---|
| `/learner` | Learner dashboard, QOTD banner, KPIs, subjects, recent attempts | `LearnerShell`, `SubjectCard`, `TableSkeleton` | `sm:grid-cols-2 lg:grid-cols-4` KPIs, `md:grid-cols-2 xl:grid-cols-3` cards | Inherits `LearnerShell` clipped mobile header & missing bottom nav; recent attempts table (`min-w-[560px]`, `L473`) has no mobile card fallback; `h-7.5`/`h-8` CTAs; unwrapped headers (`L358, L374, L428`) | Hybrid learner nav; add `md:hidden` attempt cards; `flex-wrap` headers; raise mobile CTA heights | **High** |
| `/learner/library`, `/learner/library/[id]`, `/learner/exams` | Study Library (RN/LPN pathways, subject-first catalog, exam cards) | `LearnerShell`, `StudyLibraryView`, `StudyLibraryHeader`, `StudyLibrarySearch`, `StudyLibraryCategoryTabs`, `StudySetCard`, `SubjectCard` | `sm:grid-cols-2 lg:grid-cols-4` advanced filters, horizontal tabs | `StudyLibraryHeader.tsx:86` double-wraps search input in `h-8` div with malformed class & crushes search beside Back button at `320px`; `grid-cols-2` card grid on mobile (`study-library-view.tsx:685,777,888`); `h-7.5` card CTAs; `StudySetOverflowMenu` clips on left-col cards & lacks Escape; `exams/page.tsx:61` icon lacks `shrink-0` | Unwrap `searchSlot`, stack Back+Search on `<sm`; switch grid to `grid-cols-1 sm:grid-cols-2 xl:grid-cols-3`; add Escape + collision positioning on overflow menu; raise mobile targets | **High** (multiple Study Library regression tests) |
| `/learner/subscription` | Subscription plans, RN/LPN toggle, cart & checkout | `LearnerShell`, `Card`, `Badge`, `Button` | `grid-cols-1 md:grid-cols-2 lg:grid-cols-3` plans, `flex-col sm:flex-row` banners | Cart action row (`L913`) lacks wrap (`Clear Cart` + `Proceed to Checkout` overflow `320px`); search input `text-xs` (iOS zoom); sub-44px pathway tabs/CTAs; `tablist` lacks arrow keys; no scroll-to-cart on add | `flex-col-reverse sm:flex-row` cart actions with full-width mobile CTAs; `text-base sm:text-xs` search; 44px mobile tabs; scroll cart into view | **High** (entitlement & checkout parity tests) |
| `/learner/history` | Full attempt history | `LearnerShell` | `overflow-x-auto` wrapper | 6-column table with no mobile card fallback; 3 inline `h-7` buttons per row; nested `<Link><Button>` | Add `md:hidden` stacked cards (matching `performance/page.tsx`); flatten links; 44px mobile CTAs | **Medium** |
| `/learner/performance` | Score analytics & Recharts visualizations | `LearnerShell`, 4 `analytics/*` charts | `sm:grid-cols-2 lg:grid-cols-4` KPIs, `lg:grid-cols-2` charts, mobile attempt cards | `CategoryPerformanceChart` `YAxis width={130}` crushes bars on `320px`; `ScoreProgressionChart`/`TrackComparisonChart` `left: -12` clips `100%`; `AnswerBreakdownChart` fixed `height={32}` legend clips; charts lack `role="img"`/`aria-label` | Responsive Y-axis width / tick truncation; fix left margin; auto-height legend; add `aria-label` + `sr-only` summaries | **Medium** |
| `/learner/ai-tutor` | Standalone AI Tutor hub + Deep Tutor Workspace | `LearnerShell`, `ContextualTutorWorkspace` | `grid-cols-1 lg:grid-cols-12` | Two nested scroll boxes (`max-h-72`, `max-h-80`) stack above workspace on `<lg`, burying tutor & trapping touch scroll; `h-7` Resume button | Collapse attempt/question pickers into a compact mobile drawer or `<select>` bar above workspace on `<lg` | **Medium** |
| `/learner/planner`, `/learner/flashcards`, `/learner/calculators`, `/learner/custom-practice`, `/learner/saved-questions`, `/learner/my-exams`, `/learner/hub` | Learner productivity & study tools | `LearnerShell` | Responsive grids (`md:grid-cols-3`, `sm:grid-cols-4`, `md:grid-cols-2`) | `planner` `text-xs` inputs & 20px checkbox; `calculators` unassociated `<label>`s & `text-xs` inputs; `flashcards` `p-8` on mobile & `h-7`/`h-8` buttons; `custom-practice`/`my-exams` nested `<Link><Button>` | `text-base sm:text-sm` inputs; `htmlFor`/`id` in calculators; `p-5 sm:p-8` flashcards; 44px mobile targets; flatten `<Link><Button>` | **Low–Medium** |
| `/learner/account`, `/learner/profile`, `/learner/settings`, `/learner/settings/security`, `/learner/notifications` | Account, profile, preferences, security, notifications | `LearnerShell` | `lg:grid-cols-3` profile, `md:grid-cols-2` fields | `settings` (4 rows) & `account` (`L168, L180`) & `notifications` (`L152`) lack `flex-col sm:flex-row`; `profile` email (`L488`) lacks `break-all`; `size="sm"` buttons | Stack label+control rows on `<sm`; add `break-all` to email; 44px mobile controls | **Medium** |

### D. Examination & Attempt Review Routes (`ExamShell` / `LearnerShell`)
| Route | Page Purpose | Key Components | Existing Responsive Behavior | Identified Problems | Recommended Changes | Regression Risk |
|---|---|---|---|---|---|---|
| `/exam-session` | Live Exam, Review, and Tutor runner (Sequential & All-in-One) | `ExamShell`, `StageProgressBar`, `QuestionRendererRegistry` (18 renderers), `TutorModePanel`, `ReviewWorkspace`, `ContextualTutorWorkspace`, `QuestionNavigatorModal`, `SubmitConfirmationModal`, `TrialSubscriptionGateModal` | `ExamShell` `flex-wrap`, `overflow-x-clip`, `grid-cols-1 lg:grid-cols-12` case study | 200–260px mobile sticky header; `sticky top-[62px]` All-in-One bar hidden behind header; no exit confirmation; `w-80` calculator overflows `320px`; duplicate layout switcher; `p-6` card padding tight on `320px`; SATA block has no persistent inline banner; mojibake (`â€”`, `Â·`); renderer defects (`Matching` overflow, `MatrixGrid` 16px targets, `OrderedResponse` drag broken on touch, review badge squeeze) | Compact ≤64px mobile exam header + overflow tools sheet; non-sticky `StageProgressBar` on `<md`; dynamic sticky offset; exit confirmation modal with autosave flush; responsive calculator; fix renderer overflow & badge stacking | **Critical** (core exam engine, SATA, Tutor Mode, autosave) |
| `/learner/attempts/[id]`, `/learner/attempt/[id]`, `/learner/attempt` | Attempt summary, results dashboard, post-exam review & deep tutor | `LearnerShell`, `AssessmentResultsDashboard`, `ReviewWorkspace`, `ContextualTutorWorkspace`, `StageProgressBar` | `grid-cols-2 sm:grid-cols-4` stats, `lg:grid-cols-12` layout | Header action row (`attempts/[id]/page.tsx:206`) lacks `flex-wrap` (overflows `320px`); `ReviewWorkspace` sequential prev/next bar (`L467`) overflows `320px`; `ContextualTutorWorkspace` context panel open by default on mobile & `text-xs` textarea (iOS zoom) | Add `flex-wrap`; stack/compact Review prev/next bar; default `showContextPanel` to collapsed on `<lg`; `text-base sm:text-xs` textarea | **High** |

### E. Admin & Legacy Track Routes
| Route Group | Page Purpose | Key Components | Existing Responsive Behavior | Identified Problems | Recommended Changes | Regression Risk |
|---|---|---|---|---|---|---|
| `/admin/*` (17 routes) | Staff console: overview, questions, exams, learners, RBAC, plans, analytics, audit | `AdminShell`, `SuperadminSwitcher`, `UserAccountMenu` | Collapsible desktop sidebar + mobile drawer; `admin/learners` uses stacked cards | `AdminShell` header (`L257`) has `overflow-x-clip` + `SuperadminSwitcher` (2 unwrapped links); `admin/page.tsx:85` CTA row overflows `320px`; `admin/questions/page.tsx:267` 7-col table has no mobile cards & unlabeled filters | Compact `SuperadminSwitcher` on mobile; `flex-wrap` CTAs; add `md:hidden` question cards + filter `aria-label`s | **Medium** |
| `/(web)/pages/*`, `/(web)/explore` | Legacy marketing/info pages (About, Blog, Docs, FAQs, Contact, Shop, etc.) | `(web)/layout.tsx`, `(web)/includes/navbar/index.tsx`, `footer/index.tsx` | Mobile menu drawer in legacy navbar | Parallel legacy navbar diverges from `PublicShell`; floating WhatsApp + Tawk.to + ScrollToTop can overlap on mobile | Keep functional; coordinate z-index/bottom offsets so floating widgets don't collide | **Low** |
| `/dashboards/{ati-teas,hesi-a2,lpn-nursing,nclex-pn,nclex-rn,rn-nursing}/*` | Legacy per-program dual-sidebar dashboards | Per-track `Navbar`, `LeftSidebar`, `RightSidebar` | Sidebar context toggles | Dual-sidebar layout + custom CSS (`src/styles/dashboards/*`) | Out of primary modern learner flow; audit/guard against global CSS regressions in Phase A | **Low** |
| `/web/(livexams)/*`, `/web/(nexus)/*` | Legacy themed live exam views (`generic`, `glacial`, `orbit`, `pulse`, `zen`) | Per-program `Navbar` | Legacy exam theme CSS | Separate from primary `/exam-session` | Preserve intact; avoid breaking global `--exam-*` CSS variables | **Low** |

---

## 4. Navigation Audit

### A. Homepage Navigation (`PublicShell` — Approved: Compact Header + Accessible Drawer)
**File:** [src/components/layout/public-shell.tsx](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/components/layout/public-shell.tsx)

**Existing Items & Access Rules:**
- **9 Approved Primary Links** (`L32-L42`, public): `Home` (`/`), `Exams` (`/exams`), `Study` (`/study`), `Care Plans` (`/care-plans`), `Mark K.` (`/mark-k`), `Community` (`/community`), `FAQ` (`/faq`), `Licensure` (`/nclex`), `TEAS` (`/teas`).
- **Right Header Utilities & Actions (`L161-L207`):**
  - Search (`SeekModal`, `Ctrl+K`) — public
  - `NavbarSupportMessaging` — public/authenticated
  - `ThemeToggle` — public
  - Unauthenticated: `Sign In` (`/sign-in`), `Sign Up` (`/sign-up`) — currently `hidden sm:inline-flex`
  - Authenticated: `UserAccountMenu` — currently `hidden sm:flex` (mobile shows account card + Dashboard + Sign Out inside drawer)
  - Primary CTA: `Explore Exams` (`/exams`) — currently always visible at `320px`!
  - Hamburger trigger (`xl:hidden`)

**Current Mobile Defects (`320px–1024px`):**
1. **`Sign In` is hidden on `<640px`** (`L180`), directly conflicting with the approved requirement (*"Keep Sign In readable on one line"*).
2. **`Explore Exams` stays visible at `320px`** (`L191-L195`) alongside Logo + Search + Support + ThemeToggle + Hamburger (~380px+ total width), forcing label wrapping or horizontal squeezing.
3. **No `whitespace-nowrap`** on `Sign In`, `Sign Up`, or `Explore Exams`.
4. **Drawer Accessibility (`L212-L328`):** Missing `role="dialog"`, `aria-modal="true"`, `aria-label`, `Escape` key dismissal, focus trap, focus restoration, `100dvh`, safe-area padding, and ≥44px touch targets (close button is 32px; nav items are ~36px).

**Recommended Mobile Architecture (Preserving Desktop `xl+`):**
- **Mobile Top Header (`<xl`, compact `h-14`):**
  - Left: `<Logo size="md" variant="full" />` (preserves Workstream 7 contract; scale wordmark subtly via CSS on `<360px` so it never truncates).
  - Right:
    - Unauthenticated: **`Sign In`** (`whitespace-nowrap shrink-0`, compact pill/outline button, always visible on one line) + **Hamburger Menu** (`h-11 w-11`, `aria-expanded`, `aria-controls`). (On `sm+` / `640px+`, also show Search + `Sign Up` + `Explore Exams`; on `md+`, add Support + ThemeToggle.)
    - Authenticated: Compact **Account Avatar** (`UserAccountMenu` or drawer trigger with avatar) + **Hamburger Menu** (`h-11 w-11`).
- **Accessible Slide-Over Drawer (`<xl`):**
  - Full 9 approved navigation links in exact approved order (`min-h-[44px]` each, active state highlighted).
  - Quick utility row: Search (`SeekModal` trigger), Support (`NavbarSupportMessaging` or link), Theme toggle.
  - Auth/CTA footer: `Sign In` + `Sign Up` (full-width or side-by-side with `whitespace-nowrap`) + `Explore Exams` CTA (or Authenticated profile card + `Learner Dashboard`/`Workspace` + `Sign Out`).
  - Safe-area bottom padding (`pb-[max(1.5rem,env(safe-area-inset-bottom))]`), `Escape` close, focus trap, `100dvh`.

---

### B. Learner Navigation (`LearnerShell` — Approved: Hybrid Top Bar + Persistent Bottom Nav + Drawer)
**File:** [src/components/layout/learner-shell.tsx](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/components/layout/learner-shell.tsx)

**Complete Existing Destination Inventory (7 Sections, 28 Items, `L75-L180`):**
1. **OVERVIEW:** Dashboard (`/learner`), Daily Question (`/qotd`), Performance (`/learner/performance`), Study Planner (`/learner/planner`).
2. **EXAMS:** RN Exams (`/learner/exams?track=RN` + 4 sub-items), LPN Exams (`/learner/exams?track=PN_LPN` + 4 sub-items), RN Exit (`/learner/exams?track=RN_Exit` + 2 sub-items), LPN Exit (`/learner/exams?track=PN_Exit` + 1 sub-item).
3. **PRACTICE:** Study Library (`/learner/library`), My Library (`/learner/my-exams`), Custom Practice (`/learner/custom-practice`), Attempt History (`/learner/history`).
4. **RESOURCES:** Study Hub (`/learner/hub`), Licensure Prep Hub (`https://www.prepford.com/`, external), Study Guides (`/study-guides`), Flashcards (`/learner/flashcards`), Care Plans (`/care-plans`), Mark K. Lectures (`/mark-k`), Exam Directory (`/nursing-exams`), Calculators (`/learner/calculators`).
5. **COMMUNITY & COLLABORATION:** Community Forum (`/forum`), Category Directory (`/community/categories`), Study Groups (`/groups`), Nurse Mentors (`/mentors`), Community Insights (`/insights`).
6. **PERSONALIZED LEARNING:** AI Tutor (`/learner/ai-tutor`), Saved Questions (`/learner/saved-questions`), Community (`/learner/community`).
7. **ACCOUNT:** My Account (`/learner/account`), Notifications (`/learner/notifications`), Settings (`/learner/settings`), Subscription (`/learner/subscription`).
- **Header-only items (`L530-L567`):** Global Search (`hidden sm:block`), `NavbarSubscriptionButton`, `NavbarSupportMessaging`, `SuperadminSwitcher` (Superadmin only), `ThemeToggle`, `UserAccountMenu` (or Guest `Sign In`/`Register`), `Homepage` (`/`).

**Access Rules (Must Preserve):**
- Default routes require authenticated `Learner` or `Superadmin`; unauthenticated redirects to `/sign-in?returnTo=...`; other roles redirect to `/access-denied`.
- `allowPublic={true}` (used on `/learner/library`) admits guests with `Sign In`/`Register` in header.
- Unverified authenticated learners see `LearnerVerificationModal` (blocking library/dashboard content until verified).

**Current Mobile Defects (`<1024px`):**
1. **Header clipping (`P0`):** `L517` `overflow-x-clip` + 6 `shrink-0` right-hand controls (including `ml-4` `Homepage` with text) exceed `320px–430px` and clip off-screen.
2. **No brand identity in mobile header:** Only a hamburger icon appears on the left when sidebar is closed.
3. **No mobile search:** Search bar is `hidden sm:block` (`L530`) and absent from the drawer.
4. **No persistent bottom nav** and **no body scroll lock / Escape / focus trap** on the mobile sidebar drawer (`L321-L507`).
5. **Sub-44px sidebar items:** Nav links are `py-1.5 text-xs` (~28px tall); submenu toggle chevron is `p-1` (~20px).

**Recommended Hybrid Mobile Architecture (`<lg` / `<1024px`; Desktop `lg+` Sidebar Preserved):**
1. **Compact Mobile Top Bar (`h-14`, NO `overflow-x-clip` that clips popovers):**
   - Left: QuizNurse monogram/compact brand (`<Logo size="sm" variant="symbol" href="/learner" />`) — visible on `<lg`.
   - Right (max 4 compact controls, all ≥44px touch targets or `h-10 w-10`):
     - Search icon button (opens `SeekModal` or mobile search bar)
     - Notifications / Support indicator (preserving `NavbarSupportMessaging` badge + quick link to `/learner/notifications`)
     - Compact `UserAccountMenu` (avatar only on `<sm`, or Guest `Sign In` single-line button)
     - Drawer toggle button (`Menu`, only if not using a bottom-nav "More" tab—see below!)
2. **Persistent Mobile Bottom Navigation (`fixed bottom-0 inset-x-0 z-40 lg:hidden`, `pb-[env(safe-area-inset-bottom)]`):**
   - **5 Primary Destinations** (preserving ALL 28 destinations via the Drawer—ZERO removals):
     1. **Home** → `/learner` (Dashboard)
     2. **Library** → `/learner/library` (Study Library — primary RN/LPN catalog)
     3. **Exams** → `/learner/exams` (Practice & Exit Exams)
     4. **AI Tutor** → `/learner/ai-tutor` (Personalized AI Tutor)
     5. **More** → Opens the full Learner Navigation Drawer (housing all 7 sections, `NavbarSubscriptionButton`, `SuperadminSwitcher`, `ThemeToggle`, `Homepage`, Notifications, Settings, and Account actions)
   - *Active state:* Clinical Teal `#0A6265` indicator + bold label + `aria-current="page"`; *Disabled/Unverified state:* dimmed + `aria-disabled`; *Notification badge:* dot/count on More or top bar.
   - **Content Clearance:** `<main>` adds `pb-[calc(4.75rem+env(safe-area-inset-bottom))] lg:pb-6` so bottom nav **never** covers cards, pagination, or form submit buttons.
3. **Full Accessible Mobile Drawer (`<lg`):**
   - Contains all 7 `learnerNavigation` sections intact, mobile search input, `NavbarSubscriptionButton`, `SuperadminSwitcher` (if Superadmin), `Homepage` link, `ThemeToggle`, `Escape` dismissal, body scroll lock, focus trap, and `min-h-[44px]` touch targets on every link and submenu toggle.

---

### C. Exam Navigation (`ExamShell` — Approved: Compact, Task-Focused Header)
**File:** [src/components/layout/exam-shell.tsx](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/components/layout/exam-shell.tsx)

**Existing Controls & Invariants:**
- Brand monogram (`<Logo size="sm" variant="symbol" href="/learner" />`), `examTitle`, `Question X of Y`, Mode badge (`Exam` / `Review` / `Tutor`), `pathway`, `examCategory`.
- Mode Switcher (`Exam` | `Review` | `Tutor` with `modePermissions` lock enforcement & `modeNotice`).
- Layout Switcher (`Sequential` | `All-in-One`, when `allowLayoutSwitching`).
- Progress bar (`hidden xl:flex`).
- Timer (countdown or elapsed + pause/resume) & `autosaveStatus` live region.
- Tools: Question Grid (`onOpenQuestionGrid`), Clinical Calculator (`showCalculator`), Flag (`onToggleFlag`), `ThemeToggle`, `UserAccountMenu`.
- Session Actions: `Exit` (`/learner`), `Finish Exam` (`onSubmitExam`).
- Embedded `{stageBar}` (`StageProgressBar` — 4 stages).

**Current Mobile Defects (`320px–768px`):**
1. **Multi-row sticky header bloat (`P0`):** Wraps into 3–4 rows + 2-row `StageProgressBar` (~200–260px), obstructing the question canvas and breaking `exam-session/page.tsx:1957` (`sticky top-[62px]`).
2. **Unconfirmed Exit (`P0`):** Direct `<Link href="/learner">` bypasses exit confirmation and can drop unsaved debounced answers.
3. **Calculator overflow (`P1`):** `w-80 right-4` overflows `320px` by 16px and sits over the wrapped header.
4. **Missing `aria-label`s** on icon-only mobile buttons (`Layout`, `Grid`, `Calc`, `Flag`, `Exit`) and `<44px` tap targets (`h-8`, `p-0.5` pause button).

**Recommended Compact Task-Focused Architecture (`<md` / `<lg`; Desktop Preserved):**
- **Single-Row Sticky Exam Top Bar (`h-14`, `sticky top-0 z-40`):**
  - **Left:** QuizNurse monogram (`Logo size="sm" variant="symbol"`) + compact 2-line identity: truncated `examTitle` (1 line) + `Q X/Y` + color-coded Mode pill (`Exam` / `Tutor` / `Review`).
  - **Center/Right (Task-Essential Only):**
    - Compact **Timer** pill (`MM:SS` / `HH:MM:SS` + accessible Pause button `min-h-[36px] min-w-[36px]`, `whitespace-nowrap`) + compact autosave icon/dot (with `sr-only` live text).
    - **Question Grid** icon button (with `aria-label="Open Question Grid"`).
    - **More Tools (`⋯`)** button opening a compact bottom sheet / popover containing: Mode Switcher (preserving `modePermissions` & lock notices), Layout Switcher (`Sequential` / `All-in-One`), Clinical Calculator, Flag Question, Theme Toggle, and Account Menu.
    - **Primary Action:** `Finish` (when `showSubmitExam`) or `Exit` (always discoverable; triggers a confirmation dialog during active unsaved/in-progress attempts that flushes autosave before leaving!).
- **Thin 3px Progress Hairline** pinned to the bottom edge of the sticky header (`xl:hidden`) so learners always see progress without taking vertical space.
- **`StageProgressBar`:** Render **outside** the sticky `<header>` (in normal document flow right above `<main>` content, or as a compact single-row horizontal scrollable pill bar on `<md`) so scrolling a question frees the full viewport.
- **Sticky Sub-Bar Coordination:** Expose `--exam-header-height: 56px` CSS variable so All-in-One summary bar (`exam-session/page.tsx:1957`) uses `top-[var(--exam-header-height)]` instead of hardcoded `top-[62px]`.

---

## 5. Responsive Defect Register

| ID | Sev | Affected Route(s) | File Path & Component | Technical Cause | User Impact | Recommended Correction | Regression Risk |
|---|---|---|---|---|---|---|---|
| **DEF-001** | **P0** | All `/learner/*` | [learner-shell.tsx](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/components/layout/learner-shell.tsx#L517-L567) (`LearnerShell`) | `<header className="... overflow-x-clip">` contains 6+ `shrink-0` right controls including `ml-4` `Homepage` text link & `SuperadminSwitcher` | On `320px–430px`, Account Menu, Register, and Homepage clip off-screen and are unreachable; dropdowns risk clipping | Remove `overflow-x-clip` from header; implement hybrid mobile top bar (max 4 icons + monogram) + persistent bottom nav + full drawer | **High** (auth/nav tests) |
| **DEF-002** | **P0** | `/exam-session` | [exam-shell.tsx](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/components/layout/exam-shell.tsx#L218-L480) (`ExamShell`) & [exam-session/page.tsx](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/app/exam-session/page.tsx#L1957) | `flex-wrap` sticky header + 2-row `StageProgressBar` expands to ~200–260px on mobile; All-in-One bar hardcodes `sticky top-[62px] z-30` | Consumes 30–40% of mobile viewport, obstructing question stems/options; All-in-One summary bar hides behind header | Compact single-row `h-14` mobile exam header + overflow tools sheet; move `StageProgressBar` out of sticky on `<md`; use CSS var `--exam-header-height` | **Critical** (exam lifecycle) |
| **DEF-003** | **P0** | `/exam-session` | [exam-shell.tsx](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/components/layout/exam-shell.tsx#L442-L452) (`ExamShell`) | Exit button is a raw `<Link href="/learner">` with no confirmation modal or pending-autosave flush | Single accidental tap exits an active timed exam and risks losing debounced answers (600ms window) | Intercept Exit during active attempts with an accessible confirmation dialog that flushes `flushPendingAutosave()` before navigating | **High** |
| **DEF-004** | **P1** | `/` and all public routes | [public-shell.tsx](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/components/layout/public-shell.tsx#L161-L207) (`PublicShell`) | `Sign In` has `hidden sm:inline-flex` (`L180`); `Explore Exams` stays visible at `320px` (`L191`) with 4 other controls; no `whitespace-nowrap` | `Sign In` missing on `<640px` (violating approved spec); `Explore Exams` wraps/crowds at `320px–375px` | Show compact single-line `Sign In` (`whitespace-nowrap`) + Hamburger on `<sm`; move secondary CTAs & utilities into accessible drawer on mobile | **High** (hero/nav tests) |
| **DEF-005** | **P1** | All routes (iOS/Android notched devices) | [layout.tsx](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/app/layout.tsx) & [globals.css](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/app/globals.css#L234-L240) | Missing Next.js `viewport` export (`viewportFit: "cover"`); `min-height: 100vh` instead of `100dvh`; no `env(safe-area-inset-*)` utilities | Fixed bottom nav, drawers, toasts, and floating chat collide with iOS home indicator / notch and mobile browser address bars | Export `viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" }`; add `100dvh` & safe-area utilities in `globals.css` | **Low** |
| **DEF-006** | **P1** | `/learner/library`, `/exams` | [StudyLibraryHeader.tsx](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/components/study/StudyLibraryHeader.tsx#L72-L90) | `searchSlot` is double-wrapped in a bordered `h-8` div with malformed class `hover:bg-surface/hover:hover:bg-surface/80` beside a non-wrapping `shrink-0` Back button | Double borders, vertical clipping of `md:h-9` input, and crushed search input on `320px–375px` | Remove inner wrapper border/`h-8`; use `flex-1 min-w-0` and stack Back + Search (`flex-col sm:flex-row`) on `<sm` | **Medium** |
| **DEF-007** | **P1** | `/learner/library`, `/exams` | [study-library-view.tsx](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/components/study/study-library-view.tsx#L685) (`L685, L777, L888`) | Card grids use `grid-cols-2 xl:grid-cols-3` (no `grid-cols-1` mobile breakpoint), mismatching `StudyLibraryLoadingState` (`md:grid-cols-2`) | At `320px–375px`, ~150px cards truncate titles, badges, and CTAs; layout shifts from 1-col skeleton to 2-col grid | Change to `grid-cols-1 sm:grid-cols-2 xl:grid-cols-3` | **Medium** |
| **DEF-008** | **P1** | `/exam-session` | [exam-shell.tsx](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/components/layout/exam-shell.tsx#L484) (`ExamShell` calculator) | Fixed `w-80 right-4` (`336px` total) + `top-16` without `max-h-[80dvh] overflow-y-auto` or Escape close | Overflows off left edge on `320px`; overlaps mobile header; clips on short/keyboard-open screens | Use `inset-x-3 sm:inset-x-auto sm:right-6 sm:w-80 max-h-[80dvh] overflow-y-auto` + Escape/backdrop close | **Low** |
| **DEF-009** | **P1** | `/exam-session` (Matching questions) | [MatchingRenderer.tsx](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/components/exam/renderers/MatchingRenderer.tsx#L124-L170) | `<select>` has `min-w-[200px]` without `max-w-full` inside non-wrapping flex row beside `shrink-0` review badges | Horizontal overflow on `320px–375px`; `text-xs` triggers iOS Safari auto-zoom; missing `aria-label` | `w-full sm:w-auto sm:min-w-[200px] max-w-full min-h-[44px] text-base sm:text-xs`, `flex-wrap`, add `aria-label` | **Medium** (preserve `Pairs` payload) |
| **DEF-010** | **P1** | `/exam-session` (Matrix questions) | [MatrixGridRenderer.tsx](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/components/exam/renderers/MatrixGridRenderer.tsx#L110-L285) | `min-w-[180px]` col 1 + `whitespace-nowrap` headers + bare `w-4 h-4` (16px) radio/checkbox inputs with no sticky row column or mobile card fallback | 500–700px wide table with tiny 16px touch targets; row labels scroll off-screen; legacy inputs lack `aria-label` | Wrap cell inputs in full-cell `min-h-[44px] min-w-[44px]` `<label>`; add `sticky left-0` row headers (or `<sm` card-per-row); add `aria-label` | **High** (preserve `MatrixSelections`) |
| **DEF-011** | **P1** | `/exam-session` (Ordered Response) | [OrderedResponseRenderer.tsx](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/components/exam/renderers/OrderedResponseRenderer.tsx#L215-L301) | Relies on HTML5 `draggable` (broken on iOS/mobile touch); fallback Up/Down buttons are `h-8 w-8` without `aria-label`; row crowds on `320px` | Touch drag fails completely; tiny fallback arrows hard to tap; item text squeezed on `320px` | Hide drag grip on `<sm`; enlarge Up/Down to `min-h-[44px] min-w-[44px]` on mobile with `aria-label`; stack review badge on `<sm` | **Medium** (preserve `OrderedOptionIds`) |
| **DEF-012** | **P1** | `/exam-session`, `/learner/attempts/[id]` | `SingleChoice`, `MultipleResponse`, `BowTie`, `DragAndDrop`, `Hotspot` renderers | Inline `shrink-0` review badges (`"Your Answer · Incorrect ✕"`) sit beside `flex-1` option text without `min-w-0` or mobile stacking | On `320px`, option text is squeezed into an ~80px unreadable vertical column | Stack review badge below option text on `<sm` (`flex-col sm:flex-row`) and add `min-w-0` to `flex-1` text wrappers | **Medium** |
| **DEF-013** | **P1** | `/learner/attempts/[id]`, `/exam-session` | [ReviewWorkspace.tsx](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/components/exam/ReviewWorkspace.tsx#L467-L493) & [attempts/[id]/page.tsx](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/app/learner/attempts/[id]/page.tsx#L206) | Sequential prev/next bar (`"Previous (Unanswered)"` + counter + `"Next (Unanswered)"`) and attempt header actions lack `flex-wrap` | Guaranteed horizontal overflow on `320px–430px` | Add `flex-wrap` and concise mobile labels (`Prev`/`Next` on `<sm`, full label on `sm+`) | **Low** |
| **DEF-014** | **P1** | `/learner/subscription` | [subscription/page.tsx](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/app/learner/subscription/page.tsx#L908-L935) | Cart actions (`Clear Cart` + `Proceed to Checkout`) sit side-by-side without wrapping; search input `text-xs` | Overflows/squishes at `320px–360px` especially during `"Connecting to Checkout…"` state | `flex-col-reverse sm:flex-row` with full-width mobile buttons; `text-base sm:text-xs` search | **High** (checkout tests) |
| **DEF-015** | **P1** | All forms (iOS Safari) | [input.tsx](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/components/ui/input.tsx#L15), [textarea.tsx](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/components/ui/textarea.tsx#L15), raw `<input>`/`<select>` across app | Font sizes are `text-sm` (14px) or `text-xs` (12px) on mobile | iOS Safari auto-zooms viewport on every focus, disorienting learners and breaking fixed headers | Standardize mobile inputs/selects/textareas to `text-base sm:text-sm` (`16px` on `<640px`) | **Medium** (check compact filter bars) |
| **DEF-016** | **P1** | App-wide touch targets | [button.tsx](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/components/ui/button.tsx#L35-L40), `ExamShell`, `StudySetCardActions`, `LearnerShell` | `Button` `sm` is `h-8` (32px); pages override to `h-7`/`h-7.5` (28–30px); icon buttons/checkboxes are 16–32px | High mis-tap rate on phones; fails 44–48px touch target guideline | Provide mobile-safe minimum tap area (`min-h-[44px] sm:min-h-0` or `h-11 sm:h-8`) on primary mobile controls | **Medium** |
| **DEF-017** | **P1** | `/sign-up` | [auth-shell.tsx](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/components/auth/auth-shell.tsx#L227) & [phone-country-input.tsx](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/components/auth/phone-country-input.tsx#L179) | `AuthShell` outer card uses `overflow-hidden`, clipping inline `absolute top-[48px]` country dropdown; `sign-up/page.tsx:442` duplicates `#phone-error` | Country picker list clips on short mobile screens; duplicate DOM ID & double SR error announcement | Portal country dropdown (or remove outer `overflow-hidden`); delete duplicate `<p id="phone-error">` in `sign-up/page.tsx` | **High** (phone picker test) |
| **DEF-018** | **P1** | `/exam-session` (Modals) | [SubmitConfirmationModal.tsx](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/components/exam/SubmitConfirmationModal.tsx#L62), [TrialSubscriptionGateModal.tsx](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/components/exam/TrialSubscriptionGateModal.tsx#L48), [QuestionNavigatorModal.tsx](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/components/exam/QuestionNavigatorModal.tsx#L55) | Missing `max-h-[90dvh] overflow-y-auto` on Submit & Trial modals; `85vh` instead of `85dvh` on Navigator; missing focus trap / scroll lock / Escape (Trial) | On short/landscape mobile screens, modal action buttons clip off-screen and cannot be scrolled | Wrap modals in shared `ResponsiveModal` primitive with `max-h-[90dvh] overflow-y-auto`, Escape, focus trap, scroll lock | **Medium** |
| **DEF-019** | **P2** | Public & Learner search | [SeekModal.tsx](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/components/common/modals/seek/SeekModal.tsx#L88-L135) | Scope tabs (`flex gap-2`) lack wrap/scroll (clips `"question"` at `320px`); `pt-20` + fixed `max-h-96` clips on mobile keyboard; hardcoded `bg-white` | Clipped tab on small phones; broken dark mode; clipped results with soft keyboard | `overflow-x-auto no-scrollbar` tabs; `pt-6 sm:pt-20 max-h-[70dvh]`; semantic tokens; `aria-label` on input | **Low** |
| **DEF-020** | **P2** | `/`, `/exams` | [floating-study-chat.tsx](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/components/home/floating-study-chat.tsx#L84-L94) | Fixed `h-[500px]` chat panel without `max-h-[calc(100dvh-6rem)]`; no safe-area bottom offset; no Escape close or `role="dialog"` | Overflows top of viewport on short/landscape mobile; overlaps bottom card buttons on `/exams` | `h-[min(500px,calc(100dvh-6rem))]`, safe-area bottom offset, `role="dialog"`, Escape close | **Low** |
| **DEF-021** | **P2** | `/learner`, `/learner/history`, `/admin/questions` | [learner/page.tsx](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/app/learner/page.tsx#L473), [history/page.tsx](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/app/learner/history/page.tsx#L111), [admin/questions/page.tsx](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/app/admin/questions/page.tsx#L267) | Wide multi-column tables rely solely on `overflow-x-auto` with tiny `h-7` inline action buttons | Poor scannability and awkward horizontal scrolling on `320px–430px` | Add `md:hidden` stacked card views (matching `admin/learners` and `learner/performance`) while preserving desktop tables | **Medium** |
| **DEF-022** | **P2** | `/learner/performance` | `src/components/analytics/*.tsx` (`CategoryPerformanceChart`, `ScoreProgressionChart`, `TrackComparisonChart`, `AnswerBreakdownChart`) | Fixed `YAxis width={130}`, negative `margin={{ left: -12 }}`, fixed `height={32}` legend, no ARIA summaries | Bars crushed on `320px`; `100%` tick clipped; legend clips on wrap; invisible to screen readers | Responsive Y-axis width/truncation, `left: 0` margin, auto-height legend, `role="img"` + `aria-label` + `sr-only` summary | **Low** |
| **DEF-023** | **P2** | `/exam-session`, `/learner/ai-tutor` | [ContextualTutorWorkspace.tsx](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/components/exam/ContextualTutorWorkspace.tsx#L216), [ai-tutor/page.tsx](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/app/learner/ai-tutor/page.tsx#L187-L255), [CaseStudyRenderer.tsx](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/components/exam/renderers/CaseStudyRenderer.tsx#L81) | `showContextPanel` defaults `true` on mobile; `ai-tutor` stacks two `max-h` scroll boxes above workspace; `CaseStudyRenderer` stacks long EHR exhibits without collapse toggle | Mobile users must scroll through 1–2 screens of context/exhibits before reaching tutor actions or question options; nested touch scroll traps | Default context/exhibit panels to collapsible/compact toggle on `<lg`; convert `ai-tutor` selectors to compact mobile bar on `<lg` | **Medium** |
| **DEF-024** | **P2** | `/exam-session` (SATA) | [MultipleResponseRenderer.tsx](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/components/exam/renderers/MultipleResponseRenderer.tsx#L40-L115), [exam-session/page.tsx](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/app/exam-session/page.tsx#L1130-L1184) | SATA count banner scrolls out of view & lacks `aria-live="polite"`; `handleToggle` fires toast on every partial selection; blocked Next/Submit only shows transient toast | Learners on mobile miss why Next/Submit is blocked or suffer toast spam while picking options | Add `role="status" aria-live="polite"` + inline sticky/near-CTA validation message; suppress partial-click toast spam while preserving SATA validation rules | **High** (SATA progression tests) |
| **DEF-025** | **P2** | `/learner/account`, `settings`, `notifications`, `profile`, `admin` | `account/page.tsx:168,180`, `settings/page.tsx:65-113`, `notifications/page.tsx:152`, `profile/page.tsx:488`, `admin/page.tsx:85` | `flex items-center justify-between` rows without `flex-col sm:flex-row` or `flex-wrap`; email missing `break-all` | Cramped text beside controls or horizontal overflow at `320px–375px` | Switch rows to `flex-col sm:flex-row sm:items-center gap-3`; add `break-all` to long email/ID text | **Low** |
| **DEF-026** | **P2** | `/nursing-exams` | [nursing-exams/page.tsx](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/app/nursing-exams/page.tsx#L171-L270) | Hardcoded light palette (`bg-slate-50`, `bg-white`, `text-slate-900`); `grid-cols-2` spec grid at `320px` | Breaks dark mode; spec values cramp on small phones | Migrate to semantic tokens (`bg-background`, `bg-surface`, `text-foreground`); use `grid-cols-1 sm:grid-cols-2` | **Low** |
| **DEF-027** | **P2** | `/exam-session` | [RichQuestionContent.tsx](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/components/exam/RichQuestionContent.tsx#L140), [ReviewRationaleBox.tsx](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/components/exam/renderers/ReviewRationaleBox.tsx#L292) | Missing `break-words [overflow-wrap:anywhere]` on stems; explanation images lack `max-w-full` | Long unbreakable clinical strings or wide rationale images overflow `320px` | Add `break-words [overflow-wrap:anywhere]` and `max-w-full` | **Low** |
| **DEF-028** | **P2** | `/`, `/exams`, `/learner/*` | 12+ pages (`StudySetCardActions`, `StudySetDetails`, `study`, `care-plans`, `mark-k`, `community`, `faq`, `teas`, `learner`, `history`, `settings`, `my-exams`) | Invalid nested interactive `<Link><Button>` pattern | Double keyboard tab stops, invalid HTML5, confused screen-reader announcements | Apply `buttonVariants(...)` directly to `<Link>` | **Medium** (check Playwright button selectors) |
| **DEF-029** | **P3** | `/`, `/exam-session`, `StudySetPreviewModal` | `exam-session/page.tsx:82,84,100,1645,1960`, `study-set-preview-modal.tsx:47,75`, `TutorModePanel.tsx:175` | Mojibake encoding (`â€”`, `Â·`), typo (`Evaluating your answer?`), and `Card` `p-6` padding on `320px` | Minor visual/copy polish defects and wasted 16px horizontal padding on `320px` | Clean UTF-8 punctuation (`—`, `·`, `...`); change `Card` padding to `p-4 sm:p-6` | **Low** |

---

## 6. Shared Component Dependency Map

| Component & Path | Responsibility | Routes Using It | Existing Responsive Behavior | Defects | Regression Risk & Reusable Primitive Opportunity |
|---|---|---|---|---|---|
| `PublicShell` ([public-shell.tsx](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/components/layout/public-shell.tsx)) | Public top banner, sticky header, mobile drawer, footer, `SeekModal` | `/`, `/exams`, `/study`, `/care-plans`, `/mark-k`, `/community`, `/faq`, `/teas`, `/qotd`, `/nursing-exams`, `/sign-in`, `/sign-up`, etc. (20+ routes) | `xl:flex` desktop nav, `xl:hidden` drawer, `md:grid-cols-5` footer | Hides `Sign In` `<640px`, keeps `Explore Exams` at `320px`, drawer lacks Escape/ARIA/focus-trap | **High** — extract reusable `ResponsiveDrawer` primitive |
| `LearnerShell` ([learner-shell.tsx](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/components/layout/learner-shell.tsx)) | Auth/role/verification guard, collapsible desktop sidebar, mobile drawer, top header | All 25+ `/learner/*` routes | `lg:ml-[264px]` sidebar, mobile slide-in `aside` | `overflow-x-clip` clips right controls on mobile; no monogram; no bottom nav; no mobile search; no scroll lock | **High** — pair with `ResponsiveDrawer` + new `LearnerBottomNav` primitive |
| `ExamShell` ([exam-shell.tsx](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/components/layout/exam-shell.tsx)) | Exam header, mode/layout switchers, timer, autosave, calculator, flag, exit, submit | `/exam-session` | `flex-wrap`, `xl:flex` progress bar | 200–260px mobile sticky header; unconfirmed Exit; `w-80` calculator overflow; `<44px` buttons | **Critical** — use `ResponsiveModal` for exit confirm & mobile tools sheet |
| `UserAccountMenu` ([user-account-menu.tsx](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/components/layout/user-account-menu.tsx)) | Authenticated user avatar dropdown, verification badge, role switcher, sign-out | `PublicShell`, `LearnerShell`, `ExamShell`, `AdminShell` | `w-[min(20rem,calc(100vw-2rem))]`, Escape + arrow-key nav (strong!) | Clipped if ancestor header uses `overflow-x-clip`; `right-0` can shift off-left if wrapped in `ExamShell` | **High** — keep intact, ensure ancestor headers do not clip popovers |
| `NavbarSupportMessaging` ([NavbarSupportMessaging.tsx](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/components/support/NavbarSupportMessaging.tsx)) | Support inbox popover, filters, composer, thread replies | `PublicShell`, `LearnerShell`, `(web)/includes/navbar` | `fixed inset-x-2.5 top-15` on mobile, `sm:absolute sm:w-[420px]` on desktop, Escape close | Uses `max-h-[84vh]` instead of `dvh`; inner body `max-h-[380px]` can clip with mobile keyboard; `text-xs` inputs (iOS zoom) | **Medium** — update to `dvh` & `text-base sm:text-xs` inputs |
| `NavbarSubscriptionButton` ([NavbarSubscriptionButton.tsx](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/components/layout/NavbarSubscriptionButton.tsx)) | Live subscription status pill (`Active` / `Upgrade Now`) | `LearnerShell` | `shrink-0` | Adds ~120px to mobile header | **Medium** — place compact badge in drawer on `<md` while keeping visible on `md+` |
| `SuperadminSwitcher` ([superadmin-switcher.tsx](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/components/layout/superadmin-switcher.tsx)) | Cross-dashboard links for Superadmin | `LearnerShell`, `AdminShell` | None (always renders 2 full-text links) | Adds ~240px to mobile header | **Low** — `hidden xl:flex` in header (already available inside `UserAccountMenu` & mobile drawer!) |
| `AuthShell` ([auth-shell.tsx](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/components/auth/auth-shell.tsx)) | Split-screen storytelling + auth form container | `/sign-in`, `/sign-up`, `/forgot-password`, `/reset-password` | `lg:grid-cols-12`, compact `lg:hidden` mobile banner | Nested `<main>`; `overflow-hidden` clips `PhoneCountryInput`; `100vh`; mobile banner header lacks wrap | **High** |
| `LearnerVerificationModal` ([LearnerVerificationModal.tsx](file:///c:/Users/gitau/Documents/Nurvia-Prep/src/components/auth/LearnerVerificationModal.tsx)) | Blocking email-verification dialog with focus trap & background polling | `LearnerShell`, `StudyLibraryView` | `max-h-[calc(100vh-2rem)] overflow-y-auto`, `sm:grid-cols-2` actions, strong focus trap! | Minor: switch `100vh` → `100dvh` | **High** (protected user work; preserve fully) |
| `StudyLibraryView` + `StudyLibrary*` (`src/components/study/*`) | Pathway tabs, subject-first catalog, exam cards, search, filters, pagination | `/learner/library`, `/learner/exams`, `/exams` | Responsive filter grid & horizontal tabs | Double-wrapped search in `StudyLibraryHeader`, `grid-cols-2` on mobile, `h-7.5` CTAs, overflow menu clipping | **High** |
| `Button`, `Input`, `Textarea`, `Card`, `Toast` (`src/components/ui/*`) | Core UI primitives | Entire application | Standard Tailwind utilities | `sm` button `32px`, `Input`/`Textarea` `14px` (iOS zoom), `Card` `p-6`, `Toast` small dismiss & no safe-area top | **High** — Phase A foundation updates ripple everywhere |

**Recommended Reusable Responsive Primitives (To Introduce in Phase A — Not Created Yet):**
1. `ResponsiveDrawer`: Unified accessible slide-over drawer (`role="dialog"`, `aria-modal="true"`, Escape close, focus trap + restoration, body scroll lock, `100dvh`, safe-area insets) shared by `PublicShell`, `LearnerShell`, and `AdminShell`.
2. `ResponsiveModal`: Unified viewport-safe modal wrapper (`max-h-[90dvh] overflow-y-auto`, Escape, focus trap, scroll lock, safe-area padding) for `SubmitConfirmationModal`, `TrialSubscriptionGateModal`, `QuestionNavigatorModal`, `StudySetPreviewModal`, and the new `ExamExitConfirmationModal`.
3. `ResponsiveDataList`: Pattern/wrapper for `hidden md:block` desktop table + `md:hidden` mobile stacked cards (`learner/page.tsx`, `learner/history`, `admin/questions`).

---

## 7. Accessibility Findings

1. **Keyboard & Focus Management:**
   - **Missing Escape / Focus Trap / Focus Restoration:** `PublicShell` mobile drawer, `LearnerShell` mobile drawer, `AdminShell` mobile drawer, `StudySetPreviewModal`, `FloatingStudyChat`, `SubmitConfirmationModal`, `TrialSubscriptionGateModal`, `StudySetOverflowMenu`, and `ExamShell` calculator overlay.
   - **Global Keyboard Hijack:** `PracticeQuestionPreview` (`L80-L104`) binds `1–4`, `A–D`, `ArrowLeft/Right` to `window`, conflicting with screen-reader browse mode and general page navigation.
   - **Roving Tabindex Missing:** `role="tablist"` in `StudyLibraryCategoryTabs`, `study-library-view`, `subscription/page.tsx`, and `CaseStudyRenderer` (lacks `tablist`/`tab`/`aria-selected` entirely).
   - **Nested Interactive Controls:** `<Link><Button>` appears across 12+ files, producing double tab stops and invalid HTML5.
   - **Disabled Native Buttons Hiding Reason:** `StageProgressBar` (`L81`) and `subscription/page.tsx` (`L1158`) rely on `title` or mouse `onClick` wrappers on disabled buttons—inaccessible to touch and keyboard users.
2. **Touch Ergonomics & Viewport Zoom:**
   - **Touch Targets <44px:** Pervasive across `Button` (`sm: 32px`), `ExamShell` (`32px`, timer pause `16px`), `MatrixGridRenderer` (`16px` inputs), `OrderedResponseRenderer` (`32px` arrows), `StudySetCardActions` (`30px`), `PracticeQuestionPreview` (`8px` dots), `LearnerShell` sidebar items (`28px`), `Toast` dismiss (`28px`), `care-plans` A–Z buttons (`26px`).
   - **iOS Auto-Zoom:** `Input`/`Textarea` (`14px`) and raw `<input>`/`<select>` (`12px`) trigger Safari zoom on focus.
   - **Touch Drag-and-Drop Failure:** `OrderedResponseRenderer` uses HTML5 `draggable` (unsupported on mobile touch).
3. **Semantics, Landmarks & Screen Readers:**
   - **Nested `<main>` Landmark:** `AuthShell` (`L222`) renders `<main>` inside `PublicShell`'s `<main>`.
   - **Duplicate DOM ID:** `#phone-error` rendered twice on `/sign-up`.
   - **Unlabeled Form Controls:** 8 `<label>`s without `htmlFor`/`id` in `ValidateClient.tsx`; 3 in `learner/calculators/page.tsx`; search inputs without `aria-label` in `SeekModal`, `study`, `community`, `faq`, `admin/questions`; `MatchingRenderer` `<select>`s; legacy `MatrixGridRenderer` radios; `StudySetDetails` review `<Textarea>`.
   - **Missing `aria-label` on Icon-Only Mobile Buttons:** `ExamShell` (`Layout`, `Grid`, `Calc`, `Flag`, `Exit`), `OrderedResponseRenderer` (Up/Down), `admin/questions` dismiss `✕`.
   - **Missing Live Regions:** SATA selection count (`MultipleResponseRenderer`), `PracticeQuestionPreview` rationale reveal, `SeekModal` results, `ValidateClient` resend feedback.
   - **Missing `aria-pressed` / `aria-expanded`:** Filter chips on `care-plans`, `mark-k`, `faq`, `nursing-exams`, `notifications`; Column 3 of `BowTieRenderer`; collapsible context/rationale toggles in `ContextualTutorWorkspace`; `SeekModal` scope tabs.
   - **Charts:** All 4 Recharts components lack `role="img"`, `aria-label`, and `sr-only` summaries.
4. **Safe-Area & Color/Contrast:**
   - Missing `viewportFit: "cover"` and `env(safe-area-inset-*)` across fixed/sticky UI.
   - Dark-mode breaks in `SeekModal.tsx` and `nursing-exams/page.tsx` due to hardcoded light classes (`bg-white`, `bg-slate-50`).

---

## 8. Baseline Test Report

All verification commands below were executed in **strictly non-mutating mode** (`--incremental false` for `tsc`; zero source edits).

| Check | Command Executed | Result | Details |
|---|---|---|---|
| **TypeScript Type Check** | `npx tsc --noEmit --incremental false` | **PASS** (exit 0) | 0 type errors across the entire codebase. |
| **ESLint** | `npm run lint` | **PASS** (exit 0) | 0 errors; pre-existing warnings only (`@typescript-eslint/no-explicit-any`, `no-unused-vars`, `@next/next/no-img-element`, 1 `exhaustive-deps` in `BlankSelectRenderer.tsx:47`). |
| **Core Node Verification Suites (24 key suites)** | `node tests/<suite>.test.mjs` | **21 PASS / 3 Pre-Existing FAIL** | Passing: Workstreams 3, 4, 5-6, 7; QN monogram; background email verification; hero redesign; navbar avatar & auth; navigation & carousel; user feedback & navbar; Study Library card/dropdown/consolidation/scroller/pathways; Assessment feedback & SATA progression; Tutor interface & integrity; Exam identity, lifecycle & security; Subscription UX deduplication. |
| **Production Build (`next build`)** | *Not run during audit* | **Deferred** | Mutates `.next/` build cache; excluded to keep repository state strictly untouched during audit-only phase. |
| **Browser Visual / Playwright E2E Matrix** | *Not run during audit* | **Unavailable / Deferred to Phase G** | Requires running Next.js dev/prod server + Playwright browser automation across 8 viewports (`320px`–`1440px+`). |

### Pre-Existing Test Failures (Recorded Before Any Implementation)
1. **`tests/ui-alignment-regression.test.mjs` (exit 1):** Asserts `globals.css` contains `--brand-navy: #142B4A`, whereas Clinical Warmth updated `:root --brand-navy` to `#193B42` (line 16).
2. **`tests/quiznurse-brand-and-regression-60.test.mjs` (56 passed, 4 failed):** Pre-existing failures on checks `#2` (Header logo label), `#3` (Footer logo label), `#39` (Tutor panel assistance check), and `#45` (Favicon 32×32 check) from recent in-flight monogram/branding updates.
3. **`tests/mandatory-user-journey-regression-34.test.mjs` (33 passed, 1 failed):** Pre-existing failure on check `#10` (expects `SubjectCard` to check auth directly, whereas Workstream 4 moved the auth gate to `StudySetCardActions`).

---

## 9. Proposed Implementation Roadmap

### Phase A: Shared Responsive Foundations
- **Files likely to change:** `src/app/layout.tsx`, `src/app/globals.css`, `src/components/ui/button.tsx`, `src/components/ui/input.tsx`, `src/components/ui/textarea.tsx`, `src/components/ui/card.tsx`, `src/components/ui/badge.tsx`, `src/components/ui/toast.tsx`, `src/components/ui/theme-toggle.tsx`, new `src/components/ui/responsive-drawer.tsx`, new `src/components/ui/responsive-modal.tsx`.
- **Dependencies:** None (must land first).
- **Required tests:** `npx tsc --noEmit`, `npm run lint`, `tests/workstream-7-monogram-logo-integration.test.mjs`, `tests/quiznurse-qn-monogram-integration.test.mjs`.
- **Risk level:** **Medium** (global primitive changes affect all routes).
- **Completion criteria:** `viewportFit: "cover"` active; safe-area & `100dvh` utilities defined; `Input`/`Textarea` use `text-base sm:text-sm`; `ResponsiveDrawer` and `ResponsiveModal` primitives ready with Escape/focus-trap/scroll-lock.

### Phase B: Homepage & Public Navigation
- **Files likely to change:** `src/components/layout/public-shell.tsx`, `src/app/page.tsx`, `src/components/home/practice-question-preview.tsx`, `src/components/home/student-testimonial-carousel.tsx`, `src/components/home/study-set-preview-modal.tsx`, `src/components/home/floating-study-chat.tsx`, `src/components/common/modals/seek/SeekModal.tsx`.
- **Dependencies:** Phase A (`ResponsiveDrawer`, `ResponsiveModal`).
- **Required tests:** `tests/hero-redesign.test.mjs`, `tests/navbar-avatar-and-auth-flows.test.mjs`, `tests/navigation-and-carousel.test.mjs`, `tests/user-feedback-and-navbar.test.mjs`, `tests/workstream-7-monogram-logo-integration.test.mjs`.
- **Risk level:** **Medium–High** (strictly preserve all 9 nav items, `<Logo size="md" variant="full"`, and hero contracts).
- **Completion criteria:** `Sign In` readable on one line at `320px–430px`; zero header wrapping/overlap; accessible drawer contains all 9 items + auth/CTAs + utilities; zero overflow on homepage widgets & `SeekModal`.

### Phase C: Learner Hybrid Navigation
- **Files likely to change:** `src/components/layout/learner-shell.tsx`, new `src/components/layout/learner-bottom-nav.tsx`, `src/components/layout/superadmin-switcher.tsx`, `src/components/layout/NavbarSubscriptionButton.tsx`, `src/components/support/NavbarSupportMessaging.tsx`.
- **Dependencies:** Phase A (`ResponsiveDrawer`, safe-area CSS).
- **Required tests:** `tests/navbar-avatar-and-auth-flows.test.mjs`, `tests/phase-3-10-learner-filters-and-menu.test.mjs`, `tests/phase-3-9-dashboard-and-public-routes.test.mjs`, `tests/background-email-verification-ux.test.mjs`, `tests/workstream-3-dashboard-subscription-and-pathway-toggle.test.mjs`.
- **Risk level:** **High** (auth guards, Superadmin access, email-verification modal, subscription badge).
- **Completion criteria:** Compact mobile top bar with QN monogram + notifications/support + account; persistent 5-item bottom nav (`Home`, `Library`, `Exams`, `AI Tutor`, `More`) with safe-area padding; `<main>` bottom clearance prevents content obstruction; full 7-section drawer preserves all 28 destinations.

### Phase D: Compact Exam Navigation
- **Files likely to change:** `src/components/layout/exam-shell.tsx`, `src/components/exam/StageProgressBar.tsx`, `src/app/exam-session/page.tsx`, `src/components/exam/SubmitConfirmationModal.tsx`, `src/components/exam/QuestionNavigatorModal.tsx`, `src/components/exam/TrialSubscriptionGateModal.tsx`.
- **Dependencies:** Phase A (`ResponsiveModal`, safe-area CSS).
- **Required tests:** `tests/exam-identity-and-modes-remediation.test.mjs`, `tests/exam-lifecycle-modes-and-security.test.mjs`, `tests/assessment-mode-answer-feedback.test.mjs`, `tests/assessment-mode-sata-progression.test.mjs`, `tests/tutor-learning-interface-and-sata.test.mjs`, `tests/tutor-mode-integrity.test.mjs`.
- **Risk level:** **Critical** (must preserve timer, autosave sequencing, mode permissions, SATA guards, and Tutor blur rules).
- **Completion criteria:** Mobile sticky exam header ≤64px single row + 3px progress bar; All-in-One sticky sub-bar dynamically offset; discoverable Exit with confirmation dialog + autosave flush; calculator fits `320px`; all exam modals viewport-safe (`90dvh`).

### Phase E: Application-Wide Page & Component Responsiveness
- **Files likely to change:**
  - *Study Library:* `src/components/study/{StudyLibraryHeader,StudyLibrarySearch,StudyLibraryCategoryTabs,StudySetCardActions,StudySetDetails,study-library-view}.tsx`
  - *Exam Renderers & Workspaces:* `src/components/exam/{ReviewWorkspace,ContextualTutorWorkspace,TutorModePanel,AssessmentResultsDashboard,RichQuestionContent}.tsx`, `src/components/exam/renderers/{SingleChoice,MultipleResponse,MatrixGrid,BowTie,DragAndDrop,Matching,CaseStudy,TabularResponse,Hotspot,OrderedResponse,ReviewRationaleBox}.tsx`
  - *Auth:* `src/components/auth/{auth-shell,phone-country-input}.tsx`, `src/app/{sign-in,sign-up}/page.tsx`, `src/app/(web)/auth/validate/ValidateClient.tsx`
  - *Learner & Billing:* `src/app/learner/{page,subscription/page,history/page,performance/page,ai-tutor/page,planner/page,account/page,profile/page,settings/page,notifications/page,flashcards/page,calculators/page,exams/page,attempts/[id]/page}.tsx`, `src/components/analytics/*.tsx`
  - *Public & Admin:* `src/app/{nursing-exams,care-plans,qotd,study,community,faq,teas,mark-k}/page.tsx`, `src/app/admin/{page,questions/page,learners/page}.tsx`
- **Dependencies:** Phases A–D.
- **Required tests:** Full Study Library, SATA, Tutor, Subscription, Auth, and Phone Picker Node suites.
- **Risk level:** **High** (broad surface area; execute in small sub-batches per domain).
- **Completion criteria:** Zero horizontal overflow at `320px–430px` across all audited routes; mobile card fallbacks for wide tables; responsive charts; clean mobile checkout cart bar; readable exam renderers with stacked review badges.

### Phase F: Accessibility & Interaction Refinement
- **Files likely to change:** Cross-cutting ARIA/label/focus refinements across public pages, `ValidateClient`, `calculators/page.tsx`, `PracticeQuestionPreview`, `StudyLibraryCategoryTabs`, `BowTieRenderer`, `MultipleResponseRenderer`, and replacing `<Link><Button>` with `buttonVariants()`.
- **Dependencies:** Phase E.
- **Required tests:** Keyboard-only walkthrough + full Node test suite + Playwright accessibility/selector checks.
- **Risk level:** **Medium** (updating `<Link><Button>` may affect test selectors matching `button` roles).
- **Completion criteria:** Zero nested `<main>` or `<Link><Button>`; zero duplicate IDs; all form inputs/icon buttons labeled; roving tabindex on tablists; ≥44px mobile touch targets on primary controls.

### Phase G: Regression & Visual Verification
- **Files likely to change:** Optional new Playwright responsive verification spec (`tests/e2e/responsive-viewport-matrix.spec.ts`) if approved.
- **Dependencies:** Phases A–F.
- **Required tests:** `npx tsc --noEmit`, `npm run lint`, `npm run build`, all 24+ Node suites, and live Playwright rendering + overflow checks (`document.documentElement.scrollWidth <= window.innerWidth`) at **`320px`, `375px`, `390px`, `430px`, `768px`, `1024px`, `1280px`, `1440px`** across public, auth, library, learner, exam, tutor, and subscription flows.
- **Risk level:** **Low** (verification only).
- **Completion criteria:** Zero horizontal overflow across all 8 viewports; zero new test regressions; visual verification evidence captured for all critical workflows.

---

## 10. Approval Gate

### Confirmed Findings
- The repository is on `main` with **58 modified and 11 untracked protected user files** (QN monogram + background email verification UX); `tsc --noEmit` and `npm run lint` pass with 0 errors; 21/24 core Node suites pass with 3 documented pre-existing failures.
- All responsive defects (29 catalogued across P0–P3) have been traced to exact source files, lines, and Tailwind/CSS root causes.

### Decisions Already Approved (Locked In — No Reconfirmation Needed)
- **Homepage navigation:** Compact mobile header + accessible drawer.
- **Learner navigation:** Hybrid navigation (compact top bar + persistent bottom navigation + full drawer).
- **Exam navigation:** Compact, task-focused header.
- **Scope:** Entire application, strictly additive (*Add. Integrate. Enhance. Never deduct.*).

### Genuinely Unresolved Technical Questions
1. **Learner Bottom Navigation 5th Slot:** Confirm the 5 primary bottom-nav items: **`Home` (`/learner`), `Library` (`/learner/library`), `Exams` (`/learner/exams`), `AI Tutor` (`/learner/ai-tutor`), and `More` (Drawer)** — or would you prefer swapping `AI Tutor` for `History` (`/learner/history`) or `Performance` (`/learner/performance`)?
2. **Legacy Route Groups (`/(web)/pages/*`, `/dashboards/*`, `/web/(livexams)/*`):** Should Phases B–E focus exclusively on the primary modern App Router shells (`PublicShell`, `LearnerShell`, `ExamShell`, `AdminShell`, `AuthShell`) while keeping legacy routes strictly untouched/compatible, or include legacy `(web)/includes/navbar` as well?
3. **Exam Exit Confirmation Behavior:** When a learner taps `Exit` in `ExamShell` during an **active in-progress Exam/Tutor attempt**, should the confirmation modal offer **"Save & Exit to Dashboard"** (flushing autosave and keeping the attempt `InProgress` for later resume) plus **"Cancel (Stay in Exam)"**?

### Recommended First Implementation Batch
Upon your approval, start with **Batch 1 = Phase A (Shared Responsive Foundations) + Phase B (Homepage Compact Header & Accessible Drawer)**:
- Lowest blast radius on exam-engine invariants, immediately delivers `viewportFit: "cover"`, safe-area utilities, iOS-safe inputs, `ResponsiveDrawer`/`ResponsiveModal` primitives, and resolves the Homepage mobile `Sign In` + drawer UX.
