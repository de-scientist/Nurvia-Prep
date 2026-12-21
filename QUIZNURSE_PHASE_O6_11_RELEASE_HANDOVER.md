# QUIZNURSE — PHASE O6.11 RELEASE HANDOVER

**Date:** 2026-12-21
**Branch:** `main` (synchronized on `origin` and `upstream`)
**Starting Commit:** `9373aebf71a7ad82ce615c369ac35a3dfc4d58b8`
**Code & Test Release Head (prior to O6.11 docs commit):** `d436274`
**Final Status:** **B. IMPLEMENTED AND SYNCHRONIZED — PRODUCTION VERIFICATION INCOMPLETE**

---

## 1. What Was Released to `main`

- **Social Auth Server/Client Boundary Fix (`20a2744`, `159e678`):** Isolated `sanitizeInternalDestination` and related helpers into server- and client-safe `src/lib/subscriptions/destination-sanitizer.ts`, added a 15s timeout to Google OAuth initiation, and verified all 6 OAuth providers (Google, Apple, GitHub, Facebook, LinkedIn, Microsoft) in `tests/social-auth-remediation-o6-9-5.test.mjs`.
- **SEO, Metadata, Sitemap & Indexing Controls (`33fdd44`, `8bb35b7`, `e6fbc4c`, `b22431b`):** Consolidated root/web metadata and JSON-LD, aligned `sitemap.ts` and `public/llms.txt` to `/nursing-exams`, added route-level metadata for `/community` and `/forum`, added `noIndex: true` layouts for auth/recovery/access-denied/debug routes, and remediated `tests/quiznurse-homepage-seo-navigation-enhancement.test.mjs` Test 5.
- **Auth Integration Verification:** Confirmed `tests/auth-handlers-integration.test.mjs` passes **15/15** cleanly.

## 2. Required Owner Actions

1. **Confirm Hostinger Build Rollout:** Once Hostinger finishes building `main`, verify:
   - `GET https://www.quiznurse.com/api/auth/social/google` returns `302` (instead of `500`).
   - `GET https://www.quiznurse.com/llms.txt` links to `/nursing-exams` (not `/exams`).
2. **Set `SKEW_LINE_GOOGLE_CLIENT_ID` in Hostinger:**
   - Set `SKEW_LINE_GOOGLE_CLIENT_ID` to the Google OAuth 2.0 Web Application Client ID (`*.apps.googleusercontent.com`) matching `https://sanstom.tech`.
   - **Rebuild and redeploy** in Hostinger (required because `next.config.ts` inlines `SKEW_LINE_GOOGLE_CLIENT_ID` at build time).
   - Verify `GET https://www.quiznurse.com/api/health` reports `auth.googleClientConfigured: true`.

## 3. Rollback Reference

- **Last Pre-O6.11 Commit:** `9373aebf71a7ad82ce615c369ac35a3dfc4d58b8`
