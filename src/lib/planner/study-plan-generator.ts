import type {
  PracticeFrequency,
  RevisionFrequency,
  StudyPlanActivity,
  StudyPlanConfig,
  StudyPlanDay,
  StudyPlanProgramme,
  StudyPlanProgressSummary,
  StudyPlanRecord,
  StudyPlanWeek,
  WeekdayName,
} from "./study-plan-types";

export const ALL_WEEKDAYS: readonly WeekdayName[] = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

const JS_DAY_TO_WEEKDAY: readonly WeekdayName[] = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

export const DEFAULT_STUDY_TOPICS_BY_SUBJECT: Record<string, string[]> = {
  "Medical-Surgical": [
    "Cardiovascular (Heart failure, hypertension, CAD, ECG)",
    "Respiratory (COPD, asthma, pneumonia, ABGs, chest tubes)",
    "Neurological & Musculoskeletal (Stroke/CVA, increased ICP, fractures)",
    "Gastrointestinal & Renal (GI bleeding, bowel obstruction, CKD, dialysis)",
    "Endocrine & Hematology (Diabetes, DKA, HHS, thyroid, anemia)",
    "Immune, Integumentary & Perioperative Care",
  ],
  Pharmacology: [
    "Cardiovascular Medications (ACE inhibitors, beta blockers, digoxin, anticoagulants)",
    "Endocrine & Metabolic Agents (Insulin pharmacokinetics, oral hypoglycemics)",
    "Antibiotics, Analgesics & High-Alert Medications",
    "Psychotropic & Neurologic Medications (Lithium, anticonvulsants)",
  ],
  "Maternal-Newborn": [
    "Antepartum Assessment & High-Risk Pregnancy",
    "Intrapartum & Fetal Heart Rate Monitoring",
    "Postpartum Hemorrhage & Uterine Atony",
    "Newborn Assessment & Thermoregulation",
  ],
  Pediatrics: [
    "Growth, Development & Immunizations",
    "Pediatric Respiratory & Cardiac Conditions",
    "Fluid, Electrolyte & Pediatric Medication Safety",
  ],
  Fundamentals: [
    "Infection Control, Safety & Fall Prevention",
    "Delegation, Prioritization & Scope of Practice",
    "Vital Signs, Oxygenation & Basic Nursing Care",
  ],
  "Mental Health": [
    "Therapeutic Communication & Crisis Intervention",
    "Mood, Anxiety & Psychotic Disorders",
    "Substance Use & Withdrawal Management",
  ],
  "Exit Predictor": [
    "Mixed Comprehensive Clinical Judgment",
    "High-Priority Pharmacology & Safety",
    "Timed Readiness Mock & Rationale Review",
  ],
};

