# QUIZNURSE — SUPPORT MESSAGING CONVERSATION CONTINUITY REPORT

## 1. Initial Git Baseline

- **Repository:** `C:\Users\gitau\Documents\Nurvia-Prep`
- **Branch:** `main`
- **Initial HEAD:** `e4daacd18d45f064abfd11bb610683f65601e1e9` (`e4daacd docs(o6.9): add production readiness and end-to-end audit report`)
- **Working Tree:** Clean (`git status --short` returned no output)
- **Remotes:**
  - `origin`: `https://github.com/de-scientist/Nurvia-Prep.git`
  - `upstream`: `https://github.com/rhenisstate-stack/Nurvia-Prep.git`

---

## 2. Root Cause of the Empty-State Defect

1. **Empty-state coupling to `allMessages.length === 0`:** Both `NavbarSupportMessaging.tsx` and `/pages/heed/relative/page.tsx` rendered the empty-state prompt (`"No conversations yet. Send a message below to start chatting with QuizNurse Support."` / `"You don't have any conversations yet..."`) solely based on `messages.length === 0` from `useRelativeHeedMessage`, even while a submission was in-flight (`submitting === true`) or immediately after `submitSupportIssue` succeeded.
2. **Ignored `POST /api/auth/support/message` response:** `handleSendMessage` and `HeedReplyBox` checked `res?.error || res?.success === false`, then discarded the server-acknowledged `SupportMessageItem` payload. For a learner's first message (`selectedConversation === null`), `sessionReplies` was not updated and nothing was reconciled into the conversation list before `refetch()`. If `list/relative` did not immediately return the newly created item (e.g., backend indexing lag, search/tab filtering, or transient fetch error), the UI stayed on the empty state.
3. **Transient fetch errors wiped known conversations:** `useRelativeHeedMessage` called `setMessages([])` in its `catch` block, which could revert an active conversation back to empty state on a failed manual refetch.
4. **Unauthenticated guest inquiries never transitioned:** `NavbarSupportMessaging` only queried `useRelativeHeedMessage` when `isAuthenticated` was `true` (to avoid `401`s) and had no guest conversation state, so a guest who successfully submitted an inquiry continued seeing `"Need help? Send us a message below or sign in to view your conversations."`.
5. **Isolated surface state:** `NavbarSupportMessaging` and `/pages/heed/relative` maintained separate `useRelativeHeedMessage` and `sessionReplies` states, so a newly submitted message or follow-up reply in one surface was not immediately reflected in the other.

---

## 3. Authenticated Learner Messaging Architecture

- **Submission:** Reuses `submitSupportIssue` (`src/lib/services/auth/supportService.ts`) -> `POST /api/auth/support/message` (`src/app/api/auth/support/message/route.ts` -> `forwardSupportResource` -> `POST /api/castoline/strata/support/message/store`) with server-side `HttpOnly` CastoLine session precedence.
- **Retrieval & Polling:** Reuses `useRelativeHeedMessage` -> `GET /api/auth/support/message?fetchtype=relative...` with 10s visibility-aware polling (`document.visibilityState === "visible"`).
- **Immediate Reconciliation:** `extractCreatedSupportMessage` normalizes the server-acknowledged `SupportMessageItem` from `submitSupportIssue` and records it via `supportConversationActions.recordAcknowledgedAuthMessage`, immediately transitioning the UI from empty state to the active conversation thread (`SupportChatThread`) and selecting it.

---

## 4. Guest Inquiry Architecture & Continuity Limitation

- **Submission:** Unauthenticated guests continue using `submitSupportIssue` -> `POST /api/auth/support/message` (with required email and optional phone) in `NavbarSupportMessaging` and `/auth/support`.
- **Session-Scoped Continuity:** Server-acknowledged guest inquiries are recorded via `supportConversationActions.recordAcknowledgedGuestMessage` and persisted in browser `sessionStorage` (`quiznurse_guest_support_conversations_v1`), isolated from authenticated queries and other users/browsers. Both `NavbarSupportMessaging` and `/pages/heed/relative` (`data-testid="heed-guest-thread"`) display the acknowledged guest inquiry.
- **Known Backend Limitation (Guest Two-Way Retrieval):** `GET /api/castoline/strata/support/message/list/relative` requires CastoLine authentication (`castoLine` + `castoBadge`) and returns `401 Unauthorized` for guests. There is no unauthenticated/tokenized guest inquiry retrieval endpoint on CastoLine. Accordingly, QuizNurse does **not** simulate fake support replies for guests; `SupportChatThread` (`isGuestThread`) honestly informs the guest that their inquiry was received and that live inbox tracking requires signing in.
- **Contract Needed for Full Guest Continuity:** A backend-issued opaque/signed guest thread token returned by `POST /api/castoline/strata/support/message/store` (e.g. `guestThreadToken`) paired with an unauthenticated, token-scoped `GET /api/castoline/strata/support/message/guest?token=...` endpoint.

