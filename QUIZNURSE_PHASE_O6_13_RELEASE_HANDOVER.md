# QuizNurse Phase O6.13 — Release Handover

**Release Date (UTC):** 2026-12-22  
**Target Branch:** `main` (Hostinger auto-deploy connected)  
**Remotes:** `origin` (`de-scientist/Nurvia-Prep`), `upstream` (`rhenisstate-stack/Nurvia-Prep`)  
**Release Classification:** **B. IMPLEMENTED AND SYNCHRONIZED — PRODUCTION VERIFICATION INCOMPLETE**

---

## 1. What Was Delivered in O6.13

1. **Mobile Sign-In Image Fix (`a85469f`):**
   - Added `unoptimized` to the mobile/tablet storytelling `<Image>` in `src/components/auth/auth-shell.tsx` so `/sign-in` on mobile (`390x844`) serves `/web/auth/login/loginFoto.jpg` directly instead of failing with HTTP 400 via `/_next/image`.
2. **Google One Tap Hardening (`d2688b2`):**
   - Hardened `src/app/(web)/auth/onetap/page.tsx` with `inFlightRef` duplicate-submission protection, `sanitizeInternalDestination` for `returnTo`/`redirectPath`/`next`, `/learner` default landing, `subscriptionCart.bindToAuthenticatedUser`, `emailVerified === false` routing to `/auth/validate`, and `window.location.assign(safeDestination)` so HttpOnly session cookies are immediately active on navigation.
   - Extended `OneTapLoginResponse` in `src/lib/services/auth/socialService.ts` with optional `user` and `message` fields.
3. **Regression Coverage (`48b3888`):**
   - Extended `tests/ui-polish-o6-12.test.mjs` to assert that **every** storytelling `<Image>` (desktop and mobile) in `AuthShell` passes `unoptimized`.
   - Added `tests/phase-o6-13-oauth-and-onetap.test.mjs` covering One Tap security/continuity contracts and Google OAuth route invariants.

---

## 2. Exact Owner Action Required for Google OAuth & One Tap

In **Google Cloud Console**:
1. Select the project owning OAuth client `412898203377-jh8iqfs4esnuc9f6q9nfn6v718trf5uf.apps.googleusercontent.com` (Project `412898203377`).
2. Navigate to **APIs & Services -> Credentials -> OAuth 2.0 Client IDs**.
3. Open `412898203377-jh8iqfs4esnuc9f6q9nfn6v718trf5uf.apps.googleusercontent.com`.
4. Under **Authorized redirect URIs**, add the exact URI:
   ```text
   https://sanstom.tech/api/castoline/auth/social/google/callback
   ```
5. Under **Authorized JavaScript origins**, ensure:
   ```text
   https://www.quiznurse.com
   ```
6. Save and wait 1–5 minutes for Google OAuth propagation.

---

## 3. Post-GCP Verification Checklist

1. Open `https://www.quiznurse.com/sign-in` -> click **Continue with Google** -> complete Google consent -> confirm redirect through `https://sanstom.tech/api/castoline/auth/social/google/callback` -> `https://www.quiznurse.com/auth/social/complete` -> `/learner`, and verify reload preserves session.
2. Open `https://www.quiznurse.com/auth/onetap` -> complete One Tap sign-in -> confirm redirect to `/learner` and reload persistence.
3. While authenticated, inspect `/learner` and `/learner/account` at `1440x900` and `390x844` (Light & Dark) to confirm `FloatingAiTutorButton` and `LearnerBottomNav` clearance.
