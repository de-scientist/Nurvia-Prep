import type {
  QotdQuestionDto,
  QotdSubmissionResultDto,
  CognitiveSkill,
  ClientNeedCategory,
} from '@/lib/api-types';
import {
  PublishedBankDailyQuestionProvider,
  computeConsecutiveUtcStreak,
  getUtcDateKey,
  sanitizeDailyQuestionForPreSubmit,
} from './daily-question-core.mjs';

export interface InternalQotdRecord {
  id: string;
  dateStr: string; // YYYY-MM-DD
  title: string;
  stem: string;
  category: string;
  examContext: string;
  cognitiveSkill: CognitiveSkill;
  clientNeedCategory: ClientNeedCategory;
  options: {
    id: string;
    letter: 'A' | 'B' | 'C' | 'D';
    text: string;
    isCorrect: boolean;
    specificRationale: string;
  }[];
  generalRationale: string;
  totalAnswers: number;
  correctAnswers: number;
}

const SEED_QUESTIONS: InternalQotdRecord[] = [
  {
    id: 'qotd-2026-11-18',
    dateStr: '2026-11-18',
    title: 'IV Heparin Infusion and Elevated aPTT Management',
    stem: 'A client receiving an intravenous heparin infusion has an activated partial thromboplastin time (aPTT) of 120 seconds (laboratory reference control: 30 seconds). Which nursing action should the nurse take first?',
    category: 'Pharmacology & Parenteral Therapies',
    examContext: 'RN / Med-Surg',
    cognitiveSkill: 'TakeActions',
    clientNeedCategory: 'PhysiologicalIntegrity',
    options: [
      {
        id: 'opt-a',
        letter: 'A',
        text: 'Continue the infusion and recheck the aPTT in 6 hours.',
        isCorrect: false,
        specificRationale: 'Continuing the infusion exposes the client to life-threatening spontaneous hemorrhage because the aPTT is 4 times the control value.',
      },
      {
        id: 'opt-b',
        letter: 'B',
        text: 'Stop the heparin infusion and notify the primary healthcare provider.',
        isCorrect: true,
        specificRationale: 'Correct. Therapeutic aPTT during heparin therapy is 1.5 to 2.5 times control (45 to 75 seconds). An aPTT of 120 seconds indicates severe anticoagulation and high risk of bleeding; stopping the infusion is the priority immediate nursing action.',
      },
      {
        id: 'opt-c',
        letter: 'C',
        text: 'Administer vitamin K intramuscularly immediately.',
        isCorrect: false,
        specificRationale: 'Vitamin K is the reversal agent for warfarin (Coumadin), not heparin. The specific reversal agent for heparin is protamine sulfate.',
      },
      {
        id: 'opt-d',
        letter: 'D',
        text: 'Increase the infusion rate per institutional weight-based protocol.',
        isCorrect: false,
        specificRationale: 'Increasing the rate would exacerbate the severe coagulopathy and drastically increase the risk of fatal intracranial or retroperitoneal bleeding.',
      },
    ],
    generalRationale: 'Therapeutic target aPTT for unfractionated heparin is 1.5 to 2.5 times the normal baseline (approximately 45–75 seconds). An aPTT of 120 seconds is critical and significantly exceeds therapeutic limits. The nurse must immediately cease the heparin infusion to prevent hemorrhagic complications, assess for signs of bleeding (hematuria, melena, ecchymosis, neurological changes), notify the provider, and prepare protamine sulfate if ordered.',
    totalAnswers: 342,
    correctAnswers: 289,
  },
  {
    id: 'qotd-2026-11-17',
    dateStr: '2026-11-17',
    title: 'Triage & Client Prioritization Following In-Hospital Fall',
    stem: 'A charge nurse finds an elderly client on the floor in their room. After assisting the client back to bed and taking initial vital signs, which nursing action is the most critical next step?',
    category: 'Management of Care',
    examContext: 'RN / Leadership',
    cognitiveSkill: 'PrioritizeHypotheses',
    clientNeedCategory: 'SafeEffectiveCareEnvironment',
    options: [
      {
        id: 'opt-a1',
        letter: 'A',
        text: 'Delegate hourly neurologic checks to the unlicensed assistive personnel (UAP).',
        isCorrect: false,
        specificRationale: 'Neurologic assessment requires clinical judgment and can never be delegated to unlicensed assistive personnel.',
      },
      {
        id: 'opt-b1',
        letter: 'B',
        text: 'Perform a comprehensive head-to-toe assessment for hidden injuries and notify the provider.',
        isCorrect: true,
        specificRationale: 'Correct. The registered nurse must perform an immediate thorough physical and neurological assessment to detect fractures, cervical injury, or acute subdural hematoma prior to moving or leaving the client, followed by provider notification.',
      },
      {
        id: 'opt-c1',
        letter: 'C',
        text: 'Fill out an incident report and document in the medical record that an incident report was completed.',
        isCorrect: false,
        specificRationale: 'Incident reports are confidential internal risk management documents and must never be referenced or documented within the patient medical record.',
      },
      {
        id: 'opt-d1',
        letter: 'D',
        text: 'Apply bilateral soft wrist restraints to prevent repeated falls.',
        isCorrect: false,
        specificRationale: 'Restraints require a specific provider order, are a last resort, and are contraindicated as a routine fall prevention measure.',
      },
    ],
    generalRationale: 'Following a patient fall, the priority is immediate clinical assessment for occult trauma (cervical spine, long bone fractures, hematomas) before provider notification. Physical assessments cannot be delegated to UAP.',
    totalAnswers: 512,
    correctAnswers: 441,
  },
  {
    id: 'qotd-2026-11-16',
    dateStr: '2026-11-16',
    title: 'Pediatric Digoxin Toxicity Signs',
    stem: 'A 2-year-old child with congenital heart disease is receiving oral digoxin. Which assessment finding should alert the nurse to potential digoxin toxicity?',
    category: 'Pediatric Nursing & Pharmacology',
    examContext: 'RN / Pediatrics',
    cognitiveSkill: 'RecognizeCues',
    clientNeedCategory: 'PhysiologicalIntegrity',
    options: [
      {
        id: 'opt-a2',
        letter: 'A',
        text: 'Sudden onset of vomiting and bradycardia.',
        isCorrect: true,
        specificRationale: 'Correct. In infants and young children, gastrointestinal symptoms (anorexia, nausea, and particularly repeated vomiting) accompanied by bradycardia or cardiac dysrhythmias are the earliest and most reliable indicators of digoxin toxicity.',
      },
      {
        id: 'opt-b2',
        letter: 'B',
        text: 'Hyperactivity and loud crying.',
        isCorrect: false,
        specificRationale: 'Toxicity typically causes lethargy and drowsiness, not hyperactivity.',
      },
      {
        id: 'opt-c2',
        letter: 'C',
        text: 'Bilateral pedal edema and tachypnea.',
        isCorrect: false,
        specificRationale: 'These are clinical manifestations of worsening congestive heart failure, not classic early signs of digoxin toxicity.',
      },
      {
        id: 'opt-d2',
        letter: 'D',
        text: 'Constipation and flushed dry skin.',
        isCorrect: false,
        specificRationale: 'These are anticholinergic effects, not characteristic of digitalis toxicity.',
      },
    ],
    generalRationale: 'Digoxin has a narrow therapeutic window (0.8–2.0 ng/mL). In young pediatric clients, vomiting is the classic hallmark of toxicity. The nurse must withhold the dose and immediately check serum digoxin and potassium levels.',
    totalAnswers: 420,
    correctAnswers: 365,
  },
  {
    id: 'qotd-cardio-hf-01',
    dateStr: '2026-11-15',
    title: 'Left-Sided Heart Failure Priority Assessment',
    stem: 'A client with chronic left-sided heart failure reports sudden weight gain of 2.2 kg (4.8 lb) over 48 hours and increasing dyspnea when lying flat. Which assessment finding requires immediate nursing priority?',
    category: 'Medical-Surgical & Cardiovascular',
    examContext: 'RN / Med-Surg',
    cognitiveSkill: 'RecognizeCues',
    clientNeedCategory: 'PhysiologicalIntegrity',
    options: [
      {
        id: 'opt-hf-a',
        letter: 'A',
        text: 'Pink, frothy sputum with bilateral crackles in the lung bases.',
        isCorrect: true,
        specificRationale: 'Correct. Pink, frothy sputum and crackles indicate acute pulmonary edema from worsening left ventricular failure, an immediate airway and oxygenation emergency.',
      },
      {
        id: 'opt-hf-b',
        letter: 'B',
        text: 'Mild 1+ pitting edema in the lower ankles.',
        isCorrect: false,
        specificRationale: 'Peripheral edema is more characteristic of right-sided heart failure or chronic fluid retention and is less immediately life-threatening than pulmonary edema.',
      },
      {
        id: 'opt-hf-c',
        letter: 'C',
        text: 'Report of nocturia twice nightly.',
        isCorrect: false,
        specificRationale: 'Nocturia occurs with fluid redistribution at night and should be monitored, but it is not an acute airway emergency.',
      },
      {
        id: 'opt-hf-d',
        letter: 'D',
        text: 'Mild fatigue after ambulating in the hallway.',
        isCorrect: false,
        specificRationale: 'Activity intolerance is expected in heart failure and requires pacing, not immediate emergency intervention.',
      },
    ],
    generalRationale: 'Left-sided heart failure causes pulmonary venous congestion. Acute orthopnea, rapid weight gain, and pink frothy sputum signal acute decompensated pulmonary edema. Priority actions include upright positioning (high Fowler), supplemental oxygen, IV loop diuretics as prescribed, and continuous respiratory monitoring.',
    totalAnswers: 295,
    correctAnswers: 248,
  },
  {
    id: 'qotd-resp-copd-01',
    dateStr: '2026-11-14',
    title: 'COPD Oxygenation and Target Saturation',
    stem: 'A client with an acute exacerbation of chronic obstructive pulmonary disease (COPD) is receiving supplemental oxygen. Which oxygen saturation target is most appropriate unless otherwise prescribed?',
    category: 'Respiratory & Oxygenation',
    examContext: 'RN / Med-Surg',
    cognitiveSkill: 'AnalyzeCues',
    clientNeedCategory: 'PhysiologicalIntegrity',
    options: [
      {
        id: 'opt-copd-a',
        letter: 'A',
        text: '98% to 100% using a non-rebreather mask.',
        isCorrect: false,
        specificRationale: 'Excessive oxygen administration in chronic hypercapnic COPD can worsen V/Q mismatch and precipitate hypercapnic respiratory acidosis.',
      },
      {
        id: 'opt-copd-b',
        letter: 'B',
        text: '88% to 92% using controlled low-flow oxygen delivery.',
        isCorrect: true,
        specificRationale: 'Correct. For most clients with COPD, a controlled target SpO2 of 88% to 92% prevents severe hypoxemia while avoiding oxygen-induced hypercapnia.',
      },
      {
        id: 'opt-copd-c',
        letter: 'C',
        text: '80% to 84% without supplemental oxygen.',
        isCorrect: false,
        specificRationale: 'An SpO2 below 88% represents clinically significant hypoxemia and increases risk of organ hypoxia and arrhythmias.',
      },
      {
        id: 'opt-copd-d',
        letter: 'D',
        text: '95% to 100% via high-flow nasal cannula at all times.',
        isCorrect: false,
        specificRationale: 'Routinely targeting 95%–100% in COPD risks worsening CO2 retention unless specifically indicated.',
      },
    ],
    generalRationale: 'In COPD exacerbations, titrate controlled oxygen (e.g., Venturi mask or low-flow nasal cannula) to maintain SpO2 between 88% and 92% while monitoring arterial blood gases and level of consciousness.',
    totalAnswers: 310,
    correctAnswers: 264,
  },
  {
    id: 'qotd-lpn-pharm-01',
    dateStr: '2026-11-13',
    title: 'LPN Safe Medication Administration & Scope',
    stem: 'A licensed practical nurse (LPN) is preparing to administer an oral antihypertensive medication to an older adult client whose blood pressure is 86/54 mmHg. What is the safest nursing action?',
    category: 'Pharmacology & Safe Care',
    examContext: 'LPN / Pharmacology',
    cognitiveSkill: 'TakeActions',
    clientNeedCategory: 'SafeEffectiveCareEnvironment',
    options: [
      {
        id: 'opt-lpn-a',
        letter: 'A',
        text: 'Administer half of the prescribed tablet and recheck blood pressure in 2 hours.',
        isCorrect: false,
        specificRationale: 'Altering a prescribed dose without a provider order is outside nursing scope and unsafe.',
      },
      {
        id: 'opt-lpn-b',
        letter: 'B',
        text: 'Hold the medication, assess for dizziness or hypotension symptoms, and report promptly to the supervising RN or prescriber.',
        isCorrect: true,
        specificRationale: 'Correct. Withholding an antihypertensive during hypotension and promptly escalating to the supervising RN/prescriber protects the client from syncope, falls, and organ hypoperfusion.',
      },
      {
        id: 'opt-lpn-c',
        letter: 'C',
        text: 'Administer the medication with a full glass of water and encourage ambulation.',
        isCorrect: false,
        specificRationale: 'Giving an antihypertensive to a hypotensive client and encouraging ambulation creates severe fall and syncope risk.',
      },
      {
        id: 'opt-lpn-d',
        letter: 'D',
        text: 'Document the blood pressure at the end of the shift without holding the dose.',
        isCorrect: false,
        specificRationale: 'Failing to hold and report hypotension delays critical clinical intervention.',
      },
    ],
    generalRationale: 'Before administering antihypertensives, verify vital signs and hold parameters. A blood pressure of 86/54 mmHg requires holding the dose, assessing for symptoms of hypoperfusion, and promptly notifying the supervising RN or prescriber.',
    totalAnswers: 278,
    correctAnswers: 249,
  },
];

