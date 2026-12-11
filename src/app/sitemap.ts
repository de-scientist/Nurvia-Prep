import type { MetadataRoute } from "next";
import { QUIZNURSE_SITE_URL } from "@/lib/seo/quiznurse-seo";
import { getPublicQuestions } from "@/lib/content/public-questions-repository";
import { STUDY_GUIDE_CATALOGUE } from "@/lib/content/study-guides-repository";
import { loadCarePlansCatalogue } from "@/lib/content/care-plans-service";
import { getPublishedLectureCatalogue } from "@/lib/lectures/nurvia-lectures-data";
import {
  getBlogCategoriesWithCounts,
  getPublishedBlogArticles,
} from "@/lib/content/blog-repository";

export const revalidate = 3600;
const MAX_SITEMAP_URLS = 45_000;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = QUIZNURSE_SITE_URL;
  const fallbackDate = new Date("2026-12-01T00:00:00.000Z");

  const publicRoutes = [
    "",
    "/nursing-qbank",
    "/questions",
    "/exams",
    "/nursing-exams",
    "/nursing-exams/rn",
    "/nursing-exams/lpn",
    "/nursing-exams/rn-exit",
    "/nursing-exams/lpn-exit",
    "/study",
    "/study-guides",
    "/care-plans",
    "/mark-k",
    "/editorial-policy",
    "/blog",
    "/pages/about-us",
    "/pages/contact-us",
    "/community",
    "/faq",
    "/qotd",
    "/nclex",
    "/teas",
    "/privacy",
    "/terms",
    "/sign-up",
  ];

  const entries: MetadataRoute.Sitemap = publicRoutes.map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: fallbackDate,
    changeFrequency:
      route === "" || route === "/exams" || route === "/nursing-qbank"
        ? "daily"
        : "weekly",
    priority:
      route === ""
        ? 1.0
        : route === "/nursing-qbank" ||
            route.startsWith("/nursing-exams/") ||
            route === "/sign-up"
          ? 0.9
          : 0.8,
  }));

  // 1. Approved Public Sample Questions
  try {
    for (const q of getPublicQuestions()) {
      entries.push({
        url: `${baseUrl}/questions/${q.slug}`,
        lastModified: new Date(q.updatedDate || q.publishedDate),
        changeFrequency: "weekly",
        priority: 0.85,
      });
    }
  } catch {
    // Graceful degradation on temporary question repository error
  }

  // 2. Public Study Guide Subject & Topic Hubs
  try {
    for (const subject of STUDY_GUIDE_CATALOGUE) {
      entries.push({
        url: `${baseUrl}/study-guides/${subject.slug}`,
        lastModified: fallbackDate,
        changeFrequency: "weekly",
        priority: 0.8,
      });
      for (const topic of subject.topics) {
        entries.push({
          url: `${baseUrl}/study-guides/${subject.slug}/${topic.slug}`,
          lastModified: fallbackDate,
          changeFrequency: "weekly",
          priority: 0.75,
        });
      }
    }
  } catch {
    // Graceful degradation
  }

  // 3. Published Care Plans
  try {
    const { plans } = await loadCarePlansCatalogue();
    for (const plan of plans) {
      if (plan.publicationStatus === "Published" && plan.slug) {
        entries.push({
          url: `${baseUrl}/care-plans/${plan.slug}`,
          lastModified: fallbackDate,
          changeFrequency: "monthly",
          priority: 0.75,
        });
      }
    }
  } catch {
    // Graceful degradation
  }

  // 4. Published Public Mark K. Lecture Summaries (exclude auth-gated lectures)
  try {
    const lectures = getPublishedLectureCatalogue(false);
    for (const lec of lectures) {
      if (lec.slug && lec.accessLevel === "Public") {
        entries.push({
          url: `${baseUrl}/mark-k/${lec.slug}`,
          lastModified: fallbackDate,
          changeFrequency: "monthly",
          priority: 0.75,
        });
      }
    }
  } catch {
    // Graceful degradation
  }

  // 5. Published Nursing Education Blog Articles & Categories
  try {
    for (const cat of getBlogCategoriesWithCounts()) {
      entries.push({
        url: `${baseUrl}/blog/category/${cat.slug}`,
        lastModified: fallbackDate,
        changeFrequency: "weekly",
        priority: 0.75,
      });
    }
    for (const article of getPublishedBlogArticles()) {
      entries.push({
        url: `${baseUrl}/blog/${article.slug}`,
        lastModified: new Date(article.updatedDate || article.publishedDate),
        changeFrequency: "weekly",
        priority: 0.85,
      });
    }
  } catch {
    // Graceful degradation
  }

  const seen = new Set<string>();
  const deduped: MetadataRoute.Sitemap = [];
  for (const entry of entries) {
    if (
      entry.url.startsWith(baseUrl) &&
      !seen.has(entry.url)
    ) {
      seen.add(entry.url);
      deduped.push(entry);
    }
  }

  return deduped.slice(0, MAX_SITEMAP_URLS);
}
