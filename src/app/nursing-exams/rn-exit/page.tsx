import type { Metadata } from "next";
import Link from "next/link";
import { PublicShell } from "@/components/layout/public-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  ShieldCheck,
} from "lucide-react";
import {
  buildBreadcrumbJsonLd,
  buildFaqPageJsonLd,
  buildPageMetadata,
  buildWebPageJsonLd,
} from "@/lib/seo/quiznurse-seo";

const pageTitle = "RN Exit Exams | ATI & HESI RN Exit Preparation";
const pageDescription =
  "Prepare for RN exit examinations with QuizNurse. Practice ATI Comprehensive Predictor and HESI RN Exit style assessments with detailed clinical rationales and NGN formats.";

export const metadata: Metadata = buildPageMetadata({
  title: pageTitle,
  description: pageDescription,
  path: "/nursing-exams/rn-exit",
  keywords: [
    "RN exit exams",
    "RN exit exam prep",
    "ATI Comprehensive Predictor practice",
    "HESI RN Exit practice",
    "QuizNurse RN Exit",
  ],
});

const RN_EXIT_FAQS = [
  {
    question: "What is an RN exit examination?",
    answer:
      "An RN exit examination is a comprehensive end-of-program assessment taken near graduation to evaluate readiness across Adult Medical-Surgical, Pharmacology, Maternal-Newborn, Pediatrics, Mental Health, Fundamentals, and Leadership before licensure testing.",
  },
  {
    question: "How does QuizNurse support ATI and HESI RN exit preparation?",
    answer:
      "QuizNurse organizes RN Exit practice sets by exam body (ATI and HESI) and year, offering Review Mode for immediate rationale study, Exam Mode for timed simulation, and Tutor Mode for guided clinical reasoning.",
  },
  {
    question: "Is QuizNurse affiliated with ATI or HESI?",
    answer:
      "No. QuizNurse is an independent educational preparation platform and is not affiliated with or endorsed by ATI, HESI, or NCSBN. All rationales are intended solely for academic study.",
  },
] as const;

const RN_EXIT_FOCUS_AREAS = [
  {
    title: "Adult Medical-Surgical & Critical Care",
    detail:
      "High-acuity prioritization, hemodynamic monitoring, respiratory failure, and multi-system clinical judgment.",
  },
  {
    title: "Pharmacology & Medication Safety",
    detail:
      "High-alert drug classes, adverse effect recognition, therapeutic drug monitoring, and safe IV administration.",
  },
  {
    title: "Maternal-Newborn & Pediatrics",
    detail:
      "Fetal heart rate interpretation, postpartum emergencies, pediatric milestones, and family-centered safety.",
  },
  {
    title: "Leadership, Delegation & Prioritization",
    detail:
      "RN scope-of-practice decisions, safe assignment to LPNs and UAPs, and triage sequencing under pressure.",
  },
] as const;

