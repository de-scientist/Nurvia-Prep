import type { Metadata } from "next";
import {
  buildBreadcrumbJsonLd,
  buildPageMetadata,
  buildWebPageJsonLd,
} from "@/lib/seo/quiznurse-seo";
import { JsonLdScript } from "@/components/seo/JsonLdScript";

const title = "Nursing Study Tools & Learning Modes";
const description =
  "Explore QuizNurse nursing study tools including Review Mode, Exam Mode, Tutor Mode, Study Guides, Care Plans, and clinical flashcards.";

export const metadata: Metadata = buildPageMetadata({
  title,
  description,
  path: "/study",
  keywords: [
    "nursing study tools",
    "nursing practice modes",
    "RN and LPN study resources",
    "QuizNurse study",
  ],
});

export default function StudyLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const jsonLd = [
    buildWebPageJsonLd({
      name: title,
      description,
      path: "/study",
    }),
    buildBreadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Study", path: "/study" },
    ]),
  ];

  return (
    <>
      <JsonLdScript data={jsonLd} />
      {children}
    </>
  );
}
