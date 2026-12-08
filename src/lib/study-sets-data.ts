export interface SampleQuestion {
  id: string;
  questionNumber: number;
  totalQuestions: number;
  modeBadge: string;
  topic: string;
  stem: string;
  options: {
    letter: string;
    text: string;
    isCorrect: boolean;
  }[];
  rationale: string;
  clinicalTip: string;
}

export interface StudentTestimonial {
  id: string;
  displayName: string;
  examTrack: string; // subject focus (e.g. "Pharmacology", "Pathophysiology", "Med-Surg Clinicals"); separate from pathway
  pathway: "RN" | "PN_LPN";
  programId: 9 | 6;
  resultStatus: string;
  testimonial: string;
  examDate?: string;
  avatarUrl?: string;
  scoreOrLevel?: string;
  roleOrQualification?: string;
  attribution?: string;
  source: "verified_backend" | "approved_local" | "none";
  isSample: false;
}

export interface StudySetItem {
  id: string;
  title: string;
  slug: string;
  category: "FUNDAMENTALS" | "CORE SERIES" | "SPECIALTIES" | "NURSING MATH" | "EXIT EXAM" | "NCLEX RN" | "Nursing Practice" | "LPN ATI Maternity" | "RN Regular Foundations of Nursing" | "RN Regular Microbiology";
  pathway: "RN" | "PN_LPN" | "RN_Exit" | "PN_Exit" | "All";
  examTrack: "ATI" | "HESI" | "NCLEX" | "Regular";
  subject?: string;
  badge: "Free" | "Included" | "Proctored";
  hasRationales: boolean;
  hasNgnFormat: boolean;
  description: string;
  previewQuestion?: {
    stem: string;
    options: string[];
    correctIndex: number;
    rationale: string;
  };
}

// Hero Quick Practice Sample Questions
export const heroPracticeQuestions: SampleQuestion[] = [
  {
    id: "q-hero-01",
    questionNumber: 1,
    totalQuestions: 3,
    modeBadge: "Learn-as-you-go mode",
    topic: "PHARMACOLOGY",
    stem: "A nurse is caring for a client who has been prescribed warfarin. The client asks why frequent blood tests are necessary. Which response by the nurse is most appropriate?",
    options: [
      {
        letter: "A",
        text: "To check your blood sugar levels regularly",
        isCorrect: false,
      },
      {
        letter: "B",
        text: "To monitor the time it takes for your blood to clot and adjust the dose accordingly",
        isCorrect: true,
      },
      {
        letter: "C",
        text: "To ensure your kidneys are functioning properly",
        isCorrect: false,
      },
      {
        letter: "D",
        text: "To check for any signs of infection in the blood",
        isCorrect: false,
      },
    ],
    rationale:
      "Warfarin is a vitamin K antagonist oral anticoagulant. Frequent monitoring of Prothrombin Time (PT) and International Normalized Ratio (INR) is critical to balance antithrombotic efficacy with bleeding risk (target therapeutic INR typically 2.0 to 3.0 for DVT/PE or atrial fibrillation).",
    clinicalTip:
      "Clinical judgment reminder: Warfarin does not alter blood glucose, renal clearance, or leukocyte counts. Reassure the patient while emphasizing consistency in dietary vitamin K intake.",
  },
  {
    id: "q-hero-02",
    questionNumber: 2,
    totalQuestions: 3,
    modeBadge: "Learn-as-you-go mode",
    topic: "CARDIOVASCULAR / ATI PHARM",
    stem: "A nurse is preparing to administer digoxin 0.25 mg PO to an adult client diagnosed with heart failure. Which clinical assessment is a priority before administering this medication?",
    options: [
      {
        letter: "A",
        text: "Measure the client's blood pressure in both arms",
        isCorrect: false,
      },
      {
        letter: "B",
        text: "Auscultate the apical pulse rate for one full minute",
        isCorrect: true,
      },
      {
        letter: "C",
        text: "Check the client's capillary blood glucose level",
        isCorrect: false,
      },
      {
        letter: "D",
        text: "Check the client's most recent sodium laboratory value",
        isCorrect: false,
      },
    ],
    rationale:
      "Digoxin is a cardiac glycoside with positive inotropic and negative chronotropic effects. The apical pulse must be counted for 60 seconds prior to administration. If the rate is < 60 bpm in adults, the dose must be withheld and the prescriber notified to prevent severe bradycardia or complete heart block.",
    clinicalTip:
      "Hypokalemia (potassium < 3.5 mEq/L) potentiates digoxin toxicity; always assess serum potassium along with apical heart rate.",
  },
  {
    id: "q-hero-03",
    questionNumber: 3,
    totalQuestions: 3,
    modeBadge: "Learn-as-you-go mode",
    topic: "CLINICAL JUDGMENT / NGN MED-SURG",
    stem: "A nurse on an inpatient surgical unit cares for a client on postoperative Day 2 following total knee arthroplasty who develops acute-onset chest pain and tachypnea. Which clinical findings support a hypothesis of Pulmonary Embolism (PE) rather than Atelectasis?",
    options: [
      {
        letter: "A",
        text: "Sudden sharp pleuritic chest pain and unexplained tachycardia (HR 120)",
        isCorrect: true,
      },
      {
        letter: "B",
        text: "Gradual low-grade temperature elevation (38.0°C) responsive to incentive spirometry",
        isCorrect: false,
      },
      {
        letter: "C",
        text: "Diminished breath sounds at bilateral bases with dry nonproductive cough",
        isCorrect: false,
      },
      {
        letter: "D",
        text: "Decreased urine output with clear bilateral lung sounds",
        isCorrect: false,
      },
    ],
    rationale:
      "Acute pulmonary embolism presents characteristically with sudden-onset sharp pleuritic chest pain, unexplained tachycardia, tachypnea, and profound hypoxia refractory to low-flow oxygen in high-risk postoperative orthopedic patients. Atelectasis tends to develop gradually with low-grade fever responsive to spirometry.",
    clinicalTip:
      "NGN Recognize & Analyze Cues: Orthopedic surgery carries high Virchow's triad risk. Sudden dyspnea + tachycardia = emergency PE protocol until ruled out.",
  },
];

