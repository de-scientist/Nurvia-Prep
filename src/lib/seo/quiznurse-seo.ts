import type { Metadata } from "next";

export const QUIZNURSE_SITE_URL = "https://www.quiznurse.com";
export const QUIZNURSE_ORG_NAME = "QuizNurse";
export const QUIZNURSE_LOGO_URL = `${QUIZNURSE_SITE_URL}/brand/quiznurse/quiznurse-logo-horizontal.png`;
export const QUIZNURSE_OG_IMAGE_URL = `${QUIZNURSE_SITE_URL}/brand/quiznurse/quiznurse-og-image.png`;

export const PRIORITY_SEARCH_DESTINATIONS = [
  {
    name: "RN Nursing",
    description:
      "RN nursing examination preparation, practice exams, and study resources.",
    path: "/nursing-exams/rn",
  },
  {
    name: "LPN Nursing",
    description:
      "LPN nursing examination preparation, practice exams, and study resources.",
    path: "/nursing-exams/lpn",
  },
  {
    name: "RN Exit Exams",
    description:
      "RN exit examination preparation, ATI and HESI practice, and assessment resources.",
    path: "/nursing-exams/rn-exit",
  },
  {
    name: "LPN Exit Exams",
    description:
      "LPN exit examination preparation, ATI and HESI practice, and assessment resources.",
    path: "/nursing-exams/lpn-exit",
  },
  {
    name: "Sign Up",
    description:
      "Create a QuizNurse account and access available nursing examination preparation resources.",
    path: "/sign-up",
  },
] as const;

export interface AeoFaqItem {
  question: string;
  answer: string;
}

export const AEO_FAQS: readonly AeoFaqItem[] = [
  {
    question: "What is QuizNurse?",
    answer:
      "QuizNurse is an independent nursing examination preparation platform designed to help RN and LPN students practice for course exams, ATI and HESI assessments, and exit predictor examinations using structured rationales and Next Generation clinical judgment formats.",
  },
  {
    question: "What RN nursing examinations can learners prepare for?",
    answer:
      "RN learners on QuizNurse can prepare for Fundamentals, Adult Medical-Surgical Nursing, Pharmacology, Maternal-Newborn, Pediatrics, Mental Health, Community Health, Leadership & Delegation, Dosage Calculations, and RN Exit Predictor examinations across ATI, HESI, and core course curricula.",
  },
  {
    question: "What LPN nursing examinations can learners prepare for?",
    answer:
      "LPN/LVN learners on QuizNurse can prepare for Practical Nursing Fundamentals, Medical-Surgical, Pharmacology, Maternal-Newborn, Pediatrics, Mental Health, Dosage Calculations, and LPN/PN Exit examinations.",
  },
  {
    question: "What is the difference between RN and LPN examination preparation?",
    answer:
      "RN examination preparation emphasizes comprehensive initial assessment, care planning, delegation, and complex clinical judgment, whereas LPN/PN preparation focuses on data collection, care for stable clients with predictable outcomes, scope-of-practice boundaries, and safe medication administration.",
  },
  {
    question: "What are ATI nursing examinations?",
    answer:
      "ATI nursing examinations are proctored content mastery and comprehensive predictor assessments used by many nursing programs to evaluate subject readiness. QuizNurse offers independent practice sets aligned with those nursing subject areas and is not affiliated with or endorsed by ATI.",
  },
  {
    question: "What are HESI nursing examinations?",
    answer:
      "HESI nursing examinations are standardized specialty and exit assessments used by nursing programs to benchmark clinical knowledge and graduation readiness. QuizNurse provides independent study resources for HESI-style topics and is not affiliated with or endorsed by HESI.",
  },
  {
    question: "What are nursing exit examinations?",
    answer:
      "Nursing exit examinations are comprehensive end-of-program assessments taken near graduation by RN and LPN candidates to evaluate readiness across all core nursing subjects before licensure testing.",
  },
  {
    question: "How can learners access QuizNurse practice examinations?",
    answer:
      "Visitors can browse public nursing exam pathways, study guides, and care plans directly on QuizNurse, try sample questions on the homepage, or create a QuizNurse account at /sign-up to launch full Review, Exam, and Tutor Mode sessions.",
  },
  {
    question: "What is clinical judgment in nursing and how do practice questions build it?",
    answer:
      "Clinical judgment in nursing is the process of recognizing relevant client cues, analyzing pathophysiology and safety risks, prioritizing hypotheses, generating solutions, taking action, and evaluating outcomes. Deliberate practice with realistic scenarios trains learners to apply safety frameworks such as ABCs and Maslow's hierarchy rather than relying on memorization.",
  },
  {
    question: "How should nursing students use clinical rationales and review incorrect answers?",
    answer:
      "Review the rationale for both the correct choice and every distractor immediately after a question or exam block. Identify whether an error came from a content gap, misreading a priority keyword (such as first, best, or initial), or overlooking a safety cue, then reinforce that concept in the corresponding Study Guide.",
  },
  {
    question: "How should learners approach multiple-response (Select All That Apply) nursing questions?",
    answer:
      "Evaluate each option independently as true or false against the clinical stem and nursing scope of practice rather than looking for a specific number of choices. Select only the options directly supported by patient safety and clinical evidence.",
  },
  {
    question: "How do Exam Mode, Tutor Mode, and Review Mode differ on QuizNurse?",
    answer:
      "Exam Mode simulates timed testing with answer-key isolation until submission, Tutor Mode offers guided hints and step-by-step reasoning during practice, and Review Mode lets learners inspect full clinical rationales immediately as they study.",
  },
  {
    question: "Does QuizNurse support ATI TEAS and HESI A2 nursing admission preparation?",
    answer:
      "Yes. QuizNurse provides dedicated public overview pages and study resources for ATI TEAS 7 (/teas) and HESI A2 (/pages/exams/hesi-a2) covering core admission subjects such as Science, Anatomy & Physiology, Math, and Reading.",
  },
];

