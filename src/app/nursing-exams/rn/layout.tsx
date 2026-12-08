import type { Metadata } from "next";
import {
  buildBreadcrumbJsonLd,
  buildPageMetadata,
  buildWebPageJsonLd,
} from "@/lib/seo/quiznurse-seo";

const title = "RN Nursing Practice Exams & Study Resources";
const description =
  "Prepare for RN nursing school exams with QuizNurse. Practice Fundamentals, Adult Med-Surg, Pharmacology, Maternal-Newborn, Pediatrics, Leadership, and NGN clinical judgment.";

export const metadata: Metadata = buildPageMetadata({
  title,
  description,
  path: "/nursing-exams/rn",
  keywords: [
    "RN nursing practice exams",
    "RN nursing exam prep",
    "ATI RN practice",
    "HESI RN practice",
    "NGN clinical judgment",
  ],
});

export default function RnNursingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const jsonLd = [
    buildWebPageJsonLd({
      name: title,
      description,
      path: "/nursing-exams/rn",
    }),
    buildBreadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Nursing Exams", path: "/nursing-exams" },
      { name: "RN Nursing", path: "/nursing-exams/rn" },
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