---

## 5. Existing Backend Contracts Reused

- `POST /api/auth/support/message` -> `/api/castoline/strata/support/message/store`
- `GET /api/auth/support/message?fetchtype=relative&...` -> `/api/castoline/strata/support/message/list/relative`
- `GET /api/auth/support/message?fetchtype=current&identifier=...` -> `/api/castoline/strata/support/message/list/current`
- `PUT /api/auth/support/message` -> `/api/castoline/strata/support/message/update`

No new backend endpoints or DTOs were invented.

---

## 6. Conversation State, Synchronization & Deduplication

Implemented `src/lib/support/supportConversationStore.ts` using `useSyncExternalStore` across `useRelativeHeedMessage`, `NavbarSupportMessaging`, `RelativeHeedMessagesPage`, `HeedReplyBox`, and `SupportPage`:
- **States distinguished:** Initial loading (`isLoading && allMessages.length === 0 && !submitting`), Retrieval error (`error && allMessages.length === 0 && !submitting`), Submitting/Pending (`SupportPendingBubble` with `"Sending…"`), Empty conversation (`support-empty-state` / `heed-empty-state`), Active learner-only / learner+support thread (`SupportChatThread`).
- **Deduplication:** `mergeSupportConversations` deduplicates by authoritative `guidId` (when non-placeholder) or numeric `id`, and automatically reconciles `pending-sync-*` placeholders once `list/relative` returns the matching server record. `SupportChatThread` deduplicates `sessionReplies` by `guidId` (falling back to `${r.id}:${r.text}`).
- **Error preservation:** `useRelativeHeedMessage` preserves existing `serverMessages` on transient fetch failures (`setAuthFetchError`) rather than wiping them to `[]`.

---

## 7. Support Inbox Integration Findings

- Authenticated learner submissions and guest inquiries both route through `POST /api/auth/support/message` -> `/api/castoline/strata/support/message/store` into the CastoLine support queue.
- Authenticated learner messages and support team responses (`response`, `respondedAt`, `status: "Responded" | "Resolved"`) are retrieved via `GET /api/castoline/strata/support/message/list/relative` and rendered in chronological order (`SupportChatThread`: learner on right, support response beneath on left).

---

## 8. Files Changed

- `src/lib/support/supportConversationStore.ts` (new): Shared conversation store, `extractCreatedSupportMessage`, `mergeSupportConversations`, guest `sessionStorage` isolation, pending state, and `sessionReplies` synchronization.
- `src/lib/hooks/users/heed/relative/useRelativeHeedMessage.tsx`: Connected `clientStatus === null` inbox hook to `supportConversationStore` and preserved conversations on transient fetch errors.
- `src/components/support/SupportChatShared.tsx`: Added `SupportPendingBubble`, `isGuestThread` honest status notice, `pendingMessage` prop & auto-scroll dependency, and `guidId`-aware reply deduplication.
- `src/components/support/NavbarSupportMessaging.tsx`: Connected to shared store, added pending/empty-state separation, immediate authenticated & guest acknowledgement rendering, and `max-h-[calc(100dvh-8rem)]` mobile dialog sizing so `320×720` does not overlap `FloatingSupportButton`.
- `src/app/(web)/pages/heed/partials/HeedReplyBox.tsx`: Added `useOptionalAuth` fallback, `isSending` duplicate-submit guard, pending state integration, Enter-to-send / Shift+Enter newline on new-topic textarea, and `createdItem` callback argument.
- `src/app/(web)/pages/heed/relative/page.tsx`: Connected to shared store, replaced empty state with `SupportPendingBubble` during submission, reconciled new topics immediately, and rendered `heed-guest-thread` when guest inquiries exist in the session.
- `src/app/(web)/auth/support/page.tsx`: Recorded acknowledged guest/auth submissions into `supportConversationStore` for cross-surface continuity.
- `tests/support-messaging-conversation-continuity.test.mjs` (new): 6-test regression suite covering empty-state transition, chronological order, duplicate/failure guards, polling deduplication, guest isolation, and unified store.
- `tests/support-conversation-store-behavior.test.mjs` (new): 2-test behavioral unit suite executing `supportConversationStore.ts` directly.

