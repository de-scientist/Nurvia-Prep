export type BlogPublicationStatus = "Published" | "Draft";

export interface BlogCategory {
  slug: string;
  name: string;
  description: string;
}

export interface BlogArticleSection {
  id: string;
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

export interface BlogSampleQuestion {
  stem: string;
  options: { label: string; text: string; isCorrect: boolean }[];
  correctAnswer: string;
  rationale: string;
  takeaway: string;
  pathway: "RN" | "LPN" | "Both";
  subjectLabel: string;
  subjectHref: string;
}

export interface BlogReference {
  title: string;
  source: string;
  url?: string;
}

export interface BlogArticleRecord {
  id: string;
  slug: string;
  title: string;
  metaDescription: string;
  excerpt: string;
  categorySlug: string;
  categoryName: string;
  pathway: "RN" | "LPN" | "Both";
  publicationStatus: BlogPublicationStatus;
  featured: boolean;
  publishedDate: string;
  updatedDate: string;
  readingTimeMinutes: number;
  sections: BlogArticleSection[];
  takeaways: string[];
  sampleQuestion: BlogSampleQuestion;
  references: BlogReference[];
  internalLinks: { label: string; href: string }[];
}

export const BLOG_CATEGORIES: readonly BlogCategory[] = [
  {
    slug: "rn-exam-preparation",
    name: "RN Exam Preparation",
    description:
      "Structured study plans, clinical reasoning strategies, and core subject guidance for Registered Nurse learners.",
  },
  {
    slug: "lpn-exam-preparation",
    name: "LPN Exam Preparation",
    description:
      "Focused practical nursing study strategies, scope-of-practice clarity, and core LPN assessment readiness.",
  },
  {
    slug: "rn-exit-exam",
    name: "RN Exit Exam",
    description:
      "Comprehensive end-of-program preparation strategies for RN exit and predictor examinations.",
  },
  {
    slug: "lpn-exit-exam",
    name: "LPN Exit Exam",
    description:
      "Targeted benchmark review and high-yield topic planning for LPN exit examinations.",
  },
  {
    slug: "medical-surgical-nursing",
    name: "Medical-Surgical Nursing",
    description:
      "High-yield adult medical-surgical concepts, fluid and electrolyte balance, and acute care priorities.",
  },
  {
    slug: "pharmacology",
    name: "Pharmacology",
    description:
      "Safe medication administration, high-alert drug monitoring, and clinical nursing responsibilities.",
  },
  {
    slug: "clinical-judgment-prioritization",
    name: "Clinical Judgment and Prioritization",
    description:
      "Applying ABCs, Maslow, and safety frameworks to nursing prioritization questions.",
  },
  {
    slug: "clinical-case-based-questions",
    name: "Clinical Case-Based Questions",
    description:
      "Step-by-step approaches to EHR exhibits, inline cloze items, and provider-prescription tables.",
  },
  {
    slug: "nursing-study-strategies",
    name: "Nursing Study Strategies",
    description:
      "Evidence-based practice-question workflows, active recall, and choosing between Exam Mode and Tutor Mode.",
  },
];

export function isPubliclyIndexableBlogArticle(
  article: Pick<BlogArticleRecord, "publicationStatus"> | null | undefined
): boolean {
  return Boolean(article && article.publicationStatus === "Published");
}

const BLOG_ARTICLES: readonly BlogArticleRecord[] = [
  {
    id: "blog-rn-exam-prep",
    slug: "rn-exam-preparation-structured-study-approach",
    title: "RN Exam Preparation: A Structured Study Approach",
    metaDescription:
      "Learn a structured RN exam preparation workflow covering core nursing subjects, active recall, clinical prioritization, and timed practice.",
    excerpt:
      "Organize your Registered Nurse exam preparation around high-yield nursing domains, active question practice, and systematic rationale review.",
    categorySlug: "rn-exam-preparation",
    categoryName: "RN Exam Preparation",
    pathway: "RN",
    publicationStatus: "Published",
    featured: true,
    publishedDate: "2026-11-10",
    updatedDate: "2026-12-01",
    readingTimeMinutes: 6,
    sections: [
      {
        id: "why-structure-matters",
        heading: "Why Structured RN Preparation Outperforms Passive Reading",
        paragraphs: [
          "Registered Nurse (RN) examinations test far more than textbook recall. Items routinely ask you to interpret changing vital signs, prioritize competing client needs, delegate safely to assistive personnel, and evaluate whether a clinical intervention worked.",
          "Because RN curricula span Fundamentals, Adult Medical-Surgical Nursing, Pharmacology, Maternal-Newborn, Pediatrics, and Mental Health, unstructured rereading quickly leads to fatigue without improving clinical decision-making.",
        ],
      },
      {
        id: "four-pillar-weekly-plan",
        heading: "A Four-Part Weekly Study Framework",
        paragraphs: [
          "A sustainable RN study week pairs targeted concept review with deliberate question practice:",
        ],
        bullets: [
          "Map weak subjects first using past exam performance rather than reviewing topics you already know.",
          "Practice 25 to 50 focused questions in Tutor Mode to study rationales while concepts are fresh.",
          "Schedule at least one timed Exam Mode block each week to build stamina and pacing without hints.",
          "Maintain a concise error log noting why you missed an item (knowledge gap, misread stem, or prioritization error).",
        ],
      },
      {
        id: "rn-scope-priorities",
        heading: "Keeping RN Scope of Practice Clear",
        paragraphs: [
          "RN-level questions expect you to perform initial comprehensive assessments, formulate nursing diagnoses, initiate client teaching, evaluate unstable clients, and delegate routine tasks appropriately to LPNs or UAPs.",
        ],
      },
    ],
    takeaways: [
      "Prioritize active practice questions and rationale analysis over passive highlighting.",
      "Separate untimed Tutor Mode learning from timed Exam Mode simulation.",
      "Anchor every RN decision in client safety, initial assessment, and delegation rules.",
    ],
    sampleQuestion: {
      stem: "An RN on a medical-surgical unit receives shift report on four clients. Which client should the nurse assess first?",
      options: [
        {
          label: "A",
          text: "A client 2 days postoperative from hip arthroplasty requesting scheduled oral pain medication",
          isCorrect: false,
        },
        {
          label: "B",
          text: "A client with heart failure who has new-onset restlessness, crackles, and an oxygen saturation of 88%",
          isCorrect: true,
        },
        {
          label: "C",
          text: "A client with type 2 diabetes awaiting discharge teaching on foot care",
          isCorrect: false,
        },
        {
          label: "D",
          text: "A client with a urinary tract infection whose morning antibiotic dose is due in 30 minutes",
          isCorrect: false,
        },
      ],
      correctAnswer: "B",
      rationale:
        "New-onset restlessness, crackles, and hypoxemia (SpO2 88%) indicate acute airway/breathing compromise and possible pulmonary edema. Using the ABCs (Airway, Breathing, Circulation), this unstable client takes highest priority over routine pain management, discharge teaching, or scheduled medications.",
      takeaway: "Acute oxygenation changes and restlessness are early warning signs that require immediate RN assessment.",
      pathway: "RN",
      subjectLabel: "RN Nursing Exams",
      subjectHref: "/nursing-exams/rn",
    },
    references: [
      {
        title: "NCLEX-RN Test Plan",
        source: "National Council of State Boards of Nursing (NCSBN)",
        url: "https://www.ncsbn.org/nclex.htm",
      },
    ],
    internalLinks: [
      { label: "RN Exam Prep Hub", href: "/nursing-exams/rn" },
      { label: "RN Study Guides", href: "/study-guides" },
      { label: "Public Practice Questions", href: "/questions" },
    ],
  },
  {
    id: "blog-lpn-exam-prep",
    slug: "lpn-exam-preparation-essential-topics-study-strategies",
    title: "LPN Exam Preparation: Essential Topics and Study Strategies",
    metaDescription:
      "Prepare effectively for LPN/LVN nursing exams with focused strategies on data collection, stable client care, medication safety, and scope of practice.",
    excerpt:
      "Focus your LPN study time on practical nursing priorities: data collection, predictable care, infection control, and safe medication administration.",
    categorySlug: "lpn-exam-preparation",
    categoryName: "LPN Exam Preparation",
    pathway: "LPN",
    publicationStatus: "Published",
    featured: true,
    publishedDate: "2026-11-12",
    updatedDate: "2026-12-01",
    readingTimeMinutes: 5,
    sections: [
      {
        id: "lpn-focus-areas",
        heading: "Core Domains Tested on LPN Examinations",
        paragraphs: [
          "Licensed Practical Nurse (LPN/LVN) examinations emphasize safe, competent care for clients with stable, predictable conditions alongside rapid recognition of changes that must be reported to the RN or provider.",
          "High-yield LPN topics include Fundamentals of Nursing, basic Medical-Surgical care, Pharmacology and dosage calculation, Maternal-Newborn and Pediatric basics, infection prevention, and legal/ethical scope boundaries.",
        ],
      },
      {
        id: "lpn-scope-distinction",
        heading: "Understanding LPN Scope in Practice Questions",
        paragraphs: [
          "When answering LPN questions, watch carefully for verbs that signal scope boundaries:",
        ],
        bullets: [
          "LPNs collect data, reinforce teaching already initiated by the RN, administer prescribed oral/IM/subcutaneous medications, and perform sterile dressing changes.",
          "When a client develops an acute unexpected change, the LPN gathers focused data (such as vital signs) and promptly notifies the RN or provider.",
          "Avoid selecting options that imply independent initial care-plan creation or high-risk IV push initiation where restricted by LPN scope.",
        ],
      },
    ],
    takeaways: [
      "Master LPN data collection, reinforcement of teaching, and reporting triggers.",
      "Practice dosage calculations and medication rights daily to prevent avoidable errors.",
      "Use Custom Practice with the LPN pathway filter to keep questions aligned with your track.",
    ],
    sampleQuestion: {
      stem: "An LPN is reinforcing discharge teaching with a client prescribed a new loop diuretic. Which statement by the client indicates a need for further reinforcement?",
      options: [
        {
          label: "A",
          text: "I will weigh myself at the same time every morning.",
          isCorrect: false,
        },
        {
          label: "B",
          text: "I will take my pill in the morning so I do not wake up at night to urinate.",
          isCorrect: false,
        },
        {
          label: "C",
          text: "I will stop taking the medication if I feel dizzy when standing up.",
          isCorrect: true,
        },
        {
          label: "D",
          text: "I will eat potassium-rich foods if my provider recommends them.",
          isCorrect: false,
        },
      ],
      correctAnswer: "C",
      rationale:
        "Clients should not abruptly stop prescribed diuretics without contacting their healthcare provider. Orthostatic dizziness should be managed by rising slowly and reporting symptoms to the provider, whereas daily weights, morning dosing, and potassium monitoring are appropriate self-care measures.",
      takeaway: "Reinforce safe medication adherence and prompt reporting of side effects rather than abrupt discontinuation.",
      pathway: "LPN",
      subjectLabel: "LPN Nursing Exams",
      subjectHref: "/nursing-exams/lpn",
    },
    references: [
      {
        title: "NCLEX-PN Test Plan",
        source: "National Council of State Boards of Nursing (NCSBN)",
        url: "https://www.ncsbn.org/nclex.htm",
      },
    ],
    internalLinks: [
      { label: "LPN Exam Prep Hub", href: "/nursing-exams/lpn" },
      { label: "LPN Exit Exam Prep", href: "/nursing-exams/lpn-exit" },
      { label: "Nursing Care Plans", href: "/care-plans" },
    ],
  },
  {
    id: "blog-prioritization",
    slug: "how-to-approach-nursing-prioritization-questions",
    title: "How to Approach Nursing Prioritization Questions",
    metaDescription:
      "Learn a repeatable step-by-step method for nursing prioritization questions using ABCs, Maslow, acute vs chronic cues, and client safety.",
    excerpt:
      "Master the clinical frameworks that help you identify the highest-priority nursing action when multiple options look clinically reasonable.",
    categorySlug: "clinical-judgment-prioritization",
    categoryName: "Clinical Judgment and Prioritization",
    pathway: "Both",
    publicationStatus: "Published",
    featured: true,
    publishedDate: "2026-11-14",
    updatedDate: "2026-12-02",
    readingTimeMinutes: 6,
    sections: [
      {
        id: "why-all-options-sound-right",
        heading: "Why Every Answer Choice Can Sound Correct",
        paragraphs: [
          "Prioritization questions are designed so that two or three options are clinically appropriate actions—but only one addresses the most immediate threat to life, airway, or safety.",
          "Instead of asking 'Is this a good nursing action?', ask 'If I can only do one thing in the next two minutes, which action prevents the greatest harm?'",
        ],
      },
      {
        id: "clinical-priority-hierarchy",
        heading: "Four Filters for Fast Prioritization",
        paragraphs: [
          "Apply these filters in order whenever comparing client scenarios or nursing actions:",
        ],
        bullets: [
          "Airway, Breathing, Circulation (ABCs): Unsecured airway, stridor, severe hypoxia, or active hemorrhage outrank pain or teaching.",
          "Unstable vs. Stable: New, unexpected, or rapidly worsening findings beat expected postoperative or chronic baseline symptoms.",
          "Actual Problem vs. Potential Risk: A client actively experiencing anaphylaxis or hypoglycemia takes precedence over a client at risk for skin breakdown.",
          "Assessment Before Intervention (when safe): If you lack critical data and the client is not in immediate arrest, assess first; if the client is in acute respiratory distress, intervene immediately (e.g., elevate head of bed, apply oxygen).",
        ],
      },
    ],
    takeaways: [
      "Compare options by urgency: ABCs, acute/unstable cues, and actual threats come first.",
      "Distinguish expected clinical findings from unexpected complications.",
      "Do not delay an obvious life-saving bedside action just to chart or call first.",
    ],
    sampleQuestion: {
      stem: "A nurse enters a client's room and finds the client sitting upright, visibly anxious, with inspiratory stridor 20 minutes after receiving an intravenous antibiotic. Which action should the nurse take first?",
      options: [
        { label: "A", text: "Document the reaction in the electronic health record", isCorrect: false },
        { label: "B", text: "Stop the intravenous antibiotic infusion immediately", isCorrect: true },
        { label: "C", text: "Obtain a full set of orthostatic vital signs", isCorrect: false },
        { label: "D", text: "Ask the client about any family history of drug allergies", isCorrect: false },
      ],
      correctAnswer: "B",
      rationale:
        "Inspiratory stridor after an IV antibiotic indicates possible anaphylaxis and impending airway compromise. Stopping the offending infusion immediately halts further allergen exposure and is the essential first action before/alongside activating emergency response and administering epinephrine.",
      takeaway: "In suspected infusion reactions or anaphylaxis, stop the infusion immediately to protect the airway.",
      pathway: "Both",
      subjectLabel: "Clinical Judgment & Prioritization",
      subjectHref: "/study-guides",
    },
    references: [
      {
        title: "Clinical Judgment Measurement Model",
        source: "NCSBN",
        url: "https://www.ncsbn.org/exams/next-generation-nclex/clinical-judgment-measurement-model.page",
      },
    ],
    internalLinks: [
      { label: "Public Practice Questions", href: "/questions" },
      { label: "RN Exam Prep", href: "/nursing-exams/rn" },
      { label: "LPN Exam Prep", href: "/nursing-exams/lpn" },
    ],
  },
  {
    id: "blog-case-based-cjmm",
    slug: "understanding-clinical-judgment-case-based-nursing-questions",
    title: "Understanding Clinical Judgment in Case-Based Nursing Questions",
    metaDescription:
      "Understand how to read EHR exhibits, vital signs, and provider prescriptions in Next Generation case-based nursing questions.",
    excerpt:
      "Break down unfolding clinical cases systematically by connecting Nurses' Notes, Vital Signs, Labs, and Provider Prescriptions.",
    categorySlug: "clinical-case-based-questions",
    categoryName: "Clinical Case-Based Questions",
    pathway: "Both",
    publicationStatus: "Published",
    featured: false,
    publishedDate: "2026-11-16",
    updatedDate: "2026-12-02",
    readingTimeMinutes: 6,
    sections: [
      {
        id: "reading-exhibits-efficiently",
        heading: "How to Read Clinical Case Exhibits Without Getting Overwhelmed",
        paragraphs: [
          "Case-based questions present realistic electronic health record (EHR) tabs such as Nurses' Notes, Vital Signs, Diagnostic Results, and Provider Prescriptions.",
          "Start by reading the question stem and meta instruction first so you know what decision is being asked, then scan the relevant exhibit tabs for trends—not just isolated numbers.",
        ],
      },
      {
        id: "six-steps-clinical-judgment",
        heading: "Applying the Six Clinical Judgment Steps",
        paragraphs: [
          "Each case item typically maps to a specific step in clinical reasoning:",
        ],
        bullets: [
          "Recognize Cues: Identify abnormal vital signs, lab trends, or client statements.",
          "Analyze Cues: Connect cues to a likely condition or complication.",
          "Prioritize Hypotheses: Decide which complication is most urgent or likely.",
          "Generate Solutions & Take Action: Evaluate whether provider prescriptions are indicated or contraindicated.",
          "Evaluate Outcomes: Reassess whether the client improved or worsened after intervention.",
        ],
      },
    ],
    takeaways: [
      "Read the meta instruction before diving into every exhibit tab.",
      "Compare vital signs and lab values across time to spot trends.",
      "For Indicated vs. Not Indicated tables, evaluate each prescription against current client safety.",
    ],
    sampleQuestion: {
      stem: "A client admitted with acute pancreatitis has a serum calcium of 7.4 mg/dL, muscle twitching, and a positive Chvostek sign. Which provider prescription should the nurse question?",
      options: [
        { label: "A", text: "Administer IV calcium gluconate slowly with cardiac monitoring", isCorrect: false },
        { label: "B", text: "Initiate seizure precautions and pad side rails", isCorrect: false },
        { label: "C", text: "Administer a phosphate-based enema", isCorrect: true },
        { label: "D", text: "Monitor deep tendon reflexes and ECG rhythm", isCorrect: false },
      ],
      correctAnswer: "C",
      rationale:
        "The client has symptomatic hypocalcemia. Phosphate-containing enemas can worsen hypocalcemia by increasing serum phosphate and binding calcium. IV calcium gluconate, seizure precautions, and cardiac/reflex monitoring are indicated.",
      takeaway: "Evaluate each prescription against the client's current electrolyte and safety status.",
      pathway: "Both",
      subjectLabel: "Medical-Surgical & Case Studies",
      subjectHref: "/study-guides",
    },
    references: [
      {
        title: "Next Generation NCLEX (NGN) Clinical Judgment",
        source: "NCSBN",
        url: "https://www.ncsbn.org/exams/next-generation-nclex.page",
      },
    ],
    internalLinks: [
      { label: "Nursing Q-Bank Overview", href: "/nursing-qbank" },
      { label: "Care Plans Library", href: "/care-plans" },
    ],
  },
  {
    id: "blog-fluid-electrolytes",
    slug: "fluid-and-electrolyte-imbalances-key-nursing-concepts",
    title: "Fluid and Electrolyte Imbalances: Key Nursing Concepts",
    metaDescription:
      "Review essential nursing concepts for potassium, sodium, calcium, and fluid volume imbalances with clinical cues and safety priorities.",
    excerpt:
      "Learn how to recognize life-threatening potassium, sodium, and fluid volume shifts on nursing exams and in clinical practice.",
    categorySlug: "medical-surgical-nursing",
    categoryName: "Medical-Surgical Nursing",
    pathway: "Both",
    publicationStatus: "Published",
    featured: false,
    publishedDate: "2026-11-18",
    updatedDate: "2026-12-03",
    readingTimeMinutes: 7,
    sections: [
      {
        id: "potassium-cardiac-priority",
        heading: "Potassium Imbalances and Cardiac Safety",
        paragraphs: [
          "Potassium (normal range 3.5–5.0 mEq/L) directly governs cardiac membrane excitability. Both hypokalemia and hyperkalemia can trigger lethal dysrhythmias.",
          "In hyperkalemia, watch for peaked T waves, widened QRS complexes, muscle weakness, and paresthesias. In hypokalemia, watch for flattened T waves, U waves, premature ventricular contractions, and ileus.",
        ],
      },
      {
        id: "sodium-neuro-fluid",
        heading: "Sodium and Fluid Volume Cues",
        paragraphs: [
          "Sodium (135–145 mEq/L) drives water balance and neurological status. Rapid sodium shifts cause cerebral edema or osmotic demyelination, so nursing questions emphasize neurological checks, seizure precautions, and controlled correction rates.",
        ],
        bullets: [
          "Fluid Volume Deficit: tachycardia, orthostatic hypotension, dry mucous membranes, concentrated urine.",
          "Fluid Volume Excess: bounding pulse, crackles, jugular venous distension, peripheral edema, sudden weight gain.",
        ],
      },
    ],
    takeaways: [
      "Always place clients with significant potassium abnormalities on continuous cardiac monitoring.",
      "Never administer potassium chloride as an IV push bolus.",
      "Daily weights remain the most sensitive indicator of acute fluid volume change.",
    ],
    sampleQuestion: {
      stem: "A nurse reviews morning laboratory results for four clients. Which result requires the most immediate nursing action?",
      options: [
        { label: "A", text: "Serum sodium 133 mEq/L in a client receiving maintenance IV fluids", isCorrect: false },
        { label: "B", text: "Serum potassium 6.3 mEq/L in a client with acute kidney injury", isCorrect: true },
        { label: "C", text: "Serum calcium 8.4 mg/dL in a client with mild malnutrition", isCorrect: false },
        { label: "D", text: "Serum magnesium 1.6 mg/dL in a client with poor oral intake", isCorrect: false },
      ],
      correctAnswer: "B",
      rationale:
        "A serum potassium of 6.3 mEq/L represents severe hyperkalemia and carries an immediate risk of life-threatening cardiac dysrhythmias such as ventricular fibrillation or asystole. The nurse should assess the ECG/cardiac monitor and notify the provider immediately.",
      takeaway: "Critical hyperkalemia is a cardiac emergency requiring immediate ECG assessment and provider notification.",
      pathway: "Both",
      subjectLabel: "Medical-Surgical Nursing",
      subjectHref: "/study-guides",
    },
    references: [
      {
        title: "Fluid and Electrolyte Balance Clinical Overview",
        source: "MedlinePlus / U.S. National Library of Medicine",
        url: "https://medlineplus.gov/fluidandelectrolytebalance.html",
      },
    ],
    internalLinks: [
      { label: "Medical-Surgical Study Guides", href: "/study-guides" },
      { label: "Public Nursing Questions", href: "/questions" },
    ],
  },
  {
    id: "blog-medication-safety",
    slug: "medication-safety-and-nursing-responsibilities",
    title: "Medication Safety and Nursing Responsibilities",
    metaDescription:
      "Review high-alert medication safety, pre-administration assessments, lab checks, and nursing responsibilities for pharmacology exams.",
    excerpt:
      "Strengthen pharmacology exam performance by pairing drug classes with their mandatory pre-administration assessments and hold parameters.",
    categorySlug: "pharmacology",
    categoryName: "Pharmacology",
    pathway: "Both",
    publicationStatus: "Published",
    featured: false,
    publishedDate: "2026-11-20",
    updatedDate: "2026-12-03",
    readingTimeMinutes: 6,
    sections: [
      {
        id: "pre-administration-checks",
        heading: "Mandatory Pre-Administration Assessments",
        paragraphs: [
          "Pharmacology questions frequently test whether you know what to check *before* giving a dose. Holding a medication when a safety threshold is breached is just as important as administering it on time.",
        ],
        bullets: [
          "Digoxin: Check apical pulse for a full 60 seconds (typically hold if <60 bpm in adults) and monitor serum potassium.",
          "Warfarin: Review PT/INR and assess for bruising, epistaxis, or melena.",
          "Beta-blockers and antihypertensives: Check blood pressure and heart rate before administration.",
          "Insulin: Verify blood glucose and ensure meals/snacks are available for rapid-acting doses.",
        ],
      },
      {
        id: "high-alert-verification",
        heading: "High-Alert Medications and Error Prevention",
        paragraphs: [
          "High-alert medications—including anticoagulants, insulin, opioids, and concentrated electrolytes—carry heightened risk of severe harm if administered in error. Independent double-checks, clear allergy verification, and barcode scanning protect clients.",
        ],
      },
    ],
    takeaways: [
      "Pair every high-alert drug with its specific lab or vital-sign hold parameter.",
      "Verify client allergies, renal/hepatic function, and right dose before administration.",
    ],
    sampleQuestion: {
      stem: "A nurse prepares to administer scheduled digoxin 0.125 mg PO to an adult client. The client's apical heart rate is 52 beats/min and serum potassium is 3.1 mEq/L. What is the nurse's priority action?",
      options: [
        { label: "A", text: "Administer the digoxin and recheck the pulse in 1 hour", isCorrect: false },
        { label: "B", text: "Hold the digoxin and notify the healthcare provider", isCorrect: true },
        { label: "C", text: "Administer half the prescribed dose with food", isCorrect: false },
        { label: "D", text: "Encourage the client to ambulate to increase the heart rate", isCorrect: false },
      ],
      correctAnswer: "B",
      rationale:
        "Both bradycardia (apical pulse <60 bpm) and hypokalemia (K+ 3.1 mEq/L) significantly increase the risk of digoxin toxicity and dysrhythmias. The nurse must hold the medication and notify the provider.",
      takeaway: "Always check apical pulse and serum potassium before administering digoxin.",
      pathway: "Both",
      subjectLabel: "Pharmacology Questions",
      subjectHref: "/questions/warfarin-pt-inr-monitoring-nursing-question",
    },
    references: [
      {
        title: "ISMP List of High-Alert Medications in Acute Care Settings",
        source: "Institute for Safe Medication Practices (ISMP)",
        url: "https://www.ismp.org/recommendations/high-alert-medications-acute-list",
      },
    ],
    internalLinks: [
      { label: "Warfarin PT/INR Sample Question", href: "/questions/warfarin-pt-inr-monitoring-nursing-question" },
      { label: "All Public Questions", href: "/questions" },
    ],
  },
  {
    id: "blog-rn-exit-exam",
    slug: "preparing-for-the-rn-exit-exam",
    title: "Preparing for the RN Exit Exam",
    metaDescription:
      "Build a practical RN Exit Exam study plan combining comprehensive subject review, timed simulations, and targeted remediation.",
    excerpt:
      "Approach your RN Exit Exam with a structured remediation strategy across Medical-Surgical, Pharmacology, Maternal-Newborn, Pediatrics, and Mental Health.",
    categorySlug: "rn-exit-exam",
    categoryName: "RN Exit Exam",
    pathway: "RN",
    publicationStatus: "Published",
    featured: false,
    publishedDate: "2026-11-22",
    updatedDate: "2026-12-04",
    readingTimeMinutes: 6,
    sections: [
      {
        id: "what-rn-exit-measures",
        heading: "What RN Exit Examinations Measure",
        paragraphs: [
          "RN Exit and Comprehensive Predictor exams assess whether you can integrate knowledge across every nursing specialty under realistic testing conditions.",
          "Unlike single-course exams, exit exams mix Pharmacology, Adult Health, OB, Pediatrics, Mental Health, and Leadership in rapid succession—requiring mental agility and disciplined pacing.",
        ],
      },
      {
        id: "four-week-exit-sprint",
        heading: "How to Structure Your Final Preparation Weeks",
        paragraphs: [
          "Use a diagnostic-first cycle rather than cramming every textbook chapter:",
        ],
        bullets: [
          "Take a baseline mixed RN Exit simulation in Exam Mode to identify your lowest-scoring domains.",
          "Use Custom DIY sets to drill 25–40 questions at a time in your weakest subjects.",
          "Review every missed rationale in Tutor Mode or with AI Tutor until you can explain why the right answer is safest.",
          "Practice pacing at roughly 1 to 1.5 minutes per item so you finish with steady focus.",
        ],
      },
    ],
    takeaways: [
      "Simulate full mixed-subject endurance in Exam Mode before test day.",
      "Remediate weak specialties with targeted Custom Practice sets.",
    ],
    sampleQuestion: {
      stem: "An RN is delegating tasks to an unlicensed assistive personnel (UAP) on a busy medical unit. Which task is appropriate to delegate to the UAP?",
      options: [
        { label: "A", text: "Assessing lung sounds on a client with pneumonia", isCorrect: false },
        { label: "B", text: "Obtaining routine vital signs on a stable postoperative client", isCorrect: true },
        { label: "C", text: "Teaching a newly diagnosed diabetic client how to draw up insulin", isCorrect: false },
        { label: "D", text: "Evaluating pain relief 30 minutes after IV morphine administration", isCorrect: false },
      ],
      correctAnswer: "B",
      rationale:
        "Obtaining routine vital signs on a stable client is within the UAP's scope. Assessment, client teaching, and evaluation of medication effectiveness require RN licensure and cannot be delegated to a UAP.",
      takeaway: "Delegate routine, non-invasive tasks on stable clients; never delegate assessment, teaching, or evaluation.",
      pathway: "RN",
      subjectLabel: "RN Exit Exam Prep",
      subjectHref: "/nursing-exams/rn-exit",
    },
    references: [
      {
        title: "National Guidelines for Nursing Delegation",
        source: "NCSBN & American Nurses Association",
        url: "https://www.ncsbn.org/nursing-regulation/practice/delegation.page",
      },
    ],
    internalLinks: [
      { label: "RN Exit Exam Hub", href: "/nursing-exams/rn-exit" },
      { label: "RN Exam Prep", href: "/nursing-exams/rn" },
    ],
  },
  {
    id: "blog-lpn-exit-exam",
    slug: "preparing-for-the-lpn-exit-exam",
    title: "Preparing for the LPN Exit Exam",
    metaDescription:
      "Prepare for the LPN Exit Exam with targeted review of practical nursing fundamentals, pharmacology, maternal-child care, and safety.",
    excerpt:
      "Organize your LPN Exit Exam review around high-frequency practical nursing topics, scope boundaries, and timed question practice.",
    categorySlug: "lpn-exit-exam",
    categoryName: "LPN Exit Exam",
    pathway: "LPN",
    publicationStatus: "Published",
    featured: false,
    publishedDate: "2026-11-24",
    updatedDate: "2026-12-04",
    readingTimeMinutes: 5,
    sections: [
      {
        id: "lpn-exit-overview",
        heading: "Key Focus Areas for LPN Exit Readiness",
        paragraphs: [
          "The LPN Exit Exam evaluates readiness across practical nursing fundamentals, medical-surgical care, pharmacology, maternal-newborn, pediatrics, and safe client environment.",
          "Success depends on consistent daily practice with LPN-scoped scenarios, accurate dosage calculations, and recognizing abnormal findings that must be escalated promptly.",
        ],
      },
      {
        id: "common-lpn-exit-pitfalls",
        heading: "Common Pitfalls to Avoid",
        paragraphs: [
          "Avoid rushing through question stems or overlooking client stability cues:",
        ],
        bullets: [
          "Check whether the client is stable or experiencing an acute change before choosing an action.",
          "Watch for infection-control precautions (contact, droplet, airborne) and PPE order.",
          "Double-check medication math units (mg vs. mcg, mL/hr) before selecting a numeric answer.",
        ],
      },
    ],
    takeaways: [
      "Keep LPN scope-of-practice rules front and center on delegation and reporting items.",
      "Use timed Exam Mode sessions to build confidence across mixed LPN subjects.",
    ],
    sampleQuestion: {
      stem: "An LPN is caring for a client on airborne precautions for active pulmonary tuberculosis. Which personal protective equipment (PPE) is required before entering the client's room?",
      options: [
        { label: "A", text: "Standard surgical mask and sterile gloves", isCorrect: false },
        { label: "B", text: "Fit-tested N95 respirator", isCorrect: true },
        { label: "C", text: "Face shield only", isCorrect: false },
        { label: "D", text: "Gown and shoe covers only", isCorrect: false },
      ],
      correctAnswer: "B",
      rationale:
        "Airborne precautions for tuberculosis require a fit-tested N95 (or higher-level) respirator and placement in an airborne infection isolation room (AIIR) with negative pressure.",
      takeaway: "Tuberculosis requires airborne precautions with a fit-tested N95 respirator.",
      pathway: "LPN",
      subjectLabel: "LPN Exit Exam Prep",
      subjectHref: "/nursing-exams/lpn-exit",
    },
    references: [
      {
        title: "Transmission-Based Precautions Guidelines",
        source: "Centers for Disease Control and Prevention (CDC)",
        url: "https://www.cdc.gov/infection-control/hcp/isolation-precautions/index.html",
      },
    ],
    internalLinks: [
      { label: "LPN Exit Exam Hub", href: "/nursing-exams/lpn-exit" },
      { label: "LPN Exam Prep", href: "/nursing-exams/lpn" },
    ],
  },
  {
    id: "blog-practice-questions-effectively",
    slug: "how-to-use-practice-questions-effectively",
    title: "How to Use Practice Questions Effectively",
    metaDescription:
      "Discover how to turn nursing practice questions into lasting clinical knowledge using active recall, rationale review, and spaced repetition.",
    excerpt:
      "Doing hundreds of questions without reviewing rationales wastes study time. Learn a high-retention workflow for every question block.",
    categorySlug: "nursing-study-strategies",
    categoryName: "Nursing Study Strategies",
    pathway: "Both",
    publicationStatus: "Published",
    featured: false,
    publishedDate: "2026-11-26",
    updatedDate: "2026-12-05",
    readingTimeMinutes: 5,
    sections: [
      {
        id: "quality-over-volume",
        heading: "Why Question Review Matters More Than Raw Volume",
        paragraphs: [
          "Completing 150 questions a day without reading rationales often reinforces guesswork. Completing 30 to 50 questions and deeply analyzing every missed concept builds durable clinical judgment.",
        ],
      },
      {
        id: "three-step-review-loop",
        heading: "A Three-Step Question Review Loop",
        paragraphs: [
          "After each practice block, apply this quick loop:",
        ],
        bullets: [
          "Identify why you chose your answer and why each distractor was unsafe or lower priority.",
          "Summarize the core nursing rule in one short sentence in your own words.",
          "Rebuild a Custom DIY quiz a few days later on your weakest subject to verify retention.",
        ],
      },
    ],
    takeaways: [
      "Review rationales for both missed questions and lucky guesses.",
      "Convert missed concepts into short one-sentence clinical rules.",
    ],
    sampleQuestion: {
      stem: "A nurse is teaching a client with chronic kidney disease about dietary modifications. Which food choice by the client indicates a need for additional teaching?",
      options: [
        { label: "A", text: "Baked apples with cinnamon", isCorrect: false },
        { label: "B", text: "Steamed white rice with grilled chicken", isCorrect: false },
        { label: "C", text: "Bananas and salt substitute seasoning", isCorrect: true },
        { label: "D", text: "Fresh green beans", isCorrect: false },
      ],
      correctAnswer: "C",
      rationale:
        "Salt substitutes typically contain potassium chloride, and bananas are high in potassium. Clients with chronic kidney disease are at risk for hyperkalemia and should generally limit high-potassium foods and potassium-based salt substitutes.",
      takeaway: "Salt substitutes are a classic hidden source of potassium in renal diet questions.",
      pathway: "Both",
      subjectLabel: "Nursing Q-Bank",
      subjectHref: "/nursing-qbank",
    },
    references: [
      {
        title: "Improving Students' Learning With Effective Learning Techniques",
        source: "Dunlosky et al., Psychological Science in the Public Interest",
      },
    ],
    internalLinks: [
      { label: "Explore QuizNurse Q-Bank", href: "/nursing-qbank" },
      { label: "Study Guides", href: "/study-guides" },
    ],
  },
  {
    id: "blog-exam-vs-tutor-mode",
    slug: "exam-mode-vs-tutor-mode-choosing-right-learning-approach",
    title: "Exam Mode vs Tutor Mode: Choosing the Right Learning Approach",
    metaDescription:
      "Understand when to study in QuizNurse Tutor Mode versus Exam Mode so you build both deep clinical understanding and timed test stamina.",
    excerpt:
      "Learn how QuizNurse's Exam Mode and Tutor Mode complement each other across your nursing semester and exit-exam preparation.",
    categorySlug: "nursing-study-strategies",
    categoryName: "Nursing Study Strategies",
    pathway: "Both",
    publicationStatus: "Published",
    featured: false,
    publishedDate: "2026-11-28",
    updatedDate: "2026-12-05",
    readingTimeMinutes: 5,
    sections: [
      {
        id: "tutor-mode-strengths",
        heading: "When to Use Tutor Mode",
        paragraphs: [
          "Tutor Mode is built for active learning. You can check your answer immediately, read the full clinical rationale, use Show Hint when stuck, and ask follow-up questions to the AI Tutor.",
          "Use Tutor Mode when learning a new nursing unit, remediating weak topics, or practicing unfamiliar Next Generation case formats.",
        ],
      },
      {
        id: "exam-mode-strengths",
        heading: "When to Use Exam Mode",
        paragraphs: [
          "Exam Mode mirrors a real proctored assessment: there are no hints, no mid-test answer reveals, and no correctness indicators until you submit your entire exam.",
          "Use Exam Mode before major course finals and exit predictors to test your pacing, focus, and decision-making without immediate reassurance.",
        ],
      },
    ],
    takeaways: [
      "Use Tutor Mode (roughly 70% of study time) to learn rationales and close knowledge gaps.",
      "Use Exam Mode (roughly 30% of study time) to simulate real timed testing conditions.",
    ],
    sampleQuestion: {
      stem: "A nursing student wants to practice 25 pharmacology questions while reading immediate rationales after each item. Which QuizNurse mode is best suited for this goal?",
      options: [
        { label: "A", text: "Exam Mode, because rationales appear before submission", isCorrect: false },
        { label: "B", text: "Tutor Mode, because it provides immediate evaluation, hints, and rationales per item", isCorrect: true },
        { label: "C", text: "Exam Mode, because it disables the timer and reveals answer keys", isCorrect: false },
        { label: "D", text: "Neither mode supports pharmacology rationales", isCorrect: false },
      ],
      correctAnswer: "B",
      rationale:
        "Tutor Mode provides immediate per-question evaluation, guided hints, and rationales while studying, whereas Exam Mode withholds all feedback until final submission to preserve realistic exam simulation.",
      takeaway: "Choose Tutor Mode for guided learning and Exam Mode for realistic test simulation.",
      pathway: "Both",
      subjectLabel: "About QuizNurse",
      subjectHref: "/pages/about-us",
    },
    references: [
      {
        title: "QuizNurse Learning Modes Documentation",
        source: "QuizNurse Platform Guide",
      },
    ],
    internalLinks: [
      { label: "About QuizNurse", href: "/pages/about-us" },
      { label: "Sign Up Free", href: "/sign-up" },
    ],
  },
  // Draft article — must remain excluded from public routes and sitemap
  {
    id: "blog-draft-pediatric-milestones",
    slug: "pediatric-developmental-milestones-draft",
    title: "Pediatric Developmental Milestones (Draft)",
    metaDescription: "Draft pediatric nursing article pending editorial review.",
    excerpt: "Draft article not yet approved for public indexing.",
    categorySlug: "rn-exam-preparation",
    categoryName: "RN Exam Preparation",
    pathway: "Both",
    publicationStatus: "Draft",
    featured: false,
    publishedDate: "2026-12-10",
    updatedDate: "2026-12-10",
    readingTimeMinutes: 4,
    sections: [
      {
        id: "draft-section",
        heading: "Draft Placeholder",
        paragraphs: ["Pending clinical editorial review."],
      },
    ],
    takeaways: ["Draft only."],
    sampleQuestion: {
      stem: "Draft placeholder question.",
      options: [{ label: "A", text: "Placeholder", isCorrect: true }],
      correctAnswer: "A",
      rationale: "Draft placeholder.",
      takeaway: "Draft placeholder.",
      pathway: "Both",
      subjectLabel: "Pediatrics",
      subjectHref: "/study-guides",
    },
    references: [],
    internalLinks: [],
  },
];

export function getPublishedBlogArticles(): BlogArticleRecord[] {
  return BLOG_ARTICLES.filter(isPubliclyIndexableBlogArticle).sort(
    (a, b) => Date.parse(b.publishedDate) - Date.parse(a.publishedDate)
  );
}

export function getBlogArticleBySlug(slug: string): BlogArticleRecord | null {
  const norm = (slug || "").trim().toLowerCase();
  if (!norm) return null;
  const match = BLOG_ARTICLES.find((a) => a.slug.toLowerCase() === norm);
  return isPubliclyIndexableBlogArticle(match) ? match! : null;
}

export function getPublishedBlogArticlesByCategory(
  categorySlug: string
): BlogArticleRecord[] {
  const norm = (categorySlug || "").trim().toLowerCase();
  return getPublishedBlogArticles().filter(
    (a) => a.categorySlug.toLowerCase() === norm
  );
}

export function getBlogCategoryBySlug(slug: string): BlogCategory | null {
  const norm = (slug || "").trim().toLowerCase();
  return BLOG_CATEGORIES.find((c) => c.slug.toLowerCase() === norm) ?? null;
}

export function getBlogCategoriesWithCounts(): Array<BlogCategory & { count: number }> {
  const published = getPublishedBlogArticles();
  return BLOG_CATEGORIES.map((cat) => ({
    ...cat,
    count: published.filter((a) => a.categorySlug === cat.slug).length,
  })).filter((c) => c.count > 0);
}

export function getRelatedBlogArticles(
  currentSlug: string,
  limit = 3
): BlogArticleRecord[] {
  const published = getPublishedBlogArticles();
  const current = published.find((a) => a.slug === currentSlug);
  const others = published.filter((a) => a.slug !== currentSlug);
  if (!current) return others.slice(0, limit);
  return [...others]
    .sort((a, b) => {
      const aSame = a.categorySlug === current.categorySlug ? 1 : 0;
      const bSame = b.categorySlug === current.categorySlug ? 1 : 0;
      return bSame - aSame;
    })
    .slice(0, limit);
}
