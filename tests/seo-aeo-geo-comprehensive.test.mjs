import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

import {
  QUIZNURSE_SITE_URL,
  buildCanonicalUrl,
  buildPageMetadata,
  buildArticleJsonLd,
  buildPublicQuestionJsonLd,
  buildEditorialReviewJsonLd,
} from "../src/lib/seo/quiznurse-seo.ts";
import {
  isPubliclyIndexableQuestion,
  getPublicQuestions,
  getPublicQuestionBySlug,
  getRelatedPublicQuestions,
} from "../src/lib/content/public-questions-repository.ts";
import {
  STUDY_GUIDE_CATALOGUE,
  getStudyGuideSubjectBySlug,
  getStudyGuideTopicBySlug,
} from "../src/lib/content/study-guides-repository.ts";

const ROOT = process.cwd();
const readSrc = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

test("1. Canonical URL and metadata helpers enforce https://www.quiznurse.com and noIndex", () => {
  assert.equal(buildCanonicalUrl("/"), QUIZNURSE_SITE_URL);
  assert.equal(buildCanonicalUrl("/questions/test"), "https://www.quiznurse.com/questions/test");
  assert.equal(buildCanonicalUrl("nursing-qbank"), "https://www.quiznurse.com/nursing-qbank");

  const indexableMeta = buildPageMetadata({
    title: "Nursing Q-Bank",
    description: "Practice nursing questions.",
    path: "/nursing-qbank",
  });
  assert.equal(indexableMeta.alternates?.canonical, "https://www.quiznurse.com/nursing-qbank");
  assert.deepEqual(indexableMeta.robots, { index: true, follow: true });
  assert.equal(indexableMeta.openGraph?.url, "https://www.quiznurse.com/nursing-qbank");

  const noIndexMeta = buildPageMetadata({
    title: "Search",
    description: "Search page",
    path: "/search",
    noIndex: true,
  });
  assert.deepEqual(noIndexMeta.robots, { index: false, follow: false });

  const searchLayout = readSrc("src/app/search/layout.tsx");
  const signInLayout = readSrc("src/app/sign-in/layout.tsx");
  assert.match(searchLayout, /noIndex:\s*true/);
  assert.match(signInLayout, /noIndex:\s*true/);
});

test("2. Public question security boundary blocks unpublished, protected, and non-public items", () => {
  assert.equal(
    isPubliclyIndexableQuestion({
      isPublic: true,
      publicationStatus: "Published",
      visibility: "public",
    }),
    true
  );
  assert.equal(
    isPubliclyIndexableQuestion({
      isPublic: false,
      publicationStatus: "Published",
      visibility: "public",
    }),
    false
  );
  assert.equal(
    isPubliclyIndexableQuestion({
      isPublic: true,
      publicationStatus: "Draft",
      visibility: "public",
    }),
    false
  );
  assert.equal(
    isPubliclyIndexableQuestion({
      isPublic: true,
      publicationStatus: "Protected",
      visibility: "public",
    }),
    false
  );
  assert.equal(
    isPubliclyIndexableQuestion({
      isPublic: true,
      publicationStatus: "Published",
      visibility: "protected",
    }),
    false
  );
  assert.equal(isPubliclyIndexableQuestion(null), false);

  const questions = getPublicQuestions();
  assert.ok(questions.length >= 6, "Expected at least 6 approved public sample questions");
  for (const q of questions) {
    assert.equal(isPubliclyIndexableQuestion(q), true);
    assert.ok(q.slug && q.h1Question && q.stem && q.directAnswer && q.rationale);
    assert.ok(q.options.some((o) => o.isCorrect));
    assert.equal(getPublicQuestionBySlug(q.slug)?.id, q.id);
  }
  assert.equal(getPublicQuestionBySlug("non-existent-protected-question"), null);

  const related = getRelatedPublicQuestions(questions[0].slug, 3);
  assert.ok(related.length > 0 && related.every((r) => r.slug !== questions[0].slug));
});

