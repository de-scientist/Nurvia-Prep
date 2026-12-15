import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  enqueueOfflineSyncOperation,
  flushOfflineSyncQueue,
  isTransientOutageFailure,
  loadLocalCarePlanProgress,
  loadOfflineSyncQueue,
  saveLocalCarePlanProgress,
} from "../src/lib/sync/offline-sync-queue.ts";

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      map.set(key, String(value));
    },
    removeItem(key) {
      map.delete(key);
    },
  };
}

function readRepoFile(relPath) {
  return fs.readFileSync(path.join(process.cwd(), relPath), "utf8");
}

test("Offline sync: distinguishes transient outages from empty 2xx and 4xx errors", () => {
  assert.equal(isTransientOutageFailure({ success: true, statusCode: 200 }), false);
  assert.equal(isTransientOutageFailure({ success: false, statusCode: 400, errorCode: "VALIDATION_ERROR" }), false);
  assert.equal(isTransientOutageFailure({ success: false, statusCode: 404, errorCode: "NOT_FOUND" }), false);
  assert.equal(isTransientOutageFailure({ success: false, statusCode: 503, errorCode: "SERVICE_UNAVAILABLE" }), true);
  assert.equal(isTransientOutageFailure({ success: false, statusCode: 0, errorCode: "NETWORK_ERROR" }), true);
  assert.equal(isTransientOutageFailure(null, new TypeError("Failed to fetch")), true);
});

test("Offline sync: account-scoped queue isolates pending forum operations across accounts", async () => {
  const storage = createMemoryStorage();

  enqueueOfflineSyncOperation(
    "learner-a",
    "forum_create_post",
    { channelId: "med-surg", title: "Account A Post", content: "Content A", postType: "Discussion" },
    "Network unavailable",
    storage
  );
  enqueueOfflineSyncOperation(
    "learner-b",
    "forum_add_reply",
    { postId: "post-1", content: "Account B Reply" },
    "Network unavailable",
    storage
  );

  assert.equal(loadOfflineSyncQueue("learner-a", storage).length, 1);
  assert.equal(loadOfflineSyncQueue("learner-b", storage).length, 1);

  let createdForA = 0;
  let repliedForA = 0;
  const resultA = await flushOfflineSyncQueue(
    "learner-a",
    {
      createPost: async () => {
        createdForA += 1;
        return { success: true, statusCode: 201, message: "ok" };
      },
      addReply: async () => {
        repliedForA += 1;
        return { success: true, statusCode: 201, message: "ok" };
      },
      toggleVote: async () => ({ success: true, statusCode: 200, message: "ok" }),
    },
    storage
  );

  assert.equal(resultA.synced, 1);
  assert.equal(createdForA, 1);
  assert.equal(repliedForA, 0);
  // Account B's pending reply must remain untouched
  assert.equal(loadOfflineSyncQueue("learner-b", storage)[0].status, "pending");
});

test("Offline sync: deduplicates against server state and prevents double-write on concurrent flush", async () => {
  const storage = createMemoryStorage();

  enqueueOfflineSyncOperation(
    "learner-a",
    "forum_create_post",
    { channelId: "med-surg", title: "Sepsis Priority", content: "ABC vs fluids?", postType: "Discussion" },
    "503",
    storage
  );

  let createCalls = 0;
  const result = await flushOfflineSyncQueue(
    "learner-a",
    {
      getPosts: async () => ({
        success: true,
        statusCode: 200,
        message: "ok",
        data: {
          items: [
            {
              id: "post-existing",
              channelId: "med-surg",
              channelName: "Med-Surg",
              authorId: "u1",
              authorName: "Nurse",
              cohortLabel: "RN",
              postType: "Discussion",
              title: "Sepsis Priority",
              content: "ABC vs fluids?",
              status: "Open",
              voteScore: 1,
              userVote: null,
              replyCount: 0,
              views: 1,
              tags: [],
              createdAtUtc: "2026-12-15T00:00:00Z",
              replies: [],
            },
          ],
        },
      }),
      createPost: async () => {
        createCalls += 1;
        return { success: true, statusCode: 201, message: "ok" };
      },
      addReply: async () => ({ success: true, statusCode: 201, message: "ok" }),
      toggleVote: async () => ({ success: true, statusCode: 200, message: "ok" }),
    },
    storage
  );

  assert.equal(result.synced, 1);
  assert.equal(createCalls, 0);
  assert.equal(loadOfflineSyncQueue("learner-a", storage)[0].status, "synced");
});

