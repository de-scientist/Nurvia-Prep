import type { ExamAttemptSummaryDto, QotdQuestionDto, QotdSubmissionResultDto } from "@/lib/api-types";
import {
  computePerformanceSummary,
  type PerformanceSummary,
} from "@/lib/analytics/performance-analytics";
import {
  addAiFlashcardsBatch,
  listLocalFlashcardDecks,
  listLocalFlashcards,
  normalizeFlashcardPathway,
  type LocalFlashcardDeckSummary,
  type LocalFlashcardInput,
} from "@/lib/flashcards/local-flashcard-store";
import {
  listLocalStudyPlans,
  rescheduleStudyPlanActivity,
  saveLocalStudyPlan,
} from "@/lib/planner/local-planner-store";
import {
  computeStudyPlanProgress,
  generateStudyPlanFromConfig,
  isActivityMissed,
  parseNaturalLanguageStudyPlanRequest,
} from "@/lib/planner/study-plan-generator";
import type { StudyPlanProgramme, StudyPlanRecord } from "@/lib/planner/study-plan-types";
import { qotdStore, type InternalQotdRecord } from "@/lib/qotd/qotd-store";
import {
  computeConsecutiveUtcStreak,
  getUtcDateKey,
  sanitizeDailyQuestionForPreSubmit,
} from "@/lib/qotd/daily-question-core.mjs";

const QOTD_HISTORY_PREFIX = "quiznurse:qotd-history:v1:";

export interface LocalQotdAttemptEntry {
  questionId: string;
  selectedOptionId: string;
  isCorrect: boolean;
  dateStr: string;
  category: string;
}

export interface GroundedLearningContext {
  accountKey: string;
  programme: StudyPlanProgramme;
  performance: PerformanceSummary | null;
  hasRecordedAttempts: boolean;
  weakCategories: string[];
  strongCategories: string[];
  studyPlans: StudyPlanRecord[];
  flashcardDecks: LocalFlashcardDeckSummary[];
  recentQotdIds: string[];
  qotdStreak: number;
}

export type AiPendingAction =
  | {
      id: string;
      type: "save_study_plan";
      title: string;
      summary: string;
      plan: StudyPlanRecord;
      status: "pending" | "approved" | "cancelled" | "failed";
      resultMessage?: string;
    }
  | {
      id: string;
      type: "reschedule_study_plan";
      title: string;
      summary: string;
      planId: string;
      moves: { fromDayId: string; activityId: string; activityTitle: string; fromDate: string }[];
      status: "pending" | "approved" | "cancelled" | "failed";
      resultMessage?: string;
    }
  | {
      id: string;
      type: "add_flashcards";
      title: string;
      summary: string;
      targetDeckCategory: string;
      isNewDeck: boolean;
      cards: LocalFlashcardInput[];
      status: "pending" | "approved" | "cancelled" | "failed";
      resultMessage?: string;
    };

export interface AiQotdChallenge {
  question: QotdQuestionDto;
  reason: string;
  submission?: QotdSubmissionResultDto;
  followUpRecommendation?: string;
}

export interface AiOrchestrationResult {
  handledLocally: boolean;
  reply?: string;
  pendingAction?: AiPendingAction;
  qotdChallenge?: AiQotdChallenge;
  contextSummaryForLlm?: string;
}

