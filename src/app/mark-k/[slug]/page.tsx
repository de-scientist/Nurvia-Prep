import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MarkKLectureReaderClient } from "@/components/mark-k/MarkKLectureReaderClient";
import { getPublishedLectureCatalogue } from "@/lib/lectures/nurvia-lectures-data";
import { buildPageMetadata } from "@/lib/seo/quiznurse-seo";

export const dynamicParams = true;
export const revalidate = 3600;

export function generateStaticParams() {
  return getPublishedLectureCatalogue(false).map((lec) => ({ slug: lec.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const normalized = slug.trim().toLowerCase();
  const lecture = getPublishedLectureCatalogue(false).find(
    (l) => l.slug.toLowerCase() === normalized
  );

  if (!lecture) {
    notFound();
  }

  return buildPageMetadata({
    title: `Lecture ${lecture.number}: ${lecture.title}`,
    description: lecture.summary,
    path: `/mark-k/${lecture.slug}`,
    keywords: [lecture.title, lecture.category, "Mark K lecture notes", "QuizNurse"],
    noIndex: lecture.accessLevel !== "Public",
    openGraphType: "article",
  });
}

export default async function MarkKLectureReaderPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const normalized = slug.trim().toLowerCase();
  const lecture = getPublishedLectureCatalogue(false).find(
    (l) => l.slug.toLowerCase() === normalized
  );

  if (!lecture) {
    notFound();
  }

  return <MarkKLectureReaderClient />;
}
