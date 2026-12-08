import type { Metadata } from "next";
import {
  buildBreadcrumbJsonLd,
  buildPageMetadata,
  buildWebPageJsonLd,
} from "@/lib/seo/quiznurse-seo";

const title = "Nursing Care Plans Library";
const description =
  "Explore QuizNurse clinical nursing care plans organized by body system, with NANDA-aligned nursing diagnoses, assessment cues, measurable outcomes, and interventions.";

export const metadata: Metadata = buildPageMetadata({
  title,
  description,
  path: "/care-plans",
  keywords: [
    "nursing care plans",
    "NANDA nursing diagnoses",
    "clinical nursing interventions",
    "QuizNurse care plans",
  ],
});

export default function CarePlansLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const jsonLd = [
    buildWebPageJsonLd({
      name: title,
      description,
      path: "/care-plans",
    }),
    buildBreadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Care Plans", path: "/care-plans" },
    ]),
  ];

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      {children}
    </>
  );
}
