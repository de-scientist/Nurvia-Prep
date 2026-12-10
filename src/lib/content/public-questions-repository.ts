import type { ClinicalReference } from "@/components/seo/ClinicalReviewerCard";

export type QuestionPublicationStatus = "Published" | "Draft" | "Protected";
export type QuestionVisibility = "public" | "authenticated" | "protected";

export interface PublicQuestionOption {
  label: string;
  text: string;
  isCorrect: boolean;
}

export interface PublicQuestionRecord {
  id: string;
  slug: string;
  seoTitle: string;
  h1Question: string;
  metaDescription: string;
  introSummary: string;
  stem: string;
  options: PublicQuestionOption[];
  directAnswer: string;
  rationale: string;
  clinicalTakeaway: string;
  subject: string;
  subjectSlug: string;
  topicSlug?: string;
  pathway: "RN" | "LPN" | "Both";
  examFocus: string;
  relatedConcepts: string[];
  references: ClinicalReference[];
  publishedDate: string;
  updatedDate: string;
  reviewedDate: string;
  isPublic: boolean;
  publicationStatus: QuestionPublicationStatus;
  visibility: QuestionVisibility;
}

/**
 * Explicit publication & security boundary for public nursing questions.
 * Protected, unpublished, or authenticated-only questions must NEVER pass this check.
 */
export function isPubliclyIndexableQuestion(
  record: Pick<PublicQuestionRecord, "isPublic" | "publicationStatus" | "visibility"> | null | undefined
): boolean {
  if (!record) return false;
  return (
    record.isPublic === true &&
    record.publicationStatus === "Published" &&
    record.visibility === "public"
  );
}

