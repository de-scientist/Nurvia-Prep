import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");

function createMemoryStorage({ throwOnSet = false } = {}) {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      if (throwOnSet) {
        throw new Error("QuotaExceededError");
      }
      map.set(k, String(v));
    },
    raw: map,
  };
}

test("1. Navigation updates & scoped 2026 examination filtering", async () => {
  const publicShell = read("src/components/layout/public-shell.tsx");
  const navConfig = read("src/lib/config/public-navigation.ts");
  const webNavbar = read("src/app/(web)/includes/navbar/index.tsx");

  assert(publicShell.includes("includes/navbar"), "public-shell.tsx must use shared navbar");
  assert(webNavbar.includes("PUBLIC_NAV_ITEMS"), "(web)/includes/navbar/index.tsx must use PUBLIC_NAV_ITEMS");

  for (const [label, src] of [
    ["public-navigation.ts", navConfig],
  ]) {
    assert(!src.includes('name: "Community"'), `${label}: Community must be removed`);
    assert(!src.includes('name: "Licensure"'), `${label}: Licensure must be renamed to NCLEX`);
    assert(!src.includes('label: "Licensure"'), `${label}: Licensure label must be removed`);
    assert(src.includes('name: "NCLEX"'), `${label}: NCLEX must be present`);
    const routesSrc = read("src/lib/routes.ts");
    assert(
      src.includes("https://prepford.com") ||
        (src.includes("ROUTES.nclexExternal") && routesSrc.includes("https://prepford.com")),
      `${label}: NCLEX must link to https://prepford.com`
    );
    assert(src.includes('name: "ATI TEAS"'), `${label}: ATI TEAS must be present`);
    assert(src.includes('name: "HESI A2"'), `${label}: HESI A2 must be present`);
    const atiIdx = src.indexOf('name: "ATI TEAS"');
    const hesiIdx = src.indexOf('name: "HESI A2"');
    assert(atiIdx > -1 && hesiIdx > atiIdx, `${label}: HESI A2 must appear immediately after ATI TEAS`);
  }

  const { isVerified2026Exam } = await import("../src/lib/utils/exams/compareExams.ts");
  assert.equal(isVerified2026Exam({ year: 2026 }), true);
  assert.equal(isVerified2026Exam({ academicYear: "2026" }), true);
  assert.equal(isVerified2026Exam({ academicYear: "2025/2026" }), true);
  assert.equal(isVerified2026Exam({ year: 2025 }), false);
  assert.equal(isVerified2026Exam({ year: null, title: "ATI TEAS 2026 Practice" }), false);
  assert.equal(isVerified2026Exam({}), false);

  const atiOverview = read("src/app/dashboards/ati-teas/vista/assessment/exams/distinct/overview/page.tsx");
  const hesiOverview = read("src/app/dashboards/hesi-a2/vista/assessment/exams/distinct/overview/page.tsx");
  const generalLibrary = read("src/components/study/study-library-view.tsx");
  assert(atiOverview.includes("isVerified2026Exam"), "ATI TEAS overview must filter to verified 2026 exams");
  assert(hesiOverview.includes("isVerified2026Exam"), "HESI A2 overview must filter to verified 2026 exams");
  assert(!generalLibrary.includes("isVerified2026Exam"), "General StudyLibraryView must not apply 2026-only filter");
});