test("3. Public question, subject hub, and topic hub routes are server-rendered with metadata", () => {
  const qDetail = readSrc("src/app/questions/[slug]/page.tsx");
  const qIndex = readSrc("src/app/questions/page.tsx");
  const subjHub = readSrc("src/app/study-guides/[subject]/page.tsx");
  const topicHub = readSrc("src/app/study-guides/[subject]/[topic]/page.tsx");

  for (const [name, src] of [
    ["questions/[slug]", qDetail],
    ["questions/page", qIndex],
    ["study-guides/[subject]", subjHub],
    ["study-guides/[subject]/[topic]", topicHub],
  ]) {
    assert.doesNotMatch(src, /^["']use client["']/, `${name} must be a Server Component`);
  }

  assert.match(qDetail, /generateMetadata/);
  assert.match(qDetail, /generateStaticParams/);
  assert.match(qDetail, /notFound\(\)/);
  assert.match(qDetail, /QuestionJsonLd/);
  assert.match(qDetail, /ClinicalReviewerCard/);

  assert.match(subjHub, /generateMetadata/);
  assert.match(subjHub, /generateStaticParams/);
  assert.match(topicHub, /generateMetadata/);
  assert.match(topicHub, /generateStaticParams/);

  assert.ok(STUDY_GUIDE_CATALOGUE.length >= 9);
  const pharm = getStudyGuideSubjectBySlug("pharmacology");
  assert.ok(pharm && pharm.topics.length > 0);
  const digoxin = getStudyGuideTopicBySlug("pharmacology", "cardiac-glycosides-digoxin");
  assert.ok(digoxin && digoxin.title.includes("Digoxin"));
});

test("4. Structured data builders produce valid JSON-LD without fabricated credentials", () => {
  const article = buildArticleJsonLd({
    headline: "Cardiac Glycosides: Digoxin",
    description: "Digoxin nursing pharmacology guide.",
    path: "/study-guides/pharmacology/cardiac-glycosides-digoxin",
    datePublished: "2026-01-15",
    dateModified: "2026-12-01",
    about: ["Digoxin", "Pharmacology"],
  });
  assert.equal(article["@context"], "https://schema.org");
  assert.equal(article.url, "https://www.quiznurse.com/study-guides/pharmacology/cardiac-glycosides-digoxin");
  assert.doesNotThrow(() => JSON.stringify(article));

  const qJsonLd = buildPublicQuestionJsonLd({
    name: "Which ECG change is commonly associated with hyperkalemia?",
    stem: "A nurse reviews telemetry...",
    path: "/questions/hyperkalemia-ecg-changes-peaked-t-waves-nursing-question",
    options: [
      { label: "A", text: "Flattened T waves" },
      { label: "B", text: "Tall, narrow, peaked T waves" },
    ],
    correctOptionText: "B. Tall, narrow, peaked T waves",
    rationale: "Elevated potassium accelerates repolarization.",
    subject: "Medical-Surgical",
  });
  assert.equal(qJsonLd["@type"], "LearningResource");
  assert.equal(qJsonLd.mainEntity["@type"], "Question");
  assert.ok(qJsonLd.mainEntity.acceptedAnswer);

  const qNoAnswer = buildPublicQuestionJsonLd({
    name: "Protected",
    stem: "Stem",
    path: "/questions/protected",
    options: [{ label: "A", text: "Opt" }],
    correctOptionText: "A. Opt",
    subject: "Fundamentals",
    includeAnswer: false,
  });
  assert.equal(qNoAnswer.mainEntity.acceptedAnswer, undefined);

  const editorial = buildEditorialReviewJsonLd({
    path: "/editorial-policy",
    headline: "Editorial Policy",
    description: "Methodology",
    datePublished: "2026-01-15",
    dateModified: "2026-12-01",
  });
  assert.equal(editorial["@type"], "WebPage");
});

test("5. Sitemap, robots, llms.txt, Nursing Q-Bank, Editorial Policy & Search Suggestions exist and match policy", () => {
  const sitemapSrc = readSrc("src/app/sitemap.ts");
  assert.match(sitemapSrc, /getPublicQuestions/);
  assert.match(sitemapSrc, /STUDY_GUIDE_CATALOGUE/);
  assert.match(sitemapSrc, /\/nursing-qbank/);
  assert.match(sitemapSrc, /\/editorial-policy/);
  assert.match(sitemapSrc, /MAX_SITEMAP_URLS\s*=\s*45_000/);
  assert.doesNotMatch(sitemapSrc, /"\/sign-in"/);

  const robotsSrc = readSrc("src/app/robots.ts");
  assert.match(robotsSrc, /OAI-SearchBot/);
  assert.match(robotsSrc, /PerplexityBot/);
  assert.match(robotsSrc, /ClaudeBot/);
  assert.match(robotsSrc, /GPTBot/);
  assert.match(robotsSrc, /Google-Extended/);

  const llmsTxt = readSrc("public/llms.txt");
  assert.match(llmsTxt, /https:\/\/www\.quiznurse\.com\/nursing-qbank/);
  assert.match(llmsTxt, /https:\/\/www\.quiznurse\.com\/questions/);
  assert.match(llmsTxt, /https:\/\/www\.quiznurse\.com\/editorial-policy/);

  const reviewerCard = readSrc("src/components/seo/ClinicalReviewerCard.tsx");
  assert.match(reviewerCard, /QuizNurse Nursing Editorial Team/);
  assert.doesNotMatch(reviewerCard, /RN,\s*BSN|MSN|License\s*#/i);

  const suggestionsRoute = readSrc("src/app/api/search/suggestions/route.ts");
  assert.match(suggestionsRoute, /MIN_QUERY_LENGTH/);
  assert.match(suggestionsRoute, /normalizeSearchText/);
  assert.match(suggestionsRoute, /searchGlobalContent/);

  const autocomplete = readSrc("src/components/search/GlobalSearchAutocomplete.tsx");
  assert.match(autocomplete, /AbortController/);
  assert.match(autocomplete, /ArrowDown/);
  assert.match(autocomplete, /ArrowUp/);
  assert.match(autocomplete, /Escape/);
  assert.match(autocomplete, /role="combobox"/);
});
