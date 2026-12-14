import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      const base = path.resolve(ROOT, "src", specifier.slice(2));
      for (const ext of ["", ".ts", ".tsx", ".mjs", ".js"]) {
        const candidate = ext ? `${base}${ext}` : base;
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
          return {
            url: new URL(`file:///${candidate.replace(/\\/g, "/")}`).href,
            shortCircuit: true,
          };
        }
      }
    }
    if (
      (specifier.startsWith("./") || specifier.startsWith("../")) &&
      context.parentURL?.startsWith("file:///") &&
      !path.extname(specifier)
    ) {
      const parentDir = path.dirname(fileURLToPath(context.parentURL));
      const base = path.resolve(parentDir, specifier);
      for (const ext of [".ts", ".tsx", ".mjs", ".js"]) {
        const candidate = `${base}${ext}`;
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
          return {
            url: new URL(`file:///${candidate.replace(/\\/g, "/")}`).href,
            shortCircuit: true,
          };
        }
      }
    }
    return nextResolve(specifier, context);
  },
});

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

test("Study Planner: NL parsing, dynamic generation, rest days, rescheduling, and persistence", async () => {
  const generator = await import("../src/lib/planner/study-plan-generator.ts");
  const store = await import("../src/lib/planner/local-planner-store.ts");

  const prompt =
    "I want a two-week Medical-Surgical study plan. I can study one hour daily from Monday to Saturday. Sundays are reserved for church and rest. I want to cover cardiovascular, respiratory, neurological, gastrointestinal, renal and endocrine conditions, with practice assessments included.";

  const { config } = generator.parseNaturalLanguageStudyPlanRequest(prompt);
  assert.equal(config.durationWeeks, 2);
  assert.equal(config.dailyStudyMinutes, 60);
  assert.ok(config.restDays.includes("Sunday"));
  assert.ok(config.subjects.includes("Medical-Surgical"));
  assert.ok(config.topics.length >= 5);

  const plan = generator.generateStudyPlanFromConfig(config, {
    ownerKey: "learner-1",
    source: "ai-assisted",
  });
  assert.equal(plan.weeks.length, 2);

  // Rest days must never be marked missed even if in the past
  const sunday = plan.weeks[0].days.find((d) => d.isRestDay);
  assert.ok(sunday);
  assert.equal(
    generator.isActivityMissed(sunday.activities[0], sunday, new Date("2099-01-01T00:00:00Z")),
    false
  );

  const storage = createMemoryStorage();
  const saved = store.saveLocalStudyPlan("learner-1", plan, storage);
  assert.equal(saved.ok, true);

  const listed = store.listLocalStudyPlans("learner-1", storage);
  assert.equal(listed.ok, true);
  assert.equal(listed.data.length, 1);

  // Account isolation
  const otherAccount = store.listLocalStudyPlans("learner-2", storage);
  assert.equal(otherAccount.ok, true);
  assert.equal(otherAccount.data.length, 0);

  // Pause & resume
  const paused = store.toggleStudyPlanPause("learner-1", plan.id, storage);
  assert.equal(paused.ok, true);
  assert.equal(paused.data.status, "paused");

  // Reschedule a study activity
  const studyDay = plan.weeks[0].days.find((d) => !d.isRestDay && d.activities.length > 0);
  assert.ok(studyDay);
  const actToMove = studyDay.activities[0];
  const rescheduled = store.rescheduleStudyPlanActivity(
    "learner-1",
    plan.id,
    studyDay.id,
    actToMove.id,
    undefined,
    storage
  );
  assert.equal(rescheduled.ok, true);
});

