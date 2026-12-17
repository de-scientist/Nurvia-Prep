import type { Metadata } from "next";
import Link from "next/link";
import { PublicShell } from "@/components/layout/public-shell";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  buildBreadcrumbJsonLd,
  buildPageMetadata,
  buildWebPageJsonLd,
} from "@/lib/seo/quiznurse-seo";
import {
  getBlogCategoriesWithCounts,
  getPublishedBlogArticles,
} from "@/lib/content/blog-repository";
import { BookOpen, Clock, ArrowRight } from "lucide-react";
import { LearnerDashboardCta } from "@/components/shared/LearnerDashboardCta";

const PAGE_TITLE = "QuizNurse Nursing Education Blog";
const PAGE_DESCRIPTION =
  "Evidence-informed nursing exam preparation guides, RN and LPN study strategies, clinical judgment walkthroughs, and sample practice questions.";

export const metadata: Metadata = buildPageMetadata({
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  path: "/blog",
  keywords: [
    "nursing exam prep blog",
    "RN exam preparation",
    "LPN exam preparation",
    "nursing prioritization questions",
    "clinical case-based questions",
  ],
});

export default function BlogLandingPage({
  searchParams,
}: {
  searchParams?: Promise<{ q?: string }>;
}) {
  return <BlogLandingContent searchParamsPromise={searchParams} />;
}