test("2. Local fallbacks: activation rules, CRUD, isolation, malformed JSON, and quota safety", async () => {
  const apiClient = read("src/lib/api-client.ts");
  assert(!apiClient.includes("LexmaCasto backend for NURVIA"), "Legacy LexmaCasto/NURVIA error wording must be removed");
  assert(apiClient.includes("QuizNurse backend"), "QuizNurse branding must be used in unprovisioned message");

  const plannerStore = await import("../src/lib/planner/local-planner-store.ts");
  const savedStore = await import("../src/lib/saved-questions/local-saved-questions-store.ts");

  // Activation rules
  assert.equal(plannerStore.isPlannerFeatureUnprovisioned({ success: false, statusCode: 501, errorCode: "NOT_PROVISIONED" }), true);
  assert.equal(plannerStore.isPlannerFeatureUnprovisioned({ success: false, statusCode: 401, errorCode: "UNAUTHORIZED" }), false);
  assert.equal(plannerStore.isPlannerFeatureUnprovisioned({ success: false, statusCode: 403, errorCode: "FORBIDDEN" }), false);
  assert.equal(plannerStore.isPlannerFeatureUnprovisioned({ success: false, statusCode: 400, errorCode: "VALIDATION_ERROR" }), false);
  assert.equal(plannerStore.isPlannerFeatureUnprovisioned({ success: false, statusCode: 500, errorCode: "SERVER_ERROR" }), false);
  assert.equal(plannerStore.isPlannerFeatureUnprovisioned({ success: false, statusCode: 502, errorCode: "BAD_GATEWAY" }), false);

  assert.equal(savedStore.isSavedQuestionsFeatureUnprovisioned({ success: false, statusCode: 501, errorCode: "NOT_PROVISIONED" }), true);
  assert.equal(savedStore.isSavedQuestionsFeatureUnprovisioned({ success: false, statusCode: 401, errorCode: "UNAUTHORIZED" }), false);
  assert.equal(savedStore.isSavedQuestionsFeatureUnprovisioned({ success: false, statusCode: 500, errorCode: "SERVER_ERROR" }), false);

  const storage = createMemoryStorage();
  const created = plannerStore.createLocalPlannerTask(
    "learner-a",
    {
      title: "Cardiology Review",
      scheduledForUtc: "2026-12-20T10:00:00.000Z",
      durationMinutes: 45,
      subject: "Med-Surg",
      pathway: "RN",
    },
    storage
  );
  assert.equal(created.ok, true);

  // Account isolation
  const listA = plannerStore.listLocalPlannerTasks("learner-a", storage);
  const listB = plannerStore.listLocalPlannerTasks("learner-b", storage);
  assert.equal(listA.ok && listA.data.length === 1, true);
  assert.equal(listB.ok && listB.data.length === 0, true);

  // Edit & Complete & Delete
  const updated = plannerStore.updateLocalPlannerTask(
    "learner-a",
    created.data.id,
    { title: "Cardiology Deep Dive", isCompleted: true },
    storage
  );
  assert.equal(updated.ok && updated.data.isCompleted === true && updated.data.title === "Cardiology Deep Dive", true);
  const deleted = plannerStore.deleteLocalPlannerTask("learner-a", created.data.id, storage);
  assert.equal(deleted.ok, true);
  assert.equal(plannerStore.listLocalPlannerTasks("learner-a", storage).data.length, 0);

  // Saved Questions CRUD + isolation + filter
  const saved1 = savedStore.saveLocalQuestion(
    "learner-a",
    { questionId: "q-101", examId: "exam-1", stem: "Digoxin toxicity signs", subject: "Pharmacology", topic: "Cardiac" },
    storage
  );
  assert.equal(saved1.ok, true);
  assert.equal(savedStore.listLocalSavedQuestions("learner-b", storage).data.length, 0);
  const filtered = savedStore.filterLocalSavedQuestions(savedStore.listLocalSavedQuestions("learner-a", storage).data, {
    query: "digoxin",
    subject: "Pharmacology",
  });
  assert.equal(filtered.length, 1);
  assert.equal(savedStore.removeLocalQuestion("learner-a", "q-101", storage).ok, true);

  // Malformed JSON & Quota errors
  storage.setItem("quiznurse:study-planner:v1:learner-corrupt", "{bad-json");
  const corruptRead = plannerStore.listLocalPlannerTasks("learner-corrupt", storage);
  assert.equal(corruptRead.ok, true);
  assert.equal(corruptRead.data.length, 0);
  assert.ok(corruptRead.warning);

  const quotaStorage = createMemoryStorage({ throwOnSet: true });
  const quotaWrite = plannerStore.createLocalPlannerTask(
    "learner-a",
    { title: "Test", scheduledForUtc: "2026-12-20T10:00:00.000Z", durationMinutes: 30 },
    quotaStorage
  );
  assert.equal(quotaWrite.ok, false);
});

test("3. Performance dashboard removes All Pathways and scopes to authoritative pathway", () => {
  const perfSrc = read("src/app/learner/performance/page.tsx");
  assert(!perfSrc.includes("All Pathways"), "All Pathways option must be removed");
  assert(!perfSrc.includes("TrackComparisonChart"), "Cross-pathway comparison chart must be removed");
  assert(perfSrc.includes("authoritativePathway"), "Must scope to authoritative pathway");
  assert(perfSrc.includes("historyStatusFilter"), "Status filter must be preserved");
  assert(perfSrc.includes("historySubjectFilter"), "Subject filter must be preserved");
  assert(perfSrc.includes("historyVisibleCount"), "Pagination must be preserved");
});

test("4. Authentication & verification UX: digits-only input, actions, and 60s countdown", () => {
  const signUpSrc = read("src/app/sign-up/page.tsx");
  const validateSrc = read("src/app/(web)/auth/validate/ValidateClient.tsx");
  const modalSrc = read("src/components/auth/LearnerVerificationModal.tsx");

  for (const [name, src] of [
    ["sign-up/page.tsx", signUpSrc],
    ["ValidateClient.tsx", validateSrc],
  ]) {
    assert(src.includes('inputMode="numeric"'), `${name}: must use numeric inputMode`);
    assert(src.includes("Submit and Confirm Code"), `${name}: must have Submit and Confirm Code button`);
    assert(src.includes(">\n                  Back") || src.includes(">\n            Back") || src.includes("Back\n"), `${name}: must have Back button`);
    assert(src.includes("setResendCooldown(60)"), `${name}: must enforce 60s resend countdown`);
  }

  assert(!validateSrc.includes("setResendCooldown((prev) => (prev > 0 ? prev : 60))"), "ValidateClient must not reset countdown on failed resend");
  assert(!modalSrc.includes("setResendCooldown((prev) => (prev > 0 ? prev : RESEND_COOLDOWN_SECONDS))"), "LearnerVerificationModal must not reset countdown on failed resend");
});

test("5. Review Mode canonical answer key integrity and unavailable state", () => {
  const rationaleSrc = read("src/components/exam/renderers/ReviewRationaleBox.tsx");
  const loaderSrc = read("src/lib/attempts/live-exam-loader.ts");
  assert(rationaleSrc.includes("hasCanonicalAnswerKey"), "ReviewRationaleBox must check canonical answer key availability");
  assert(
    rationaleSrc.includes("Your submitted response is not treated as the answer key"),
    "ReviewRationaleBox must display clear unavailable state when canonical key is missing"
  );
  assert(loaderSrc.includes("deliveryMode: preferredMode ?? undefined"), "ensureAttemptLoaded must forward preferredMode to fetchLiveExamFromBackend");
});

test("6. Exam-card title horizontal padding reduction", () => {
  const cardSrc = read("src/components/study/StudySetCard.tsx");
  assert(cardSrc.includes("py-2.5 px-1.5 sm:py-3 sm:px-2"), "StudySetCard must use minimal horizontal padding");
  assert(cardSrc.includes('data-testid="exam-card-title-wrapper"'), "StudySetCard title wrapper must be identifiable");
  assert(cardSrc.includes("text-left") && !cardSrc.includes("text-center"), "Exam card title must align left to use full available width");
});
