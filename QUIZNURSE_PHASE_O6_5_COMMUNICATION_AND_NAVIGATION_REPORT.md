# QUIZNURSE — PHASE O6.5: COMMUNICATION AND NAVIGATION REPORT

## 1. Initial Git State
- **Repository Root:** `c:\Users\gitau\Documents\Nurvia-Prep`
- **Branch:** `main`
- **Initial HEAD:** `807c00c939b1d09cc482a1d8624685011d44a4ae` (`docs(community): verify Phase O6.4 build, contracts, and allowance hardening`)
- **Working Tree:** Clean at start; `docs/audits/QuizNurse_Phase_05.md` preserved.

---

## 2. Workstream 1 — Message Support & Full Inbox Chat Experience

### Root Causes Identified
1. **Popover (`NavbarSupportMessaging.tsx`) vs. Full Inbox (`src/app/(web)/pages/heed/relative/page.tsx`) divergence:**
   - `NavbarSupportMessaging` placed the message composer at the **top** of the panel above the conversation thread instead of at the bottom.
   - `NavbarSupportMessaging` did not track confirmed `sessionReplies` in the active thread or auto-scroll to the latest message, so newly sent replies to an existing conversation were not immediately visible in the active bubble thread.
   - `NavbarSupportMessaging` lacked Enter-to-send (`Enter` sends, `Shift+Enter` newline), delivery/read checkmarks (`Check` / `CheckCheck`), date separator pills, and the support avatar.
   - `RelativeHeedMessagesPage` omitted `pollMs` polling and only scrolled when `activeSessionReplies.length > 0` (not when opening or switching conversations).
   - Both interfaces maintained separate bubble and status-badge implementations.

### Fixes & Shared Components
- **Created `src/components/support/SupportChatShared.tsx`:**
  - `SupportChatThread`: Shared WhatsApp-inspired chronological bubble thread with date separator pill, right-aligned outgoing `#0A6265` learner bubbles with `Check`/`CheckCheck` delivery/read indicators, left-aligned `#F1F6F4` / dark `teal-950/35` QuizNurse Support bubbles with `Headset` avatar, confirmed `sessionReplies`, and `threadBottomRef` auto-scroll on conversation open, switch, response update, or new reply.
  - `SupportStatusBadge`, `SupportComposerStatus` (with inline error + Retry), `SupportSendButton`, and shared sorting/filtering helpers (`getConversationKey`, `selectMostRecentConversation`, `filterAndSearchSupportConversations`).
- **Updated `src/components/support/NavbarSupportMessaging.tsx`:**
  - Docked `support-always-visible-composer` at the **bottom** below `SupportChatThread`.
  - Added Enter-to-send (`Shift+Enter` for newline), duplicate-submission guard (`if (submitting) return`), and confirmed `sessionReplies` appended only after `submitSupportIssue` succeeds on `/api/auth/support/message`.
- **Updated `src/app/(web)/pages/heed/relative/page.tsx`:**
  - Integrated `SupportChatThread`, `SupportStatusBadge`, and `pollMs: isAuthenticated ? 30_000 : 0` while preserving all existing test IDs (`heed-conversation-list`, `heed-chat-thread`, `heed-learner-message`, `heed-support-response`, `heed-empty-state`).

### Backend Contracts Reused
- `/api/auth/support/message` (`submitSupportIssue`, `useRelativeHeedMessage`, `useUpdateHeedMessageStatus`) — no new endpoints or mock storage added.

---

## 3. Workstream 2 — Forum Navigation & Navbar Hydration

### Root Causes Identified
1. In `src/app/(web)/includes/navbar/index.tsx`, `useCurrentSystemUser()` was called unconditionally even for unauthenticated visitors on `/forum` and other public pages, producing `401` console errors (`CurrentFetch failed`).
2. The mobile/tablet drawer in `Navbar` used `z-50`, and the toggle button lacked a dedicated test hook; `src/app/forum/page.tsx` used `min-h-screen` inside `LearnerShell`'s `<main>`.

### Fixes Implemented
- **`src/app/(web)/includes/navbar/index.tsx`:** Gated `useCurrentSystemUser({ enabled: authStatus === "authenticated" })`, raised the mobile navigation drawer to `z-[60] xl:hidden`, and added `data-testid="public-navbar-mobile-toggle"`.
- **`src/app/forum/page.tsx`:** Updated outer wrapper to `min-h-full` inside `<PublicShell learnerSidebar>` and added `LearnerDashboardCta` at the bottom of the forum feed.

---

## 4. Workstream 3 — QuizNurse AI Long-Response Truncation

### Root Causes Identified
1. **`src/app/api/ai-tutor/chat/route.ts`:**
   - Hard output token cap was `max_tokens: 900` (OpenAI) and `maxOutputTokens: 900` (Gemini), truncating long multi-paragraph/table responses.
   - `PROVIDER_TIMEOUT_MS` was `20_000` ms.
   - History validation rejected any previous message with `item.content.length > 4000`, causing follow-up prompts after long AI responses to fail with `400 VALIDATION_ERROR`.
   - `finishReason === 'MAX_TOKENS'` / `finish_reason === 'length'` was not inspected or surfaced.
2. **`src/lib/attempts/tutor-service.ts`:**
   - Contextual Tutor Mode capped `max_tokens` / `maxOutputTokens` at `800`.
3. **`src/components/ai-tutor/AiTutorContext.tsx`:**
   - `AI_TUTOR_CLIENT_TIMEOUT_MS` was `25_000` ms and did not propagate `truncated`.

### Fixes Implemented
- **`src/app/api/ai-tutor/chat/route.ts`:** Raised `MAX_OUTPUT_TOKENS` to `4096`, `PROVIDER_TIMEOUT_MS` to `50_000`, `MAX_HISTORY_ITEM_CHARS` to `16_000`, and added `truncated` detection from `finishReason === 'MAX_TOKENS'` (Gemini) and `finish_reason === 'length'` (OpenAI).
- **`src/lib/attempts/tutor-service.ts`:** Raised `max_tokens` and `maxOutputTokens` to `2500`.
- **`src/components/ai-tutor/AiTutorContext.tsx` & `AiTutorChatPanel.tsx`:** Raised `AI_TUTOR_CLIENT_TIMEOUT_MS` to `55_000`, stored `truncated?: boolean` on `AiTutorMessageItem`, and rendered a truthful `data-testid="ai-response-truncated-notice"` message if the model output limit is reached.