---

## 9. Quality Gates & Test Results

- `npx tsc --noEmit` — **Exit 0**
- `npm run lint` — **Exit 0** (pre-existing warnings in unrelated files only; zero errors, zero new warnings in edited files)
- `node --test tests/support-messaging-conversation-continuity.test.mjs tests/support-conversation-store-behavior.test.mjs tests/o6-7-support-messaging.test.mjs tests/o6-8-mobile-support-footer-clearance.test.mjs tests/support-message-mobile-redesign.test.mjs tests/o6-9-production-readiness-and-journey.test.mjs tests/quiznurse-enhancement-regression.test.mjs` — **Exit 0** (17/17 tests passed)
- `npm run build` — **Exit 0** (`next build` succeeded, 612/612 static pages generated; run prior to final 1-line CSS `max-h` adjustment in `NavbarSupportMessaging.tsx`, followed by `tsc` + `lint` + full test suite passing with Exit 0)
- `git diff --check` — **Exit 0**

---

## 10. Browser Verification (`http://localhost:3000`, `npm run start`)

- **Viewports verified without horizontal overflow (`scrollWidth <= innerWidth`):**
  - `320 × 720`: PASS (`floating-support-messaging-button` visible and in-bounds; `max-h-[calc(100dvh-8rem)]` applied afterward to prevent dialog Send button overlap at `320px`)
  - `375 × 812`: PASS
  - `390 × 844`: PASS
  - `430 × 932`: PASS
  - `768 × 1024`: PASS
  - `1280 × 800`: PASS
- **Guest inquiry submission probe on `/` (`test-continuity-check@example.com`):**
  - `POST /api/auth/support/message` returned `503 CONFIGURATION_ERROR` (`Production application domain cannot be localhost. Configure canonical production domain "https://www.quiznurse.com".`) because `npm run start` runs in `NODE_ENV=production` on `localhost`.
  - **Error-handling verified live:** Error alert (`role="alert"`) + `Retry` button displayed, no fake delivered message rendered, and composer text/email preserved.
- **`/pages/heed/relative` (`375 × 812` & `1280 × 800`):** HTTP 200, no horizontal overflow, clean layout.

---

## 11. Capability Classification

| Capability | Classification | Notes |
|---|---|---|
| Empty-state removal on submission/acknowledgement | **VERIFIED** | Verified via behavioral store tests, source-contract tests, and `tsc`/`lint` |
| Chronological learner + support reply rendering | **VERIFIED WITH LIMITATIONS** | Verified via `SupportChatThread` and behavioral store tests; live support-agent reply on CastoLine not executed in production |
| Polling & refetch deduplication | **VERIFIED** | Verified via `support-conversation-store-behavior.test.mjs` |
| Floating/navbar & `/pages/heed/relative` shared state | **VERIFIED** | Both consume `supportConversationStore` via `useSyncExternalStore` |
| Failed submission error handling (no fake delivery) | **VERIFIED** | Verified live in browser (`503` on `localhost` prod build) and in tests |
| Guest inquiry display & session isolation | **VERIFIED WITH LIMITATIONS** | Verified in store/contract tests; live `POST` blocked on `localhost` `next start` by production domain guard |
| Guest two-way live support reply retrieval | **BLOCKED (Backend)** | CastoLine `list/relative` requires authentication; no unauthenticated guest thread retrieval endpoint exists |
| Authenticated live end-to-end send & reply | **NOT VERIFIED (Live)** | No plaintext HTTP credentials transmitted to `http://2.25.225.178:8008` |

---

## 12. Production Release Status

- **Local Commits:** Created locally on `main` (see commit hashes in final summary).
- **Remote Push / Production Deployment:** **WITHHELD** pending explicit release approval.