function createActionId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function getLocalQotdHistory(
  accountKey: string,
  storage?: Pick<Storage, "getItem" | "setItem"> | null
): LocalQotdAttemptEntry[] {
  const store = storage ?? (typeof window !== "undefined" ? window.localStorage : null);
  if (!store || !accountKey.trim()) return [];
  try {
    const raw = store.getItem(`${QOTD_HISTORY_PREFIX}${accountKey.trim()}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function recordLocalQotdAttempt(
  accountKey: string,
  entry: LocalQotdAttemptEntry,
  storage?: Pick<Storage, "getItem" | "setItem"> | null
): LocalQotdAttemptEntry[] {
  const store = storage ?? (typeof window !== "undefined" ? window.localStorage : null);
  const existing = getLocalQotdHistory(accountKey, store);
  const next = [
    ...existing.filter((e) => !(e.questionId === entry.questionId && e.dateStr === entry.dateStr)),
    entry,
  ].slice(-60);
  if (store && accountKey.trim()) {
    try {
      store.setItem(`${QOTD_HISTORY_PREFIX}${accountKey.trim()}`, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
}

export function buildGroundedLearningContext(
  accountKey: string,
  options: {
    pathway?: string | null;
    attempts?: ExamAttemptSummaryDto[] | null;
    storage?: Pick<Storage, "getItem" | "setItem"> | null;
  } = {}
): GroundedLearningContext {
  const pathwayNorm = normalizeFlashcardPathway(options.pathway ?? "RN");
  const programme: StudyPlanProgramme = pathwayNorm === "PN" ? "LPN" : "RN";

  const attempts = Array.isArray(options.attempts) ? options.attempts : [];
  const performance = attempts.length > 0 ? computePerformanceSummary(attempts) : null;
  const hasRecordedAttempts = Boolean(performance && performance.scoredAttempts > 0);

  const weakCategories =
    hasRecordedAttempts && performance
      ? performance.byCategory
          .filter((c) => c.averageScore < 75)
          .sort((a, b) => a.averageScore - b.averageScore)
          .map((c) => c.category)
      : [];

  const strongCategories =
    hasRecordedAttempts && performance
      ? performance.byCategory
          .filter((c) => c.averageScore >= 75)
          .sort((a, b) => b.averageScore - a.averageScore)
          .map((c) => c.category)
      : [];

  let studyPlans: StudyPlanRecord[] = [];
  let flashcardDecks: LocalFlashcardDeckSummary[] = [];

  if (accountKey.trim()) {
    const planRes = listLocalStudyPlans(accountKey, options.storage);
    if (planRes.ok) studyPlans = planRes.data;

    try {
      flashcardDecks = listLocalFlashcardDecks(
        accountKey,
        new Date(),
        options.storage ?? undefined
      );
    } catch {
      flashcardDecks = [];
    }
  }

  const qotdHistory = getLocalQotdHistory(accountKey, options.storage);
  const qotdStreak = computeConsecutiveUtcStreak(
    qotdHistory.map((h) => h.dateStr),
    getUtcDateKey()
  );

  return {
    accountKey,
    programme,
    performance,
    hasRecordedAttempts,
    weakCategories,
    strongCategories,
    studyPlans,
    flashcardDecks,
    recentQotdIds: qotdHistory.slice(-10).map((h) => h.questionId),
    qotdStreak,
  };
}

/* -------------------------------------------------------------------------- */
/* Performance-Driven Clinical Flashcard Templates                            */
/* -------------------------------------------------------------------------- */

const TOPIC_FLASHCARD_BANK: {
  keywords: string[];
  category: string;
  cards: { front: string; back: string; hint?: string }[];
}[] = [
  {
    keywords: ["heart failure", "cardio", "cardiovascular", "preload", "afterload", "hf"],
    category: "Med-Surg",
    cards: [
      {
        front: "How do left-sided and right-sided heart failure manifestations differ?",
        back: "Left-sided HF causes pulmonary congestion (dyspnea, orthopnea, crackles, pink frothy sputum). Right-sided HF causes systemic venous congestion (JVD, peripheral edema, hepatomegaly, ascites).",
        hint: "Left = Lungs; Right = Rest of body.",
      },
      {
        front: "Define preload vs. afterload in heart failure management.",
        back: "Preload is the ventricular stretch at end-diastole (volume). Afterload is the resistance the ventricle must overcome to eject blood (systemic vascular resistance).",
        hint: "Preload = volume; Afterload = resistance.",
      },
      {
        front: "Which daily nursing assessments are priority for a client with heart failure?",
        back: "Daily weight (same time, same scale; report >= 2 lb/day or 5 lb/week gain), lung sounds, respiratory effort, peripheral edema, and serum potassium/renal function.",
        hint: "Daily weight is the most sensitive indicator of fluid status.",
      },
      {
        front: "What key teaching should a client receive when taking loop diuretics (e.g., furosemide) for heart failure?",
        back: "Take in the morning to avoid nocturia, rise slowly to prevent orthostatic hypotension, monitor daily weights, and eat potassium-rich foods unless on a potassium-sparing diuretic.",
        hint: "Monitor for hypokalemia and orthostasis.",
      },
    ],
  },
  {
    keywords: ["pharmacology", "ace inhibitor", "beta blocker", "cardiac", "medication", "digoxin"],
    category: "Pharmacology",
    cards: [
      {
        front: "What are the hallmark adverse effects and nursing considerations for ACE inhibitors (e.g., lisinopril)?",
        back: "Monitor for dry hacking cough, hyperkalemia, hypotension (first-dose syncope), and angioedema (airway emergency). Contraindicated in pregnancy.",
        hint: "Watch for cough, K+ elevation, and lip/tongue swelling.",
      },
      {
        front: "Before administering a beta blocker (e.g., metoprolol), what vital signs must the nurse check?",
        back: "Check apical heart rate and blood pressure; hold and notify the prescriber if HR < 60 bpm or systolic BP is below ordered parameters. Never stop abruptly.",
        hint: "Check HR and BP; avoid abrupt discontinuation.",
      },
      {
        front: "What is the therapeutic serum digoxin range and earliest sign of toxicity?",
        back: "Therapeutic range is 0.5–2.0 ng/mL (often 0.5–0.9 ng/mL in HF). Early toxicity cues include anorexia, nausea, vomiting, visual halos, and bradycardia.",
        hint: "Hypokalemia precipitates digoxin toxicity.",
      },
    ],
  },
  {
    keywords: ["respiratory", "copd", "asthma", "pneumonia", "abg", "chest tube"],
    category: "Med-Surg",
    cards: [
      {
        front: "What is the target SpO2 range for a client with COPD exacerbation and why?",
        back: "Target 88%–92% using controlled low-flow oxygen. Excessive oxygen can worsen V/Q mismatch and precipitate hypercapnic respiratory acidosis.",
        hint: "Controlled oxygenation prevents CO2 narcosis.",
      },
      {
        front: "What should the nurse do if a chest tube accidentally disconnects from the drainage system?",
        back: "Immediately submerge the distal end of the chest tube 1–2 inches into a bottle of sterile water to restore a temporary water seal while obtaining a new drainage unit.",
        hint: "Preserve the water seal immediately.",
      },
      {
        front: "How do you interpret uncompensated respiratory acidosis on an ABG?",
        back: "pH < 7.35, PaCO2 > 45 mmHg, and HCO3- within normal range (22–26 mEq/L), indicating hypoventilation or CO2 retention.",
        hint: "R.O.M.E.: Respiratory Opposite.",
      },
    ],
  },
];

export function selectQotdForContext(
  context: GroundedLearningContext,
  topicHint?: string
): AiQotdChallenge {
  const pool = qotdStore.getPool();
  const todayStr = getUtcDateKey();
  const hintLower = (topicHint ?? "").toLowerCase();

  const candidates = pool.filter((q) => !context.recentQotdIds.includes(q.id));
  const activePool = candidates.length > 0 ? candidates : pool;

  const scored = activePool.map((q) => {
    let score = 0;
    const text = `${q.title} ${q.category} ${q.examContext} ${q.stem}`.toLowerCase();

    if (context.programme === "LPN" && q.examContext.toLowerCase().includes("lpn")) {
      score += 4;
    } else if (context.programme === "RN" && q.examContext.toLowerCase().includes("rn")) {
      score += 3;
    }

    if (hintLower) {
      const hintWords = hintLower.split(/\s+/).filter((w) => w.length > 3);
      for (const w of hintWords) {
        if (text.includes(w)) score += 5;
      }
    }

    for (const weak of context.weakCategories) {
      if (text.includes(weak.toLowerCase())) score += 4;
    }

    return { q, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const chosen: InternalQotdRecord = scored[0]?.q ?? pool[0];

  const reasonParts: string[] = [];
  if (context.weakCategories.length > 0) {
    reasonParts.push(`targeted toward your focus areas (${context.weakCategories.slice(0, 2).join(", ")})`);
  } else {
    reasonParts.push(`selected for your ${context.programme} track`);
  }
  if (candidates.length > 0) {
    reasonParts.push("avoiding recently answered questions");
  }

  const sanitized = sanitizeDailyQuestionForPreSubmit(chosen, {
    hasAnswered: false,
    dateKey: todayStr,
    source: "published_bank",
    persistenceScope: "session_local",
  });

  return {
    question: sanitized,
    reason: `Question of the Day ${reasonParts.join(", ")}.`,
  };
}

export function evaluateAiQotdAnswer(
  accountKey: string,
  questionId: string,
  optionId: string,
  storage?: Pick<Storage, "getItem" | "setItem"> | null
): { result: QotdSubmissionResultDto; followUpRecommendation: string } | null {
  const pool = qotdStore.getPool();
  const record = pool.find((q) => q.id === questionId);
  if (!record) return null;

  const chosen = record.options.find((o) => o.id === optionId);
  if (!chosen) return null;

  const todayStr = getUtcDateKey();
  const history = recordLocalQotdAttempt(
    accountKey,
    {
      questionId: record.id,
      selectedOptionId: optionId,
      isCorrect: chosen.isCorrect,
      dateStr: todayStr,
      category: record.category,
    },
    storage
  );

  const streak = computeConsecutiveUtcStreak(
    history.map((h) => h.dateStr),
    todayStr
  );
  const totalCorrect = history.filter((h) => h.isCorrect).length;
  const accuracy = Math.round((totalCorrect / Math.max(1, history.length)) * 100);
  const correctOpt = record.options.find((o) => o.isCorrect);

  const result: QotdSubmissionResultDto = {
    isCorrect: chosen.isCorrect,
    correctOptionId: correctOpt?.id ?? optionId,
    explanation: record.generalRationale,
    userStreak: streak,
    totalAnswered: history.length,
    overallAccuracyPercentage: accuracy,
    persistenceScope: "session_local",
    optionRationales: record.options.map((o) => ({
      id: o.id,
      isCorrect: o.isCorrect,
      rationale: o.specificRationale,
    })),
  };

  const followUpRecommendation = chosen.isCorrect
    ? `Great clinical reasoning! To reinforce ${record.category}, you can review related flashcards or schedule a quick revision block in your Study Planner.`
    : `This is a great opportunity to strengthen ${record.category}. Ask me to generate targeted flashcards on "${record.title}" or add a revision session to your Study Planner.`;

  return { result, followUpRecommendation };
}

export function proposeFlashcardsForTopic(
  context: GroundedLearningContext,
  topicPrompt: string
): Extract<AiPendingAction, { type: "add_flashcards" }> {
  const lower = topicPrompt.toLowerCase();
  const targetPathway = context.programme === "LPN" ? "PN" : "RN";

  // Match topic bank or weak categories
  let matchedBank = TOPIC_FLASHCARD_BANK.find((entry) =>
    entry.keywords.some((kw) => lower.includes(kw))
  );

  if (!matchedBank && context.weakCategories.length > 0) {
    const weakLower = context.weakCategories[0].toLowerCase();
    matchedBank = TOPIC_FLASHCARD_BANK.find((entry) =>
      entry.keywords.some((kw) => weakLower.includes(kw))
    );
  }

  const category = matchedBank?.category ?? "Med-Surg";
  const candidateCards = matchedBank?.cards ?? [
    {
      front: `What is the priority nursing assessment for ${topicPrompt.trim().slice(0, 60)}?`,
      back: "Prioritize airway, breathing, circulation (ABCs), assess acute vital-sign changes and baseline labs, and escalate unstable findings promptly.",
      hint: "Apply NGN clinical judgment and ABCs.",
    },
    {
      front: `What key patient education points apply to ${topicPrompt.trim().slice(0, 60)}?`,
      back: "Teach warning signs requiring immediate medical attention, medication adherence, safe follow-up monitoring, and lifestyle/safety precautions.",
      hint: "Focus on safety and early complication recognition.",
    },
  ];

  let existingCards = [] as ReturnType<typeof listLocalFlashcards>;
  try {
    existingCards = listLocalFlashcards(context.accountKey);
  } catch {
    existingCards = [];
  }
  const existingFronts = new Set(
    existingCards.map((c) => c.front.trim().toLowerCase().replace(/\s+/g, " "))
  );

  const uniqueInputs: LocalFlashcardInput[] = candidateCards
    .filter((c) => !existingFronts.has(c.front.trim().toLowerCase().replace(/\s+/g, " ")))
    .map((c) => ({
      category,
      pathway: targetPathway,
      front: c.front,
      back: c.back,
      hint: c.hint,
    }));

  const existingDeck = context.flashcardDecks.find(
    (d) => d.category.toLowerCase() === category.toLowerCase() && d.pathway === targetPathway
  );

  return {
    id: createActionId("action-fc"),
    type: "add_flashcards",
    title: existingDeck
      ? `Add ${uniqueInputs.length} Flashcards to ${category} (${targetPathway})`
      : `Create ${category} (${targetPathway}) Deck with ${uniqueInputs.length} Flashcards`,
    summary:
      uniqueInputs.length > 0
        ? `Prepared ${uniqueInputs.length} clinically focused flashcard${uniqueInputs.length === 1 ? "" : "s"} for your ${targetPathway} ${category} deck.`
        : `All prepared ${category} flashcards are already in your deck.`,
    targetDeckCategory: category,
    isNewDeck: !existingDeck,
    cards: uniqueInputs,
    status: "pending",
  };
}

export function executeAiPendingAction(
  accountKey: string,
  action: AiPendingAction,
  storage?: Pick<Storage, "getItem" | "setItem"> | null
): AiPendingAction {
  if (!accountKey.trim()) {
    return {
      ...action,
      status: "failed",
      resultMessage: "Sign in to save changes to your QuizNurse account.",
    };
  }

  if (action.type === "save_study_plan") {
    const res = saveLocalStudyPlan(accountKey, action.plan, storage);
    if (!res.ok) {
      return { ...action, status: "failed", resultMessage: res.error };
    }
    return {
      ...action,
      status: "approved",
      resultMessage: `Study plan "${res.data.config.title}" has been saved to your Study Planner.`,
    };
  }

  if (action.type === "reschedule_study_plan") {
    let lastRes = null;
    for (const move of action.moves) {
      lastRes = rescheduleStudyPlanActivity(
        accountKey,
        action.planId,
        move.fromDayId,
        move.activityId,
        undefined,
        storage
      );
      if (!lastRes.ok) {
        return { ...action, status: "failed", resultMessage: lastRes.error };
      }
    }
    return {
      ...action,
      status: "approved",
      resultMessage: `Rescheduled ${action.moves.length} missed activit${action.moves.length === 1 ? "y" : "ies"} to upcoming study days.`,
    };
  }

  if (action.type === "add_flashcards") {
    if (action.cards.length === 0) {
      return {
        ...action,
        status: "approved",
        resultMessage: "No new flashcards were needed — these concepts are already in your deck.",
      };
    }
    try {
      const { added, skippedDuplicates } = addAiFlashcardsBatch(
        accountKey,
        action.cards,
        new Date(),
        storage ?? undefined
      );
      return {
        ...action,
        status: "approved",
        resultMessage: `Added ${added.length} flashcard${added.length === 1 ? "" : "s"} to ${action.targetDeckCategory}${skippedDuplicates > 0 ? ` (${skippedDuplicates} duplicate skipped)` : ""}.`,
      };
    } catch (err) {
      return {
        ...action,
        status: "failed",
        resultMessage: err instanceof Error ? err.message : "Unable to save flashcards.",
      };
    }
  }

  return action;
}

/**
 * Evaluates a user message in QuizNurse AI and determines whether it should
 * trigger a structured frontend action (Study Planner, QOTD, Flashcards, or
 * Performance Recommendations) with explicit preview & confirmation.
 */
export function orchestrateQuizNurseAiMessage(
  userMessage: string,
  context: GroundedLearningContext
): AiOrchestrationResult {
  const lower = userMessage.trim().toLowerCase();

  // 1. Reschedule missed study plan activities
  if (
    (lower.includes("reschedule") || lower.includes("reorganise") || lower.includes("reorganize") || lower.includes("missed")) &&
    (lower.includes("plan") || lower.includes("schedule") || lower.includes("revision") || lower.includes("study"))
  ) {
    const activePlan = context.studyPlans.find((p) => p.status === "active") ?? context.studyPlans[0];
    if (!activePlan) {
      return {
        handledLocally: true,
        reply:
          "You don't have a saved Study Plan yet. Tell me your target exam, duration, daily study time, and rest days, and I will build one for you to preview!",
      };
    }

    const missedMoves: { fromDayId: string; activityId: string; activityTitle: string; fromDate: string }[] = [];
    for (const week of activePlan.weeks) {
      for (const day of week.days) {
        if (day.isRestDay) continue;
        for (const act of day.activities) {
          if (isActivityMissed(act, day)) {
            missedMoves.push({
              fromDayId: day.id,
              activityId: act.id,
              activityTitle: act.title,
              fromDate: day.dateStr,
            });
          }
        }
      }
    }

    if (missedMoves.length === 0) {
      const prog = computeStudyPlanProgress(activePlan);
      return {
        handledLocally: true,
        reply: `Your study plan **${activePlan.config.title}** currently has **0 missed activities** (${prog.completedActivities}/${prog.totalStudyActivities} completed). You're right on track!`,
      };
    }

    const pendingAction: AiPendingAction = {
      id: createActionId("action-resched"),
      type: "reschedule_study_plan",
      title: `Reschedule ${missedMoves.length} Missed Activit${missedMoves.length === 1 ? "y" : "ies"}`,
      summary: `Move missed activities from "${activePlan.config.title}" to your next available study days without disrupting rest days.`,
      planId: activePlan.id,
      moves: missedMoves,
      status: "pending",
    };

    return {
      handledLocally: true,
      reply: `I found **${missedMoves.length} missed activit${missedMoves.length === 1 ? "y" : "ies"}** in **${activePlan.config.title}**. Review the proposed adjustment below and approve when ready:`,
      pendingAction,
    };
  }

  // 2. Create / propose a Study Plan
  if (
    (lower.includes("study plan") || lower.includes("study schedule") || lower.includes("create a plan")) &&
    !lower.includes("what is")
  ) {
    const { config, extractedSummary } = parseNaturalLanguageStudyPlanRequest(userMessage, {
      programme: context.programme,
      weakAreas: context.weakCategories,
    });
    const proposedPlan = generateStudyPlanFromConfig(config, {
      ownerKey: context.accountKey,
      source: "ai-assisted",
      weakAreas: context.weakCategories,
    });

    const pendingAction: AiPendingAction = {
      id: createActionId("action-plan"),
      type: "save_study_plan",
      title: proposedPlan.config.title,
      summary: extractedSummary.join(" · "),
      plan: proposedPlan,
      status: "pending",
    };

    return {
      handledLocally: true,
      reply:
        `I've drafted a **${proposedPlan.config.durationWeeks}-week ${proposedPlan.config.programme} Study Plan** based on your goals` +
        (context.weakCategories.length > 0
          ? ` and your focus areas (${context.weakCategories.slice(0, 2).join(", ")})`
          : "") +
        `. Please review the schedule preview below and click **Approve & Save** to add it to your Study Planner:`,
      pendingAction,
    };
  }

  // 3. Question of the Day (QOTD)
  if (
    lower.includes("question of the day") ||
    lower.includes("daily question") ||
    lower.includes("today's question") ||
    lower.includes("qotd")
  ) {
    const qotdChallenge = selectQotdForContext(context, userMessage);
    return {
      handledLocally: true,
      reply: `Here is your **Question of the Day** (${qotdChallenge.reason}):`,
      qotdChallenge,
    };
  }

  // 4. Performance-driven Flashcard generation
  if (
    lower.includes("flashcard") ||
    (lower.includes("revise") && (lower.includes("wrong") || lower.includes("struggl") || lower.includes("heart failure") || lower.includes("pharmacology") || lower.includes("respiratory")))
  ) {
    const pendingAction = proposeFlashcardsForTopic(context, userMessage);
    return {
      handledLocally: true,
      reply:
        pendingAction.cards.length > 0
          ? `I've prepared **${pendingAction.cards.length} targeted flashcards** for your **${pendingAction.targetDeckCategory}** deck. Review the cards below and approve to save them:`
          : `Your **${pendingAction.targetDeckCategory}** deck already includes these core flashcards! You can review them in **Flashcards**.`,
      pendingAction: pendingAction.cards.length > 0 ? pendingAction : undefined,
    };
  }

  // 5. Performance-driven learning recommendations
  if (
    lower.includes("how am i doing") ||
    lower.includes("what should i revise") ||
    lower.includes("recommend") ||
    lower.includes("weak area") ||
    lower.includes("my performance")
  ) {
    if (!context.hasRecordedAttempts || !context.performance) {
      return {
        handledLocally: true,
        reply:
          `You don't have any graded examination attempts recorded yet, so I won't guess your scores.\n\n` +
          `**Recommended Next Steps (${context.programme}):**\n` +
          `- Try a **Question of the Day** to warm up your clinical reasoning.\n` +
          `- Start a **Tutor Mode** practice set in the Study Library to establish a baseline.\n` +
          `- Create a **Study Plan** or review **Flashcards** to build daily momentum.`,
      };
    }

    const perf = context.performance;
    const weakList =
      context.weakCategories.length > 0
        ? context.weakCategories.slice(0, 3).join(", ")
        : "None below 75%";
    const strongList =
      context.strongCategories.length > 0
        ? context.strongCategories.slice(0, 2).join(", ")
        : "Building baseline";

    return {
      handledLocally: true,
      reply:
        `**Your Current Performance Snapshot (${context.programme}):**\n` +
        `- **Graded Attempts:** ${perf.scoredAttempts} · **Average Score:** ${perf.averageScore ?? "—"}% · **Pass Rate:** ${perf.passRate ?? "—"}%\n` +
        `- **Strengths:** ${strongList}\n` +
        `- **Focus Areas (< 75%):** ${weakList}\n\n` +
        `**Recommended Actions:**\n` +
        (context.weakCategories.length > 0
          ? `1. Ask me: *"Create flashcards for ${context.weakCategories[0]}"* to reinforce weak concepts.\n2. Ask me: *"Give me today's Question of the Day"* for targeted clinical practice.\n3. Schedule a revision block in your **Study Planner**.`
          : `1. Keep your momentum with **Question of the Day**.\n2. Challenge yourself with a timed **Exam Mode** readiness simulation.`),
    };
  }

  // Build concise context summary for LLM if handled by /api/ai-tutor/chat
  const contextLines: string[] = [`Learner Programme: ${context.programme}`];
  if (context.hasRecordedAttempts && context.performance) {
    contextLines.push(
      `Graded Attempts: ${context.performance.scoredAttempts}, Average Score: ${context.performance.averageScore}%`
    );
    if (context.weakCategories.length > 0) {
      contextLines.push(`Weak Categories (<75%): ${context.weakCategories.join(", ")}`);
    }
  } else {
    contextLines.push("Graded Attempts: None yet (do not invent scores).");
  }
  if (context.studyPlans.length > 0) {
    contextLines.push(`Active Study Plans: ${context.studyPlans.map((p) => p.config.title).join(", ")}`);
  }

  return {
    handledLocally: false,
    contextSummaryForLlm: contextLines.join(" | "),
  };
}