test("QuizNurse AI Action Layer: approval gate, QOTD selection, Flashcard deduplication, truthful empty performance", async () => {
  const ai = await import("../src/lib/ai-tutor/ai-action-layer.ts");
  const fcStore = await import("../src/lib/flashcards/local-flashcard-store.ts");
  const storage = createMemoryStorage();

  // Truthful empty performance context (no attempts yet)
  const emptyCtx = ai.buildGroundedLearningContext("learner-ai", {
    pathway: "RN",
    attempts: [],
    storage,
  });
  assert.equal(emptyCtx.hasRecordedAttempts, false);
  const perfResp = ai.orchestrateQuizNurseAiMessage("How am I doing?", emptyCtx);
  assert.equal(perfResp.handledLocally, true);
  assert.match(perfResp.reply, /don't have any graded examination attempts/i);

  // Study plan proposal requires explicit approval before saving
  const planResp = ai.orchestrateQuizNurseAiMessage(
    "Create a 2-week Medical-Surgical study plan for 1 hour daily Monday to Saturday, rest Sunday.",
    emptyCtx
  );
  assert.equal(planResp.handledLocally, true);
  assert.equal(planResp.pendingAction?.type, "save_study_plan");
  assert.equal(planResp.pendingAction?.status, "pending");

  // QOTD selection hides answers before submit and evaluates on submit
  const qotdResp = ai.orchestrateQuizNurseAiMessage("Give me today's Question of the Day", emptyCtx);
  assert.equal(qotdResp.handledLocally, true);
  assert.ok(qotdResp.qotdChallenge);
  assert.equal(qotdResp.qotdChallenge.question.options[0].isCorrect, undefined);

  const evalRes = ai.evaluateAiQotdAnswer(
    "learner-ai",
    qotdResp.qotdChallenge.question.id,
    qotdResp.qotdChallenge.question.options[0].id,
    storage
  );
  assert.ok(evalRes);
  assert.ok(evalRes.result.explanation.length > 10);

  // Flashcards proposal + approval + duplicate avoidance
  const fcProposal = ai.proposeFlashcardsForTopic(emptyCtx, "heart failure");
  assert.equal(fcProposal.type, "add_flashcards");
  assert.ok(fcProposal.cards.length >= 3);

  const batch1 = fcStore.addAiFlashcardsBatch("learner-ai", fcProposal.cards, new Date(), storage);
  assert.equal(batch1.added.length, fcProposal.cards.length);
  assert.equal(batch1.skippedDuplicates, 0);

  const batch2 = fcStore.addAiFlashcardsBatch("learner-ai", fcProposal.cards, new Date(), storage);
  assert.equal(batch2.added.length, 0);
  assert.equal(batch2.skippedDuplicates, fcProposal.cards.length);
});

test("Workstream H: SubjectCard pathway labels bold ONLY RN, LPN, RN EXIT, LPN EXIT", async () => {
  const pres = await import("../src/lib/study-library/subject-card-presentation.ts");

  const cases = [
    ["RN Medical-Surgical Nursing", "RN"],
    ["LPN Medical-Surgical Nursing", "LPN"],
    ["RN EXIT Comprehensive Predictor", "RN EXIT"],
    ["LPN EXIT Comprehensive Predictor", "LPN EXIT"],
  ];

  for (const [title, expectedBold] of cases) {
    const segments = pres.splitSubjectTitlePathway(title);
    const boldTexts = segments.filter((s) => s.isPathwayLabel).map((s) => s.text);
    const normalTexts = segments.filter((s) => !s.isPathwayLabel).map((s) => s.text);
    assert.deepEqual(boldTexts, [expectedBold]);
    assert.ok(normalTexts.join("").trim().length > 0);
  }
});

test("Workstreams F & G: PWA manifest/sw and AI chat top-start scrolling implementation", () => {
  const manifestPath = path.resolve("public/manifest.json");
  const swPath = path.resolve("public/sw.js");
  const chatPanelPath = path.resolve("src/components/ai-tutor/AiTutorChatPanel.tsx");

  assert.equal(fs.existsSync(manifestPath), true);
  assert.equal(fs.existsSync(swPath), true);

  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  assert.equal(manifest.name, "QuizNurse");
  assert.equal(manifest.display, "standalone");

  const chatSource = fs.readFileSync(chatPanelPath, "utf8");
  assert.match(chatSource, /block:\s*"start"/);
});
