import type { Metadata } from "next";
import Link from "next/link";
import { PublicShell } from "@/components/layout/public-shell";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { ArrowRight, BookOpen, CheckCircle2, Stethoscope } from "lucide-react";
import {
  buildBreadcrumbJsonLd,
  buildPageMetadata,
  buildWebPageJsonLd,
} from "@/lib/seo/quiznurse-seo";
import { JsonLdScript } from "@/components/seo/JsonLdScript";
import { getPublicQuestions } from "@/lib/content/public-questions-repository";
import { ClinicalReviewerCard } from "@/components/seo/ClinicalReviewerCard";

const pageTitle = "Public Nursing Practice Questions & Rationales";
const pageDescription =
  "Explore approved public nursing practice questions on QuizNurse with direct answers, step-by-step clinical rationales, key takeaways, and references across RN and LPN topics.";

export const metadata: Metadata = buildPageMetadata({
  title: pageTitle,
  description: pageDescription,
  path: "/questions",
  keywords: [
    "nursing practice questions",
    "RN practice questions with rationales",
    "LPN practice questions",
    "pharmacology nursing questions",
    "hyperkalemia ECG nursing question",
    "digoxin toxicity nursing question",
  ],
});

export default function PublicQuestionsIndexPage() {
  const questions = getPublicQuestions();
  const jsonLd = [
    buildWebPageJsonLd({
      name: pageTitle,
      description: pageDescription,
      path: "/questions",
    }),
    buildBreadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Practice Questions", path: "/questions" },
    ]),
  ];

  return (
    <PublicShell>
      <JsonLdScript data={jsonLd} />
      <div className="bg-background py-10 text-foreground sm:py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-10">
          {/* Breadcrumb */}
          <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs font-semibold text-foreground-muted">
            <Link href="/" className="hover:text-brand-teal hover:underline">
              Home
            </Link>
            <span>/</span>
            <span className="text-foreground">Practice Questions</span>
          </nav>

          {/* Header */}
          <header className="rounded-3xl border border-border bg-surface p-7 sm:p-10 space-y-4 shadow-xs">
            <Badge variant="teal">Approved Public Sample Questions</Badge>
            <h1 className="font-brand text-3xl font-extrabold tracking-tight sm:text-4xl text-foreground">
              Nursing Practice Questions &amp; Clinical Rationales
            </h1>
            <p className="max-w-3xl text-sm sm:text-base leading-relaxed text-foreground-secondary">
              Review high-yield RN and LPN practice questions with direct answers, evidence-based
              rationales, and clinical judgment takeaways. Each public question links to its
              corresponding study guide and QuizNurse learning pathway.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link href="/nursing-qbank" className={buttonVariants({ size: "sm" })}>
                Explore Nursing Q-Bank
                <ArrowRight className="ml-1.5 h-4 w-4" />
              </Link>
              <Link
                href="/study-guides"
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                <BookOpen className="mr-1.5 h-4 w-4" />
                Browse Study Guides
              </Link>
            </div>
          </header>

          {/* Question Grid */}
          <section aria-label="Public Nursing Questions" className="grid gap-5 md:grid-cols-2">
            {questions.map((q) => (
              <Card
                key={q.id}
                className="flex flex-col justify-between rounded-2xl border-border bg-surface p-6 transition-all hover:border-brand-teal/50 hover:shadow-sm"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="teal">{q.subject}</Badge>
                    <Badge variant="outline">
                      {q.pathway === "Both" ? "RN & LPN" : q.pathway}
                    </Badge>
                    <span className="text-[11px] text-foreground-muted">{q.examFocus}</span>
                  </div>
                  <h2 className="font-brand text-lg font-bold leading-snug text-foreground">
                    <Link href={`/questions/${q.slug}`} className="hover:text-brand-teal transition-colors">
                      {q.h1Question}
                    </Link>
                  </h2>
                  <p className="text-sm text-foreground-secondary line-clamp-3 leading-relaxed">
                    {q.stem}
                  </p>
                  <div className="rounded-xl bg-surface-muted/70 p-3 text-xs text-foreground-secondary">
                    <span className="inline-flex items-center gap-1 font-semibold text-foreground mr-1">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      Key Takeaway:
                    </span>
                    {q.clinicalTakeaway}
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-border/70 pt-4">
                  <span className="inline-flex items-center gap-1.5 text-xs text-foreground-muted">
                    <Stethoscope className="h-3.5 w-3.5 text-brand-teal" />
                    Reviewed {q.reviewedDate}
                  </span>
                  <Link
                    href={`/questions/${q.slug}`}
                    className="inline-flex items-center gap-1 text-xs font-bold text-brand-teal hover:underline"
                  >
                    Practice &amp; Read Rationale
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </Card>
            ))}
          </section>

          <ClinicalReviewerCard
            reviewedDate="2026-12-01"
            updatedDate="2026-12-01"
            references={[
              { source: "NCSBN", title: "Clinical Judgment Measurement Model", url: "https://www.ncsbn.org" },
              { source: "AHA", title: "Cardiovascular & ACLS Clinical Guidelines", url: "https://www.heart.org" },
              { source: "CDC", title: "Infection Control & Prevention Guidelines", url: "https://www.cdc.gov" },
            ]}
          />
        </div>
      </div>
    </PublicShell>
  );
}