interface QotdAttemptRecord {
  questionId: string;
  selectedOptionId: string;
  isCorrect: boolean;
  date: string;
}

interface GlobalQotdState {
  questions: InternalQotdRecord[];
  userAttempts: Map<string, QotdAttemptRecord[]>;
}

const globalForQotd = globalThis as typeof globalThis & {
  __nurviaQotdState?: GlobalQotdState;
};

function getGlobalQotdState(): GlobalQotdState {
  if (!globalForQotd.__nurviaQotdState) {
    globalForQotd.__nurviaQotdState = {
      questions: [...SEED_QUESTIONS],
      userAttempts: new Map(),
    };
  }
  return globalForQotd.__nurviaQotdState;
}

class QotdStore {
  private provider = new PublishedBankDailyQuestionProvider();

  private get questions(): InternalQotdRecord[] {
    return getGlobalQotdState().questions;
  }

  private get userAttempts(): Map<string, QotdAttemptRecord[]> {
    return getGlobalQotdState().userAttempts;
  }

  getPool(): InternalQotdRecord[] {
    return this.questions;
  }

  getTodayQuestion(userId?: string): QotdQuestionDto {
    const todayStr = getUtcDateKey();
    const record: InternalQotdRecord =
      (this.provider.selectQuestion(this.questions, todayStr) as InternalQotdRecord | null) ??
      this.questions[0];

    const attempts = userId ? this.userAttempts.get(userId) || [] : [];
    const attempt = attempts.find((a) => a.questionId === record.id && a.date === todayStr);
    const hasAnswered = Boolean(attempt);
    const correctOpt = record.options.find(
      (o: InternalQotdRecord['options'][number]) => o.isCorrect
    );

    return sanitizeDailyQuestionForPreSubmit(record, {
      hasAnswered,
      userSelectedOptionId: attempt?.selectedOptionId,
      userIsCorrect: attempt?.isCorrect,
      correctOptionId: hasAnswered ? correctOpt?.id : undefined,
      dateKey: todayStr,
      source: 'published_bank',
      persistenceScope: 'session_local',
    });
  }

