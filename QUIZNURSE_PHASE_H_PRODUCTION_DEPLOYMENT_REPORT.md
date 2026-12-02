# QUIZNURSE — PHASE H: PRODUCTION DEPLOYMENT REPORT

**Date (UTC):** 2026-12-02  
**Repository:** `de-scientist/Nurvia-Prep`  
**Production Domain:** `https://www.quiznurse.com`  
**Required Deployment Commit:** `107619f35bffb16653e399cf25838ce37ea059e8`

---

## 1. Deployment Execution Summary

Commit `107619f35bffb16653e399cf25838ce37ea059e8` (`feat(quiznurse): complete phases F and G2 frontend integration`) was **already live on Vercel Production** prior to manual deployment invocation (deployed automatically from `main` following the Phase F/G2 push).

In strict accordance with Phase H Section 2 and Section 8 ("Deploy the existing production branch/commit" and "No additional deployments beyond the identified deployment"), **no duplicate or additional deployment was triggered**, and no code, environment variable, DNS, OAuth, or backend changes were made.

---

## 2. Deployment Metadata & Evidence

| Field | Status | Recorded Value |
|---|---|---|
| **Target Commit** | **Verified Live** | `107619f35bffb16653e399cf25838ce37ea059e8` |
| **Production URL** | **Verified Live** | `https://www.quiznurse.com` |
| **Apex Redirect URL** | **Verified Live** | `https://quiznurse.com/` -> `308 Permanent Redirect` -> `https://www.quiznurse.com/` |
| **Prerender / Build Timestamp** | **Verified Live** | `2026-12-02T10:12:41.947Z` (from live `https://www.quiznurse.com/sitemap.xml` `<lastmod>`, ~6 minutes after commit `107619f` at `2026-12-02T10:06:29Z`) |
| **Next.js Production Build ID** | **Verified Live** | `KeXtb18z_2Dcp6_QdMLyI` (observed in live `/` HTML document marker) |
| **Observed Vercel Edge Trace IDs (`X-Vercel-Id`)** | **Verified Live** | `/` -> `bom1::m2m9l-1796213059544-1b59f18370ba`; `/api/health` -> `bom1::iad1::j2nnr-1796213089734-5f0fdbdc7996` |
| **Vercel Deployment ID (`dpl_...`)** | **Blocked (External Auth)** | Not retrievable without authenticated Vercel CLI or signed-in Vercel Web Dashboard (`https://vercel.com/login`). |
| **Vercel Alias URL (`*.vercel.app`)** | **Blocked (External Auth)** | Not retrievable without authenticated Vercel CLI or signed-in Vercel Web Dashboard. |
| **Vercel Build Log** | **Blocked (External Auth)** | Not retrievable without authenticated Vercel CLI or signed-in Vercel Web Dashboard. Build success is inferred from live `HTTP 200` serving of commit `107619f` routes and static chunks. |

---

## 3. Proof That Commit `107619f35bffb16653e399cf25838ce37ea059e8` Is Live

1. **New Route Added in `107619f` Is Live:** `src/app/api/health/route.ts` was introduced for the first time in commit `107619f35bffb16653e399cf25838ce37ea059e8`. Live `GET https://www.quiznurse.com/api/health` returns `HTTP 200 OK` with the exact JSON contract implemented in `src/app/api/health/route.ts`.
2. **Canonical Domain Alignment in `107619f` Is Live:**
   - `https://www.quiznurse.com/robots.txt` declares `Sitemap: https://www.quiznurse.com/sitemap.xml`.
   - `https://www.quiznurse.com/sitemap.xml` lists canonical `https://www.quiznurse.com` URLs with `<lastmod>2026-12-02T10:12:41.947Z</lastmod>`.
   - Homepage HTML metadata emits `og:url="https://www.quiznurse.com"` and `og:image="https://www.quiznurse.com/brand/quiznurse-social-preview.svg"`.
3. **Security Headers Present on Production Responses:**
   - `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`
   - `X-Content-Type-Options: nosniff`
   - `X-Frame-Options: SAMEORIGIN`
   - `Referrer-Policy: strict-origin-when-cross-origin`
   - `Permissions-Policy: camera=(), microphone=(), geolocation=()`

---

## 4. Strict Exclusion Compliance

- Additional code changes: **None**
- Environment variable modifications: **None**
- DNS or domain configuration modifications: **None**
- Google OAuth configuration modifications: **None**
- External backend (`https://explicitbackend.com`) modifications: **None**
- Git commits, pushes, resets, or rebases: **None**
- Secrets exposed in logs or reports: **None**