async function BlogLandingContent({
  searchParamsPromise,
}: {
  searchParamsPromise?: Promise<{ q?: string }>;
}) {
  const resolvedParams = searchParamsPromise ? await searchParamsPromise : {};
  const query = (resolvedParams?.q ?? "").trim().toLowerCase();

  const allPublished = getPublishedBlogArticles();
  const filteredArticles = query
    ? allPublished.filter(
        (a) =>
          a.title.toLowerCase().includes(query) ||
          a.excerpt.toLowerCase().includes(query) ||
          a.categoryName.toLowerCase().includes(query)
      )
    : allPublished;

  const featured = filteredArticles.filter((a) => a.featured);
  const recent = filteredArticles;
  const categories = getBlogCategoriesWithCounts();

  const jsonLd = [
    buildWebPageJsonLd({
      name: PAGE_TITLE,
      description: PAGE_DESCRIPTION,
      path: "/blog",
    }),
    buildBreadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Blog", path: "/blog" },
    ]),
  ];

  return (
    <PublicShell>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-8">
        {/* Editorial Intro */}
        <header className="rounded-lg border border-[#D6E9E3] dark:border-slate-800 bg-gradient-to-br from-[#193B42] to-[#0A6265] p-6 sm:p-8 text-white space-y-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#D6E9E3]">
            <BookOpen className="h-3.5 w-3.5" /> QuizNurse Editorial
          </span>
          <h1 className="font-brand text-2xl sm:text-3xl font-extrabold">
            Nursing Education &amp; Exam Preparation Blog
          </h1>
          <p className="max-w-2xl text-xs sm:text-sm text-[#D6E9E3]/90 leading-relaxed">
            Practical nursing study guides, clinical prioritization frameworks, RN and LPN exam
            strategies, and original sample questions with structured rationales.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <Link href="/nursing-exams/rn" className={buttonVariants({ variant: "amber", size: "sm" }) + " bg-[#F5EDE2] text-[#193B42] border border-[#C58B43]/50 hover:bg-[#D6E9E3]"}>
              RN Exam Prep
            </Link>
            <Link href="/nursing-exams/lpn" className={buttonVariants({ variant: "secondary", size: "sm" })}>
              LPN Exam Prep
            </Link>
            <Link href="/questions" className={buttonVariants({ variant: "outline", size: "sm" }) + " bg-white/10 text-white border-white/25 hover:bg-white/20"}>
              Sample Questions
            </Link>
          </div>
        </header>

        {/* Search & Categories */}
        <section aria-label="Blog search and categories" className="space-y-4">
          <form method="GET" action="/blog" className="flex flex-col sm:flex-row gap-2 max-w-lg">
            <label htmlFor="blog-search" className="sr-only">
              Search nursing articles
            </label>
            <input
              id="blog-search"
              name="q"
              defaultValue={resolvedParams?.q ?? ""}
              placeholder="Search nursing topics, e.g., prioritization, potassium, LPN..."
              className="flex-1 rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-foreground-muted focus:outline-none focus:ring-2 focus:ring-[#0A6265]"
            />
            <button
              type="submit"
              className={buttonVariants({ variant: "primary", size: "md" })}
            >
              Search
            </button>
          </form>

          <div className="flex flex-wrap gap-1.5">
            <Link
              href="/blog"
              className="rounded-full border border-[#0A6265] bg-[#0A6265] px-3 py-1 text-xs font-semibold text-white"
            >
              All Articles ({allPublished.length})
            </Link>
            {categories.map((cat) => (
              <Link
                key={cat.slug}
                href={`/blog/category/${cat.slug}`}
                className="rounded-full border border-border bg-[#F1F6F4] dark:bg-surface px-3 py-1 text-xs font-semibold text-[#193B42] dark:text-slate-200 hover:border-[#0A6265] transition-colors"
              >
                {cat.name} ({cat.count})
              </Link>
            ))}
          </div>
        </section>

        {/* Featured Articles */}
        {!query && featured.length > 0 && (
          <section aria-labelledby="featured-articles-heading" className="space-y-3">
            <h2 id="featured-articles-heading" className="font-brand text-lg font-bold text-foreground">
              Featured Study Guides
            </h2>
            <div className="grid gap-4 md:grid-cols-3">
              {featured.map((article) => (
                <Link
                  key={article.id}
                  href={`/blog/${article.slug}`}
                  className="group flex flex-col justify-between rounded-lg border border-[#0A6265]/25 bg-[#F1F6F4]/60 dark:bg-surface p-4 hover:border-[#0A6265] transition-colors space-y-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[#0A6265] dark:text-teal-300">
                      <span>{article.categoryName}</span>
                      <Badge variant="outline" className="text-[10px]">
                        {article.pathway === "Both" ? "RN & LPN" : article.pathway}
                      </Badge>
                    </div>
                    <h3 className="font-brand text-base font-bold text-foreground group-hover:text-[#0A6265] transition-colors">
                      {article.title}
                    </h3>
                    <p className="text-xs text-foreground-secondary line-clamp-3 leading-relaxed">
                      {article.excerpt}
                    </p>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-foreground-muted pt-2 border-t border-border/60">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" /> {article.readingTimeMinutes} min read
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-[#0A6265] dark:text-teal-300">
                      Read article <ArrowRight className="h-3 w-3" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* All / Recent Articles */}
        <section aria-labelledby="recent-articles-heading" className="space-y-3">
          <h2 id="recent-articles-heading" className="font-brand text-lg font-bold text-foreground">
            {query ? `Search Results (${recent.length})` : "All Nursing Education Articles"}
          </h2>
          {recent.length === 0 ? (
            <div className="rounded-lg border border-border bg-surface p-6 text-sm text-foreground-secondary">
              No articles matched &ldquo;{resolvedParams?.q}&rdquo;.{" "}
              <Link href="/blog" className="font-semibold text-[#0A6265] hover:underline">
                View all articles
              </Link>
              .
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {recent.map((article) => (
                <Link
                  key={article.id}
                  href={`/blog/${article.slug}`}
                  className="group flex flex-col justify-between rounded-lg border border-border bg-surface p-4 hover:border-[#0A6265] transition-colors space-y-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[#0A6265] dark:text-teal-300">
                      <span>{article.categoryName}</span>
                      <span className="text-foreground-muted">{article.publishedDate}</span>
                    </div>
                    <h3 className="font-brand text-sm sm:text-base font-bold text-foreground group-hover:text-[#0A6265] transition-colors">
                      {article.title}
                    </h3>
                    <p className="text-xs text-foreground-secondary line-clamp-3 leading-relaxed">
                      {article.excerpt}
                    </p>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-foreground-muted pt-2 border-t border-border/60">
                    <span>{article.pathway === "Both" ? "RN & LPN" : article.pathway}</span>
                    <span>{article.readingTimeMinutes} min read</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        <LearnerDashboardCta
          guestLabel="Start Learning with QuizNurse"
          authenticatedLabel="Continue to Dashboard"
          heading="Turn reading into clinical readiness"
          description="Practice RN and LPN exam-style questions, review rationales, and track your mastery in your QuizNurse learner dashboard."
        />
      </div>
    </PublicShell>
  );
}
