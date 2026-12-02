# QUIZNURSE — PHASE H: PRODUCTION SMOKE TEST REPORT

**Date (UTC):** 2026-12-02  
**Production Domain:** `https://www.quiznurse.com`  
**External Backend:** `https://explicitbackend.com`  
**Deployed Commit:** `107619f35bffb16653e399cf25838ce37ea059e8`

---

## 1. Domain, HTTP Route, and Backend Availability

| Endpoint / Check | HTTP Status | Redirect / Payload Summary | Status |
|---|---|---|---|
| `https://www.quiznurse.com/` | `200` | 158,620 bytes, `Server: Vercel` | **Passed** |
| `https://quiznurse.com/` | `308` | `Location: https://www.quiznurse.com/` | **Passed** |
| `https://www.quiznurse.com/api/health` | `200` | `{"status":"ok","environment":"production",...}` | **Passed** |
| `https://www.quiznurse.com/robots.txt` | `200` | 162 bytes; Sitemap `https://www.quiznurse.com/sitemap.xml` | **Passed** |
| `https://www.quiznurse.com/sitemap.xml` | `200` | 4,533 bytes; `<lastmod>2026-12-02T10:12:41.947Z</lastmod>` | **Passed** |
| `https://www.quiznurse.com/learner/library` | `200` | 74,310 bytes | **Passed** |
| `https://www.quiznurse.com/learner/dashboard` | `307` | `Location: https://www.quiznurse.com/sign-in?returnTo=%2Flearner%2Fdashboard` | **Passed** |
| `https://www.quiznurse.com/sign-in` | `200` | 20,253 bytes | **Passed** |
| `https://www.quiznurse.com/sign-up` | `200` | 20,430 bytes | **Passed** |
| `https://www.quiznurse.com/auth/login` | `200` | 83,373 bytes | **Passed** |
| `https://www.quiznurse.com/auth/register` | `200` | 96,305 bytes | **Passed** |
| `https://www.quiznurse.com/api/auth/session` (guest) | `401` | `{"logged_in":false}` (expected unauthenticated response) | **Passed** |
| `https://www.quiznurse.com/brand/quiznurse-social-preview.svg` | `200` | 2,559 bytes (static asset) | **Passed** |
| `https://www.quiznurse.com/manifest.json` | `200` | 1,093 bytes (static asset) | **Passed** |
| `https://www.quiznurse.com/api/strata/curriculum-index` | `200` | 4,792,481 bytes in 1.76s (proxied from `explicitbackend.com`) | **Passed** |
| `https://www.quiznurse.com/api/strata/sections?fetchtype=absolute&page=1&perPage=10` | `200` | 7,595 bytes in 1.40s (proxied from `explicitbackend.com`) | **Passed** |
| `https://explicitbackend.com/` | `200` | `Server: Kestrel`, `Via: 1.1 Caddy` (HTTPS active) | **Passed** |
| `https://www.quiznurse.com/nclex` | `307` | `Location: https://www.prepford.com/` (causes RSC prefetch CORS error) | **Failed (Non-critical)** |

---

## 2. Homepage & Learner Library Smoke Checks

| Check | Status | Observed Evidence |
|---|---|---|
| Homepage renders cleanly | **Passed** | Headline `"Turn Practice Into ATI, HESI, and Examplify Readiness"`, subcopy, `"4.9/5 · shared by 2,000+ students"`, study-set cards (17 cards), and footer render with HTTP 200 and all static assets loaded. |
| Hero section functional | **Passed** | Hero CTAs (`"Try a Practice Set"`, `"Explore the Exam Library"`) render and function cleanly. |
| Quick Practice functional | **Partial (Minor Defect)** | Renders `"QUICK PRACTICE · Question 1 of 3 · Learn-as-you-go mode · PHARMACOLOGY"` (warfarin PT/INR question, options A–D). Keyboard `Space`/`Enter` selects Option B and reveals `"Clinical Reasoning & Rationale"` immediately. However, mouse click friction was observed on option selection and `"Keep Going"` remained on `"Question 1 of 3"`. |
| `"Try a Practice Set"` -> `/learner/library` | **Passed** | Navigated directly to `https://www.quiznurse.com/learner/library`. |
| `"Start RN Practice"` -> `/learner/library` | **Passed (Minor Click Friction)** | Link `href="/learner/library?track=RN"`. Keyboard `Enter` navigated cleanly to `https://www.quiznurse.com/learner/library?track=RN`; mouse click friction observed on nested `<button>`. |
| Guest users can browse `/learner/library` | **Passed** | Guest session loaded `"QuizNurse Study Catalogue / Subject Library"` with live backend data (`GET /api/strata/sections`, `topics`, `schools`, `curriculum-index` all returned HTTP 200). Note: one transient blank-body state was observed on a cold navigation during the separate responsive audit before client hydration settled. |
| RN and LPN pathways available | **Passed** | Pathway tabs present: `All Pathways` (30 subjects, 15 exit exams), `RN` (23 subjects), `LPN` (`?track=PN_LPN`, 17 subjects), `RN Exit`, `LPN Exit`. Switching tabs updated subject counts and URL query state accurately. |
| Subject cards & examination listings render | **Passed** | Subject cards (`Medical-Surgical Nursing`, `Pediatrics`, `Mental Health Nursing`, `Fundamentals of Nursing`, `Pharmacology`, etc.) render with RN/LPN exam counts. Opening LPN `Medical-Surgical Nursing` listed 81 published examinations (e.g., `PN Custom Med-Surg II Exam-2C · 41 Questions · Spring 2026`) with `Tutor Mode` and `Exam Mode` actions. |

---

## 3. Browser Console Errors & Failed Network Requests

### Console Errors Observed
1. **External Redirect RSC Prefetch CORS Failure (Defect — Non-critical):**
   - `Access to fetch at 'https://www.prepford.com/' (redirected from 'https://www.quiznurse.com/nclex') from origin 'https://www.quiznurse.com/' has been blocked by CORS policy: Request header field rsc is not allowed by Access-Control-Allow-Headers in preflight response.`
   - `Failed to fetch RSC payload for https://www.quiznurse.com/nclex. Falling back to browser navigation. TypeError: Failed to fetch`
2. **Expected Unauthenticated Guest Session Checks Logged as Console Errors (Noise):**
   - `[API ERROR] 401: [object Object]`
   - `❌ [userService] -> CurrentFetch failed: Error: Authentication is required.`
   - `❌ [useCurrentSystemUser] Failed to fetch user: Error: Authentication is required.`

### Non-2xx / Failed Network Requests Observed
- `GET https://www.quiznurse.com/api/auth/me` -> `HTTP 401` (expected for guest session)
- `GET https://www.quiznurse.com/api/users/user?fetchtype=current` -> `HTTP 401` (expected for guest session)
- `GET https://www.prepford.com/?_rsc=...` -> `net::ERR_FAILED (CORS)` (triggered by Next.js RSC prefetch of `/nclex`)
- `POST https://www.quiznurse.com/api/auth/login` -> `HTTP 401` (expected during invalid-credential boundary test)
- `GET https://www.quiznurse.com/pricing`, `/subscription`, `/plans` -> `HTTP 404` (public pricing routes do not exist; subscription route is protected at `/learner/subscription`)
