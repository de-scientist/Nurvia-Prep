import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicShell } from "@/components/layout/public-shell";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Lightbulb,
  Stethoscope,
} from "lucide-react";
import {
  buildBreadcrumbJsonLd,
  buildPageMetadata,
} from "@/lib/seo/quiznurse-seo";
import { JsonLdScript } from "@/components/seo/JsonLdScript";
import { QuestionJsonLd } from "@/components/seo/QuestionJsonLd";
import { ClinicalReviewerCard } from "@/components/seo/ClinicalReviewerCard";
import { PublicQuestionInteractive } from "@/components/questions/PublicQuestionInteractive";
import {
  getPublicQuestionBySlug,
  getPublicQuestions,
  getRelatedPublicQuestions,
} from "@/lib/content/public-questions-repository";
import { STUDY_GUIDE_CATALOGUE } from "@/lib/content/study-guides-repository";

export function generateStaticParams() {
  return getPublicQuestions().map((q) => ({ slug: q.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const question = getPublicQuestionBySlug(slug);
  if (!question) {
    return buildPageMetadata({
      title: "Question Not Found",
      description: "The requested public nursing practice question could not be found.",
      path: `/questions/${slug}`,
      noIndex: true,
    });
  }

  return buildPageMetadata({
    title: question.seoTitle,
    description: question.metaDescription,
    path: `/questions/${question.slug}`,
    keywords: [
      question.subject,
      question.examFocus,
      ...question.relatedConcepts,
      "QuizNurse",
    ],
    openGraphType: "article",
    publishedTime: question.publishedDate,
    modifiedTime: question.updatedDate,
  });
}

export default async function PublicQuestionDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const question = getPublicQuestionBySlug(slug);

  if (!question) {
    notFound();
  }

  const relatedQuestions = getRelatedPublicQuestions(question.slug, 3);
  const matchingSubject = STUDY_GUIDE_CATALOGUE.find(
    (s) => s.slug === question.subjectSlug
  );
  const correctOption = question.options.find((o) => o.isCorrect);

  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Practice Questions", path: "/questions" },
    { name: question.subject, path: matchingSubject ? `/study-guides/${matchingSubject.slug}` : "/study-guides" },
    { name: question.h1Question, path: `/questions/${question.slug}` },
  ]);

  return (
    <PublicShell>
      <JsonLdScript data={breadcrumbJsonLd} />
      <QuestionJsonLd
        name={question.h1Question}
        stem={question.stem}
        path={`/questions/${question.slug}`}
        options={question.options.map((o) => ({ label: o.label, text: o.text }))}
        correctOptionText={correctOption ? `${correctOption.label}. ${correctOption.text}` : undefined}
        rationale={question.rationale}
        subject={question.subject}
        datePublished={question.publishedDate}
        dateModified={question.updatedDate}
        includeAnswer={true}
      />

      <div className="bg-background py-8 text-foreground sm:py-12">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 space-y-8">
          {/* Breadcrumbs */}
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs font-semibold text-foreground-muted">
            <Link href="/" className="hover:text-brand-teal hover:underline">
              Home
            </Link>
            <span>/</span>
            <Link href="/questions" className="hover:text-brand-teal hover:underline">
              Practice Questions
            </Link>
            <span>/</span>
            {matchingSubject ? (
              <>
                <Link
                  href={`/study-guides/${matchingSubject.slug}`}
                  className="hover:text-brand-teal hover:underline"
                >
                  {matchingSubject.title}
                </Link>
                <span>/</span>
              </>
            ) : (
              <>
                <span>{question.subject}</span>
                <span>/</span>
              </>
            )}
            <span className="text-foreground truncate max-w-[260px] sm:max-w-none">
              {question.subject} Question
            </span>
          </nav>

          {/* Main Question Article */}
          <article className="space-y-6">
            <header className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="teal">{question.subject}</Badge>
                <Badge variant="outline">
                  {question.pathway === "Both" ? "RN & LPN Pathway" : `${question.pathway} Pathway`}
                </Badge>
                <span className="text-xs text-foreground-muted">{question.examFocus}</span>
              </div>
              <h1 className="font-brand text-2xl font-extrabold tracking-tight sm:text-3xl text-foreground">
                {question.h1Question}
              </h1>
              <p className="text-sm sm:text-base leading-relaxed text-foreground-secondary">
                {question.introSummary}
              </p>
            </header>

            {/* AEO Direct Answer Summary */}
            <section
              aria-label="Direct Clinical Answer"
              className="rounded-2xl border border-brand-teal/30 bg-brand-teal/5 p-5 space-y-1.5"
            >
              <p className="text-xs font-bold uppercase tracking-wider text-brand-teal">
                Direct Answer
              </p>
              <p className="text-sm sm:text-base font-medium leading-relaxed text-foreground">
                {question.directAnswer}
              </p>
            </section>

            {/* Practice Question Card */}
            <Card className="rounded-2xl border-border bg-surface p-6 sm:p-7 space-y-6 shadow-xs">
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-foreground-muted">
                  <Stethoscope className="h-4 w-4 text-brand-teal" />
                  Practice Question Stem
                </div>
                <p className="text-base font-medium leading-relaxed text-foreground">
                  {question.stem}
                </p>
              </div>

              <PublicQuestionInteractive
                options={question.options}
                rationale={question.rationale}
              />

              {/* Crawlable Server-Rendered Answer & Rationale Disclosure */}
              <details
                open
                className="rounded-xl border border-border bg-surface-muted/50 p-4 sm:p-5 space-y-3"
              >
                <summary className="cursor-pointer text-sm font-bold text-foreground flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  <span>
                    Answer &amp; Clinical Explanation
                    {correctOption ? ` (Correct: ${correctOption.label})` : ""}
                  </span>
                </summary>
                <div className="pt-2 space-y-3 text-sm leading-relaxed text-foreground-secondary border-t border-border/60 mt-3">
                  {correctOption && (
                    <p className="font-semibold text-foreground">
                      Correct Option {correctOption.label}: {correctOption.text}
                    </p>
                  )}
                  <p>{question.rationale}</p>
                </div>
              </details>

              {/* Key Clinical Takeaway */}
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 flex items-start gap-3">
                <Lightbulb className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                    Key Clinical Takeaway
                  </p>
                  <p className="text-sm text-foreground mt-1 leading-relaxed">
                    {question.clinicalTakeaway}
                  </p>
                </div>
              </div>
            </Card>

            {/* Related Concepts & Subject/Topic Links */}
            <section className="rounded-2xl border border-border bg-surface p-5 sm:p-6 space-y-4">
              <h2 className="font-brand text-base font-bold text-foreground">
                Related Nursing Concepts &amp; Study Links
              </h2>
              <div className="flex flex-wrap gap-2">
                {question.relatedConcepts.map((concept) => (
                  <Link
                    key={concept}
                    href={`/search?q=${encodeURIComponent(concept)}`}
                    className="rounded-full border border-border bg-surface-muted px-3 py-1 text-xs font-medium text-foreground-secondary hover:border-brand-teal hover:text-brand-teal transition-colors"
                  >
                    {concept}
                  </Link>
                ))}
              </div>
              <div className="flex flex-wrap gap-3 pt-2 border-t border-border/70">
                {matchingSubject && (
                  <Link
                    href={`/study-guides/${matchingSubject.slug}`}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-teal hover:underline"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    {matchingSubject.title} Study Hub
                  </Link>
                )}
                {matchingSubject && question.topicSlug && (
                  <Link
                    href={`/study-guides/${matchingSubject.slug}/${question.topicSlug}`}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-teal hover:underline"
                  >
                    <ArrowRight className="h-3.5 w-3.5" />
                    Read Full Topic Guide
                  </Link>
                )}
                <Link
                  href="/nursing-exams/rn"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground-secondary hover:text-brand-teal hover:underline"
                >
                  RN Nursing Hub
                </Link>
                <Link
                  href="/nursing-exams/lpn"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground-secondary hover:text-brand-teal hover:underline"
                >
                  LPN Nursing Hub
                </Link>
              </div>
            </section>

            {/* Clinical Reviewer & References */}
            <ClinicalReviewerCard
              publishedDate={question.publishedDate}
              updatedDate={question.updatedDate}
              reviewedDate={question.reviewedDate}
              references={question.references}
            />

            {/* Contextual QuizNurse CTA */}
            <section className="rounded-2xl bg-brand-navy dark:bg-brand-navyDeep p-6 sm:p-8 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-5">
              <div className="space-y-1.5">
                <h2 className="font-brand text-xl font-bold">
                  Practice More {question.subject} Questions on QuizNurse
                </h2>
                <p className="text-sm text-slate-300 max-w-xl">
                  Create an account to access full Review, Exam, and Tutor Mode sessions across
                  RN, LPN, ATI, and HESI nursing exam banks.
                </p>
              </div>
              <div className="flex flex-wrap gap-3 shrink-0">
                <Link
                  href="/sign-up"
                  className={buttonVariants({
                    className: "bg-brand-teal hover:bg-brand-teal/90 text-white font-bold",
                  })}
                >
                  Register Free
                </Link>
                <Link
                  href="/nursing-qbank"
                  className={buttonVariants({
                    variant: "outline",
                    className: "border-white/30 text-white hover:bg-white/10",
                  })}
                >
                  Explore Q-Bank
                </Link>
              </div>
            </section>

            {/* Related Public Questions */}
            {relatedQuestions.length > 0 && (
              <section aria-label="Related Public Questions" className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-brand text-lg font-bold text-foreground">
                    Related Practice Questions
                  </h2>
                  <Link
                    href="/questions"
                    className="inline-flex items-center gap-1 text-xs font-bold text-brand-teal hover:underline"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    All Public Questions
                  </Link>
                </div>
                <div className="grid gap-4 sm:grid-cols-3">
                  {relatedQuestions.map((rq) => (
                    <Card key={rq.id} className="rounded-xl border-border bg-surface p-4 space-y-2">
                      <Badge variant="outline" className="text-[10px]">
                        {rq.subject}
                      </Badge>
                      <h3 className="text-sm font-bold leading-snug text-foreground">
                        <Link href={`/questions/${rq.slug}`} className="hover:text-brand-teal">
                          {rq.h1Question}
                        </Link>
                      </h3>
                      <Link
                        href={`/questions/${rq.slug}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-brand-teal hover:underline pt-1"
                      >
                        View question
                        <ArrowRight className="h-3 w-3" />
                      </Link>
                    </Card>
                  ))}
                </div>
              </section>
            )}
          </article>
        </div>
      </div>
    </PublicShell>
  );
}