// Genuine learner testimonials are retrieved exclusively from the authoritative backend.
// No synthetic or placeholder testimonials are stored locally.
export const sampleStudentTestimonials: StudentTestimonial[] = [];


// Study-Set Cards for Homepage & Study Library
export const initialStudySets: StudySetItem[] = [
  {
    id: "set-ati-fund",
    title: "ATI Fundamentals",
    slug: "ati-fundamentals",
    category: "FUNDAMENTALS",
    pathway: "RN",
    examTrack: "ATI",
    subject: "Fundamentals",
    badge: "Free",
    hasRationales: true,
    hasNgnFormat: true,
    description:
      "Foundational nursing concepts — patient safety, infection control, vital signs, and the nursing process. Practice with rationale-based questions matching ATI's content outline.",
    previewQuestion: {
      stem: "A nurse is performing hand hygiene before entering an isolation room. What is the minimum duration for lathering hands with antimicrobial soap under running water?",
      options: ["5 seconds", "10 seconds", "15 to 20 seconds", "45 seconds"],
      correctIndex: 2,
      rationale: "The CDC and WHO recommend scrubbing hands vigorously with friction for at least 15 to 20 seconds to effectively dislodge transient pathogens.",
    },
  },
  {
    id: "set-ati-medsurg",
    title: "ATI Adult Medical-Surgical",
    slug: "ati-adult-med-surg",
    category: "CORE SERIES",
    pathway: "RN",
    examTrack: "ATI",
    subject: "Medical-Surgical",
    badge: "Free",
    hasRationales: true,
    hasNgnFormat: true,
    description:
      "Care of adult patients across major body systems — cardiovascular, respiratory, renal, endocrine, and GI. One of the most heavily weighted proctored exams.",
    previewQuestion: {
      stem: "A client with acute decompensated heart failure presents with severe dyspnea, bilateral pulmonary crackles, and SpO2 87%. Which nursing action is the immediate priority?",
      options: [
        "Place the client in high-Fowler's position and administer supplemental oxygen",
        "Infuse a 500 mL normal saline IV fluid bolus",
        "Encourage oral fluids to improve hydration",
        "Obtain a routine 12-lead ECG",
      ],
      correctIndex: 0,
      rationale: "High-Fowler's positioning reduces venous return (preload) and promotes maximal lung excursion, while oxygen relieves life-threatening hypoxia.",
    },
  },
  {
    id: "set-ati-pharm",
    title: "ATI Pharmacology",
    slug: "ati-pharmacology",
    category: "CORE SERIES",
    pathway: "RN",
    examTrack: "ATI",
    subject: "Pharmacology",
    badge: "Free",
    hasRationales: true,
    hasNgnFormat: true,
    description:
      "Drug classifications, mechanisms of action, side effects, and nursing implications for medication administration. Organized by drug class.",
    previewQuestion: {
      stem: "A client newly prescribed furosemide 40 mg daily reports muscle cramps and weakness. Which serum electrolyte imbalance does the nurse anticipate?",
      options: ["Hypercalcemia", "Hypokalemia", "Hypernatremia", "Hypermagnesemia"],
      correctIndex: 1,
      rationale: "Furosemide is a loop diuretic that causes substantial urinary excretion of potassium, leading to hypokalemia, muscle weakness, and cardiac arrhythmias.",
    },
  },
  {
    id: "set-ati-dosage",
    title: "ATI Dosage Calculations",
    slug: "ati-dosage-calculations",
    category: "NURSING MATH",
    pathway: "RN",
    examTrack: "ATI",
    subject: "Dosage Calculations",
    badge: "Free",
    hasRationales: true,
    hasNgnFormat: true,
    description:
      "Medication math — oral and IV dosages, drip rates, unit conversions, and weight-based dosing. Step-by-step worked solutions for every problem.",
    previewQuestion: {
      stem: "Order: Potassium chloride 20 mEq in 250 mL D5W over 2 hours. What is the hourly infusion rate in mL/hr?",
      options: ["100 mL/hr", "125 mL/hr", "150 mL/hr", "250 mL/hr"],
      correctIndex: 1,
      rationale: "Total volume (250 mL) divided by total time (2 hours) = 125 mL/hr.",
    },
  },
  {
    id: "set-ati-maternal",
    title: "ATI Maternal Newborn",
    slug: "ati-maternal-newborn",
    category: "SPECIALTIES",
    pathway: "RN",
    examTrack: "ATI",
    subject: "Maternal Newborn",
    badge: "Free",
    hasRationales: true,
    hasNgnFormat: true,
    description:
      "Antepartum, intrapartum, postpartum, and newborn care, including pregnancy and labor complications. Organized by stage of the maternity cycle.",
    previewQuestion: {
      stem: "A nurse notes late decelerations on the electronic fetal monitoring strip. What is the immediate priority intervention?",
      options: [
        "Reposition the mother to left-lateral position and administer high-flow oxygen",
        "Administer IV oxytocin to hasten labor progression",
        "Place the mother in supine Trendelenburg position",
        "Prepare the client immediately for general anesthesia",
      ],
      correctIndex: 0,
      rationale: "Late decelerations indicate uteroplacental insufficiency. Turning the client laterally alleviates aortocaval compression and improves placental perfusion.",
    },
  },
  {
    id: "set-ati-pediatrics",
    title: "ATI Pediatrics",
    slug: "ati-pediatrics",
    category: "SPECIALTIES",
    pathway: "RN",
    examTrack: "ATI",
    subject: "Pediatrics",
    badge: "Free",
    hasRationales: true,
    hasNgnFormat: true,
    description:
      "Nursing Care of Children — growth and development milestones, pediatric illness, and family-centered care by age group.",
    previewQuestion: {
      stem: "A 4-year-old child is hospitalized with suspected acute epiglottitis. Which action is strictly contraindicated?",
      options: [
        "Inspecting the child's throat with a tongue blade",
        "Allowing the child to sit upright in tripod position",
        "Keeping emergency airway equipment at bedside",
        "Administering humidified oxygen as tolerated",
      ],
      correctIndex: 0,
      rationale: "Inserting a tongue blade into the oropharynx can trigger severe laryngospasm and immediate complete airway occlusion.",
    },
  },
  {
    id: "set-ati-mental",
    title: "ATI Mental Health",
    slug: "ati-mental-health",
    category: "SPECIALTIES",
    pathway: "RN",
    examTrack: "ATI",
    subject: "Mental Health",
    badge: "Free",
    hasRationales: true,
    hasNgnFormat: true,
    description:
      "Psychiatric disorders, therapeutic communication, crisis intervention, and legal/ethical issues in psychiatric care.",
    previewQuestion: {
      stem: "A client diagnosed with major depressive disorder states, 'Nothing matters anymore. Everyone would be better off without me.' What is the nurse's priority response?",
      options: [
        "'Are you having thoughts of killing yourself?'",
        "'Things will get better once your medication starts working.'",
        "'Why do you feel that way about your family?'",
        "'Let us focus on positive activities for today.'",
      ],
      correctIndex: 0,
      rationale: "Direct, unambiguous assessment of suicidal ideation and intent is the nurse's ethical and clinical priority when warning signs are verbalized.",
    },
  },
  {
    id: "set-ati-comm",
    title: "ATI Community Health",
    slug: "ati-community-health",
    category: "SPECIALTIES",
    pathway: "RN",
    examTrack: "ATI",
    subject: "Community Health",
    badge: "Free",
    hasRationales: true,
    hasNgnFormat: true,
    description:
      "Population health, epidemiology, health promotion, and care of vulnerable populations outside the hospital.",
    previewQuestion: {
      stem: "A public health nurse organizes a blood pressure screening booth at a local senior community center. This intervention represents which level of prevention?",
      options: ["Primary prevention", "Secondary prevention", "Tertiary prevention", "Quaternary prevention"],
      correctIndex: 1,
      rationale: "Secondary prevention involves early detection and screening of asymptomatic individuals to halt disease progression.",
    },
  },
  {
    id: "set-ati-lead",
    title: "ATI Leadership",
    slug: "ati-leadership",
    category: "CORE SERIES",
    pathway: "RN",
    examTrack: "ATI",
    subject: "Leadership",
    badge: "Free",
    hasRationales: true,
    hasNgnFormat: true,
    description:
      "Delegation, prioritization, and management principles nurses apply in clinical settings.",
    previewQuestion: {
      stem: "Which task is most appropriate for a registered nurse to delegate to an unlicensed assistive personnel (UAP)?",
      options: [
        "Measuring and recording intake and output on a stable postoperative client",
        "Assessing surgical dressing drainage on a client 2 hours post-op",
        "Educating a newly admitted client regarding incentive spirometry",
        "Administering PRN sublingual nitroglycerin",
      ],
      correctIndex: 0,
      rationale: "UAPs may perform routine, non-invasive tasks on stable clients (e.g. measuring I&O, vital signs, hygiene). Assessment, teaching, and medication administration cannot be delegated.",
    },
  },
  {
    id: "set-ati-nutr",
    title: "ATI Nutrition",
    slug: "ati-nutrition",
    category: "FUNDAMENTALS",
    pathway: "RN",
    examTrack: "ATI",
    subject: "Nutrition",
    badge: "Free",
    hasRationales: true,
    hasNgnFormat: true,
    description:
      "Therapeutic diets, nutrient deficiencies, enteral/parenteral nutrition, and patient education.",
    previewQuestion: {
      stem: "A client diagnosed with chronic kidney disease (CKD) stage 4 requires dietary counseling. Which food choice should the nurse recommend limiting due to high potassium content?",
      options: ["Applesauce", "Bananas and cantaloupe", "White rice", "Green beans"],
      correctIndex: 1,
      rationale: "Bananas, cantaloupe, potatoes, and citrus fruits are high in potassium and must be restricted in advanced renal failure to avoid hyperkalemia.",
    },
  },
  {
    id: "set-ati-predictor",
    title: "ATI Comprehensive Predictor",
    slug: "ati-comprehensive-predictor",
    category: "EXIT EXAM",
    pathway: "RN_Exit",
    examTrack: "ATI",
    subject: "Predictor",
    badge: "Free",
    hasRationales: true,
    hasNgnFormat: true,
    description:
      "Cumulative exam covering every content area above — taken near graduation to benchmark licensure readiness.",
    previewQuestion: {
      stem: "A nurse is prioritizing care for 4 admitted clients. Which client should the nurse assess first?",
      options: [
        "A client with COPD who has an SpO2 of 91% on 2 L/min nasal cannula",
        "A client with a new tracheostomy who has thick secretions and audible rhonchi",
        "A client with diabetes mellitus whose fasting blood glucose is 168 mg/dL",
        "A client with a tibia fracture reporting pain rated 7/10 despite oral acetaminophen",
      ],
      correctIndex: 1,
      rationale: "Airway takes precedence over all other physiological needs. A tracheostomy client with audible rhonchi and secretions requires immediate airway assessment and suctioning.",
    },
  },
  // Additional study sets from Learner Library screenshot (media_1794209744175_4438dfcc.jpg)
  {
    id: "set-nclex-ready-1",
    title: "Readiness Benchmark Test 1",
    slug: "nclex-rn-readiness-test-1",
    category: "NCLEX RN",
    pathway: "RN",
    examTrack: "NCLEX",
    subject: "Predictor",
    badge: "Included",
    hasRationales: true,
    hasNgnFormat: true,
    description:
      "Full computerized adaptive benchmark simulating standardized licensure test plan with Next Generation clinical judgment item types.",
  },
  {
    id: "set-hesi-adult-health",
    title: "HESI RN Adult Health Proctored Exam",
    slug: "hesi-rn-adult-health",
    category: "Nursing Practice",
    pathway: "RN",
    examTrack: "HESI",
    subject: "Adult Health",
    badge: "Included",
    hasRationales: true,
    hasNgnFormat: true,
    description:
      "Proctored HESI specialty exam for adult medical-surgical nursing including fluid & electrolytes, cardiovascular, and surgical nursing.",
  },
  {
    id: "set-lpn-ati-maternity",
    title: "ATI PN Maternal Newborn 2026 Proctored Exam",
    slug: "ati-pn-maternal-newborn-2026",
    category: "LPN ATI Maternity",
    pathway: "PN_LPN",
    examTrack: "ATI",
    subject: "Maternal Newborn",
    badge: "Included",
    hasRationales: true,
    hasNgnFormat: true,
    description:
      "Practical nursing maternity assessment focused on prenatal care, labor monitoring, postpartum assessment, and newborn safety.",
  },
  {
    id: "set-rn-comp-pred-v2",
    title: "RN Comprehensive Predictor 2026 Proctored Exam V2",
    slug: "rn-comprehensive-predictor-2026-v2",
    category: "EXIT EXAM",
    pathway: "RN_Exit",
    examTrack: "ATI",
    subject: "Predictor",
    badge: "Proctored",
    hasRationales: true,
    hasNgnFormat: true,
    description:
      "Comprehensive multi-specialty benchmark exam with detailed topic analytics and licensure probability estimation.",
  },
  {
    id: "set-bsn-206-foundations",
    title: "BSN 206 Foundations Of Nursing Fundamentals Proctored Exam",
    slug: "bsn-206-foundations-of-nursing",
    category: "RN Regular Foundations of Nursing",
    pathway: "RN",
    examTrack: "Regular",
    subject: "Fundamentals",
    badge: "Included",
    hasRationales: true,
    hasNgnFormat: true,
    description:
      "Academic course final preparation for BSN semester 1 foundations covering aseptic technique, vitals, mobility, and ethics.",
  },
  {
    id: "set-microbiology-proctored",
    title: "Microbiology Proctored Exam",
    slug: "microbiology-proctored-exam",
    category: "RN Regular Microbiology",
    pathway: "RN",
    examTrack: "Regular",
    subject: "Microbiology",
    badge: "Included",
    hasRationales: true,
    hasNgnFormat: true,
    description:
      "Pre-nursing science course exam covering pathogenic bacteria, viruses, antibiotic resistance, immunology, and lab diagnostics.",
  },
];

/**
 * Resolves the canonical Study Library category query parameter for a homepage study set.
 * Preserves exit-exam vs. standard exam body distinctions (e.g. ATI Exit vs. ATI).
 */
export function resolveStudySetCategory(set: StudySetItem): string {
  if (set.pathway === "RN_Exit" || set.pathway === "PN_Exit") {
    if (set.examTrack === "ATI") return "ATI Exit";
    if (set.examTrack === "HESI") return "HESI Exit";
    return "ExitPredictor";
  }
  if (set.examTrack === "Regular") return "RegularCourse";
  if (set.examTrack === "NCLEX") return "ExitPredictor";
  return set.examTrack;
}
