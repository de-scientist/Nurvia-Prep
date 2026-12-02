# QUIZNURSE — PHASE G BACKEND HTTPS CONFIGURATION REPORT

**Date:** 2026-12-02  
**Product:** QuizNurse (`https://quiznurse.com` / `https://www.quiznurse.com`)  
**Repository:** `C:\Users\gitau\Documents\Nurvia-Prep`  
**External Infrastructure Mutations Performed:** **None** (read-only verification only).

---

## 1. Executive Summary

Phase F previously flagged the `.NET` backend as HTTP-only based on local `.env.local` (`http://108.61.9.189:8008`). Live production inspection in Phase G established that **a trusted HTTPS endpoint for the `.NET` backend ALREADY EXISTS and is active in production**:

- **Verified Production Backend Hostname:** `https://explicitbackend.com`
- **DNS Resolution:** `A 108.61.9.189` (the exact same server IP as `.env.local`'s `108.61.9.189:8008`)
- **Reverse Proxy:** Caddy (`Via: 1.1 Caddy`, `Alt-Svc: h3=":443"; ma=2592000`) fronting Kestrel (`Server: Kestrel`)
- **TLS Status:** Valid, trusted Let's Encrypt certificate (`CN=explicitbackend.com`, Issuer `CN=YE2, O=Let's Encrypt, C=US`, valid `2026-11-25` to `2027-02-23`)

---

## 2. Infrastructure Assessment Evidence

### 2.1 DNS Verification
```text
Name                Type IPAddress
----                ---- ---------
explicitbackend.com AAAA 64:ff9b::6c3d:9bd
explicitbackend.com    A 108.61.9.189
```
*(Note: `api.quiznurse.com` resolves to Vercel anycast IPs `216.198.79.65` and `64.29.17.65` and returns `404 DEPLOYMENT_NOT_FOUND`; it is not pointed at the `.NET` backend.)*

### 2.2 HTTPS & Reverse-Proxy Probe (`https://explicitbackend.com`)
```http
HTTP/1.1 405 Method Not Allowed
Allow: GET
Alt-Svc: h3=":443"; ma=2592000
Date: Wed, 02 Dec 2026 07:52:02 GMT
Server: Kestrel
Via: 1.1 Caddy
```
- **Interpretation:** Caddy terminates TLS on port 443 and reverse-proxies requests cleanly to Kestrel. The `405 Method Not Allowed` (`Allow: GET`) on a `HEAD` request to `/` confirms Kestrel is live and responding through Caddy.

### 2.3 TLS Certificate Verification
- **Subject:** `CN=explicitbackend.com`
- **Issuer:** `CN=YE2, O=Let's Encrypt, C=US`
- **Valid From:** `2026-11-25 10:51:57`
- **Valid Until:** `2027-02-23 10:51:56`
- **Hostname Match & Chain Trust:** Valid and trusted via system TLS store (`curl.exe` succeeded with no `-k` / insecure flag).

### 2.4 Direct IP Port Exposure Check (`http://108.61.9.189:8008` & `https://108.61.9.189`)
- `http://108.61.9.189:8008` returned `HTTP/1.1 405 Method Not Allowed` (`Server: Kestrel`, `Allow: GET`) directly over **unencrypted HTTP**.
- `https://108.61.9.189` failed TLS handshake (`SEC_E_INTERNAL_ERROR` — expected for SNI-based Caddy virtual host without IP SAN).
- **Security Finding:** Internal Kestrel port `8008` is publicly exposed on the internet. It should be restricted via firewall or bound to `127.0.0.1:8008` so all external traffic must traverse Caddy HTTPS on `https://explicitbackend.com`.

---

## 3. Frontend-to-Backend Connectivity & Production Enforcement

- **Live Production Connectivity:**
  - Live `https://www.quiznurse.com/learner/library` fetched `/api/strata/curriculum-index`, `/api/strata/schools`, `/api/strata/topics`, and `/api/strata/sections` — all returned **HTTP 200** from the `.NET` backend through the Next.js BFF.
  - Live `GET https://www.quiznurse.com/api/auth/social/google?context=login` successfully contacted the `.NET` backend and received a `302` redirect to Google OAuth with `redirect_uri=https://explicitbackend.com/api/castoline/auth/social/google/callback`.
- **Code-Level HTTPS Enforcement (Phase F — Local Working Tree):**
  - `src/lib/api-config.mjs` (`resolveBackendBaseUrl`) strictly requires `https:` when `NODE_ENV=production` and throws `BackendConfigurationError('INSECURE_PRODUCTION_ORIGIN')` otherwise.
  - Phase F removed all HTTP fallbacks in `social/google/route.ts`, `social/onetap/route.ts`, and `session/route.ts`.
  - Production build verified cleanly with `SKEW_LINE_DOTNET_BASE_URL=https://explicitbackend.com`.
- **Cookie & CORS Behavior:**
  - Because QuizNurse uses a **Next.js App Router BFF**, all browser-to-API calls go same-origin to `https://www.quiznurse.com/api/*`, and server-to-server calls go from Vercel to `https://explicitbackend.com`.
  - Session cookies (`nurvia_casto_line`, `nurvia_casto_badge`, `nurvia_casto_dashboard`) are set first-party by the Next.js BFF with `HttpOnly`, `SameSite=Lax`, and `Secure` in production.
  - **Outstanding on Live Production:** Live `https://www.quiznurse.com` currently sets `x-site-session` **without** the `Secure` attribute because Phase F (`src/middleware.ts`) has not yet been deployed.

---

## 4. Outstanding Backend HTTPS Actions (Authorization Required)

| Item | Resource Affected | Why Necessary | Authorization Required |
|---|---|---|---|
| Restrict public access to `108.61.9.189:8008` | Backend server firewall / Kestrel binding (`108.61.9.189`) | Prevent unencrypted direct access bypassing Caddy TLS | **Yes** — server admin / firewall change |
| Verify Vercel `SKEW_LINE_DOTNET_BASE_URL` | Vercel Production Environment Variables | Confirm production is explicitly set to `https://explicitbackend.com` (and never `http://108.61.9.189:8008`) | **Yes** — Vercel dashboard access |
| Deploy Phase F to Vercel | Vercel Production Deployment | Activate fail-closed HTTPS enforcement across all BFF routes, `/api/health`, and `Secure` on `x-site-session` | **Yes** — production deployment gate |