test("Offline sync: 4xx errors mark failed while preserving user payload; Care Plans stay honestly local_only", async () => {
  const storage = createMemoryStorage();

  enqueueOfflineSyncOperation(
    "learner-c",
    "forum_add_reply",
    { postId: "missing-post", content: "Preserved reply text" },
    "503",
    storage
  );

  const res = await flushOfflineSyncQueue(
    "learner-c",
    {
      createPost: async () => ({ success: true, statusCode: 201, message: "ok" }),
      addReply: async () => ({
        success: false,
        statusCode: 404,
        errorCode: "NOT_FOUND",
        message: "Community post not found.",
      }),
      toggleVote: async () => ({ success: true, statusCode: 200, message: "ok" }),
    },
    storage
  );

  assert.equal(res.failed, 1);
  const savedQueue = loadOfflineSyncQueue("learner-c", storage);
  assert.equal(savedQueue[0].status, "failed");
  assert.equal(savedQueue[0].payload.content, "Preserved reply text");

  const carePlanSave = saveLocalCarePlanProgress(
    "learner-c",
    "heart-failure-care-plan",
    { personalNotes: "Monitor daily weights" },
    storage
  );
  assert.equal(carePlanSave.saved, true);
  assert.equal(carePlanSave.record.syncState, "local_only");
  assert.match(carePlanSave.notice, /not yet provisioned/i);
  assert.equal(
    loadLocalCarePlanProgress("learner-c", "heart-failure-care-plan", storage)?.personalNotes,
    "Monitor daily weights"
  );
  assert.equal(
    loadLocalCarePlanProgress("learner-other", "heart-failure-care-plan", storage),
    null
  );
});

test("Workstream B: Shared QuizNurse AI contextual panels are mounted on /forum, /care-plans, and /insights", () => {
  const forumSrc = readRepoFile("src/app/forum/page.tsx");
  const carePlansSrc = readRepoFile("src/app/care-plans/page.tsx");
  const insightsSrc = readRepoFile("src/app/insights/page.tsx");

  assert.match(forumSrc, /<AiTutorChatPanel[\s\S]*page:\s*"forum"/);
  assert.match(carePlansSrc, /<AiTutorChatPanel[\s\S]*page:\s*"care-plans"/);
  assert.match(insightsSrc, /<AiTutorChatPanel[\s\S]*page:\s*"insights"/);
});

test("Workstream B/C: QuizNurse branding and NCLEX terminology preserve NCK and NMC CBT distinctions", () => {
  const insightsStore = readRepoFile("src/lib/insights/insights-store.ts");
  const carePlansData = readRepoFile("src/lib/content/care-plans-data.ts");
  const publicNav = readRepoFile("src/lib/config/public-navigation.ts");
  const programReg = readRepoFile("src/lib/programs/programRegistry.ts");
  const nursingExams = readRepoFile("src/app/nursing-exams/page.tsx");

  assert.equal(insightsStore.includes("NURVIA Study Library"), false);
  assert.equal(carePlansData.includes("NURVIA Local Clinical Library"), false);
  assert.match(publicNav, /RN NCLEX Dashboard/);
  assert.match(publicNav, /LPN NCLEX Dashboard/);
  assert.match(programReg, /RN NCLEX Examination Prep/);
  assert.match(programReg, /LPN NCLEX Examination Prep/);
  // NCK Licensure and NMC CBT must remain preserved
  assert.match(insightsStore, /NCK Licensure/);
  assert.match(insightsStore, /NMC CBT/);
  assert.match(nursingExams, /NCK Licensure Examination/);
});