const PUBLIC_QUESTION_RECORDS: readonly PublicQuestionRecord[] = [
  {
    id: "pub-q-warfarin-inr",
    slug: "warfarin-pt-inr-monitoring-nursing-question",
    seoTitle: "Warfarin PT/INR Monitoring: Nursing Pharmacology Question",
    h1Question: "Why are frequent blood tests necessary for a client prescribed warfarin?",
    metaDescription:
      "Learn why nurses monitor PT and INR for clients taking warfarin. Review this approved QuizNurse pharmacology practice question with clinical rationale and key takeaways.",
    introSummary:
      "Warfarin is a high-alert oral anticoagulant requiring routine coagulation monitoring to balance stroke or clot prevention against bleeding risk.",
    stem: "A nurse is caring for a client who has been prescribed warfarin. The client asks why frequent blood tests are necessary. Which response by the nurse is most appropriate?",
    options: [
      { label: "A", text: "To check your blood sugar levels regularly", isCorrect: false },
      {
        label: "B",
        text: "To monitor the time it takes for your blood to clot and adjust the dose accordingly",
        isCorrect: true,
      },
      { label: "C", text: "To ensure your kidneys are functioning properly", isCorrect: false },
      { label: "D", text: "To check for any signs of infection in the blood", isCorrect: false },
    ],
    directAnswer:
      "Frequent blood tests (PT and INR) are necessary when taking warfarin to monitor blood clotting time and safely adjust the medication dose.",
    rationale:
      "Warfarin is a vitamin K antagonist oral anticoagulant. Frequent monitoring of Prothrombin Time (PT) and International Normalized Ratio (INR) is essential to maintain therapeutic anticoagulation (commonly INR 2.0–3.0 for atrial fibrillation or DVT/PE) while minimizing hemorrhage risk. Warfarin does not directly alter blood glucose, renal clearance, or leukocyte counts.",
    clinicalTakeaway:
      "Monitor PT/INR closely, teach clients to maintain consistent dietary vitamin K intake, and keep phytonadione (Vitamin K) in mind as the reversal agent.",
    subject: "Pharmacology",
    subjectSlug: "pharmacology",
    topicSlug: "anticoagulants-heparin-warfarin",
    pathway: "Both",
    examFocus: "RN & LPN Pharmacology",
    relatedConcepts: ["PT/INR Monitoring", "Anticoagulants", "Vitamin K Antagonist", "Bleeding Precautions"],
    references: [
      {
        source: "American Heart Association (AHA)",
        title: "Anticoagulation Therapy & INR Monitoring Clinical Guidance",
        url: "https://www.heart.org",
      },
      {
        source: "NCSBN",
        title: "Clinical Judgment Measurement Model & Medication Safety",
        url: "https://www.ncsbn.org",
      },
    ],
    publishedDate: "2026-01-15",
    updatedDate: "2026-12-01",
    reviewedDate: "2026-12-01",
    isPublic: true,
    publicationStatus: "Published",
    visibility: "public",
  },
  {
    id: "pub-q-digoxin-apical-pulse",
    slug: "digoxin-priority-assessment-apical-pulse-nursing-question",
    seoTitle: "Digoxin Priority Assessment & Toxicity Signs: Nursing Question",
    h1Question: "Which clinical assessment is a priority before administering digoxin?",
    metaDescription:
      "Review the priority nursing assessment before administering digoxin 0.25 mg PO, including apical pulse thresholds, hypokalemia risk, and early toxicity cues.",
    introSummary:
      "Digoxin has a narrow therapeutic window (0.5–2.0 ng/mL) and slows AV node conduction, making pre-administration cardiac assessment essential.",
    stem: "A nurse is preparing to administer digoxin 0.25 mg PO to an adult client diagnosed with heart failure. Which clinical assessment is a priority before administering this medication?",
    options: [
      { label: "A", text: "Measure the client's blood pressure in both arms", isCorrect: false },
      { label: "B", text: "Auscultate the apical pulse rate for one full minute", isCorrect: true },
      { label: "C", text: "Check the client's capillary blood glucose level", isCorrect: false },
      { label: "D", text: "Check the client's most recent sodium laboratory value", isCorrect: false },
    ],
    directAnswer:
      "The priority assessment before administering digoxin is auscultating the apical pulse for one full minute (60 seconds) and withholding the dose if the adult heart rate is below 60 bpm.",
    rationale:
      "Digoxin is a cardiac glycoside with positive inotropic and negative chronotropic effects. Counting the apical pulse for 60 full seconds detects bradycardia or dysrhythmias prior to dosing. If the adult apical pulse is < 60 bpm, withhold the medication and notify the prescriber. In addition, hypokalemia (< 3.5 mEq/L) increases myocardial sensitivity to digoxin and predisposes the client to digoxin toxicity (anorexia, nausea, vomiting, yellow-green visual halos, and bradycardia).",
    clinicalTakeaway:
      "Always check apical pulse for 60 seconds and review serum potassium before giving digoxin; early toxicity often presents with GI symptoms and visual halos.",
    subject: "Pharmacology",
    subjectSlug: "pharmacology",
    topicSlug: "cardiac-glycosides-digoxin",
    pathway: "Both",
    examFocus: "Cardiovascular Pharmacology",
    relatedConcepts: ["Digoxin Toxicity", "Apical Pulse", "Hypokalemia", "Heart Failure"],
    references: [
      {
        source: "American Heart Association (AHA)",
        title: "Heart Failure Pharmacotherapy & Digitalis Monitoring",
        url: "https://www.heart.org",
      },
      {
        source: "NCSBN",
        title: "Pharmacological and Parenteral Therapies Test Plan",
        url: "https://www.ncsbn.org",
      },
    ],
    publishedDate: "2026-01-15",
    updatedDate: "2026-12-01",
    reviewedDate: "2026-12-01",
    isPublic: true,
    publicationStatus: "Published",
    visibility: "public",
  },
  {
    id: "pub-q-hyperkalemia-ecg",
    slug: "hyperkalemia-ecg-changes-peaked-t-waves-nursing-question",
    seoTitle: "Hyperkalemia ECG Changes (Peaked T Waves): Nursing Question",
    h1Question: "Which ECG change is commonly associated with hyperkalemia?",
    metaDescription:
      "Which electrolyte imbalance causes peaked T waves? Review hyperkalemia ECG findings, priority cardiac monitoring, and emergency nursing interventions.",
    introSummary:
      "Elevated serum potassium (> 5.0 mEq/L) alters myocardial repolarization and can rapidly progress to life-threatening ventricular dysrhythmias.",
    stem: "A nurse reviews the telemetry strip of a client with acute kidney injury whose serum potassium level is 6.4 mEq/L. Which ECG finding is most commonly associated with hyperkalemia?",
    options: [
      { label: "A", text: "Flattened T waves and prominent U waves", isCorrect: false },
      { label: "B", text: "Tall, narrow, peaked T waves", isCorrect: true },
      { label: "C", text: "Shortened PR interval with delta waves", isCorrect: false },
      { label: "D", text: "Isolated ST-segment depression with normal T waves", isCorrect: false },
    ],
    directAnswer:
      "Hyperkalemia is classically associated with tall, narrow, peaked T waves on the ECG, and severe elevations can progress to widened QRS complexes and ventricular fibrillation.",
    rationale:
      "Elevated extracellular potassium accelerates phase 3 myocardial repolarization, producing tall, peaked (tented) T waves as an early ECG hallmark. As serum potassium rises further, the PR interval prolongs, P waves flatten, and the QRS complex widens. By contrast, hypokalemia produces flattened T waves and prominent U waves. Priority nursing actions include continuous cardiac monitoring and preparing emergency orders such as IV calcium gluconate (to stabilize the cardiac membrane) and IV regular insulin with dextrose (to shift potassium intracellularly).",
    clinicalTakeaway:
      "Tall peaked T waves = Hyperkalemia. Stabilize the myocardium first with IV calcium gluconate when ECG changes are present, then shift/remove potassium.",
    subject: "Medical-Surgical",
    subjectSlug: "medical-surgical",
    topicSlug: "fluid-electrolytes-balance",
    pathway: "RN",
    examFocus: "Fluid & Electrolytes / Telemetry",
    relatedConcepts: ["Hyperkalemia", "Peaked T Waves", "ECG Interpretation", "Calcium Gluconate"],
    references: [
      {
        source: "American Heart Association (AHA)",
        title: "ACLS Electrolyte Emergencies & Hyperkalemia Management",
        url: "https://www.heart.org",
      },
      {
        source: "NCSBN",
        title: "Physiological Adaptation & Electrolyte Imbalances",
        url: "https://www.ncsbn.org",
      },
    ],
    publishedDate: "2026-02-01",
    updatedDate: "2026-12-01",
    reviewedDate: "2026-12-01",
    isPublic: true,
    publicationStatus: "Published",
    visibility: "public",
  },
  {
    id: "pub-q-pulmonary-embolism-cues",
    slug: "postoperative-pulmonary-embolism-vs-atelectasis-nursing-question",
    seoTitle: "Pulmonary Embolism vs. Atelectasis Cues: NGN Nursing Question",
    h1Question: "Which clinical findings support Pulmonary Embolism rather than Atelectasis?",
    metaDescription:
      "Distinguish acute postoperative pulmonary embolism from atelectasis using NCSBN Clinical Judgment cues: pleuritic chest pain, tachycardia, and hypoxia.",
    introSummary:
      "Postoperative orthopedic clients carry elevated venous thromboembolism (VTE) risk; rapid cue recognition separates pulmonary embolism from routine atelectasis.",
    stem: "A nurse on an inpatient surgical unit cares for a client on postoperative Day 2 following total knee arthroplasty who develops acute-onset chest pain and tachypnea. Which clinical findings support a hypothesis of Pulmonary Embolism (PE) rather than Atelectasis?",
    options: [
      {
        label: "A",
        text: "Sudden sharp pleuritic chest pain and unexplained tachycardia (HR 120)",
        isCorrect: true,
      },
      {
        label: "B",
        text: "Gradual low-grade temperature elevation (38.0°C) responsive to incentive spirometry",
        isCorrect: false,
      },
      {
        label: "C",
        text: "Diminished breath sounds at bilateral bases with dry nonproductive cough",
        isCorrect: false,
      },
      {
        label: "D",
        text: "Decreased urine output with clear bilateral lung sounds",
        isCorrect: false,
      },
    ],
    directAnswer:
      "Sudden sharp pleuritic chest pain, tachypnea, and unexplained tachycardia (HR 120) strongly support acute Pulmonary Embolism rather than postoperative atelectasis.",
    rationale:
      "Acute pulmonary embolism presents characteristically with sudden-onset sharp pleuritic chest pain, unexplained tachycardia, tachypnea, and hypoxemia in high-risk postoperative orthopedic clients. Atelectasis typically develops more gradually with diminished bibasilar breath sounds and low-grade fever that improves with deep breathing and incentive spirometry.",
    clinicalTakeaway:
      "Sudden dyspnea + pleuritic chest pain + tachycardia after orthopedic surgery = immediate PE evaluation, head-of-bed elevation, oxygen, and rapid provider notification.",
    subject: "Medical-Surgical",
    subjectSlug: "medical-surgical",
    pathway: "RN",
    examFocus: "NGN Clinical Judgment / Med-Surg",
    relatedConcepts: ["Pulmonary Embolism", "Atelectasis", "Virchow Triad", "Postoperative Complications"],
    references: [
      {
        source: "NCSBN",
        title: "Next Generation NCLEX Clinical Judgment Measurement Model",
        url: "https://www.ncsbn.org",
      },
      {
        source: "CDC",
        title: "Venous Thromboembolism (VTE) Prevention & Risk Factors",
        url: "https://www.cdc.gov",
      },
    ],
    publishedDate: "2026-01-15",
    updatedDate: "2026-12-01",
    reviewedDate: "2026-12-01",
    isPublic: true,
    publicationStatus: "Published",
    visibility: "public",
  },
  {
    id: "pub-q-respiratory-distress-priority",
    slug: "respiratory-distress-priority-nursing-intervention-question",
    seoTitle: "Priority Nursing Intervention for Respiratory Distress: Question",
    h1Question: "What should a nurse do first when a patient develops acute respiratory distress?",
    metaDescription:
      "Practice priority nursing interventions for acute respiratory distress and pulmonary edema: positioning, oxygenation, and airway-breathing-circulation sequencing.",
    introSummary:
      "When a client develops acute dyspnea and hypoxemia, airway and breathing interventions take immediate precedence over diagnostic tests or IV fluid boluses.",
    stem: "A client with acute decompensated heart failure presents with severe dyspnea, bilateral pulmonary crackles, and SpO2 87%. Which nursing action is the immediate priority?",
    options: [
      {
        label: "A",
        text: "Place the client in high-Fowler's position and administer supplemental oxygen",
        isCorrect: true,
      },
      {
        label: "B",
        text: "Infuse a 500 mL normal saline IV fluid bolus",
        isCorrect: false,
      },
      {
        label: "C",
        text: "Encourage oral fluids to improve hydration",
        isCorrect: false,
      },
      {
        label: "D",
        text: "Obtain a routine 12-lead ECG before intervening",
        isCorrect: false,
      },
    ],
    directAnswer:
      "The immediate priority when a client develops acute respiratory distress with hypoxemia is to elevate the head of the bed (high-Fowler's position) and administer supplemental oxygen.",
    rationale:
      "High-Fowler's positioning reduces venous return (preload) to an overloaded heart and maximizes diaphragmatic excursion, while supplemental oxygen immediately addresses life-threatening hypoxemia (SpO2 87%). Infusing an IV fluid bolus in fluid-overloaded heart failure would worsen pulmonary edema, and delaying oxygenation for routine diagnostics violates ABC (Airway, Breathing, Circulation) prioritization.",
    clinicalTakeaway:
      "For acute dyspnea and hypoxemia: sit the client upright (high-Fowler's) and apply oxygen first, then assess lung sounds, vital signs, and diuretic/vasodilator orders.",
    subject: "Medical-Surgical",
    subjectSlug: "medical-surgical",
    pathway: "Both",
    examFocus: "Airway & Breathing Prioritization",
    relatedConcepts: ["Respiratory Distress", "High-Fowler Position", "Pulmonary Edema", "ABCs"],
    references: [
      {
        source: "American Heart Association (AHA)",
        title: "Acute Decompensated Heart Failure & Oxygenation Principles",
        url: "https://www.heart.org",
      },
      {
        source: "NCSBN",
        title: "Management of Care & Physiological Integrity",
        url: "https://www.ncsbn.org",
      },
    ],
    publishedDate: "2026-01-20",
    updatedDate: "2026-12-01",
    reviewedDate: "2026-12-01",
    isPublic: true,
    publicationStatus: "Published",
    visibility: "public",
  },
  {
    id: "pub-q-hand-hygiene-duration",
    slug: "hand-hygiene-soap-and-water-duration-fundamentals-question",
    seoTitle: "Hand Hygiene Duration & Infection Control: Fundamentals Question",
    h1Question: "What is the minimum duration for lathering hands during soap-and-water hand hygiene?",
    metaDescription:
      "Review CDC and WHO hand hygiene standards for nursing fundamentals exams, including soap-and-water scrubbing duration and C. difficile precautions.",
    introSummary:
      "Proper hand hygiene is the single most effective nursing intervention for preventing healthcare-associated infections (HAIs).",
    stem: "A nurse is performing hand hygiene before entering an isolation room. What is the minimum duration for lathering hands with antimicrobial soap under running water?",
    options: [
      { label: "A", text: "5 seconds", isCorrect: false },
      { label: "B", text: "10 seconds", isCorrect: false },
      { label: "C", text: "15 to 20 seconds", isCorrect: true },
      { label: "D", text: "45 seconds", isCorrect: false },
    ],
    directAnswer:
      "The minimum recommended duration for scrubbing lathered hands with soap and water is at least 15 to 20 seconds (20 seconds per CDC/WHO guidance).",
    rationale:
      "The CDC and WHO recommend scrubbing all surfaces of the hands and fingers vigorously with friction for at least 15 to 20 seconds to effectively dislodge transient microorganisms before rinsing. Soap and water (rather than alcohol-based hand rub) is specifically required when hands are visibly soiled or when caring for clients with spore-forming organisms such as Clostridioides difficile.",
    clinicalTakeaway:
      "Scrub with soap and water for at least 20 seconds; always use soap and water—not alcohol sanitizer—for C. difficile or visibly soiled hands.",
    subject: "Fundamentals",
    subjectSlug: "fundamentals",
    pathway: "Both",
    examFocus: "Infection Control & Patient Safety",
    relatedConcepts: ["Hand Hygiene", "Infection Prevention", "Isolation Precautions", "C. difficile"],
    references: [
      {
        source: "CDC",
        title: "Hand Hygiene in Healthcare Settings",
        url: "https://www.cdc.gov/handhygiene",
      },
      {
        source: "WHO",
        title: "Guidelines on Hand Hygiene in Health Care",
        url: "https://www.who.int",
      },
    ],
    publishedDate: "2026-01-20",
    updatedDate: "2026-12-01",
    reviewedDate: "2026-12-01",
    isPublic: true,
    publicationStatus: "Published",
    visibility: "public",
  },
  {
    id: "pub-q-iv-drip-rate-calculation",
    slug: "iv-drip-rate-gtt-per-min-nursing-calculation-question",
    seoTitle: "How to Calculate IV Drip Rates (gtt/min): Nursing Math Question",
    h1Question: "How do you calculate an IV drip rate in drops per minute (gtt/min)?",
    metaDescription:
      "Step-by-step nursing dosage calculation for IV gravity drip rates (gtt/min) using volume, time in minutes, and drop factor.",
    introSummary:
      "Gravity IV drip rate calculations are a core RN and LPN medication-safety competency tested across nursing fundamentals and exit exams.",
    stem: "A provider prescribes 1,000 mL of 0.9% sodium chloride to infuse over 8 hours via gravity tubing with a drop factor of 15 gtt/mL. What rate in drops per minute (gtt/min) should the nurse set? (Round to the nearest whole number.)",
    options: [
      { label: "A", text: "21 gtt/min", isCorrect: false },
      { label: "B", text: "31 gtt/min", isCorrect: true },
      { label: "C", text: "42 gtt/min", isCorrect: false },
      { label: "D", text: "125 gtt/min", isCorrect: false },
    ],
    directAnswer:
      "Using the formula (Volume in mL × Drop Factor in gtt/mL) ÷ Time in minutes: (1,000 × 15) ÷ (8 × 60) = 15,000 ÷ 480 = 31.25, which rounds to 31 gtt/min.",
    rationale:
      "To calculate a manual gravity IV drip rate in drops per minute (gtt/min), multiply total volume (1,000 mL) by the tubing drop factor (15 gtt/mL) to get 15,000 total drops, then divide by total infusion time in minutes (8 hours × 60 min/hr = 480 minutes). 15,000 ÷ 480 = 31.25 gtt/min, rounded to the nearest whole drop = 31 gtt/min. (125 mL/hr is the hourly pump rate, not the gravity gtt/min rate.)",
    clinicalTakeaway:
      "Formula: gtt/min = (Volume mL × Drop Factor gtt/mL) ÷ (Hours × 60). Always round gravity drops per minute to the nearest whole number.",
    subject: "Nursing Calculations",
    subjectSlug: "nursing-calculations",
    pathway: "Both",
    examFocus: "Dosage & IV Drip Rate Calculations",
    relatedConcepts: ["IV Drip Rate", "Drop Factor", "Dosage Calculations", "Medication Safety"],
    references: [
      {
        source: "NCSBN",
        title: "Pharmacological and Parenteral Therapies: Dosage Calculation",
        url: "https://www.ncsbn.org",
      },
    ],
    publishedDate: "2026-02-10",
    updatedDate: "2026-12-01",
    reviewedDate: "2026-12-01",
    isPublic: true,
    publicationStatus: "Published",
    visibility: "public",
  },
  {
    id: "pub-q-hypovolemic-vs-cardiogenic-shock",
    slug: "hypovolemic-vs-cardiogenic-shock-nursing-question",
    seoTitle: "Hypovolemic vs. Cardiogenic Shock: Nursing Practice Question",
    h1Question: "What is the key difference between hypovolemic and cardiogenic shock?",
    metaDescription:
      "Compare hypovolemic shock and cardiogenic shock in nursing practice: hemodynamic cues, jugular venous distension, pulmonary crackles, and fluid management.",
    introSummary:
      "Both hypovolemic and cardiogenic shock cause hypotension and tissue hypoperfusion, but their fluid-volume states require opposite initial interventions.",
    stem: "A nurse is comparing two hypotensive clients in the intensive care unit: one in hypovolemic shock and one in cardiogenic shock. Which assessment finding most clearly differentiates cardiogenic shock from hypovolemic shock?",
    options: [
      {
        label: "A",
        text: "Tachycardia and cool, clammy skin",
        isCorrect: false,
      },
      {
        label: "B",
        text: "Jugular venous distension (JVD) and bilateral pulmonary crackles",
        isCorrect: true,
      },
      {
        label: "C",
        text: "Decreased urine output below 30 mL/hr",
        isCorrect: false,
      },
      {
        label: "D",
        text: "Hypotension with narrowed pulse pressure",
        isCorrect: false,
      },
    ],
    directAnswer:
      "Jugular venous distension (JVD) and bilateral pulmonary crackles differentiate cardiogenic shock (pump failure with fluid backup) from hypovolemic shock (intravascular volume depletion with flat neck veins and clear lungs).",
    rationale:
      "Both shock states share compensatory sympathetic findings such as tachycardia, cool clammy skin, hypotension, and oliguria (< 30 mL/hr). However, cardiogenic shock results from myocardial pump failure, causing blood to back up into the pulmonary and systemic venous circulation—producing JVD, elevated CVP/PAWP, and pulmonary crackles. Hypovolemic shock presents with depleted intravascular volume, flat neck veins, and clear lung fields; aggressive IV fluid resuscitation helps hypovolemic shock but can worsen pulmonary edema in cardiogenic shock.",
    clinicalTakeaway:
      "Hypovolemic shock = low volume (flat neck veins, clear lungs, give isotonic fluids). Cardiogenic shock = pump failure (JVD, crackles, cautious fluids + inotropes/vasopressors).",
    subject: "Medical-Surgical",
    subjectSlug: "medical-surgical",
    pathway: "RN",
    examFocus: "Critical Care & Hemodynamics",
    relatedConcepts: ["Cardiogenic Shock", "Hypovolemic Shock", "Hemodynamic Monitoring", "Fluid Overload"],
    references: [
      {
        source: "American Heart Association (AHA)",
        title: "Cardiogenic Shock Recognition and Stabilization",
        url: "https://www.heart.org",
      },
      {
        source: "NCSBN",
        title: "Physiological Adaptation: Hemodynamics and Shock",
        url: "https://www.ncsbn.org",
      },
    ],
    publishedDate: "2026-02-12",
    updatedDate: "2026-12-01",
    reviewedDate: "2026-12-01",
    isPublic: true,
    publicationStatus: "Published",
    visibility: "public",
  },
];

