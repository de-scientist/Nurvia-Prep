import type { Metadata } from "next";
import {
  buildBreadcrumbJsonLd,
  buildPageMetadata,
  buildWebPageJsonLd,
} from "@/lib/seo/quiznurse-seo";
import { JsonLdScript } from "@/components/seo/JsonLdScript";

const title = "Mark Klimek Nursing Lectures & High-Yield Notes";
const description =
  "Review Mark Klimek nursing lecture summaries, clinical prioritization frameworks, acid-base balance, lab values, and pharmacology tips on QuizNurse.";

export const metadata: Metadata = buildPageMetadata({
  title,
  description,
  path: "/mark-k",
  keywords: [
    "Mark Klimek nursing lectures",
    "nursing prioritization notes",
    "acid-base balance nursing",
    "QuizNurse Mark K",
  ],
});

export default function MarkKLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const jsonLd = [
    buildWebPageJsonLd({
      name: title,
      description,
      path: "/mark-k",
    }),
    buildBreadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Mark K. Lectures", path: "/mark-k" },
    ]),
  ];

  return (
    <>
      <JsonLdScript data={jsonLd} />
      {children}
    </>
  );
}
