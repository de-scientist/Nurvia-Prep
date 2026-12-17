import type { Metadata } from "next";
import Link from "next/link";
import { PublicShell } from "@/components/layout/public-shell";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  GraduationCap,
  HelpCircle,
  Stethoscope,
} from "lucide-react";
import {
  buildBreadcrumbJsonLd,
  buildFaqPageJsonLd,
  buildPageMetadata,
  buildWebPageJsonLd,
} from "@/lib/seo/quiznurse-seo";
import { JsonLdScript } from "@/components/seo/JsonLdScript";
import { GlobalSearchAutocomplete } from "@/components/search/GlobalSearchAutocomplete";
import { ClinicalReviewerCard } from "@/components/seo/ClinicalReviewerCard";
import { LearnerDashboardCta } from "@/components/shared/LearnerDashboardCta";
import { STUDY_GUIDE_CATALOGUE } from "@/lib/content/study-guides-repository";
import { getPublicQuestions } from "@/lib/content/public-questions-repository";

const pageTitle = "Nursing Q-Bank: RN, LPN & Nursing Exit Exam Practice";
const pageDescription =
  "Prepare for RN, LPN, NCK, and nursing exit examinations with QuizNurse. Search clinical topics, practice approved sample questions, and study with Review, Exam, and Tutor modes.";

export const metadata: Metadata = buildPageMetadata({
  title: pageTitle,
  description: pageDescription,
  path: "/nursing-qbank",
  keywords: [
    "nursing Q-Bank",
    "nursing practice questions",
    "RN exam preparation",
    "LPN exam preparation",
    "nursing exit exam practice",
    "NCK nursing licensure preparation",
    "QuizNurse",
  ],
});

const QBANK_FAQS = [
  {
    question: "What is a nursing Q-Bank?",
    answer:
      "A nursing Q-Bank (question bank) is an organized collection of nursing practice questions with clinical rationales designed to help RN and LPN students apply pathophysiology, pharmacology, and patient-safety priorities to exam-style scenarios.",
  },
  {
    question: "How should nursing students use practice questions effectively?",
    answer:
      "Students get the most value by practicing in focused subject sets, reading the complete clinical rationale for both correct and incorrect options, and reviewing weak concepts in structured study guides before taking timed predictor simulations.",
  },
  {
    question: "What is the difference between RN and LPN learning resources on QuizNurse?",
    answer:
      "RN resources emphasize comprehensive initial assessment, care planning, delegation, and complex multi-system judgment, while LPN/PN resources focus on data collection, stable-client care, scope-of-practice boundaries, and safe medication administration.",
  },
  {
    question: "How does QuizNurse support Review, Exam, and Tutor study modes?",
    answer:
      "Review Mode provides immediate rationale study, Exam Mode simulates timed test conditions without premature answer hints, and Tutor Mode pairs step-by-step clinical reasoning with guided feedback.",
  },
] as const;

const LEARNING_MODES = [
  {
    title: "Review Mode",
    description:
      "Inspect rationales immediately as you work through nursing concepts, pharmacology mechanisms, and safety priorities.",
  },
  {
    title: "Exam Mode",
    description:
      "Timed examination simulation with strict answer-key isolation until final submission so you can benchmark true readiness.",
  },
  {
    title: "Tutor Mode",
    description:
      "Interactive clinical reasoning with guided hints and immediate instructional evaluation after each response.",
  },
] as const;