function createId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function getTodayDateStr(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function addDaysToDateStr(dateStr: string, days: number): string {
  const base = new Date(`${dateStr}T00:00:00.000Z`);
  if (Number.isNaN(base.getTime())) {
    const fallback = new Date();
    fallback.setUTCDate(fallback.getUTCDate() + days);
    return fallback.toISOString().slice(0, 10);
  }
  base.setUTCDate(base.getUTCDate() + days);
  return base.toISOString().slice(0, 10);
}

export function getWeekdayName(dateStr: string): WeekdayName {
  const dt = new Date(`${dateStr}T00:00:00.000Z`);
  if (Number.isNaN(dt.getTime())) return "Monday";
  return JS_DAY_TO_WEEKDAY[dt.getUTCDay()] ?? "Monday";
}

function shouldIncludePracticeOnStudyIndex(
  studyDayIndex: number,
  isLastStudyDayOfWeek: boolean,
  frequency: PracticeFrequency
): boolean {
  switch (frequency) {
    case "daily":
      return true;
    case "every-2-days":
      return studyDayIndex % 2 === 1;
    case "twice-weekly":
      return isLastStudyDayOfWeek || studyDayIndex % 3 === 2;
    case "weekly":
    default:
      return isLastStudyDayOfWeek;
  }
}

function shouldIncludeRevisionOnStudyIndex(
  studyDayIndex: number,
  isLastStudyDayOfWeek: boolean,
  frequency: RevisionFrequency
): boolean {
  switch (frequency) {
    case "daily":
      return true;
    case "every-2-days":
      return studyDayIndex % 2 === 0;
    case "weekly":
    default:
      return isLastStudyDayOfWeek;
  }
}

function buildWeekTitle(weekNumber: number, totalWeeks: number, subjects: string[]): string {
  const subjectLabel = subjects.length > 0 ? subjects.slice(0, 2).join(" & ") : "Nursing";
  if (totalWeeks === 1) {
    return `Week 1 — Core ${subjectLabel} & Exam Readiness`;
  }
  if (weekNumber === 1) {
    return `Week 1 — Core ${subjectLabel} Concepts`;
  }
  if (weekNumber === totalWeeks) {
    return `Week ${weekNumber} — Application, Revision & Exam Readiness`;
  }
  return `Week ${weekNumber} — ${subjectLabel} Deepening & Practice`;
}

export function generateStudyPlanFromConfig(
  rawConfig: StudyPlanConfig,
  options: {
    ownerKey?: string;
    source?: "manual" | "ai-assisted";
    weakAreas?: string[];
  } = {}
): StudyPlanRecord {
  const nowIso = new Date().toISOString();
  const durationWeeks = Math.max(1, Math.min(16, Math.round(rawConfig.durationWeeks || 2)));
  const dailyStudyMinutes = Math.max(15, Math.min(480, Math.round(rawConfig.dailyStudyMinutes || 60)));
  const startDate = rawConfig.startDate || getTodayDateStr();
  const restDays = rawConfig.restDays.length > 0 ? rawConfig.restDays : [];
  const preferredStudyDays =
    rawConfig.preferredStudyDays.length > 0
      ? rawConfig.preferredStudyDays
      : ALL_WEEKDAYS.filter((d) => !restDays.includes(d));

  const subjects =
    rawConfig.subjects.length > 0 ? rawConfig.subjects : ["Medical-Surgical"];

  const topicPool: { subject: string; topic: string; subtopics: string[] }[] = [];
  const explicitTopics = rawConfig.topics.map((t) => t.trim()).filter(Boolean);
  const weakAreas = (options.weakAreas ?? []).concat(rawConfig.focusAreas ?? []).filter(Boolean);

  if (explicitTopics.length > 0) {
    explicitTopics.forEach((topic, idx) => {
      const subject = subjects[idx % subjects.length] ?? subjects[0];
      const subtopics =
        rawConfig.subtopics && rawConfig.subtopics.length > 0
          ? rawConfig.subtopics.slice(0, 3)
          : [];
      topicPool.push({ subject, topic, subtopics });
    });
  } else {
    for (const subj of subjects) {
      const defaults = DEFAULT_STUDY_TOPICS_BY_SUBJECT[subj] ?? [
        `${subj} Core Concepts`,
        `${subj} Clinical Judgment & Practice`,
      ];
      for (const topic of defaults) {
        topicPool.push({ subject: subj, topic, subtopics: [] });
      }
    }
  }

  // Prioritize learning priorities and weak/focus areas early or in dedicated revision slots
  const priorityTerms = [
    ...rawConfig.learningPriorities,
    ...weakAreas,
  ].map((s) => s.toLowerCase());

  if (priorityTerms.length > 0) {
    topicPool.sort((a, b) => {
      const aMatch = priorityTerms.some(
        (term) =>
          a.topic.toLowerCase().includes(term) || a.subject.toLowerCase().includes(term)
      );
      const bMatch = priorityTerms.some(
        (term) =>
          b.topic.toLowerCase().includes(term) || b.subject.toLowerCase().includes(term)
      );
      if (aMatch === bMatch) return 0;
      return aMatch ? -1 : 1;
    });
  }

  const weeks: StudyPlanWeek[] = [];
  let topicCursor = 0;
  let globalStudyDayIndex = 0;

  for (let w = 1; w <= durationWeeks; w++) {
    const weekDays: StudyPlanDay[] = [];
    const weekStudyIndices: number[] = [];

    for (let d = 0; d < 7; d++) {
      const offset = (w - 1) * 7 + d;
      const dateStr = addDaysToDateStr(startDate, offset);
      const dayOfWeek = getWeekdayName(dateStr);
      const isRestDay =
        restDays.includes(dayOfWeek) || !preferredStudyDays.includes(dayOfWeek);

      if (!isRestDay) {
        weekStudyIndices.push(d);
      }

      weekDays.push({
        id: createId("day"),
        dateStr,
        dayOfWeek,
        weekNumber: w,
        isRestDay,
        restReason: isRestDay
          ? rawConfig.restDayNote?.trim() || "Scheduled rest and recovery day"
          : null,
        studyFocus: isRestDay ? "Rest" : "",
        activities: [],
      });
    }

    const lastStudySlot =
      weekStudyIndices.length > 0 ? weekStudyIndices[weekStudyIndices.length - 1] : -1;

    for (let d = 0; d < weekDays.length; d++) {
      const day = weekDays[d];
      if (day.isRestDay) {
        day.activities.push({
          id: createId("act"),
          title: day.restReason || "Rest & Recovery",
          activityType: "rest",
          subject: "Rest",
          topics: [],
          durationMinutes: 0,
          scheduledTime: null,
          status: "pending",
          notes: "Rest day — not counted as a missed study session.",
        });
        continue;
      }

      const isLastStudyDayOfWeek = d === lastStudySlot;
      const picked = topicPool[topicCursor % topicPool.length];
      topicCursor++;

      const includePractice = shouldIncludePracticeOnStudyIndex(
        globalStudyDayIndex,
        isLastStudyDayOfWeek,
        rawConfig.practiceFrequency
      );
      const includeRevision = shouldIncludeRevisionOnStudyIndex(
        globalStudyDayIndex,
        isLastStudyDayOfWeek,
        rawConfig.revisionFrequency
      );
      globalStudyDayIndex++;

      const activities: StudyPlanActivity[] = [];

      // Allocate daily minutes across learning, practice, and revision
      const practiceMins = includePractice
        ? Math.max(15, Math.round(dailyStudyMinutes * (isLastStudyDayOfWeek ? 0.4 : 0.3)))
        : 0;
      const revisionMins = includeRevision
        ? Math.max(15, Math.round(dailyStudyMinutes * 0.25))
        : 0;
      const learningMins = Math.max(15, dailyStudyMinutes - practiceMins - revisionMins);

      day.studyFocus = picked.subject;

      activities.push({
        id: createId("act"),
        title: `Study: ${picked.topic}`,
        activityType: "learning",
        subject: picked.subject,
        topics: [picked.topic],
        subtopics: picked.subtopics,
        durationMinutes: learningMins,
        scheduledTime: rawConfig.preferredStudyTime || null,
        status: "pending",
      });

      if (includeRevision) {
        const focusLabel =
          weakAreas.length > 0
            ? weakAreas[w % weakAreas.length]
            : picked.topic;
        activities.push({
          id: createId("act"),
          title: `Targeted Revision: ${focusLabel}`,
          activityType: "revision",
          subject: picked.subject,
          topics: [focusLabel],
          durationMinutes: revisionMins,
          scheduledTime: rawConfig.preferredStudyTime || null,
          status: "pending",
          notes:
            weakAreas.length > 0
              ? "Prioritized from learner focus/weak areas."
              : "Spaced-recall reinforcement session.",
        });
      }

      if (includePractice) {
        const isFinalMock = w === durationWeeks && isLastStudyDayOfWeek;
        activities.push({
          id: createId("act"),
          title: isFinalMock
            ? `${rawConfig.programme} Timed Mock Assessment & Rationale Review`
            : `${picked.subject} Practice Assessment & Rationale Review`,
          activityType: "practice",
          subject: picked.subject,
          topics: [picked.topic],
          durationMinutes: practiceMins,
          scheduledTime: rawConfig.preferredStudyTime || null,
          status: "pending",
        });
      }

      day.activities = activities;
    }

    weeks.push({
      weekNumber: w,
      title: buildWeekTitle(w, durationWeeks, subjects),
      days: weekDays,
    });
  }

  return {
    id: createId("plan"),
    ownerKey: options.ownerKey || "",
    source: options.source || "manual",
    status: "active",
    config: {
      ...rawConfig,
      durationWeeks,
      dailyStudyMinutes,
      startDate,
      subjects,
      restDays,
      preferredStudyDays,
    },
    weeks,
    createdAtUtc: nowIso,
    updatedAtUtc: nowIso,
  };
}

export function isActivityMissed(
  activity: StudyPlanActivity,
  day: Pick<StudyPlanDay, "dateStr" | "isRestDay">,
  now: Date = new Date()
): boolean {
  if (day.isRestDay || activity.activityType === "rest") return false;
  if (activity.status === "completed" || activity.status === "rescheduled") return false;
  if (activity.status === "missed") return true;
  const todayStr = getTodayDateStr(now);
  return day.dateStr < todayStr;
}

export function computeStudyPlanProgress(
  plan: StudyPlanRecord,
  now: Date = new Date()
): StudyPlanProgressSummary {
  let totalStudyActivities = 0;
  let completedActivities = 0;
  let pendingActivities = 0;
  let missedActivities = 0;
  let restDaysCount = 0;

  for (const week of plan.weeks) {
    for (const day of week.days) {
      if (day.isRestDay) {
        restDaysCount++;
        continue;
      }
      for (const act of day.activities) {
        if (act.activityType === "rest") continue;
        totalStudyActivities++;
        if (act.status === "completed") {
          completedActivities++;
        } else if (isActivityMissed(act, day, now)) {
          missedActivities++;
        } else {
          pendingActivities++;
        }
      }
    }
  }

  const completionPercentage =
    totalStudyActivities > 0
      ? Math.round((completedActivities / totalStudyActivities) * 100)
      : 0;

  return {
    totalStudyActivities,
    completedActivities,
    pendingActivities,
    missedActivities,
    restDaysCount,
    completionPercentage,
  };
}

export function computeDayProgress(
  day: StudyPlanDay,
  now: Date = new Date()
): { total: number; completed: number; missed: number; percentage: number } {
  if (day.isRestDay) {
    return { total: 0, completed: 0, missed: 0, percentage: 100 };
  }
  const studyActs = day.activities.filter((a) => a.activityType !== "rest");
  const total = studyActs.length;
  const completed = studyActs.filter((a) => a.status === "completed").length;
  const missed = studyActs.filter((a) => isActivityMissed(a, day, now)).length;
  return {
    total,
    completed,
    missed,
    percentage: total > 0 ? Math.round((completed / total) * 100) : 0,
  };
}

const WORD_NUMBERS: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  ten: 10,
  twelve: 12,
};

