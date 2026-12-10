import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo/quiznurse-seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Search Nursing Exams, Topics & Practice Questions",
  description:
    "Search QuizNurse nursing exams, clinical study guides, care plans, and approved public sample questions.",
  path: "/search",
  noIndex: true,
});

export default function SearchLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
