import assert from "node:assert/strict";
import test from "node:test";
import {
  extractCreatedSupportMessage,
  getSupportStoreSnapshot,
  mergeSupportConversations,
  resetSupportStoreForTests,
  supportConversationActions,
} from "../src/lib/support/supportConversationStore.ts";

test("Behavioral: authenticated empty -> pending -> acknowledged -> polled deduplication -> support reply", () => {
  resetSupportStoreForTests();

  let snap = getSupportStoreSnapshot();
  assert.equal(snap.serverMessages.length, 0);
  assert.equal(snap.acknowledgedAuthMessages.length, 0);

  // State B: pending
  supportConversationActions.setPendingMessage({
    tempId: "pending-1",
    parentGuidId: null,
    text: "I cannot access my RN practice exam.",
    category: "Exam or Technical Issue",
    createdAt: "2026-12-18T10:00:00.000Z",
  });
  snap = getSupportStoreSnapshot();
  assert.equal(snap.pendingMessage?.text, "I cannot access my RN practice exam.");

  // State C: server acknowledges submission
  const created = extractCreatedSupportMessage(
    {
      success: true,
      data: {
        id: 401,
        guidId: "msg-guid-401",
        message: "I cannot access my RN practice exam.",
        category: "Exam or Technical Issue",
        status: "Open",
        createdAt: "2026-12-18T10:00:01.000Z",
      },
    },
    {
      email: "learner@quiznurse.com",
      category: "Exam or Technical Issue",
      message: "I cannot access my RN practice exam.",
      userGuidId: "user-1",
    },
    false
  );
  supportConversationActions.recordAcknowledgedAuthMessage(created);

  snap = getSupportStoreSnapshot();
  assert.equal(snap.pendingMessage, null);
  assert.equal(snap.selectedConversationId, "msg-guid-401");
  let merged = mergeSupportConversations(snap.serverMessages, snap.acknowledgedAuthMessages);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].guidId, "msg-guid-401");

  // Polling returns the same message -> deduplicated, still length 1
  supportConversationActions.setServerMessages([created]);
  snap = getSupportStoreSnapshot();
  assert.equal(snap.acknowledgedAuthMessages.length, 0);
  merged = mergeSupportConversations(snap.serverMessages, snap.acknowledgedAuthMessages);
  assert.equal(merged.length, 1);

  // State D: support team replies -> response appears on the same conversation
  supportConversationActions.setServerMessages([
    {
      ...created,
      status: "Responded",
      response: "We have refreshed your RN exam entitlement. Please reload.",
      respondedAt: "2026-12-18T10:05:00.000Z",
    },
  ]);
  snap = getSupportStoreSnapshot();
  merged = mergeSupportConversations(snap.serverMessages, snap.acknowledgedAuthMessages);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].response, "We have refreshed your RN exam entitlement. Please reload.");

  // Transient fetch error must NOT wipe conversations
  supportConversationActions.setAuthFetchError("Temporary network error");
  snap = getSupportStoreSnapshot();
  assert.equal(snap.serverMessages.length, 1);
});

test("Behavioral: placeholder reconciliation, identical-text messages, and guest isolation", () => {
  resetSupportStoreForTests();

  const ackPlaceholder = extractCreatedSupportMessage(
    { success: true, message: "OK" },
    {
      email: "learner@quiznurse.com",
      category: "Billing",
      message: "Need receipt for subscription",
      userGuidId: "user-1",
    },
    false
  );
  assert.ok(ackPlaceholder.guidId.startsWith("pending-sync-"));
  supportConversationActions.recordAcknowledgedAuthMessage(ackPlaceholder);

  // Server later returns the authoritative record
  const serverRecord = {
    ...ackPlaceholder,
    id: 505,
    guidId: "auth-guid-505",
  };
  supportConversationActions.setServerMessages([serverRecord]);
  const snap = getSupportStoreSnapshot();
  const merged = mergeSupportConversations(snap.serverMessages, snap.acknowledgedAuthMessages);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].guidId, "auth-guid-505");

  // Two distinct follow-up replies with identical text are preserved when ids differ, but identical guidId deduplicates
  supportConversationActions.addSessionReply({
    id: 1,
    guidId: "reply-1",
    parentGuidId: "auth-guid-505",
    text: "Thank you",
    sentAt: "2026-12-18T10:06:00.000Z",
  });
  supportConversationActions.addSessionReply({
    id: 2,
    guidId: "reply-2",
    parentGuidId: "auth-guid-505",
    text: "Thank you",
    sentAt: "2026-12-18T10:07:00.000Z",
  });
  supportConversationActions.addSessionReply({
    id: 2,
    guidId: "reply-2",
    parentGuidId: "auth-guid-505",
    text: "Thank you",
    sentAt: "2026-12-18T10:07:00.000Z",
  });
  assert.equal(getSupportStoreSnapshot().sessionReplies.length, 2);

  // Guest inquiry is isolated in guestMessages
  const guestCreated = extractCreatedSupportMessage(
    { success: true, message: "OK" },
    {
      email: "guest@example.com",
      category: "Account Recovery Problem",
      message: "Guest cannot sign in",
    },
    true
  );
  supportConversationActions.recordAcknowledgedGuestMessage(guestCreated);
  const afterGuest = getSupportStoreSnapshot();
  assert.equal(afterGuest.guestMessages.length, 1);
  assert.equal(afterGuest.serverMessages.length, 1);
  assert.equal(afterGuest.serverMessages[0].guidId, "auth-guid-505");
});
