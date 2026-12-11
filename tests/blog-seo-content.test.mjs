import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  getPublishedBlogArticles,
  getBlogArticleBySlug,
  getBlogCategoriesWithCounts,
  isPubliclyIndexableBlogArticle,
} from "../src/lib/content/blog-repository.ts";

const repoRoot = process.cwd();

console.log("=== BLOG SEO / GEO / AEO CONTENT TESTS ===");

const published = getPublishedBlogArticles();
assert.equal(published.length, 10, "Exactly 10 published editorial articles");

const slugs = new Set(published.map((a) => a.slug));
assert.equal(slugs.size, 10, "All article slugs are unique");

for (const article of published) {
  assert.ok(article.title.length > 10, `Title present for ${article.slug}`);
  assert.ok(article.metaDescription.length > 30, `Meta description present for ${article.slug}`);
  assert.ok(article.sections.length >= 2, `Multiple sections present for ${article.slug}`);
  assert.ok(article.sampleQuestion.stem.length > 15, `Sample question present for ${article.slug}`);
  assert.ok(article.sampleQuestion.rationale.length > 20, `Rationale present for ${article.slug}`);
  assert.ok(article.references.length >= 1, `References present for ${article.slug}`);
}

// Draft exclusion
assert.equal(
  getBlogArticleBySlug("pediatric-developmental-milestones-draft"),
  null,
  "Draft article must NOT be returned by getBlogArticleBySlug"
);
assert.equal(
  isPubliclyIndexableBlogArticle({ publicationStatus: "Draft" }),
  false,
  "Draft status is not publicly indexable"
);

const categories = getBlogCategoriesWithCounts();
assert.ok(categories.length >= 8, "Blog categories populated");

const articlePageSrc = fs.readFileSync(path.join(repoRoot, "src/app/blog/[slug]/page.tsx"), "utf8");
assert.ok(articlePageSrc.includes("BlogPosting"), "Article page emits BlogPosting JSON-LD");
assert.ok(!articlePageSrc.includes("QAPage"), "Article page does NOT misuse QAPage schema");
assert.ok(articlePageSrc.includes("notFound()"), "Draft or missing article returns notFound()");

const sitemapSrc = fs.readFileSync(path.join(repoRoot, "src/app/sitemap.ts"), "utf8");
assert.ok(sitemapSrc.includes("getPublishedBlogArticles"), "Sitemap only includes published blog articles");
assert.ok(sitemapSrc.includes('"/blog"'), "Sitemap includes /blog");
assert.ok(sitemapSrc.includes('"/pages/about-us"'), "Sitemap includes /pages/about-us");

console.log("[PASS] All Blog SEO/GEO/AEO content checks passed.");
