import type { Metadata } from "next";
import {
  buildBreadcrumbJsonLd,
  buildPageMetadata,
  buildWebPageJsonLd,
} from "@/lib/seo/quiznurse-seo";
import { JsonLdScript } from "@/components/seo/JsonLdScript";

const title = "ATI TEAS 7 Nursing Entrance Exam Preparation";
const description =
  "Prepare for the ATI TEAS Version 7 nursing school entrance exam across Reading, Mathematics, Science, and English Language Usage on QuizNurse.";

export const metadata: Metadata = buildPageMetadata({
  title,
  description,
  path: "/teas",
  keywords: [
    "ATI TEAS 7 practice",
    "nursing entrance exam prep",
    "TEAS science practice",
  ],
});

export default function TeasLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const jsonLd = [
    buildWebPageJsonLd({
      name: title,
      description,
      path: "/teas",
    }),
    buildBreadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "TEAS Preparation", path: "/teas" },
    ]),
  ];

  return (
    <>
      <JsonLdScript data={jsonLd} />
      {children}
    </>
  );
}