export default function NursingQBankPillarPage() {
  const sampleQuestions = getPublicQuestions();

  const jsonLd = [
    buildWebPageJsonLd({
      name: pageTitle,
      description: pageDescription,
      path: "/nursing-qbank",
    }),
    buildBreadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Nursing Q-Bank", path: "/nursing-qbank" },
    ]),
    buildFaqPageJsonLd(QBANK_FAQS),
  ];

  return (
    <PublicShell>
      <JsonLdScript data={jsonLd} />
      <div className="bg-background py-10 text-foreground sm:py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-12">
          {/* Breadcrumb */}
          <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs font-semibold text-foreground-muted">
            <Link href="/" className="hover:text-brand-teal hover:underline">
              Home
            </Link>
            <span>/</span>
            <span className="text-foreground">Nursing Q-Bank</span>
          </nav>

          {/* Hero + Global Search */}
          <header className="rounded-3xl border border-border bg-surface p-7 sm:p-10 space-y-6 shadow-xs">
            <div className="space-y-3 max-w-3xl">
              <Badge variant="teal">QuizNurse Central Learning Hub</Badge>
              <h1 className="font-brand text-3xl font-extrabold tracking-tight sm:text-4xl text-foreground">
                Nursing Practice Questions and Exam Preparation
              </h1>
              <p className="text-sm sm:text-base leading-relaxed text-foreground-secondary">
                Build clinical judgment across RN, LPN, NCK, and nursing exit exam curricula.
                Search clinical concepts, practice approved sample questions with rationales, and
                connect directly to subject study guides.
              </p>
            </div>

            <div className="max-w-2xl">
              <GlobalSearchAutocomplete />
            </div>

            <div className="flex flex-wrap gap-3 pt-1">
              <Link href="/sign-up" className={buttonVariants({ size: "sm" })}>
                Register Free
                <ArrowRight className="ml-1.5 h-4 w-4" />
              </Link>
              <Link
                href="/sign-in"
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                Log In
              </Link>
              <Link
                href="/exams"
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                Browse Exam Library
              </Link>
            </div>
          </header>

          {/* Core RN / LPN / Exit Pathways */}
          <section aria-label="Nursing Exam Pathways" className="space-y-4">
            <h2 className="font-brand text-2xl font-bold text-foreground">
              RN, LPN &amp; Exit Exam Learning Pathways
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  title: "RN Nursing",
                  desc: "Registered Nurse practice exams, CJMM clinical judgment, and core subjects.",
                  href: "/nursing-exams/rn",
                },
                {
                  title: "LPN Nursing",
                  desc: "Practical & Vocational Nurse exam prep, scope of practice, and fundamentals.",
                  href: "/nursing-exams/lpn",
                },
                {
                  title: "RN Exit Exams",
                  desc: "ATI Comprehensive Predictor & HESI RN Exit style readiness practice.",
                  href: "/nursing-exams/rn-exit",
                },
                {
                  title: "LPN Exit Exams",
                  desc: "ATI PN Comprehensive Predictor & HESI PN Exit style readiness practice.",
                  href: "/nursing-exams/lpn-exit",
                },
              ].map((pw) => (
                <Card key={pw.href} className="rounded-2xl border-border bg-surface p-5 flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <GraduationCap className="h-5 w-5 text-brand-teal" />
                    <h3 className="font-brand text-base font-bold text-foreground">
                      <Link href={pw.href} className="hover:text-brand-teal">
                        {pw.title}
                      </Link>
                    </h3>
                    <p className="text-xs leading-relaxed text-foreground-secondary">{pw.desc}</p>
                  </div>
                  <Link
                    href={pw.href}
                    className="inline-flex items-center gap-1 text-xs font-bold text-brand-teal hover:underline"
                  >
                    Explore {pw.title}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </Card>
              ))}
            </div>
          </section>

          {/* Learning Modes */}
          <section aria-label="QuizNurse Learning Modes" className="space-y-4">
            <h2 className="font-brand text-2xl font-bold text-foreground">
              Three Structured Learning Modes
            </h2>
            <div className="grid gap-4 md:grid-cols-3">
              {LEARNING_MODES.map((m) => (
                <Card key={m.title} className="rounded-2xl border-border bg-surface p-6 space-y-2">
                  <div className="flex items-center gap-2 text-brand-teal font-bold text-sm">
                    <ClipboardCheck className="h-4 w-4" />
                    <span>{m.title}</span>
                  </div>
                  <p className="text-sm text-foreground-secondary leading-relaxed">
                    {m.description}
                  </p>
                </Card>
              ))}
            </div>
          </section>

          {/* Public Subject Hubs */}
          <section aria-label="Nursing Subject Hubs" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-brand text-2xl font-bold text-foreground">
                Nursing Subject &amp; Topic Hubs
              </h2>
              <Link
                href="/study-guides"
                className="inline-flex items-center gap-1 text-xs font-bold text-brand-teal hover:underline"
              >
                All Study Guides
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {STUDY_GUIDE_CATALOGUE.map((subject) => (
                <Card key={subject.slug} className="rounded-2xl border-border bg-surface p-5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <BookOpen className="h-4 w-4 text-brand-teal" />
                    <Badge variant="outline">{subject.topics.length} Topics</Badge>
                  </div>
                  <h3 className="font-brand text-base font-bold text-foreground">
                    <Link href={`/study-guides/${subject.slug}`} className="hover:text-brand-teal">
                      {subject.title}
                    </Link>
                  </h3>
                  <p className="text-xs text-foreground-secondary line-clamp-2">
                    {subject.description}
                  </p>
                  <Link
                    href={`/study-guides/${subject.slug}`}
                    className="inline-flex items-center gap-1 text-xs font-bold text-brand-teal hover:underline"
                  >
                    Open Subject Hub
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </Card>
              ))}
            </div>
          </section>

          {/* Approved Public Sample Questions */}
          <section aria-label="Public Sample Questions" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-brand text-2xl font-bold text-foreground">
                Approved Public Sample Questions
              </h2>
              <Link
                href="/questions"
                className="inline-flex items-center gap-1 text-xs font-bold text-brand-teal hover:underline"
              >
                View All Public Questions
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {sampleQuestions.slice(0, 6).map((q) => (
                <Card key={q.id} className="rounded-2xl border-border bg-surface p-5 space-y-2.5">
                  <div className="flex items-center gap-2">
                    <Badge variant="teal">{q.subject}</Badge>
                    <span className="text-[11px] text-foreground-muted">{q.examFocus}</span>
                  </div>
                  <h3 className="font-brand text-base font-bold text-foreground">
                    <Link href={`/questions/${q.slug}`} className="hover:text-brand-teal">
                      {q.h1Question}
                    </Link>
                  </h3>
                  <p className="text-xs text-foreground-secondary line-clamp-2">{q.directAnswer}</p>
                  <Link
                    href={`/questions/${q.slug}`}
                    className="inline-flex items-center gap-1 text-xs font-bold text-brand-teal hover:underline"
                  >
                    <Stethoscope className="h-3.5 w-3.5" />
                    Practice &amp; Read Rationale
                  </Link>
                </Card>
              ))}
            </div>
          </section>

          {/* FAQs */}
          <section aria-label="Frequently Asked Questions" className="space-y-4">
            <h2 className="font-brand text-2xl font-bold text-foreground flex items-center gap-2">
              <HelpCircle className="h-5 w-5 text-brand-teal" />
              Nursing Q-Bank Frequently Asked Questions
            </h2>
            <div className="grid gap-4 md:grid-cols-2">
              {QBANK_FAQS.map((faq) => (
                <Card key={faq.question} className="rounded-2xl border-border bg-surface p-5 space-y-2">
                  <h3 className="font-brand text-sm font-bold text-foreground flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-brand-teal shrink-0 mt-0.5" />
                    <span>{faq.question}</span>
                  </h3>
                  <p className="text-xs sm:text-sm leading-relaxed text-foreground-secondary pl-6">
                    {faq.answer}
                  </p>
                </Card>
              ))}
            </div>
          </section>

          <LearnerDashboardCta
            guestLabel="Explore Your Learning Dashboard"
            authenticatedLabel="Go to Learning Dashboard"
            heading="Ready to practice the full QuizNurse Q-Bank?"
            description="Unlock structured RN and LPN practice sets, Review, Exam, and Tutor modes, and AI-guided rationales."
          />

          <ClinicalReviewerCard
            reviewedDate="2026-12-01"
            updatedDate="2026-12-01"
            references={[
              { source: "NCSBN", title: "Clinical Judgment Measurement Model", url: "https://www.ncsbn.org" },
              { source: "CDC", title: "Healthcare Safety & Clinical Guidance", url: "https://www.cdc.gov" },
              { source: "American Heart Association", title: "Clinical Practice Guidelines", url: "https://www.heart.org" },
            ]}
          />
        </div>
      </div>
    </PublicShell>
  );
}
