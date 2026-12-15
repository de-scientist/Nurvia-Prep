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

const pageTitle = "LPN Exit Exams | ATI & HESI PN Exit Preparation";
const pageDescription =
  "Prepare for LPN and PN exit examinations with QuizNurse. Practice ATI PN Comprehensive Predictor and HESI PN Exit style assessments with clear clinical rationales.";

export const metadata: Metadata = buildPageMetadata({
  title: pageTitle,
  description: pageDescription,
  path: "/nursing-exams/lpn-exit",
  keywords: [
    "LPN exit exams",
    "PN exit exam prep",
    "ATI PN Comprehensive Predictor practice",
    "HESI PN Exit practice",
    "QuizNurse LPN Exit",
  ],
});

const LPN_EXIT_FAQS = [
  {
    question: "What is an LPN / PN exit examination?",
    answer:
      "An LPN or Practical Nurse (PN) exit examination is a comprehensive end-of-program benchmark assessing readiness across Fundamentals, Medical-Surgical, Pharmacology, Maternal-Newborn, Pediatrics, and Practical Nursing scope of practice.",
  },
  {
    question: "How does QuizNurse structure LPN exit exam preparation?",
    answer:
      "QuizNurse provides dedicated LPN Exit practice sets filtered to the PN_Exit pathway, including ATI and HESI exam-body views, immediate Review Mode rationales, timed Exam Mode simulations, and Tutor Mode guidance.",
  },
  {
    question: "Is QuizNurse affiliated with ATI, HESI, or NCSBN?",
    answer:
      "No. QuizNurse is an independent educational preparation platform and is not affiliated with or endorsed by ATI, HESI, or NCSBN. Rationales are intended solely for academic study.",
  },
] as const;

const LPN_EXIT_FOCUS_AREAS = [
  {
    title: "LPN Scope of Practice & Delegation",
    detail:
      "Distinguish data collection from initial RN assessment, stable-client care assignments, and reporting triggers.",
  },
  {
    title: "Practical Nursing Fundamentals & Safety",
    detail:
      "Infection control, mobility, wound care, vital signs interpretation, and safe bedside nursing procedures.",
  },
  {
    title: "Pharmacology & Dosage Calculations",
    detail:
      "Oral, IM, and subcutaneous medication safety, side-effect monitoring, and accurate dosage math.",
  },
  {
    title: "Maternal-Newborn & Pediatric Care",
    detail:
      "Prenatal data collection, postpartum observation, newborn safety, and age-appropriate pediatric care.",
  },
] as const;

export default function LpnExitExamsPage() {
  const jsonLd = [
    buildWebPageJsonLd({
      name: pageTitle,
      description: pageDescription,
      path: "/nursing-exams/lpn-exit",
    }),
    buildBreadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Nursing Exams", path: "/nursing-exams" },
      { name: "LPN Exit Exams", path: "/nursing-exams/lpn-exit" },
    ]),
    buildFaqPageJsonLd(LPN_EXIT_FAQS),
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
            <span className="text-foreground-secondary">LPN Exit Exams</span>
          </nav>

          <section className="rounded-3xl bg-gradient-to-r from-slate-900 via-brand-navy to-teal-950 p-8 text-white shadow-xl sm:p-10">
            <Badge className="mb-3 border-teal-400/30 bg-teal-500/20 font-semibold text-teal-200">
              LPN Exit Readiness
            </Badge>
            <h1 className="font-brand text-3xl font-extrabold tracking-tight sm:text-4xl">
              LPN Exit Exams Preparation &amp; Practice
            </h1>
            <p className="mt-3 max-w-2xl text-base leading-relaxed text-slate-200">
              Build confidence for Practical Nursing exit assessments with
              ATI-aligned and HESI-aligned LPN exit practice sets, scope-of-practice
              scenarios, and clear rationales.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/exams?track=PN_Exit">
                <Button className="gap-2 rounded-xl bg-teal-500 px-5 py-2.5 font-bold text-slate-950 hover:bg-teal-400">
                  Browse LPN Exit Exams
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </Link>
              <Link href="/exams?track=PN_Exit&category=ATI">
                <Button
                  variant="outline"
                  className="rounded-xl border-teal-300/60 px-5 py-2.5 font-semibold text-teal-100 hover:bg-teal-800/40"
                >
                  ATI LPN Exit Sets
                </Button>
              </Link>
              <Link href="/exams?track=PN_Exit&category=HESI">
                <Button
                  variant="outline"
                  className="rounded-xl border-teal-300/60 px-5 py-2.5 font-semibold text-teal-100 hover:bg-teal-800/40"
                >
                  HESI LPN Exit Sets
                </Button>
              </Link>
            </div>
          </section>

          <section className="space-y-4">
            <h2 className="font-brand text-2xl font-bold text-foreground">
              Core Domains Covered in LPN Exit Assessments
            </h2>
            <p className="text-sm text-foreground-secondary">
              LPN exit examinations evaluate practical nursing judgment across
              stable and predictable clinical scenarios.
            </p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {LPN_EXIT_FOCUS_AREAS.map((area) => (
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
                LPN Nursing Pathway
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-foreground-secondary">
                Practice individual LPN subjects and scope-of-practice concepts.
              </p>
              <Link
                href="/nursing-exams/lpn"
                className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-brand-teal hover:underline"
              >
                Explore LPN Nursing <ArrowRight className="h-3.5 w-3.5" />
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
                Study structured nursing diagnoses, outcomes, and care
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
              LPN Exit Exam Questions &amp; Answers
            </h2>
            <div className="space-y-3">
              {LPN_EXIT_FAQS.map((faq) => (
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
