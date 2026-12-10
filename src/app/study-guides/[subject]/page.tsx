import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicShell } from "@/components/layout/public-shell";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { ArrowLeft, ArrowRight, BookOpen, Clock, CheckCircle2 } from "lucide-react";
import {
  buildBreadcrumbJsonLd,
  buildPageMetadata,
} from "@/lib/seo/quiznurse-seo";
import { JsonLdScript } from "@/components/seo/JsonLdScript";
import { ArticleJsonLd } from "@/components/seo/ArticleJsonLd";
import { ClinicalReviewerCard } from "@/components/seo/ClinicalReviewerCard";
import {
  STUDY_GUIDE_CATALOGUE,
  getStudyGuideSubjectBySlug,
} from "@/lib/content/study-guides-repository";
import { getPublicQuestionsBySubject } from "@/lib/content/public-questions-repository";

export function generateStaticParams() {
  return STUDY_GUIDE_CATALOGUE.map((s) => ({ subject: s.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ subject: string }>;
}): Promise<Metadata> {
  const { subject: subjectSlug } = await params;
  const subject = getStudyGuideSubjectBySlug(subjectSlug);
  if (!subject) {
    return buildPageMetadata({
      title: "Subject Not Found",
      description: "The requested nursing study guide subject was not found.",
      path: `/study-guides/${subjectSlug}`,
      noIndex: true,
    });
  }

  return buildPageMetadata({
    title: `${subject.title} Nursing Study Guide & Topics`,
    description: `${subject.description} Explore QuizNurse topic summaries, clinical priorities, comparison tables, and sample questions.`,
    path: `/study-guides/${subject.slug}`,
    keywords: [
      subject.title,
      `${subject.title} nursing study guide`,
      ...subject.topics.map((t) => t.title),
      "QuizNurse",
    ],
  });
}

export default async function StudyGuideSubjectHubPage({
  params,
}: {
  params: Promise<{ subject: string }>;
}) {
  const { subject: subjectSlug } = await params;
  const subject = getStudyGuideSubjectBySlug(subjectSlug);
  if (!subject) {
    notFound();
  }

  const mappedQuestionSlug =
    subject.slug === "dosage-calc" ? "nursing-calculations" : subject.slug;
  const subjectQuestions = getPublicQuestionsBySubject(mappedQuestionSlug);
  const otherSubjects = STUDY_GUIDE_CATALOGUE.filter((s) => s.slug !== subject.slug).slice(0, 4);

  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Study Guides", path: "/study-guides" },
    { name: subject.title, path: `/study-guides/${subject.slug}` },
  ]);

  return (
    <PublicShell>
      <JsonLdScript data={breadcrumbJsonLd} />
      <ArticleJsonLd
        headline={`${subject.title} Nursing Study Guide`}
        description={subject.description}
        path={`/study-guides/${subject.slug}`}
        datePublished="2026-01-15"
        dateModified="2026-12-01"
        about={subject.topics.map((t) => t.title)}
      />

      <div className="bg-background py-10 text-foreground sm:py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-10">
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs font-semibold text-foreground-muted">
            <Link href="/" className="hover:text-brand-teal hover:underline">
              Home
            </Link>
            <span>/</span>
            <Link href="/study-guides" className="hover:text-brand-teal hover:underline">
              Study Guides
            </Link>
            <span>/</span>
            <span className="text-foreground">{subject.title}</span>
          </nav>

          <header className="rounded-3xl border border-border bg-surface p-7 sm:p-10 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="teal">Nursing Subject Hub</Badge>
              <Badge variant="outline">{subject.topics.length} Topic Guides</Badge>
            </div>
            <h1 className="font-brand text-3xl font-extrabold tracking-tight sm:text-4xl text-foreground">
              {subject.title}
            </h1>
            <p className="max-w-3xl text-sm sm:text-base leading-relaxed text-foreground-secondary">
              {subject.description}
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link href="/exams" className={buttonVariants({ size: "sm" })}>
                Browse Practice Exams
                <ArrowRight className="ml-1.5 h-4 w-4" />
              </Link>
              <Link
                href="/study-guides"
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                <ArrowLeft className="mr-1.5 h-4 w-4" />
                All Study Subjects
              </Link>
            </div>
          </header>

          {/* Topic Cards */}
          <section aria-label={`${subject.title} Topics`} className="space-y-4">
            <h2 className="font-brand text-xl font-bold text-foreground">
              High-Yield Clinical Topics in {subject.title}
            </h2>
            <div className="grid gap-5 md:grid-cols-2">
              {subject.topics.map((topic) => (
                <Card
                  key={topic.id}
                  className="flex flex-col justify-between rounded-2xl border-border bg-surface p-6 transition-all hover:border-brand-teal/50 hover:shadow-sm"
                >
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="teal">{topic.nclexYield} Yield</Badge>
                      <Badge variant="outline">
                        {topic.pathway === "Both" ? "RN & LPN" : topic.pathway}
                      </Badge>
                      <span className="inline-flex items-center gap-1 text-xs text-foreground-muted">
                        <Clock className="h-3.5 w-3.5" />
                        {topic.readingMinutes} min read
                      </span>
                    </div>
                    <h3 className="font-brand text-lg font-bold text-foreground">
                      <Link
                        href={`/study-guides/${subject.slug}/${topic.slug}`}
                        className="hover:text-brand-teal transition-colors"
                      >
                        {topic.title}
                      </Link>
                    </h3>
                    <p className="text-sm text-foreground-secondary leading-relaxed">
                      {topic.summary}
                    </p>
                    {topic.keyConcepts.length > 0 && (
                      <ul className="space-y-1 pt-1 text-xs text-foreground-secondary">
                        {topic.keyConcepts.slice(0, 3).map((kc) => (
                          <li key={kc} className="flex items-start gap-1.5">
                            <CheckCircle2 className="h-3.5 w-3.5 text-brand-teal shrink-0 mt-0.5" />
                            <span>{kc}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <div className="mt-5 pt-4 border-t border-border/70 flex items-center justify-between">
                    <Link
                      href={`/study-guides/${subject.slug}/${topic.slug}`}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-teal hover:underline"
                    >
                      <BookOpen className="h-3.5 w-3.5" />
                      Open Topic Study Guide
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </Card>
              ))}
            </div>
          </section>

          {/* Matching Public Questions */}
          {subjectQuestions.length > 0 && (
            <section aria-label="Sample Practice Questions" className="space-y-4">
              <h2 className="font-brand text-xl font-bold text-foreground">
                Approved Public Practice Questions
              </h2>
              <div className="grid gap-4 md:grid-cols-2">
                {subjectQuestions.map((q) => (
                  <Card key={q.id} className="rounded-2xl border-border bg-surface p-5 space-y-2">
                    <Badge variant="outline">{q.examFocus}</Badge>
                    <h3 className="font-brand text-base font-bold text-foreground">
                      <Link href={`/questions/${q.slug}`} className="hover:text-brand-teal">
                        {q.h1Question}
                      </Link>
                    </h3>
                    <p className="text-xs text-foreground-secondary line-clamp-2">{q.stem}</p>
                    <Link
                      href={`/questions/${q.slug}`}
                      className="inline-flex items-center gap-1 text-xs font-bold text-brand-teal hover:underline pt-1"
                    >
                      Practice Question
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </Card>
                ))}
              </div>
            </section>
          )}

          {/* Related Subjects & Pathways */}
          <section className="rounded-2xl border border-border bg-surface p-6 space-y-4">
            <h2 className="font-brand text-base font-bold text-foreground">
              Explore Related Subjects &amp; Exam Pathways
            </h2>
            <div className="flex flex-wrap gap-2">
              {otherSubjects.map((os) => (
                <Link
                  key={os.slug}
                  href={`/study-guides/${os.slug}`}
                  className="rounded-full border border-border bg-surface-muted px-3.5 py-1.5 text-xs font-semibold text-foreground-secondary hover:border-brand-teal hover:text-brand-teal transition-colors"
                >
                  {os.title}
                </Link>
              ))}
              <Link
                href="/nursing-exams/rn"
                className="rounded-full border border-brand-teal/30 bg-brand-teal/5 px-3.5 py-1.5 text-xs font-semibold text-brand-teal hover:bg-brand-teal/10"
              >
                RN Nursing Pathway
              </Link>
              <Link
                href="/nursing-exams/lpn"
                className="rounded-full border border-brand-teal/30 bg-brand-teal/5 px-3.5 py-1.5 text-xs font-semibold text-brand-teal hover:bg-brand-teal/10"
              >
                LPN Nursing Pathway
              </Link>
            </div>
          </section>

          <ClinicalReviewerCard
            reviewedDate="2026-12-01"
            updatedDate="2026-12-01"
            references={[
              { source: "NCSBN", title: "Clinical Judgment Measurement Model", url: "https://www.ncsbn.org" },
              { source: "CDC", title: "Clinical & Infection Control Standards", url: "https://www.cdc.gov" },
            ]}
          />
        </div>
      </div>
    </PublicShell>
  );
}