export default function RnExitExamsPage() {
  const jsonLd = [
    buildWebPageJsonLd({
      name: pageTitle,
      description: pageDescription,
      path: "/nursing-exams/rn-exit",
    }),
    buildBreadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Nursing Exams", path: "/nursing-exams" },
      { name: "RN Exit Exams", path: "/nursing-exams/rn-exit" },
    ]),
    buildFaqPageJsonLd(RN_EXIT_FAQS),
  ];

  return (
    <PublicShell learnerSidebar>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <div className="bg-background py-10 text-foreground sm:py-14">
        <div className="mx-auto max-w-5xl space-y-10 px-4 sm:px-6 lg:px-8">
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand-teal"
          >
            <Link href="/" className="hover:underline">
              Home
            </Link>
            <span aria-hidden="true">/</span>
            <Link href="/nursing-exams" className="hover:underline">
              Nursing Exams
            </Link>
            <span aria-hidden="true">/</span>
            <span className="text-foreground-secondary">RN Exit Exams</span>
          </nav>

          <section className="rounded-3xl bg-gradient-to-r from-brand-navy via-slate-900 to-teal-950 p-8 text-white shadow-xl sm:p-10">
            <Badge className="mb-3 border-teal-400/30 bg-teal-500/20 font-semibold text-teal-200">
              RN Capstone &amp; Exit Readiness
            </Badge>
            <h1 className="font-brand text-3xl font-extrabold tracking-tight sm:text-4xl">
              RN Exit Exams Preparation &amp; Practice
            </h1>
            <p className="mt-3 max-w-2xl text-base leading-relaxed text-slate-200">
              Prepare for comprehensive RN exit assessments with ATI-aligned and
              HESI-aligned practice sets, unfolding NGN case studies, and
              step-by-step clinical rationales.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/exams?track=RN_Exit">
                <Button className="gap-2 rounded-xl bg-teal-500 px-5 py-2.5 font-bold text-slate-950 hover:bg-teal-400">
                  Browse RN Exit Exams
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </Link>
              <Link href="/exams?track=RN_Exit&category=ATI">
                <Button
                  variant="outline"
                  className="rounded-xl border-teal-300/60 px-5 py-2.5 font-semibold text-teal-100 hover:bg-teal-800/40"
                >
                  ATI RN Exit Sets
                </Button>
              </Link>
              <Link href="/exams?track=RN_Exit&category=HESI">
                <Button
                  variant="outline"
                  className="rounded-xl border-teal-300/60 px-5 py-2.5 font-semibold text-teal-100 hover:bg-teal-800/40"
                >
                  HESI RN Exit Sets
                </Button>
              </Link>
            </div>
          </section>

          <section className="space-y-4">
            <h2 className="font-brand text-2xl font-bold text-foreground">
              Core Domains Covered in RN Exit Assessments
            </h2>
            <p className="text-sm text-foreground-secondary">
              RN exit examinations integrate every major nursing course into one
              cumulative benchmark. Focus your revision across these core clinical
              areas.
            </p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {RN_EXIT_FOCUS_AREAS.map((area) => (
                <Card
                  key={area.title}
                  className="rounded-2xl border-border bg-surface p-5 shadow-xs"
                >
                  <div className="mb-2 flex items-center gap-2 font-brand text-sm font-bold text-foreground">
                    <CheckCircle2
                      className="h-4 w-4 shrink-0 text-brand-teal"
                      aria-hidden="true"
                    />
                    <span>{area.title}</span>
                  </div>
                  <p className="text-xs leading-relaxed text-foreground-secondary">
                    {area.detail}
                  </p>
                </Card>
              ))}
            </div>
          </section>

          <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <Card className="rounded-2xl border-border bg-surface p-5">
              <ClipboardCheck
                className="mb-3 h-6 w-6 text-brand-teal"
                aria-hidden="true"
              />
              <h3 className="font-brand text-base font-bold text-foreground">
                RN Nursing Pathway
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-foreground-secondary">
                Review individual RN subjects before taking cumulative exit
                predictors.
              </p>
              <Link
                href="/nursing-exams/rn"
                className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-brand-teal hover:underline"
              >
                Explore RN Nursing <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Card>
            <Card className="rounded-2xl border-border bg-surface p-5">
              <BookOpen
                className="mb-3 h-6 w-6 text-brand-teal"
                aria-hidden="true"
              />
              <h3 className="font-brand text-base font-bold text-foreground">
                Clinical Care Plans
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-foreground-secondary">
                Reinforce NANDA diagnoses, assessment cues, and priority
                interventions.
              </p>
              <Link
                href="/care-plans"
                className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-brand-teal hover:underline"
              >
                View Care Plans <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Card>
            <Card className="rounded-2xl border-border bg-surface p-5">
              <ShieldCheck
                className="mb-3 h-6 w-6 text-brand-teal"
                aria-hidden="true"
              />
              <h3 className="font-brand text-base font-bold text-foreground">
                Start Your Account
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-foreground-secondary">
                Create a QuizNurse account to launch Exam, Review, and Tutor
                Mode sessions.
              </p>
              <Link
                href="/sign-up"
                className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-brand-teal hover:underline"
              >
                Register <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Card>
          </section>

          <section className="space-y-4">
            <h2 className="font-brand text-2xl font-bold text-foreground">
              RN Exit Exam Questions &amp; Answers
            </h2>
            <div className="space-y-3">
              {RN_EXIT_FAQS.map((faq) => (
                <Card
                  key={faq.question}
                  className="rounded-2xl border-border bg-surface p-5"
                >
                  <h3 className="font-brand text-sm font-bold text-foreground">
                    {faq.question}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-foreground-secondary">
                    {faq.answer}
                  </p>
                </Card>
              ))}
            </div>
          </section>
        </div>
      </div>
    </PublicShell>
  );
}
