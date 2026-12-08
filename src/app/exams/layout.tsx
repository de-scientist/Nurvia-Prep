import type { Metadata } from "next";
import {
  buildBreadcrumbJsonLd,
  buildPageMetadata,
  buildWebPageJsonLd,
} from "@/lib/seo/quiznurse-seo";

const title = "Nursing Practice Exam Library";
const description =
  "Browse QuizNurse RN, LPN, RN Exit, and LPN Exit practice examinations across ATI, HESI, and core nursing subjects with detailed clinical rationales.";

export const metadata: Metadata = buildPageMetadata({
  title,
  description,
  path: "/exams",
  keywords: [
    "nursing practice exam library",
    "RN exam bank",
    "LPN exam bank",
    "ATI practice exams",
    "HESI practice exams",
  ],
});

export default function ExamsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const jsonLd = [
    buildWebPageJsonLd({
      name: title,
      description,
      path: "/exams",
    }),
    buildBreadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Exam Library", path: "/exams" },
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
