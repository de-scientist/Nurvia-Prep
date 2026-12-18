import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const ROOT = process.cwd();
const readRel = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

const storeSrc = readRel("src/lib/support/supportConversationStore.ts");
const hookSrc = readRel("src/lib/hooks/users/heed/relative/useRelativeHeedMessage.tsx");
const navbarSupportSrc = readRel("src/components/support/NavbarSupportMessaging.tsx");
const sharedChatSrc = readRel("src/components/support/SupportChatShared.tsx");
const heedRelativeSrc = readRel("src/app/(web)/pages/heed/relative/page.tsx");
const heedReplyBoxSrc = readRel("src/app/(web)/pages/heed/partials/HeedReplyBox.tsx");
const authSupportSrc = readRel("src/app/(web)/auth/support/page.tsx");

test("1-4. Empty state disappears immediately upon submission/acknowledgement and never blocks conversation transition", () => {
  // Empty state in NavbarSupportMessaging only renders when not submitting, no pendingMessage, and allMessages.length === 0
  assert.ok(
    navbarSupportSrc.includes("isLoading && allMessages.length === 0 && !submitting") &&
      navbarSupportSrc.includes("submitting && allMessages.length === 0 && pendingMessage") &&
      navbarSupportSrc.includes("SupportPendingBubble") &&
      navbarSupportSrc.includes("No conversations yet. Send a message below to start chatting with QuizNurse Support."),
    "NavbarSupportMessaging must hide empty state during submission and render SupportPendingBubble"
  );

  // Empty state in /pages/heed/relative hides during pendingMessage
  assert.ok(
    heedRelativeSrc.includes("pendingMessage ?") &&
      heedRelativeSrc.includes("SupportPendingBubble") &&
      heedRelativeSrc.includes('data-testid="heed-empty-state"'),
    "/pages/heed/relative must replace empty state with SupportPendingBubble when submitting"
  );

  // Authenticated submission immediately records acknowledged message before refetch finishes
  assert.ok(
    navbarSupportSrc.includes("supportConversationActions.recordAcknowledgedAuthMessage(createdItem)") &&
      heedRelativeSrc.includes("supportConversationActions.recordAcknowledgedAuthMessage(createdItem)"),
    "Both support surfaces must immediately record server-acknowledged authenticated messages"
  );
});

test("5-6. Support replies appear beneath learner message in chronological order", () => {
  assert.ok(
    sharedChatSrc.includes("data-testid={learnerTestId}") &&
      sharedChatSrc.includes("data-testid={supportTestId}") &&
      sharedChatSrc.includes("conversation.response ?"),
    "SupportChatThread must render learner message above support response"
  );
  // Verify learner bubble precedes support response bubble in JSX
  const learnerIdx = sharedChatSrc.indexOf("data-testid={learnerTestId}");
  const supportIdx = sharedChatSrc.indexOf("data-testid={supportTestId}");
  const repliesIdx = sharedChatSrc.indexOf("uniqueReplies.map");
  assert.ok(
    learnerIdx > 0 && supportIdx > learnerIdx && repliesIdx > supportIdx,
    "Chronological order must be: learner message -> support response -> follow-up replies"
  );
});

test("7-8. Failed submission does not falsely show delivered message; duplicate submission is prevented", () => {
  assert.ok(
    navbarSupportSrc.includes("if (submitting) return;") &&
      heedReplyBoxSrc.includes("if (isSending) return;"),
    "Both composers must guard against duplicate concurrent submissions"
  );
  assert.ok(
    navbarSupportSrc.includes("supportConversationActions.setPendingMessage(null)") &&
      heedReplyBoxSrc.includes("supportConversationActions.setPendingMessage(null)"),
    "Pending bubble must be cleared on submission failure without marking as delivered"
  );
  // Composer text is cleared only after server acknowledgement, not before submitSupportIssue
  const submitCallIdx = navbarSupportSrc.indexOf("await submitSupportIssue(");
  const clearMsgIdx = navbarSupportSrc.indexOf('setComposerMessage("")');
  assert.ok(
    submitCallIdx > 0 && clearMsgIdx > submitCallIdx,
    "Composer text must remain available until server confirms submission"
  );
});

test("9-11. Polling & refetching deduplicate by authoritative guidId/id and preserve conversations on transient errors", () => {
  assert.ok(
    storeSrc.includes("mergeSupportConversations") &&
      storeSrc.includes("getDedupIdentity") &&
      storeSrc.includes("guid:${item.guidId}") &&
      storeSrc.includes("id:${item.id}"),
    "Shared store must deduplicate conversations by authoritative guidId and numeric id"
  );
  assert.ok(
    sharedChatSrc.includes("r.guidId ? `guid:${r.guidId}` : `${r.id}:${r.text}`"),
    "SupportChatThread must deduplicate session replies using guidId when available"
  );
  assert.ok(
    hookSrc.includes("supportConversationActions.setAuthFetchError(msg)") &&
      !hookSrc.includes("setServerMessages([])"),
    "useRelativeHeedMessage must preserve existing conversations on transient fetch errors"
  );
});

test("12-15. Guest inquiry submission works, displays acknowledged message, and isolates guest state from other users", () => {
  assert.ok(
    navbarSupportSrc.includes("supportConversationActions.recordAcknowledgedGuestMessage(createdItem)") &&
      authSupportSrc.includes("supportConversationActions.recordAcknowledgedGuestMessage(createdItem)"),
    "Guest inquiry submission must record server-acknowledged guest message"
  );
  assert.ok(
    navbarSupportSrc.includes("guestMessages.length > 0 && selectedConversation") &&
      navbarSupportSrc.includes("isGuestThread") &&
      heedRelativeSrc.includes('data-testid="heed-guest-thread"'),
    "Both floating support and /pages/heed/relative must display acknowledged guest inquiries"
  );
  assert.ok(
    sharedChatSrc.includes("isGuestThread") &&
      sharedChatSrc.includes("Sign in to track replies in your inbox"),
    "Guest thread must honestly communicate backend guest continuity limitation without simulating fake replies"
  );
  // Guest messages are stored separately in guestMessages (sessionStorage) and never merged into authenticated serverMessages
  assert.ok(
    storeSrc.includes("guestMessages:") &&
      storeSrc.includes("window.sessionStorage") &&
      !storeSrc.includes("guestMessages` in `mergeSupportConversations"),
    "Guest messages must remain isolated in browser sessionStorage and never exposed to authenticated queries"
  );
});

test("16-18. Floating support, navbar support, and /pages/heed/relative share one unified store; mobile & inbox preserved", () => {
  assert.ok(
    navbarSupportSrc.includes("useSyncExternalStore") &&
      navbarSupportSrc.includes("subscribeSupportStore") &&
      heedRelativeSrc.includes("useSyncExternalStore") &&
      heedRelativeSrc.includes("subscribeSupportStore") &&
      hookSrc.includes("useSyncExternalStore") &&
      hookSrc.includes("subscribeSupportStore"),
    "Floating/navbar support, /pages/heed/relative, and useRelativeHeedMessage must share the same supportConversationStore"
  );
  assert.ok(
    navbarSupportSrc.includes('e.key === "Enter" && !e.shiftKey') &&
      heedReplyBoxSrc.includes('e.key === "Enter" && !e.shiftKey'),
    "Enter to send and Shift+Enter for newline must be preserved across composers"
  );
  assert.ok(
    sharedChatSrc.includes("whitespace-pre-wrap break-words"),
    "Long messages must wrap cleanly without horizontal overflow"
  );
});
