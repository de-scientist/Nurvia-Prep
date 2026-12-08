import type { Metadata } from "next";
import {
  buildBreadcrumbJsonLd,
  buildPageMetadata,
  buildWebPageJsonLd,
} from "@/lib/seo/quiznurse-seo";

const title = "LPN Nursing Practice Exams & Study Resources";
const description =
  "Prepare for LPN and LVN nursing examinations with QuizNurse. Study scope-of-practice, Fundamentals, Pharmacology, Maternal-Newborn, and PN clinical judgment questions.";

export const metadata: Metadata = buildPageMetadata({
  title,
  description,
  path: "/nursing-exams/lpn",
  keywords: [
    "LPN nursing practice exams",
    "LVN exam preparation",
    "LPN scope of practice",
    "ATI PN practice",
    "HESI PN practice",
  ],
});

export default function LpnNursingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const jsonLd = [
    buildWebPageJsonLd({
      name: title,
      description,
      path: "/nursing-exams/lpn",
    }),
    buildBreadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Nursing Exams", path: "/nursing-exams" },
      { name: "LPN Nursing", path: "/nursing-exams/lpn" },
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
