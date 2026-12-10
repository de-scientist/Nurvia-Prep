import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicShell } from "@/components/layout/public-shell";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  ShieldCheck,
} from "lucide-react";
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
  getStudyGuideTopicBySlug,
} from "@/lib/content/study-guides-repository";
import { getPublicQuestionsBySubject } from "@/lib/content/public-questions-repository";

export function generateStaticParams() {
  return STUDY_GUIDE_CATALOGUE.flatMap((subject) =>
    subject.topics.map((topic) => ({
      subject: subject.slug,
      topic: topic.slug,
    }))
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ subject: string; topic: string }>;
}): Promise<Metadata> {
  const { subject: subjectSlug, topic: topicSlug } = await params;
  const topic = getStudyGuideTopicBySlug(subjectSlug, topicSlug);
  if (!topic) {
    return buildPageMetadata({
      title: "Topic Not Found",
      description: "The requested nursing study guide topic was not found.",
      path: `/study-guides/${subjectSlug}/${topicSlug}`,
      noIndex: true,
    });
  }

  return buildPageMetadata({
    title: `${topic.title} — ${topic.subjectTitle} Study Guide`,
    description: `${topic.summary} Review key concepts, clinical priorities, safety alerts, and exam takeaways on QuizNurse.`,
    path: `/study-guides/${subjectSlug}/${topic.slug}`,
    keywords: [
      topic.title,
      topic.subjectTitle,
      ...topic.keyConcepts.slice(0, 4),
      "QuizNurse",
    ],
    openGraphType: "article",
    publishedTime: "2026-01-15",
    modifiedTime: "2026-12-01",
  });
}

