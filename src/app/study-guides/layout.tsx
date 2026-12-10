import type { Metadata } from "next";
import {
  buildBreadcrumbJsonLd,
  buildPageMetadata,
  buildWebPageJsonLd,
} from "@/lib/seo/quiznurse-seo";
import { JsonLdScript } from "@/components/seo/JsonLdScript";

const title = "Nursing Study Guides & Clinical Topic Hubs";
const description =
  "Explore high-yield nursing study guides across Pharmacology, Fluid & Electrolytes, Adult Medical-Surgical, Maternal-Newborn, Pediatrics, Mental Health, and Fundamentals.";

export const metadata: Metadata = buildPageMetadata({
  title,
  description,
  path: "/study-guides",
  keywords: [
    "nursing study guides",
    "pharmacology nursing notes",
    "fluid and electrolytes nursing",
    "medical-surgical nursing study guide",
    "QuizNurse study guides",
  ],
});

export default function StudyGuidesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const jsonLd = [
    buildWebPageJsonLd({
      name: title,
      description,
      path: "/study-guides",
    }),
    buildBreadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Study Guides", path: "/study-guides" },
    ]),
  ];

  return (
    <>
      <JsonLdScript data={jsonLd} />
      {children}
    </>
  );
}
