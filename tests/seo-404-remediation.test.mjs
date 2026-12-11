import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { getPublicQuestions, isPubliclyIndexableQuestion } from "../src/lib/content/public-questions-repository.ts";
import { getPublishedBlogArticles, getBlogArticleBySlug } from "../src/lib/content/blog-repository.ts";
import { getPublishedLectureCatalogue } from "../src/lib/lectures/nurvia-lectures-data.ts";
import { matchesNormalizedQuery, normalizeSearchText } from "../src/lib/search/search-normalization.ts";

const repoRoot = process.cwd();
const read = (relPath) => fs.readFileSync(path.join(repoRoot, relPath), "utf8");

describe("QuizNurse 404 & Search Console Indexing Remediation", () => {
  it("configures src/app/not-found.tsx with noindex metadata and no misleading schema or homepage canonical", () => {
    const src = read("src/app/not-found.tsx");
    assert.ok(src.includes("index: false"), "404 page must set robots index: false");
    assert.ok(src.includes("follow: true"), "404 page must set robots follow: true");
    assert.ok(!src.includes("alternates"), "404 page must not set a canonical URL to homepage or other resource");
    assert.ok(!src.includes('"@type": "Article"') && !src.includes('"@type": "Question"') && !src.includes("FAQPage"), "404 page must not emit Article, Question, or FAQPage schema");
    assert.ok(src.includes("QuizNurseNotFoundExperience"), "404 page renders QuizNurseNotFoundExperience");
  });

  it("renders QuizNurse branded 404 discovery experience with PublicShell, Clinical Warmth palette, LPN terminology, FAQs, and valid routes", () => {
    const uiSrc = read("src/components/shared/feedback/QuizNurseNotFoundExperience.tsx");
    assert.ok(uiSrc.includes("PublicShell"), "404 experience must wrap in PublicShell for consistent header and footer");
    assert.ok(uiSrc.includes("404 — Page Not Found"), "404 badge text present");
    assert.ok(uiSrc.includes("Looks like this page has taken a different route."), "404 hero headline present");
    assert.ok(uiSrc.includes("A better way to prepare for nursing assessments."), "Informative QuizNurse section present");
    assert.ok(uiSrc.includes("Your next learning milestone is still within reach."), "Final CTA headline present");
    assert.ok(uiSrc.includes("Explore QuizNurse"), "Primary CTA label present");
    assert.ok(uiSrc.includes("Return to Homepage"), "Secondary CTA label present");
    assert.ok(uiSrc.includes('href="/"'), "Homepage link present");
    assert.ok(uiSrc.includes('href="/learner/library"'), "Guest-accessible learner library link present");
    assert.ok(uiSrc.includes("<details") && uiSrc.includes("<summary"), "Accessible semantic FAQ elements present");
    assert.ok(!uiSrc.includes("application/ld+json"), "404 UI must not embed JSON-LD structured data");

    // Clinical Warmth palette tokens
    for (const hex of ["#0A6265", "#193B42", "#F1F6F4", "#F5EDE2", "#D6E9E3", "#C58B43"]) {
      assert.ok(uiSrc.includes(hex), `Clinical Warmth color ${hex} used`);
    }

    // Learning discovery cards
    for (const label of [
      "RN Learning Pathway",
      "LPN Learning Pathway",
      "Nursing Question Bank",
      "Study Guides",
      "Exam Preparation",
      "AI Tutor",
    ]) {
      assert.ok(uiSrc.includes(label), `Discovery card ${label} present`);
    }

    for (const route of [
      "/nursing-exams/rn",
      "/nursing-exams/lpn",
      "/nursing-exams/rn-exit",
      "/nursing-exams/lpn-exit",
      "/nursing-qbank",
      "/exams",
      "/study",
      "/study-guides",
      "/questions",
      "/study-guides/fundamentals",
      "/study-guides/med-surg",
      "/study-guides/pharmacology",
      "/study-guides/maternity",
      "/study-guides/leadership",
      "/blog",
      "/pages/about-us",
      "/pages/contact-us",
      "/search",
    ]) {
      assert.ok(uiSrc.includes(`"${route}"`), `Valid canonical route ${route} linked on 404 page`);
    }
  });

  it("integrates with global search and preserves case-insensitive matching (D444 vs d444)", () => {
    const searchSrc = read("src/components/shared/feedback/NotFoundSearchBox.tsx");
    assert.ok(searchSrc.includes("/api/search/global"), "Uses existing global search endpoint");
    assert.ok(searchSrc.includes('role="combobox"'), "Accessible combobox role present");
    assert.ok(searchSrc.includes('role="listbox"'), "Accessible listbox role present");
    assert.ok(searchSrc.includes("ArrowDown") && searchSrc.includes("ArrowUp") && searchSrc.includes("Escape"), "Keyboard navigation supported");

    assert.equal(normalizeSearchText("D444"), normalizeSearchText("d444"));
    assert.equal(matchesNormalizedQuery(["D444 Adult Health Practice Exam"], "d444"), true);
    assert.equal(matchesNormalizedQuery(["d444 adult health practice exam"], "D444"), true);
  });

  it("enforces public-only question & article discovery and excludes protected/draft content", () => {
    const publicQuestions = getPublicQuestions();
    assert.ok(publicQuestions.length >= 3, "At least 3 approved public questions available");
    for (const q of publicQuestions) {
      assert.equal(isPubliclyIndexableQuestion(q), true, `Question ${q.slug} must be publicly indexable`);
    }
    assert.equal(
      isPubliclyIndexableQuestion({ isPublic: false, publicationStatus: "Protected", visibility: "protected" }),
      false
    );
    assert.equal(getBlogArticleBySlug("pediatric-developmental-milestones-draft"), null);
    assert.ok(getPublishedBlogArticles().length > 0);
  });

  it("enforces server-side notFound() across dynamic public routes (no soft 404s)", () => {
    const dynamicRoutes = [
      "src/app/questions/[slug]/page.tsx",
      "src/app/blog/[slug]/page.tsx",
      "src/app/blog/category/[slug]/page.tsx",
      "src/app/study-guides/[subject]/page.tsx",
      "src/app/study-guides/[subject]/[topic]/page.tsx",
      "src/app/care-plans/[slug]/page.tsx",
      "src/app/mark-k/[slug]/page.tsx",
    ];
    for (const routeFile of dynamicRoutes) {
      const src = read(routeFile);
      assert.ok(src.includes("notFound()"), `${routeFile} must invoke notFound() for missing slugs`);
      assert.ok(src.includes("dynamicParams = true"), `${routeFile} must allow dynamicParams = true so newly published content resolves without rebuild`);
      assert.ok(src.includes("revalidate = 3600"), `${routeFile} must configure ISR revalidation`);
    }
  });

  it("configures robots.ts cleanly with canonical sitemap, crawler policies, and no public/robots.txt conflict", () => {
    assert.equal(fs.existsSync(path.join(repoRoot, "public/robots.txt")), false, "No conflicting static public/robots.txt");
    assert.equal(fs.existsSync(path.join(repoRoot, "public/sitemap.xml")), false, "No conflicting static public/sitemap.xml");

    const robotsSrc = read("src/app/robots.ts");
    assert.ok(robotsSrc.includes("QUIZNURSE_SITE_URL"), "Uses canonical QUIZNURSE_SITE_URL");
    assert.ok(robotsSrc.includes("sitemap.xml"), "Declares canonical sitemap.xml");
    for (const bot of ["Googlebot", "Bingbot", "OAI-SearchBot", "PerplexityBot", "ClaudeBot", "GPTBot", "Google-Extended"]) {
      assert.ok(robotsSrc.includes(`"${bot}"`), `Crawler policy present for ${bot}`);
    }
    for (const protectedPath of ["/api/", "/admin/", "/learner/account/", "/learner/settings/", "/exam-session/", "/system/"]) {
      assert.ok(robotsSrc.includes(`"${protectedPath}"`), `Protected path ${protectedPath} disallowed`);
    }
  });

  it("uses permanentRedirect for /study-guide, enforces single-hop canonical redirects, and marks private/utility routes noindex", () => {
    const studyGuideRedirect = read("src/app/study-guide/page.tsx");
    assert.ok(studyGuideRedirect.includes("permanentRedirect"), "/study-guide uses permanentRedirect (308)");

    const middleware = read("src/middleware.ts");
    assert.ok(middleware.includes('rawHost === "quiznurse.com"'), "Apex to www canonical redirect preserved");
    assert.ok(middleware.includes('forwardedProto === "http"'), "HTTP to HTTPS canonical redirect enforced");
    assert.ok(middleware.includes("status: 308"), "Permanent 308 status preserved for canonical redirect");
    assert.ok(middleware.includes("isProtectedPath"), "Protected learner/exam route authentication gate preserved");

    for (const layoutFile of [
      "src/app/learner/layout.tsx",
      "src/app/admin/layout.tsx",
      "src/app/exam-session/layout.tsx",
    ]) {
      const layoutSrc = read(layoutFile);
      assert.ok(layoutSrc.includes("index: false"), `${layoutFile} sets noindex`);
    }
    assert.ok(read("src/app/sign-in/layout.tsx").includes("noIndex: true"), "Sign-in layout sets noIndex: true");
    assert.ok(read("src/app/search/layout.tsx").includes("noIndex: true"), "Search layout sets noIndex: true");
  });

  it("produces a clean sitemap with canonical public 200 URLs, deduplication, and no redirects, 404s, or auth-gated pages", () => {
    const sitemapSrc = read("src/app/sitemap.ts");

    assert.ok(sitemapSrc.includes("QUIZNURSE_SITE_URL"), "Sitemap uses canonical QUIZNURSE_SITE_URL");
    assert.ok(sitemapSrc.includes('"/pages/about-us"'), "About Us in sitemap");
    assert.ok(sitemapSrc.includes('"/pages/contact-us"'), "Contact Us in sitemap");
    assert.ok(sitemapSrc.includes("new Set<string>()"), "Sitemap deduplicates URLs");
    assert.ok(sitemapSrc.includes("MAX_SITEMAP_URLS = 45_000"), "Sitemap enforces 45,000 operational URL cap");
    assert.ok(!sitemapSrc.includes('"/study-guide"'), "Redirecting /study-guide excluded from sitemap");
    assert.ok(!sitemapSrc.includes('"/not-found"'), "404 route excluded from sitemap");
    assert.ok(!sitemapSrc.includes('"/learner"'), "Private learner routes excluded from sitemap");
    assert.ok(!sitemapSrc.includes('"/exam-session"'), "Protected exam-session excluded from sitemap");
    assert.ok(!sitemapSrc.includes('"/sign-in"'), "Noindex sign-in excluded from sitemap");
    assert.ok(!sitemapSrc.includes('"/search"'), "Noindex search excluded from sitemap");

    // Auth-gated Mark K lectures (4-12) must not be in sitemap
    assert.ok(sitemapSrc.includes("getPublishedLectureCatalogue(false)"), "Sitemap queries public lecture catalogue");
    assert.ok(sitemapSrc.includes('lec.accessLevel === "Public"'), "Sitemap filters Mark K lectures to Public only");

    const publicLectures = getPublishedLectureCatalogue(false).filter((l) => l.accessLevel === "Public");
    const gatedLectures = getPublishedLectureCatalogue(false).filter((l) => l.accessLevel !== "Public");
    assert.equal(publicLectures.length, 3, "Lectures 1-3 are public");
    assert.equal(gatedLectures.length, 9, "Lectures 4-12 are auth-gated and excluded from sitemap");
  });
});