  submitAnswer(userId: string, questionId: string, optionId: string): QotdSubmissionResultDto | null {
    const record = this.questions.find((q) => q.id === questionId);
    if (!record) return null;

    const chosenOption = record.options.find((o) => o.id === optionId);
    if (!chosenOption) return null;

    let userList = this.userAttempts.get(userId);
    if (!userList) {
      userList = [];
      this.userAttempts.set(userId, userList);
    }

    const todayStr = getUtcDateKey();
    const existing = userList.find((a) => a.questionId === questionId && a.date === todayStr);
    const correctOption = record.options.find((o) => o.isCorrect);

    if (!existing) {
      const isCorrect = chosenOption.isCorrect;
      record.totalAnswers += 1;
      if (isCorrect) record.correctAnswers += 1;

      userList.push({
        questionId,
        selectedOptionId: optionId,
        isCorrect,
        date: todayStr,
      });
    }

    const effectiveAttempt = existing ?? userList[userList.length - 1];
    const streak = computeConsecutiveUtcStreak(
      userList.map((a) => a.date),
      todayStr
    );

    const totalAnswered = userList.length;
    const totalCorrect = userList.filter((a) => a.isCorrect).length;
    const overallAccuracy = Math.round((totalCorrect / Math.max(1, totalAnswered)) * 100);

    return {
      isCorrect: effectiveAttempt.isCorrect,
      correctOptionId: correctOption?.id || optionId,
      explanation: record.generalRationale,
      userStreak: streak,
      totalAnswered,
      overallAccuracyPercentage: overallAccuracy,
      persistenceScope: 'session_local',
      optionRationales: record.options.map((o) => ({
        id: o.id,
        isCorrect: o.isCorrect,
        rationale: o.specificRationale,
      })),
    };
  }

  getHistory(userId?: string): {
    streak: number;
    totalCompleted: number;
    pastQuestions: { id: string; dateStr: string; title: string; category: string }[];
  } {
    const attempts = userId ? this.userAttempts.get(userId) || [] : [];
    const todayStr = getUtcDateKey();
    const pastQuestions = this.questions.map((q) => ({
      id: q.id,
      dateStr: q.dateStr,
      title: q.title,
      category: q.category,
    }));

    return {
      streak: computeConsecutiveUtcStreak(
        attempts.map((a) => a.date),
        todayStr
      ),
      totalCompleted: attempts.length,
      pastQuestions,
    };
  }
}

export const qotdStore = new QotdStore();
