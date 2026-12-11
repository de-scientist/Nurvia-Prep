import type { Metadata } from "next";
import { QuizNurseNotFoundExperience } from "@/components/shared/feedback/QuizNurseNotFoundExperience";
import { getPublicQuestions } from "@/lib/content/public-questions-repository";
import { getPublishedBlogArticles } from "@/lib/content/blog-repository";

export const metadata: Metadata = {
  title: "404 — Page Not Found",
  description:
    "The page you're looking for isn't available on QuizNurse. Search nursing exams, RN and LPN pathways, study guides, and public practice resources.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function NotFound() {
  const sampleQuestions = getPublicQuestions()
    .slice(0, 3)
    .map((q) => ({
      slug: q.slug,
      stem: q.stem,
      subject: q.subject,
      pathway: q.pathway,
    }));

  const recentArticles = getPublishedBlogArticles()
    .slice(0, 3)
    .map((article) => ({
      slug: article.slug,
      title: article.title,
      categoryName: article.categoryName,
      readingTimeMinutes: article.readingTimeMinutes,
    }));

  return (
    <QuizNurseNotFoundExperience
      sampleQuestions={sampleQuestions}
      recentArticles={recentArticles}
    />
  );
}
