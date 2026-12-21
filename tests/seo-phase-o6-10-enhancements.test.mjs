import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import {
  AEO_FAQS,
  QUIZNURSE_SITE_URL,
  buildArticleJsonLd,
  buildCanonicalUrl,
  buildFaqPageJsonLd,
  buildOrganizationJsonLd,
  buildPageMetadata,
  buildPublicQuestionJsonLd,
  buildWebSiteJsonLd,
} from "../src/lib/seo/quiznurse-seo.ts";

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

describe("QuizNurse Phase O6.10 SEO, GEO & AEO Enhancements", () => {
  it("1. Preserves single Organization and WebSite JSON-LD in root layout without (web) layout duplication", () => {
    const rootLayout = read("src/app/layout.tsx");
    const webLayout = read("src/app/(web)/layout.tsx");

    assert.ok(rootLayout.includes("buildOrganizationJsonLd"), "Root layout emits Organization JSON-LD");
    assert.ok(rootLayout.includes("buildWebSiteJsonLd"), "Root layout emits WebSite JSON-LD");
    assert.ok(!webLayout.includes("application/ld+json"), "(web) layout must not emit duplicate JSON-LD");
    assert.ok(!webLayout.includes("siteJsonLd"), "(web) layout must not define duplicate siteJsonLd");
    assert.ok(!webLayout.includes("export const metadata"), "(web) layout must not override root metadata defaults");
  });

  it("2. Excludes redirecting /exams route from sitemap.ts and llms.txt", () => {
    const sitemapSrc = read("src/app/sitemap.ts");
    const llmsTxt = read("public/llms.txt");

    assert.ok(!sitemapSrc.includes('"/exams"'), "Sitemap must not include redirecting /exams route");
    assert.ok(sitemapSrc.includes('"/nursing-exams"'), "Sitemap includes /nursing-exams directory");
    assert.ok(sitemapSrc.includes('"/nursing-qbank"'), "Sitemap includes /nursing-qbank");
    assert.ok(!llmsTxt.includes("https://www.quiznurse.com/exams)"), "llms.txt must not link to redirecting /exams");
    assert.ok(llmsTxt.includes("https://www.quiznurse.com/nursing-exams"), "llms.txt links to /nursing-exams");
    assert.ok(llmsTxt.includes("https://www.quiznurse.com/blog"), "llms.txt links to /blog");
    assert.ok(llmsTxt.includes("https://www.quiznurse.com/qotd"), "llms.txt links to /qotd");
  });

  it("3. Enriches blog/[slug] metadata and BlogPosting JSON-LD with author, image, dates, and publisher @id", () => {
    const blogSlugSrc = read("src/app/blog/[slug]/page.tsx");
    assert.ok(blogSlugSrc.includes("publishedTime: article.publishedDate"), "blog/[slug] sets publishedTime");
    assert.ok(blogSlugSrc.includes("modifiedTime: article.updatedDate"), "blog/[slug] sets modifiedTime");
    assert.ok(blogSlugSrc.includes("image: QUIZNURSE_OG_IMAGE_URL"), "BlogPosting includes image");
    assert.ok(blogSlugSrc.includes("QuizNurse Nursing Editorial Team"), "BlogPosting includes author");
    assert.ok(blogSlugSrc.includes("#organization"), "BlogPosting references canonical Organization @id");
  });

  it("4. Provides canonical metadata on /community, /forum, /privacy, and /terms", () => {
    for (const [file, expectedPath] of [
      ["src/app/community/layout.tsx", '"/community"'],
      ["src/app/forum/layout.tsx", '"/forum"'],
      ["src/app/privacy/page.tsx", '"/privacy"'],
      ["src/app/terms/page.tsx", '"/terms"'],
    ]) {
      const src = read(file);
      assert.ok(src.includes("buildPageMetadata"), `${file} uses buildPageMetadata`);
      assert.ok(src.includes(expectedPath), `${file} sets canonical path ${expectedPath}`);
    }
  });

  it("5. Marks auth, recovery, access-denied, and debug routes with noIndex: true", () => {
    for (const file of [
      "src/app/(web)/auth/layout.tsx",
      "src/app/forgot-password/layout.tsx",
      "src/app/reset-password/layout.tsx",
      "src/app/access-denied/layout.tsx",
      "src/app/system/debug/routes/view/layout.tsx",
    ]) {
      const src = read(file);
      assert.ok(src.includes("noIndex: true"), `${file} sets noIndex: true`);
    }
  });

  it("6. Removes unsupported question count claim from /study", () => {
    const studySrc = read("src/app/study/page.tsx");
    assert.ok(!studySrc.includes("40,000"), "/study must not publish unsupported question counts");
  });

  it("7. Enhances AEO_FAQS with clinical judgment, rationales, SATA, and mode guidance", () => {
    assert.ok(AEO_FAQS.length >= 12, "AEO_FAQS expanded with priority nursing study questions");
    const questionsText = AEO_FAQS.map((f) => f.question.toLowerCase()).join(" ");
    assert.ok(questionsText.includes("clinical judgment"), "Includes clinical judgment FAQ");
    assert.ok(questionsText.includes("rationales"), "Includes clinical rationales FAQ");
    assert.ok(questionsText.includes("select all that apply"), "Includes multiple-response SATA FAQ");
    assert.ok(questionsText.includes("exam mode"), "Includes Exam/Tutor/Review mode FAQ");

    const faqSchema = buildFaqPageJsonLd(AEO_FAQS);
    assert.equal(faqSchema["@type"], "FAQPage");
    assert.equal(faqSchema.mainEntity.length, AEO_FAQS.length);
  });

  it("8. JSON-LD builders produce valid, canonical, non-duplicated structures", () => {
    const org = buildOrganizationJsonLd();
    const site = buildWebSiteJsonLd();
    const article = buildArticleJsonLd({
      headline: "Test Guide",
      description: "Test description",
      path: "/study-guides/pharmacology",
    });
    const q = buildPublicQuestionJsonLd({
      name: "Sample",
      stem: "Stem",
      path: "/questions/sample",
      options: [{ label: "A", text: "Option A" }],
      subject: "Pharmacology",
    });
    const meta = buildPageMetadata({ title: "Test", description: "Desc", path: "/test" });

    assert.equal(org.url, QUIZNURSE_SITE_URL);
    assert.equal(site.url, QUIZNURSE_SITE_URL);
    assert.equal(article.url, buildCanonicalUrl("/study-guides/pharmacology"));
    assert.equal(q.url, buildCanonicalUrl("/questions/sample"));
    assert.equal(meta.alternates?.canonical, "https://www.quiznurse.com/test");
  });
});