export default async function StudyGuideTopicHubPage({
  params,
}: {
  params: Promise<{ subject: string; topic: string }>;
}) {
  const { subject: subjectSlug, topic: topicSlug } = await params;
  const subject = getStudyGuideSubjectBySlug(subjectSlug);
  const topic = getStudyGuideTopicBySlug(subjectSlug, topicSlug);

  if (!subject || !topic) {
    notFound();
  }

  const mappedQuestionSlug =
    subject.slug === "dosage-calc" ? "nursing-calculations" : subject.slug;
  const relatedQuestions = getPublicQuestionsBySubject(mappedQuestionSlug);
  const siblingTopics = subject.topics.filter((t) => t.slug !== topic.slug);

  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Study Guides", path: "/study-guides" },
    { name: subject.title, path: `/study-guides/${subject.slug}` },
    { name: topic.title, path: `/study-guides/${subject.slug}/${topic.slug}` },
  ]);

  return (
    <PublicShell>
      <JsonLdScript data={breadcrumbJsonLd} />
      <ArticleJsonLd
        headline={topic.title}
        description={topic.summary}
        path={`/study-guides/${subject.slug}/${topic.slug}`}
        datePublished="2026-01-15"
        dateModified="2026-12-01"
        about={topic.keyConcepts}
      />

      <div className="bg-background py-8 text-foreground sm:py-12">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 space-y-8">
          {/* Breadcrumbs */}
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs font-semibold text-foreground-muted">
            <Link href="/" className="hover:text-brand-teal hover:underline">
              Home
            </Link>
            <span>/</span>
            <Link href="/study-guides" className="hover:text-brand-teal hover:underline">
              Study Guides
            </Link>
            <span>/</span>
            <Link
              href={`/study-guides/${subject.slug}`}
              className="hover:text-brand-teal hover:underline"
            >
              {subject.title}
            </Link>
            <span>/</span>
            <span className="text-foreground truncate max-w-[240px] sm:max-w-none">
              {topic.title}
            </span>
          </nav>

          {/* Header */}
          <article className="space-y-8">
            <header className="rounded-3xl border border-border bg-surface p-6 sm:p-9 space-y-4 shadow-xs">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="teal">{topic.subjectTitle}</Badge>
                <Badge variant="outline">{topic.nclexYield} Exam Yield</Badge>
                <Badge variant="outline">
                  {topic.pathway === "Both" ? "RN & LPN" : topic.pathway}
                </Badge>
                <span className="inline-flex items-center gap-1 text-xs text-foreground-muted">
                  <Clock className="h-3.5 w-3.5" />
                  {topic.readingMinutes} min read
                </span>
              </div>
              <h1 className="font-brand text-2xl font-extrabold tracking-tight sm:text-4xl text-foreground">
                {topic.title}
              </h1>
              <p className="text-sm sm:text-base leading-relaxed text-foreground-secondary">
                {topic.summary}
              </p>
            </header>

            {/* Key Concepts */}
            <section className="rounded-2xl border border-border bg-surface p-6 space-y-3">
              <h2 className="font-brand text-lg font-bold text-foreground">
                Key Concepts &amp; Clinical Principles
              </h2>
              <ul className="space-y-2 text-sm text-foreground-secondary">
                {topic.keyConcepts.map((kc) => (
                  <li key={kc} className="flex items-start gap-2.5">
                    <CheckCircle2 className="h-4 w-4 text-brand-teal shrink-0 mt-0.5" />
                    <span>{kc}</span>
                  </li>
                ))}
              </ul>
            </section>

            {/* Clinical Priorities */}
            <section className="rounded-2xl border border-border bg-surface p-6 space-y-3">
              <h2 className="font-brand text-lg font-bold text-foreground flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-brand-teal" />
                Priority Nursing Interventions &amp; Safety
              </h2>
              <ol className="space-y-2.5 text-sm text-foreground-secondary list-decimal list-inside">
                {topic.clinicalPriorities.map((cp) => (
                  <li key={cp} className="leading-relaxed">
                    {cp}
                  </li>
                ))}
              </ol>
            </section>

            {/* Clinical Alerts */}
            {topic.nclexAlerts.length > 0 && (
              <section
                aria-label="Clinical Safety Alerts"
                className="rounded-2xl border border-amber-500/40 bg-amber-500/5 p-5 sm:p-6 space-y-2"
              >
                <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                  <AlertTriangle className="h-4 w-4" />
                  Critical Clinical Safety Alerts
                </h2>
                <ul className="space-y-2 text-sm text-foreground leading-relaxed">
                  {topic.nclexAlerts.map((alert) => (
                    <li key={alert}>{alert}</li>
                  ))}
                </ul>
              </section>
            )}

            {/* Comparison Table */}
            {topic.comparisonTable && (
              <section className="rounded-2xl border border-border bg-surface p-6 space-y-4">
                <h2 className="font-brand text-lg font-bold text-foreground">
                  {topic.comparisonTable.title}
                </h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-border bg-surface-muted/60">
                        {topic.comparisonTable.headers.map((header) => (
                          <th
                            key={header}
                            className="px-4 py-2.5 font-bold text-foreground text-xs uppercase tracking-wider"
                          >
                            {header}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/70">
                      {topic.comparisonTable.rows.map((row, idx) => (
                        <tr key={idx} className="hover:bg-surface-muted/30">
                          {row.map((cell, cIdx) => (
                            <td
                              key={cIdx}
                              className={`px-4 py-3 ${cIdx === 0 ? "font-semibold text-foreground" : "text-foreground-secondary"}`}
                            >
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {/* Detailed Study Notes */}
            {topic.notes.length > 0 && (
              <section className="space-y-4">
                <h2 className="font-brand text-lg font-bold text-foreground">
                  Structured Study Notes
                </h2>
                <div className="grid gap-4 sm:grid-cols-2">
                  {topic.notes.map((note) => (
                    <Card key={note.heading} className="rounded-2xl border-border bg-surface p-5 space-y-2.5">
                      <h3 className="font-brand text-base font-bold text-foreground">
                        {note.heading}
                      </h3>
                      <ul className="space-y-1.5 text-sm text-foreground-secondary">
                        {note.points.map((pt) => (
                          <li key={pt} className="leading-relaxed">
                            • {pt}
                          </li>
                        ))}
                      </ul>
                    </Card>
                  ))}
                </div>
              </section>
            )}

            {/* Related Public Questions */}
            {relatedQuestions.length > 0 && (
              <section className="space-y-4">
                <h2 className="font-brand text-lg font-bold text-foreground">
                  Practice Questions on {subject.title}
                </h2>
                <div className="grid gap-4 sm:grid-cols-2">
                  {relatedQuestions.map((q) => (
                    <Card key={q.id} className="rounded-2xl border-border bg-surface p-5 space-y-2">
                      <Badge variant="teal">{q.examFocus}</Badge>
                      <h3 className="font-brand text-base font-bold text-foreground">
                        <Link href={`/questions/${q.slug}`} className="hover:text-brand-teal">
                          {q.h1Question}
                        </Link>
                      </h3>
                      <Link
                        href={`/questions/${q.slug}`}
                        className="inline-flex items-center gap-1 text-xs font-bold text-brand-teal hover:underline"
                      >
                        Practice &amp; View Rationale
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </Card>
                  ))}
                </div>
              </section>
            )}

            {/* Sibling Topics & Pathway Navigation */}
            <section className="rounded-2xl border border-border bg-surface p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-brand text-base font-bold text-foreground">
                  Continue Studying {subject.title}
                </h2>
                <Link
                  href={`/study-guides/${subject.slug}`}
                  className="inline-flex items-center gap-1 text-xs font-bold text-brand-teal hover:underline"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back to {subject.title}
                </Link>
              </div>
              {siblingTopics.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {siblingTopics.map((st) => (
                    <Link
                      key={st.slug}
                      href={`/study-guides/${subject.slug}/${st.slug}`}
                      className="rounded-full border border-border bg-surface-muted px-3.5 py-1.5 text-xs font-semibold text-foreground-secondary hover:border-brand-teal hover:text-brand-teal transition-colors"
                    >
                      {st.title}
                    </Link>
                  ))}
                </div>
              )}
              <div className="flex flex-wrap gap-3 pt-2 border-t border-border/70">
                <Link href="/nursing-qbank" className={buttonVariants({ size: "sm" })}>
                  Explore Nursing Q-Bank
                </Link>
                <Link
                  href="/nursing-exams/rn"
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  RN Nursing Hub
                </Link>
                <Link
                  href="/nursing-exams/lpn"
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  LPN Nursing Hub
                </Link>
              </div>
            </section>

            <ClinicalReviewerCard
              publishedDate="2026-01-15"
              updatedDate="2026-12-01"
              reviewedDate="2026-12-01"
              references={[
                { source: "NCSBN", title: "Clinical Judgment Measurement Model", url: "https://www.ncsbn.org" },
                { source: "American Heart Association", title: "Clinical Practice Guidelines", url: "https://www.heart.org" },
                { source: "CDC", title: "Healthcare Safety & Clinical Guidance", url: "https://www.cdc.gov" },
              ]}
            />
          </article>
        </div>
      </div>
    </PublicShell>
  );
}
