import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicShell } from "@/components/layout/public-shell";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  buildBreadcrumbJsonLd,
  buildCanonicalUrl,
  buildPageMetadata,
  QUIZNURSE_OG_IMAGE_URL,
  QUIZNURSE_SITE_URL,
} from "@/lib/seo/quiznurse-seo";
import {
  getBlogArticleBySlug,
  getPublishedBlogArticles,
  getRelatedBlogArticles,
} from "@/lib/content/blog-repository";
import { ArrowLeft, CheckCircle2, Clock, BookOpen } from "lucide-react";

export const dynamicParams = true;
export const revalidate = 3600;

export function generateStaticParams() {
  return getPublishedBlogArticles().map((article) => ({ slug: article.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const article = getBlogArticleBySlug(slug);
  if (!article) {
    notFound();
  }
  return buildPageMetadata({
    title: article.title,
    description: article.metaDescription,
    path: `/blog/${article.slug}`,
    openGraphType: "article",
    publishedTime: article.publishedDate,
    modifiedTime: article.updatedDate,
    keywords: [article.categoryName, article.pathway, "QuizNurse", "nursing exam prep"],
  });
}

export default async function BlogArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = getBlogArticleBySlug(slug);
  if (!article) {
    notFound();
  }

  const related = getRelatedBlogArticles(article.slug, 3);
  const canonicalUrl = buildCanonicalUrl(`/blog/${article.slug}`);

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: article.title,
      description: article.metaDescription,
      url: canonicalUrl,
      image: QUIZNURSE_OG_IMAGE_URL,
      datePublished: article.publishedDate,
      dateModified: article.updatedDate,
      author: {
        "@type": "Organization",
        name: "QuizNurse Nursing Editorial Team",
        url: QUIZNURSE_SITE_URL,
      },
      publisher: {
        "@id": `${QUIZNURSE_SITE_URL}/#organization`,
      },
      mainEntityOfPage: {
        "@type": "WebPage",
        "@id": canonicalUrl,
      },
    },
    buildBreadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Blog", path: "/blog" },
      { name: article.categoryName, path: `/blog/category/${article.categorySlug}` },
      { name: article.title, path: `/blog/${article.slug}` },
    ]),
  ];

  return (
    <PublicShell>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <article className="mx-auto max-w-4xl px-4 py-8 sm:px-6 space-y-7">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-foreground-muted">
          <Link href="/" className="hover:text-[#0A6265]">Home</Link>
          <span>/</span>
          <Link href="/blog" className="hover:text-[#0A6265]">Blog</Link>
          <span>/</span>
          <Link href={`/blog/category/${article.categorySlug}`} className="hover:text-[#0A6265]">
            {article.categoryName}
          </Link>
        </nav>

        {/* Header */}
        <header className="space-y-3 border-b border-border pb-5">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Link href={`/blog/category/${article.categorySlug}`}>
              <Badge variant="teal">{article.categoryName}</Badge>
            </Link>
            <Badge variant="outline">
              {article.pathway === "Both" ? "RN & LPN" : article.pathway}
            </Badge>
            <span className="inline-flex items-center gap-1 text-foreground-muted">
              <Clock className="h-3.5 w-3.5" /> {article.readingTimeMinutes} min read
            </span>
          </div>
          <h1 className="font-brand text-2xl sm:text-3xl font-extrabold text-foreground leading-tight">
            {article.title}
          </h1>
          <p className="text-sm text-foreground-secondary leading-relaxed">
            {article.excerpt}
          </p>
          <div className="flex flex-wrap gap-4 text-[11px] text-foreground-muted">
            <span>Published: {article.publishedDate}</span>
            <span>Updated: {article.updatedDate}</span>
          </div>
        </header>

        {/* Table of Contents */}
        {article.sections.length > 1 && (
          <nav
            aria-label="Table of contents"
            className="rounded-lg border border-border bg-[#F1F6F4]/70 dark:bg-surface p-4 space-y-2"
          >
            <p className="text-xs font-bold uppercase tracking-wider text-[#193B42] dark:text-foreground">
              In This Guide
            </p>
            <ul className="space-y-1 text-xs">
              {article.sections.map((sec) => (
                <li key={sec.id}>
                  <a
                    href={`#${sec.id}`}
                    className="text-[#0A6265] dark:text-teal-300 hover:underline font-medium"
                  >
                    {sec.heading}
                  </a>
                </li>
              ))}
              <li>
                <a
                  href="#sample-question"
                  className="text-[#0A6265] dark:text-teal-300 hover:underline font-medium"
                >
                  Practice Sample Question &amp; Rationale
                </a>
              </li>
            </ul>
          </nav>
        )}

        {/* Main Sections */}
        <div className="space-y-6">
          {article.sections.map((sec) => (
            <section key={sec.id} id={sec.id} className="space-y-2.5 scroll-mt-24">
              <h2 className="font-brand text-lg sm:text-xl font-bold text-foreground">
                {sec.heading}
              </h2>
              {sec.paragraphs.map((p, idx) => (
                <p key={idx} className="text-sm text-foreground-secondary leading-relaxed">
                  {p}
                </p>
              ))}
              {sec.bullets && sec.bullets.length > 0 && (
                <ul className="list-disc pl-5 space-y-1.5 text-sm text-foreground-secondary">
                  {sec.bullets.map((b, bIdx) => (
                    <li key={bIdx} className="leading-relaxed">
                      {b}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>

        {/* Key Takeaways */}
        <section className="rounded-lg border border-[#D6E9E3] dark:border-slate-700 bg-[#F1F6F4]/70 dark:bg-surface p-4 sm:p-5 space-y-2">
          <h2 className="font-brand text-base font-bold text-[#193B42] dark:text-foreground">
            Key Study Takeaways
          </h2>
          <ul className="space-y-1.5 text-xs sm:text-sm text-foreground-secondary">
            {article.takeaways.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#0A6265] dark:text-teal-300 shrink-0 mt-0.5" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* Educational Sample Question */}
        <section
          id="sample-question"
          aria-labelledby="sample-question-heading"
          className="rounded-lg border border-[#C58B43]/40 bg-[#F5EDE2]/50 dark:bg-surface p-4 sm:p-5 space-y-3 scroll-mt-24"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2
              id="sample-question-heading"
              className="font-brand text-base font-bold text-[#193B42] dark:text-foreground flex items-center gap-2"
            >
              <BookOpen className="h-4 w-4 text-[#C58B43]" />
              Illustrative Sample Question
            </h2>
            <Link
              href={article.sampleQuestion.subjectHref}
              className="text-xs font-semibold text-[#0A6265] dark:text-teal-300 hover:underline"
            >
              {article.sampleQuestion.subjectLabel}
            </Link>
          </div>

          <p className="text-sm font-semibold text-foreground leading-relaxed">
            {article.sampleQuestion.stem}
          </p>

          <ul className="space-y-1.5">
            {article.sampleQuestion.options.map((opt) => (
              <li
                key={opt.label}
                className={`rounded-md border px-3 py-2 text-xs sm:text-sm ${
                  opt.isCorrect
                    ? "border-emerald-500/50 bg-emerald-50/70 dark:bg-emerald-950/30 text-foreground font-medium"
                    : "border-border bg-background text-foreground-secondary"
                }`}
              >
                <span className="font-bold mr-2">{opt.label}.</span>
                {opt.text}
              </li>
            ))}
          </ul>

          <div className="rounded-md border border-border bg-background p-3 space-y-1.5 text-xs sm:text-sm">
            <p className="font-bold text-[#0A6265] dark:text-teal-300">
              Correct Answer: {article.sampleQuestion.correctAnswer}
            </p>
            <p className="text-foreground-secondary leading-relaxed">
              <strong className="text-foreground">Clinical Rationale: </strong>
              {article.sampleQuestion.rationale}
            </p>
            <p className="text-foreground-secondary">
              <strong className="text-foreground">Takeaway: </strong>
              {article.sampleQuestion.takeaway}
            </p>
          </div>
          <p className="text-[11px] text-foreground-muted">
            Educational guidance only — not a substitute for clinical judgment or patient-specific medical advice.
          </p>
        </section>

        {/* References */}
        {article.references.length > 0 && (
          <section className="space-y-2 border-t border-border pt-4">
            <h2 className="font-brand text-sm font-bold text-foreground">
              References &amp; Further Reading
            </h2>
            <ul className="space-y-1 text-xs text-foreground-secondary">
              {article.references.map((ref, idx) => (
                <li key={idx}>
                  {ref.title} — <span className="font-medium">{ref.source}</span>
                  {ref.url && (
                    <>
                      {" "}
                      (
                      <a
                        href={ref.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#0A6265] dark:text-teal-300 hover:underline"
                      >
                        Source
                      </a>
                      )
                    </>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Internal QuizNurse Links */}
        {article.internalLinks.length > 0 && (
          <section className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
            <span className="text-xs font-semibold text-foreground-secondary mr-1">
              Continue Studying:
            </span>
            {article.internalLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                {link.label}
              </Link>
            ))}
          </section>
        )}

        {/* Related Articles */}
        {related.length > 0 && (
          <section className="space-y-3 border-t border-border pt-5">
            <h2 className="font-brand text-base font-bold text-foreground">
              Related Nursing Articles
            </h2>
            <div className="grid gap-3 sm:grid-cols-3">
              {related.map((rel) => (
                <Link
                  key={rel.id}
                  href={`/blog/${rel.slug}`}
                  className="rounded-lg border border-border bg-surface p-3.5 hover:border-[#0A6265] transition-colors space-y-1"
                >
                  <p className="text-[11px] font-semibold text-[#0A6265] dark:text-teal-300">
                    {rel.categoryName}
                  </p>
                  <h3 className="font-brand text-xs sm:text-sm font-bold text-foreground">
                    {rel.title}
                  </h3>
                </Link>
              ))}
            </div>
          </section>
        )}

        <div className="pt-2">
          <Link
            href="/blog"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0A6265] dark:text-teal-300 hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to all blog articles
          </Link>
        </div>
      </article>
    </PublicShell>
  );
}