export function getPublicQuestions(): PublicQuestionRecord[] {
  return PUBLIC_QUESTION_RECORDS.filter(isPubliclyIndexableQuestion);
}

export function getPublicQuestionBySlug(slug: string): PublicQuestionRecord | null {
  const normalized = (slug || "").trim().toLowerCase();
  if (!normalized) return null;
  const match = PUBLIC_QUESTION_RECORDS.find((q) => q.slug.toLowerCase() === normalized);
  return isPubliclyIndexableQuestion(match) ? match! : null;
}

export function getRelatedPublicQuestions(
  currentSlug: string,
  limit = 3
): PublicQuestionRecord[] {
  const all = getPublicQuestions();
  const current = all.find((q) => q.slug === currentSlug);
  const others = all.filter((q) => q.slug !== currentSlug);
  if (!current) return others.slice(0, limit);

  const prioritized = [...others].sort((a, b) => {
    const aSameSubject = a.subjectSlug === current.subjectSlug ? 1 : 0;
    const bSameSubject = b.subjectSlug === current.subjectSlug ? 1 : 0;
    return bSameSubject - aSameSubject;
  });
  return prioritized.slice(0, limit);
}

export function getPublicQuestionsBySubject(subjectSlug: string): PublicQuestionRecord[] {
  const norm = (subjectSlug || "").trim().toLowerCase();
  return getPublicQuestions().filter((q) => q.subjectSlug.toLowerCase() === norm);
}