export function buildCanonicalUrl(path: string): string {
  const normalizedPath = path === "/" ? "" : path.startsWith("/") ? path : `/${path}`;
  return `${QUIZNURSE_SITE_URL}${normalizedPath}`;
}

interface BuildPageMetadataInput {
  title: string;
  description: string;
  path: string;
  keywords?: string[];
  noIndex?: boolean;
  openGraphType?: "website" | "article";
  publishedTime?: string;
  modifiedTime?: string;
}

export function buildPageMetadata({
  title,
  description,
  path,
  keywords,
  noIndex = false,
  openGraphType = "website",
  publishedTime,
  modifiedTime,
}: BuildPageMetadataInput): Metadata {
  const canonicalUrl = buildCanonicalUrl(path);

  return {
    title,
    description,
    keywords,
    alternates: {
      canonical: canonicalUrl,
    },
    robots: noIndex
      ? { index: false, follow: false }
      : { index: true, follow: true },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      siteName: QUIZNURSE_ORG_NAME,
      images: [
        {
          url: QUIZNURSE_OG_IMAGE_URL,
          width: 1200,
          height: 630,
          alt: title,
        },
      ],
      locale: "en_US",
      type: openGraphType,
      ...(openGraphType === "article" && publishedTime ? { publishedTime } : {}),
      ...(openGraphType === "article" && modifiedTime ? { modifiedTime } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [QUIZNURSE_OG_IMAGE_URL],
    },
  };
}

export function buildOrganizationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${QUIZNURSE_SITE_URL}/#organization`,
    name: QUIZNURSE_ORG_NAME,
    url: QUIZNURSE_SITE_URL,
    logo: QUIZNURSE_LOGO_URL,
    description:
      "QuizNurse is an independent nursing examination preparation platform offering RN, LPN, ATI-style, HESI-style, and exit exam practice with detailed clinical rationales.",
    contactPoint: {
      "@type": "ContactPoint",
      email: "support@quiznurse.com",
      contactType: "customer support",
    },
  };
}

export function buildWebSiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${QUIZNURSE_SITE_URL}/#website`,
    name: QUIZNURSE_ORG_NAME,
    url: QUIZNURSE_SITE_URL,
    publisher: {
      "@id": `${QUIZNURSE_SITE_URL}/#organization`,
    },
    potentialAction: {
      "@type": "SearchAction",
      target: `${QUIZNURSE_SITE_URL}/search?q={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  };
}

export function buildWebPageJsonLd({
  name,
  description,
  path,
}: {
  name: string;
  description: string;
  path: string;
}) {
  const normalizedPath = path === "/" ? "" : path.startsWith("/") ? path : `/${path}`;
  const url = `${QUIZNURSE_SITE_URL}${normalizedPath}`;
  return {
    "@context": "https://schema.org",
    "@type": "WebPage",
    "@id": `${url}#webpage`,
    name,
    description,
    url,
    isPartOf: {
      "@id": `${QUIZNURSE_SITE_URL}/#website`,
    },
    about: {
      "@id": `${QUIZNURSE_SITE_URL}/#organization`,
    },
  };
}

