import type { Metadata } from "next";
import Link from "next/link";
import { buildCanonicalUrl, QUIZNURSE_SITE_URL, QUIZNURSE_ORG_NAME } from "@/lib/seo/quiznurse-seo";
import { getPublicQuestions } from "@/lib/content/public-questions-repository";
import { buttonVariants } from "@/components/ui/button";
import { LearnerDashboardCta } from "@/components/shared/LearnerDashboardCta";

const PAGE_PATH = "/pages/about-us";
const CANONICAL_URL = buildCanonicalUrl(PAGE_PATH);

export const metadata: Metadata = {
  title: "About QuizNurse — Nursing Exam Preparation for RN & LPN Learners",
  description:
    "Learn how QuizNurse supports RN and LPN nursing students with Exam Mode, Tutor Mode, Custom DIY Practice, AI Tutor, and structured clinical rationales.",
  alternates: {
    canonical: CANONICAL_URL,
  },
  openGraph: {
    title: "About QuizNurse — Nursing Exam Preparation for RN & LPN Learners",
    description:
      "Independent nursing education and exam-preparation platform for RN, LPN, RN Exit, and LPN Exit learners.",
    url: CANONICAL_URL,
    type: "website",
    siteName: QUIZNURSE_ORG_NAME,
  },
};

const ABOUT_FAQS = [
  {
    question: "What is QuizNurse?",
    answer:
      "QuizNurse is an independent nursing education and examination-preparation platform built for RN and LPN learners preparing for course assessments, standardized nursing exams, and end-of-program exit exams.",
  },
  {
    question: "What is the difference between Exam Mode and Tutor Mode?",
    answer:
      "Exam Mode simulates a timed testing environment with no correctness feedback or rationales until after you submit. Tutor Mode provides immediate evaluation, step-by-step rationales, and guided hints while you study.",
  },
  {
    question: "How does Custom Practice (Custom DIY) work?",
    answer:
      "Custom Practice lets learners build tailored practice sessions by selecting their RN or LPN pathway, choosing their desired question count, and pulling items from published exams, subjects, sections, or individual questions.",
  },
  {
    question: "Is QuizNurse affiliated with ATI, HESI, or NCSBN?",
    answer:
      "No. QuizNurse is an independent educational preparation platform and is not affiliated with, sponsored by, or endorsed by ATI, HESI, or NCSBN.",
  },
];

const TEAM_MEMBERS = [
  { initials: "RS", name: "Rhenis State", role: "Founder & Platform Lead" },
  { initials: "MK", name: "Mark K.", role: "Lead Engineer" },
  { initials: "JR", name: "Jamie R.", role: "Head of Design" },
  { initials: "TC", name: "Taylor C.", role: "Content Lead" },
];