/**
 * Parses a natural-language study plan request into a structured `StudyPlanConfig`
 * so QuizNurse AI and Manual Setup share the exact same underlying schema.
 */
export function parseNaturalLanguageStudyPlanRequest(
  prompt: string,
  defaults: { programme?: StudyPlanProgramme; weakAreas?: string[] } = {}
): { config: StudyPlanConfig; extractedSummary: string[] } {
  const text = prompt.trim();
  const lower = text.toLowerCase();
  const extractedSummary: string[] = [];

  // 1. Programme
  let programme: StudyPlanProgramme = defaults.programme ?? "RN";
  if (/\b(lpn|pn|practical nurse)\b/i.test(lower)) {
    programme = "LPN";
  } else if (/\b(rn|registered nurse)\b/i.test(lower)) {
    programme = "RN";
  }
  extractedSummary.push(`Programme: ${programme}`);

  // 2. Duration in weeks
  let durationWeeks = 2;
  const weekMatch = lower.match(/(\d+|one|two|three|four|five|six|seven|eight|ten|twelve)[\s-]+weeks?/);
  const dayMatch = lower.match(/(\d+)[\s-]+days?/);
  if (weekMatch) {
    const rawVal = weekMatch[1];
    durationWeeks = WORD_NUMBERS[rawVal] ?? (Number(rawVal) || 2);
  } else if (dayMatch) {
    durationWeeks = Math.max(1, Math.ceil((Number(dayMatch[1]) || 14) / 7));
  }
  durationWeeks = Math.max(1, Math.min(16, durationWeeks));
  extractedSummary.push(`Duration: ${durationWeeks} week${durationWeeks === 1 ? "" : "s"}`);

  // 3. Daily study minutes
  let dailyStudyMinutes = 60;
  const hourMatch = lower.match(/(\d+(?:\.\d+)?|one|two|three|four)[\s-]+hours?/);
  const minMatch = lower.match(/(\d+)[\s-]+(min|minutes)/);
  if (hourMatch) {
    const rawH = hourMatch[1];
    const hrs = WORD_NUMBERS[rawH] ?? (Number(rawH) || 1);
    dailyStudyMinutes = Math.round(hrs * 60);
  } else if (minMatch) {
    dailyStudyMinutes = Number(minMatch[1]) || 60;
  }
  dailyStudyMinutes = Math.max(15, Math.min(480, dailyStudyMinutes));
  extractedSummary.push(`Daily study time: ${dailyStudyMinutes} min`);

  // 4. Rest days & study days
  const restDays: WeekdayName[] = [];
  for (const day of ALL_WEEKDAYS) {
    const dayLower = day.toLowerCase();
    const restPattern = new RegExp(
      `(${dayLower}s?\\s+(?:are|is)?\\s*(?:reserved\\s+for|for)?\\s*(?:church|rest|off|break)|rest\\s+(?:on\\s+)?${dayLower}s?|no\\s+study\\s+(?:on\\s+)?${dayLower}s?)`,
      "i"
    );
    if (restPattern.test(lower)) {
      restDays.push(day);
    }
  }
  if (restDays.length === 0 && lower.includes("weekday")) {
    restDays.push("Saturday", "Sunday");
  } else if (restDays.length === 0 && lower.includes("monday to saturday")) {
    restDays.push("Sunday");
  }

  let preferredStudyDays: WeekdayName[] = ALL_WEEKDAYS.filter((d) => !restDays.includes(d));
  if (lower.includes("monday to friday") || lower.includes("mon-fri") || lower.includes("weekdays")) {
    preferredStudyDays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
    if (!restDays.includes("Saturday")) restDays.push("Saturday");
    if (!restDays.includes("Sunday")) restDays.push("Sunday");
  } else if (lower.includes("monday to saturday") || lower.includes("mon-sat")) {
    preferredStudyDays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    if (!restDays.includes("Sunday")) restDays.push("Sunday");
  }

  const restDayNote = lower.includes("church")
    ? "Church and personal rest"
    : restDays.length > 0
      ? "Scheduled rest and recovery"
      : null;

  extractedSummary.push(`Study days: ${preferredStudyDays.join(", ")}`);
  if (restDays.length > 0) {
    extractedSummary.push(`Rest days: ${restDays.join(", ")}${restDayNote ? ` (${restDayNote})` : ""}`);
  }

  // 5. Subjects
  const subjectMatchers: [RegExp, string][] = [
    [/med(?:ical)?[\s-]*surg(?:ical)?/i, "Medical-Surgical"],
    [/pharmacol(?:ogy)?/i, "Pharmacology"],
    [/maternal|obstetric|newborn|ob\b/i, "Maternal-Newborn"],
    [/pediatric|peds\b/i, "Pediatrics"],
    [/fundamental/i, "Fundamentals"],
    [/mental health|psych/i, "Mental Health"],
    [/exit\s*(?:exam|predictor)/i, "Exit Predictor"],
  ];
  const subjects: string[] = [];
  for (const [regex, label] of subjectMatchers) {
    if (regex.test(lower)) subjects.push(label);
  }
  if (subjects.length === 0) {
    subjects.push("Medical-Surgical");
  }
  extractedSummary.push(`Subjects: ${subjects.join(", ")}`);

  // 6. Specific topics mentioned
  const topicKeywords: [RegExp, string][] = [
    [/cardio(?:vascular)?|heart failure|ecg|hypertension/i, "Cardiovascular (Heart failure, hypertension, CAD, ECG)"],
    [/respirat(?:ory)?|copd|asthma|pneumonia|abg/i, "Respiratory (COPD, asthma, pneumonia, ABGs, chest tubes)"],
    [/neuro(?:logical)?|stroke|cva|icp/i, "Neurological & Musculoskeletal (Stroke/CVA, ICP, fractures)"],
    [/gastrointestinal|\bgi\b|bowel/i, "Gastrointestinal (GI bleeding, bowel obstruction, liver/pancreatic)"],
    [/renal|kidney|ckd|dialysis|electrolyte/i, "Renal & Electrolytes (CKD, dialysis, fluid/electrolyte balance)"],
    [/endocrine|diabetes|dka|hhs|thyroid/i, "Endocrine & Hematology (Diabetes, DKA, HHS, thyroid, anemia)"],
    [/pharmacology|medication|drug|insulin/i, "High-Priority Pharmacology & Medication Safety"],
    [/immune|integumentary|perioperative/i, "Immune, Integumentary & Perioperative Care"],
  ];
  const topics: string[] = [];
  for (const [regex, topicLabel] of topicKeywords) {
    if (regex.test(lower)) topics.push(topicLabel);
  }

  const practiceFrequency: PracticeFrequency = lower.includes("daily practice")
    ? "daily"
    : lower.includes("practice") || lower.includes("assessment") || lower.includes("mock")
      ? "weekly"
      : "weekly";

  const title =
    subjects.length === 1
      ? `${durationWeeks}-Week ${subjects[0]} Study Plan`
      : `${durationWeeks}-Week ${programme} Nursing Study Plan`;

  const config: StudyPlanConfig = {
    title,
    programme,
    subjects,
    topics,
    durationWeeks,
    startDate: getTodayDateStr(),
    targetExamDate: null,
    dailyStudyMinutes,
    preferredStudyDays,
    preferredStudyTime: null,
    restDays,
    restDayNote,
    practiceFrequency,
    revisionFrequency: "every-2-days",
    learningPriorities: defaults.weakAreas ?? [],
    focusAreas: defaults.weakAreas ?? [],
  };

  return { config, extractedSummary };
}