export function buildBreadcrumbJsonLd(
  items: ReadonlyArray<{ name: string; path: string }>
) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => {
      const normalizedPath =
        item.path === "/" ? "" : item.path.startsWith("/") ? item.path : `/${item.path}`;
      return {
        "@type": "ListItem",
        position: index + 1,
        name: item.name,
        item: `${QUIZNURSE_SITE_URL}${normalizedPath}`,
      };
    }),
  };
}

export function buildPriorityDestinationsItemListJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "QuizNurse Primary Nursing Exam Destinations",
    itemListElement: PRIORITY_SEARCH_DESTINATIONS.map((dest, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: dest.name,
      description: dest.description,
      url: `${QUIZNURSE_SITE_URL}${dest.path}`,
    })),
  };
}

export function buildFaqPageJsonLd(faqs: ReadonlyArray<AeoFaqItem>) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    })),
  };
}

export function buildArticleJsonLd({
  headline,
  description,
  path,
  datePublished,
  dateModified,
  authorName = "QuizNurse Nursing Editorial Team",
  about,
}: {
  headline: string;
  description: string;
  path: string;
  datePublished?: string;
  dateModified?: string;
  authorName?: string;
  about?: string[];
}) {
  const url = buildCanonicalUrl(path);
  return {
    "@context": "https://schema.org",
    "@type": ["Article", "LearningResource"],
    "@id": `${url}#article`,
    headline,
    name: headline,
    description,
    url,
    mainEntityOfPage: url,
    inLanguage: "en-US",
    learningResourceType: "Study Guide",
    educationalLevel: "Nursing Education (RN & LPN)",
    author: {
      "@type": "Organization",
      name: authorName,
      url: QUIZNURSE_SITE_URL,
    },
    publisher: {
      "@id": `${QUIZNURSE_SITE_URL}/#organization`,
    },
    ...(datePublished ? { datePublished } : {}),
    ...(dateModified ? { dateModified } : {}),
    ...(about && about.length > 0 ? { keywords: about.join(", ") } : {}),
  };
}

export function buildPublicQuestionJsonLd({
  name,
  stem,
  path,
  options,
  correctOptionText,
  rationale,
  subject,
  datePublished,
  dateModified,
  includeAnswer = true,
}: {
  name: string;
  stem: string;
  path: string;
  options: ReadonlyArray<{ label: string; text: string }>;
  correctOptionText?: string;
  rationale?: string;
  subject: string;
  datePublished?: string;
  dateModified?: string;
  includeAnswer?: boolean;
}) {
  const url = buildCanonicalUrl(path);
  const questionEntity: Record<string, unknown> = {
    "@type": "Question",
    name,
    text: stem,
    eduQuestionType: "Multiple choice",
    learningResourceType: "Practice problem",
    educationalAlignment: {
      "@type": "AlignmentObject",
      alignmentType: "educationalSubject",
      targetName: subject,
    },
    suggestedAnswer: options.map((opt) => ({
      "@type": "Answer",
      text: `${opt.label}. ${opt.text}`,
    })),
  };

  if (includeAnswer && correctOptionText) {
    questionEntity.acceptedAnswer = {
      "@type": "Answer",
      text: rationale ? `${correctOptionText} — ${rationale}` : correctOptionText,
    };
  }

  return {
    "@context": "https://schema.org",
    "@type": "LearningResource",
    "@id": `${url}#learning-resource`,
    name,
    description: stem,
    url,
    inLanguage: "en-US",
    learningResourceType: "Practice Question",
    educationalLevel: "Nursing Education",
    author: {
      "@type": "Organization",
      name: "QuizNurse Nursing Editorial Team",
      url: QUIZNURSE_SITE_URL,
    },
    publisher: {
      "@id": `${QUIZNURSE_SITE_URL}/#organization`,
    },
    ...(datePublished ? { datePublished } : {}),
    ...(dateModified ? { dateModified } : {}),
    mainEntity: questionEntity,
  };
}

export function buildEditorialReviewJsonLd({
  path,
  headline,
  description,
  datePublished,
  dateModified,
}: {
  path: string;
  headline: string;
  description: string;
  datePublished: string;
  dateModified: string;
}) {
  const url = buildCanonicalUrl(path);
  return {
    "@context": "https://schema.org",
    "@type": "WebPage",
    "@id": `${url}#editorial-methodology`,
    name: headline,
    description,
    url,
    inLanguage: "en-US",
    datePublished,
    dateModified,
    publisher: {
      "@id": `${QUIZNURSE_SITE_URL}/#organization`,
    },
    publishingPrinciples: url,
  };
}
