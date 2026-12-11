import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicShell } from "@/components/layout/public-shell";
import {
  buildBreadcrumbJsonLd,
  buildPageMetadata,
  buildWebPageJsonLd,
} from "@/lib/seo/quiznurse-seo";
import {
  getBlogCategoriesWithCounts,
  getBlogCategoryBySlug,
  getPublishedBlogArticlesByCategory,
} from "@/lib/content/blog-repository";
import { ArrowLeft, Clock } from "lucide-react";

export function generateStaticParams() {
  return getBlogCategoriesWithCounts().map((cat) => ({ slug: cat.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const category = getBlogCategoryBySlug(slug);
  if (!category) {
    return buildPageMetadata({
      title: "Category Not Found",
      description: "The requested nursing blog category could not be found.",
      path: `/blog/category/${slug}`,
      noIndex: true,
    });
  }
  return buildPageMetadata({
    title: `${category.name} — QuizNurse Blog`,
    description: category.description,
    path: `/blog/category/${category.slug}`,
    keywords: [category.name, "QuizNurse blog", "nursing exam preparation"],
  });
}

export default async function BlogCategoryPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const category = getBlogCategoryBySlug(slug);
  const articles = getPublishedBlogArticlesByCategory(slug);
  if (!category || articles.length === 0) {
    notFound();
  }

  const jsonLd = [
    buildWebPageJsonLd({
      name: `${category.name} — QuizNurse Blog`,
      description: category.description,
      path: `/blog/category/${category.slug}`,
    }),
    buildBreadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Blog", path: "/blog" },
      { name: category.name, path: `/blog/category/${category.slug}` },
    ]),
  ];

  return (
    <PublicShell>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 space-y-6">
        <Link
          href="/blog"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0A6265] dark:text-teal-300 hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Nursing Blog
        </Link>

        <header className="space-y-2 border-b border-border pb-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#0A6265] dark:text-teal-300">
            Blog Category
          </p>
          <h1 className="font-brand text-2xl sm:text-3xl font-extrabold text-foreground">
            {category.name}
          </h1>
          <p className="text-sm text-foreground-secondary max-w-2xl">
            {category.description}
          </p>
        </header>

        <div className="grid gap-4 sm:grid-cols-2">
          {articles.map((article) => (
            <Link
              key={article.id}
              href={`/blog/${article.slug}`}
              className="group flex flex-col justify-between rounded-lg border border-border bg-surface p-4 hover:border-[#0A6265] transition-colors space-y-3"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-foreground-muted">
                  <span>{article.pathway === "Both" ? "RN & LPN" : article.pathway}</span>
                  <span>{article.publishedDate}</span>
                </div>
                <h2 className="font-brand text-base font-bold text-foreground group-hover:text-[#0A6265]">
                  {article.title}
                </h2>
                <p className="text-xs text-foreground-secondary leading-relaxed">
                  {article.excerpt}
                </p>
              </div>
              <div className="flex items-center gap-1 text-[11px] text-foreground-muted pt-2 border-t border-border/60">
                <Clock className="h-3 w-3" /> {article.readingTimeMinutes} min read
              </div>
            </Link>
          ))}
        </div>
      </div>
    </PublicShell>
  );
}