export default function AboutPage() {
  const sampleQuestions = getPublicQuestions().slice(0, 4);

  const aboutJsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "AboutPage",
      name: "About QuizNurse",
      url: CANONICAL_URL,
      description: metadata.description,
      isPartOf: {
        "@type": "WebSite",
        name: QUIZNURSE_ORG_NAME,
        url: QUIZNURSE_SITE_URL,
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: ABOUT_FAQS.map((item) => ({
        "@type": "Question",
        name: item.question,
        acceptedAnswer: {
          "@type": "Answer",
          text: item.answer,
        },
      })),
    },
  ];

  return (
    <main className="min-h-screen bg-[#F1F6F4] dark:bg-[#0B1220] text-[#193B42] dark:text-slate-100">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(aboutJsonLd) }}
      />

      {/* 1. Hero: About QuizNurse */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#193B42] via-[#0F2A30] to-[#0A6265] text-white py-14 sm:py-16 px-4 sm:px-6">
        <div className="relative max-w-4xl mx-auto text-center space-y-4">
          <span className="inline-block px-3.5 py-1 rounded-full border border-[#D6E9E3]/30 bg-white/10 text-xs font-semibold tracking-wider uppercase text-[#D6E9E3]">
            About QuizNurse
          </span>
          <h1 className="font-brand text-3xl sm:text-4xl font-extrabold leading-tight">
            Independent Nursing Exam Preparation for RN &amp; LPN Learners
          </h1>
          <p className="text-sm sm:text-base text-[#D6E9E3]/90 max-w-2xl mx-auto leading-relaxed">
            QuizNurse helps nursing students build clinical judgment, master core nursing subjects, and practice
            with realistic case-based and standalone questions across RN, LPN, and Exit Exam pathways.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link href="/nursing-exams/rn" className={buttonVariants({ variant: "amber", size: "md" }) + " bg-[#F5EDE2] text-[#193B42] hover:bg-[#D6E9E3] border border-[#C58B43]/50"}>
              Explore RN Prep
            </Link>
            <Link href="/nursing-exams/lpn" className={buttonVariants({ variant: "secondary", size: "md" })}>
              Explore LPN Prep
            </Link>
          </div>
        </div>
      </section>

      {/* 2. What QuizNurse Is & Who It Serves */}
      <section className="py-12 px-4 sm:px-6 bg-white dark:bg-[#0F172A] border-b border-border">
        <div className="max-w-5xl mx-auto grid md:grid-cols-2 gap-8 items-start">
          <div className="space-y-3">
            <h2 className="font-brand text-2xl font-bold text-[#193B42] dark:text-white">
              What QuizNurse Is
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              QuizNurse is an independent nursing education and exam-preparation platform designed around
              active recall, clinical reasoning, and structured rationales. Every study workflow separates
              RN and LPN scope-of-practice expectations so learners practice the decisions relevant to their
              licensure pathway.
            </p>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Whether you are preparing for semester coursework, standardized nursing assessments, or
              comprehensive end-of-program exit exams, QuizNurse organizes practice by subject, exam body,
              and clinical judgment skill.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              {
                title: "RN Preparation",
                desc: "Initial assessment, care planning, delegation, and complex clinical judgment.",
                href: "/nursing-exams/rn",
              },
              {
                title: "LPN Preparation",
                desc: "Data collection, stable client care, scope boundaries, and medication safety.",
                href: "/nursing-exams/lpn",
              },
              {
                title: "RN Exit Exam Prep",
                desc: "Comprehensive end-of-program readiness across core RN nursing domains.",
                href: "/nursing-exams/rn-exit",
              },
              {
                title: "LPN Exit Exam Prep",
                desc: "Focused practical nursing benchmark review for graduation readiness.",
                href: "/nursing-exams/lpn-exit",
              },
            ].map((track) => (
              <Link
                key={track.title}
                href={track.href}
                className="rounded-lg border border-[#D6E9E3] dark:border-slate-700 bg-[#F1F6F4]/70 dark:bg-[#111C2E] p-4 hover:border-[#0A6265] transition-colors space-y-1.5"
              >
                <h3 className="font-brand text-sm font-bold text-[#0A6265] dark:text-teal-300">
                  {track.title}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {track.desc}
                </p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 3. How the Learning Platform Works */}
      <section className="py-12 px-4 sm:px-6 bg-[#F5EDE2]/60 dark:bg-[#0B1220]">
        <div className="max-w-5xl mx-auto space-y-6">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <h2 className="font-brand text-2xl font-bold text-[#193B42] dark:text-white">
              How the Learning Platform Works
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Four focused tools that work together from daily concept review to timed exam simulation.
            </p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                title: "Exam Mode",
                desc: "Simulates a real timed test with no pre-submission hints or answer reveals.",
              },
              {
                title: "Tutor Mode",
                desc: "Provides immediate answer evaluation, clinical rationales, and guided hints.",
              },
              {
                title: "Custom Practice (DIY)",
                desc: "Build custom drills by choosing your pathway, question count, and source pool.",
              },
              {
                title: "AI Tutor",
                desc: "Ask follow-up questions on completed attempts and nursing concepts in plain language.",
              },
            ].map((item) => (
              <div
                key={item.title}
                className="rounded-lg border border-[#C58B43]/30 bg-white dark:bg-[#111C2E] p-4 space-y-1.5 shadow-xs"
              >
                <h3 className="font-brand text-sm font-bold text-[#193B42] dark:text-white">
                  {item.title}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Educational Approach & Editorial Accuracy */}
      <section className="py-12 px-4 sm:px-6 bg-white dark:bg-[#0F172A] border-y border-border">
        <div className="max-w-5xl mx-auto grid md:grid-cols-2 gap-6">
          <div className="rounded-lg border border-border bg-[#F1F6F4]/60 dark:bg-[#111C2E] p-5 space-y-2">
            <h2 className="font-brand text-lg font-bold text-[#193B42] dark:text-white">
              Our Educational Approach
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              We emphasize clinical reasoning over rote memorization. Questions are paired with structured
              rationales explaining why the priority nursing action is safest and why distractor options
              are less appropriate.
            </p>
          </div>
          <div className="rounded-lg border border-border bg-[#F1F6F4]/60 dark:bg-[#111C2E] p-5 space-y-2">
            <h2 className="font-brand text-lg font-bold text-[#193B42] dark:text-white">
              Editorial Accuracy &amp; Content Integrity
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Public educational content is maintained separately from protected learner assessments.
              QuizNurse rationales are intended strictly for academic exam preparation and do not replace
              clinical judgment or patient-specific medical advice.
            </p>
            <Link
              href="/editorial-policy"
              className="inline-block text-xs font-semibold text-[#0A6265] dark:text-teal-300 hover:underline"
            >
              Read our Editorial Policy
            </Link>
          </div>
        </div>
      </section>

      {/* 5. Sample Nursing Questions Discovery */}
      {sampleQuestions.length > 0 && (
        <section className="py-12 px-4 sm:px-6 bg-[#F1F6F4] dark:bg-[#0B1220]">
          <div className="max-w-5xl mx-auto space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div className="space-y-1">
                <h2 className="font-brand text-2xl font-bold text-[#193B42] dark:text-white">
                  Explore Sample Nursing Questions
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                  Illustrative public practice questions with clinical rationales and key takeaways.
                </p>
              </div>
              <Link
                href="/questions"
                className="text-xs font-semibold text-[#0A6265] dark:text-teal-300 hover:underline shrink-0"
              >
                Browse all public questions
              </Link>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              {sampleQuestions.map((q) => (
                <Link
                  key={q.id}
                  href={`/questions/${q.slug}`}
                  className="rounded-lg border border-border bg-white dark:bg-[#111C2E] p-4 hover:border-[#0A6265] transition-colors space-y-2"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[#0A6265] dark:text-teal-300">
                    <span>{q.subject}</span>
                    <span>{q.pathway === "Both" ? "RN & LPN" : q.pathway}</span>
                  </div>
                  <h3 className="font-brand text-sm font-bold text-[#193B42] dark:text-white">
                    {q.h1Question}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                    {q.introSummary}
                  </p>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 6. Meet the Team */}
      <section className="bg-white dark:bg-[#0F172A] border-y border-border py-12 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto">
          <h2 className="font-brand text-2xl font-bold text-center text-[#193B42] dark:text-white mb-2">
            Meet the Team
          </h2>
          <p className="text-center text-xs sm:text-sm text-slate-600 dark:text-slate-300 mb-8 max-w-xl mx-auto">
            A dedicated team focused on building reliable, accessible nursing exam-preparation tools.
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-5">
            {TEAM_MEMBERS.map(({ initials, name, role }) => (
              <div key={name} className="flex flex-col items-center text-center gap-2.5">
                <div className="w-14 h-14 rounded-lg bg-[#0A6265] text-white flex items-center justify-center text-lg font-bold shadow-xs">
                  {initials}
                </div>
                <div>
                  <div className="font-bold text-sm text-[#193B42] dark:text-white">{name}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">{role}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. Frequently Asked Questions */}
      <section className="py-12 px-4 sm:px-6 bg-[#F1F6F4] dark:bg-[#0B1220]">
        <div className="max-w-4xl mx-auto space-y-5">
          <h2 className="font-brand text-2xl font-bold text-[#193B42] dark:text-white text-center">
            Frequently Asked Questions
          </h2>
          <div className="grid gap-3">
            {ABOUT_FAQS.map((faq) => (
              <div
                key={faq.question}
                className="rounded-lg border border-border bg-white dark:bg-[#111C2E] p-4 space-y-1.5"
              >
                <h3 className="font-brand text-sm font-bold text-[#193B42] dark:text-white">
                  {faq.question}
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {faq.answer}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 8. Navigation CTA */}
      <section className="py-12 px-4 sm:px-6 bg-white dark:bg-[#0F172A] border-t border-border">
        <div className="max-w-3xl mx-auto text-center space-y-4">
          <h2 className="font-brand text-2xl font-bold text-[#193B42] dark:text-white">
            Start Studying with QuizNurse
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Explore study guides, nursing blog articles, or create your free learner account.
          </p>
          <div className="flex flex-wrap gap-3 justify-center">
            <Link href="/sign-up" className={buttonVariants({ variant: "primary", size: "md" })}>
              Create Free Account
            </Link>
            <Link href="/blog" className={buttonVariants({ variant: "secondary", size: "md" })}>
              Read Nursing Blog
            </Link>
            <Link href="/study-guides" className={buttonVariants({ variant: "outline", size: "md" })}>
              Browse Study Guides
            </Link>
          </div>
          <div className="pt-4">
            <LearnerDashboardCta
              variant="button"
              guestLabel="Start Your QuizNurse Journey"
              authenticatedLabel="Go to Learner Dashboard"
            />
          </div>
        </div>
      </section>
    </main>
  );
}
