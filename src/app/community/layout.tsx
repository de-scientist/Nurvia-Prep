import type { Metadata } from "next";
import {
  buildBreadcrumbJsonLd,
  buildPageMetadata,
  buildWebPageJsonLd,
} from "@/lib/seo/quiznurse-seo";
import { JsonLdScript } from "@/components/seo/JsonLdScript";

const title = "Nursing Student Community & Study Cohorts";
const description =
  "Connect with RN and LPN nursing students, explore study cohorts, discuss ATI and HESI debriefs, and share clinical judgment insights on QuizNurse.";

export const metadata: Metadata = buildPageMetadata({
  title,
  description,
  path: "/community",
  keywords: [
    "nursing student community",
    "RN study cohorts",
    "LPN study group",
    "QuizNurse community",
  ],
});

export default function CommunityLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const jsonLd = [
    buildWebPageJsonLd({
      name: title,
      description,
      path: "/community",
    }),
    buildBreadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Community", path: "/community" },
    ]),
  ];

  return (
    <>
      <JsonLdScript data={jsonLd} />
      {children}
    </>
  );
}
