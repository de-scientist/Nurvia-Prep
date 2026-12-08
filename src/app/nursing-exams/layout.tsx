import type { Metadata } from "next";
import {
  buildBreadcrumbJsonLd,
  buildPageMetadata,
  buildWebPageJsonLd,
} from "@/lib/seo/quiznurse-seo";

const title = "Nursing Examinations Directory";
const description =
  "Explore QuizNurse nursing exam pathways including RN Nursing, LPN Nursing, RN Exit Exams, LPN Exit Exams, ATI TEAS 7, and HESI A2 preparation.";

export const metadata: Metadata = buildPageMetadata({
  title,
  description,
  path: "/nursing-exams",
  keywords: [
    "nursing examinations directory",
    "RN and LPN exams",
    "RN exit exams",
    "LPN exit exams",
  ],
});

export default function NursingExamsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const jsonLd = [
    buildWebPageJsonLd({
      name: title,
      description,
      path: "/nursing-exams",
    }),
    buildBreadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Nursing Exams", path: "/nursing-exams" },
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
