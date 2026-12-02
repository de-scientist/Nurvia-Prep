# QUIZNURSE — PHASE G CANONICAL DOMAIN ALIGNMENT REPORT

**Date:** 2026-12-02  
**Product:** QuizNurse  
**Repository:** `C:\Users\gitau\Documents\Nurvia-Prep`  
**External Infrastructure Mutations Performed:** **None** (read-only inspection; no DNS or Vercel domain changes made).

---

## 1. Live DNS & Redirect Behavior (Observed 2026-12-02)

### 1.1 DNS Records
| Hostname | Record Types & Values | Target Platform |
|---|---|---|
| `quiznurse.com` | `A 216.198.79.65`, `216.198.79.1`; `AAAA 64:ff9b::d8c6:4f41`, `64:ff9b::401d:1101` | Vercel |
| `www.quiznurse.com` | `A 216.198.79.65`, `64.29.17.65`; `AAAA 64:ff9b::401d:1101`, `64:ff9b::d8c6:4f01` | Vercel |
| `api.quiznurse.com` | `A 216.198.79.65`, `64.29.17.65` (returns Vercel `404 DEPLOYMENT_NOT_FOUND`) | Vercel (unmapped) |
| `explicitbackend.com` | `A 108.61.9.189`; `AAAA 64:ff9b::6c3d:9bd` | `.NET` Backend (Caddy + Kestrel) |

### 1.2 Live HTTP/HTTPS Redirect Chain
1. `http://quiznurse.com` -> **`308 Permanent Redirect`** -> `https://quiznurse.com/` (`Server: Vercel`)
2. `https://quiznurse.com/` -> **`308 Permanent Redirect`** -> `https://www.quiznurse.com/` (`Server: Vercel`, `Strict-Transport-Security: max-age=63072000`)
3. `https://www.quiznurse.com/` -> **`200 OK`** (`Server: Vercel`, `Strict-Transport-Security: max-age=63072000`)

### 1.3 Live TLS Certificates
- Both `quiznurse.com` and `www.quiznurse.com` present a valid wildcard Let's Encrypt certificate:
  - **Subject:** `CN=*.quiznurse.com`
  - **Issuer:** `CN=YR2, O=Let's Encrypt, C=US`
  - **Validity:** `2026-11-27 01:26:09` to `2027-02-25 01:26:08`

---

## 2. Current Canonical Domain Discrepancies

Inspection across live Vercel routing, live OAuth initiation, and repository defaults identified an **active canonical-domain split**:

| Layer / Setting | Currently Observed Value | Aligned? |
|---|---|---|
| **Vercel Primary Domain (Live)** | `https://www.quiznurse.com` (apex `quiznurse.com` returns `308` -> `www.quiznurse.com`) | Active live canonical |
| **Live Production `FrontendDomain` (OAuth `state`)** | `https://www.quiznurse.com` | Matches Vercel primary |
| **Repository Default `CANONICAL_PRODUCTION_ORIGIN`** (`src/lib/api-config.mjs`) | `https://quiznurse.com` | **Mismatch** if `SKEW_LINE_APP_DOMAIN` is unset |
| **Repository Fallback in `next.config.ts` (L34)** | `https://quiznurse.com` | **Mismatch** if `SKEW_LINE_APP_DOMAIN` is unset |
| **Live HTML Metadata (`og:url`, `og:image`)** | `https://quiznurse.com` | **Mismatch** with live `www.quiznurse.com` |
| **Local `.env.local` `SKEW_LINE_APP_DOMAIN`** | `http://localhost:3000` | Local dev only |
| **Google OAuth Redirect URI** | `https://explicitbackend.com/api/castoline/auth/social/google/callback` | Backend-hosted (HTTPS) |

---

## 3. Canonical-Domain Alignment Recommendation (Authorization Required)

Two valid alignment options exist; **Option A** is lower-risk because it matches current live Vercel routing and live OAuth `FrontendDomain`:

### Option A (Recommended — Zero DNS/Vercel Redirect Churn): Standardize on `https://www.quiznurse.com`
1. Keep Vercel primary domain as `www.quiznurse.com` (with `quiznurse.com` -> `308` -> `https://www.quiznurse.com/`).
2. Confirm Vercel Production env var `SKEW_LINE_APP_DOMAIN=https://www.quiznurse.com`.
3. Update `CANONICAL_PRODUCTION_ORIGIN` in `src/lib/api-config.mjs` (and metadata `og:url`) to `https://www.quiznurse.com` **only after authorization** (updating unit tests that assert `https://quiznurse.com` accordingly).
4. Ensure Google Cloud Console Authorized JavaScript origins include `https://www.quiznurse.com` and `.NET` backend CORS/callback allowlist trusts `https://www.quiznurse.com`.

### Option B: Switch Vercel Primary Domain to Apex `https://quiznurse.com`
1. In Vercel Project Settings -> Domains, promote `quiznurse.com` to primary and redirect `www.quiznurse.com` -> `308` -> `https://quiznurse.com/`.
2. Set Vercel Production env var `SKEW_LINE_APP_DOMAIN=https://quiznurse.com`.
3. Update `.NET` backend allowed `FrontendDomain`/CORS and Google Cloud Console Authorized JavaScript origins to `https://quiznurse.com`.
4. Verify no redirect loops occur on `/auth/social/complete` or `/api/auth/social/google`.

---

## 4. Domain Acceptance Test Results (Live Read-Only)

| Check | Result | Evidence |
|---|---|---|
| Canonical domain resolves (`www.quiznurse.com`) | **PASS** | Resolves to Vercel anycast IPs, `HTTP 200 OK` |
| HTTPS & TLS certificate valid | **PASS** | Valid Let's Encrypt wildcard cert (`CN=*.quiznurse.com`) |
| Secondary domain (`quiznurse.com`) redirects cleanly | **PASS** | `308` -> `https://www.quiznurse.com/`, no redirect loop |
| Protected route redirect stays on canonical domain | **PASS** | `https://www.quiznurse.com/exam-session?examId=101&mode=Tutor` -> `https://www.quiznurse.com/sign-in?returnTo=...` |
| Learner routes functional on canonical domain | **PASS** | Homepage, `/learner/library`, and `/sign-in` verified in live browser |
| Full cross-infrastructure alignment | **PENDING DECISION** | Repo default (`https://quiznurse.com`) vs live Vercel (`https://www.quiznurse.com`) awaiting explicit user alignment decision |
