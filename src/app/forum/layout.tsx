import type { Metadata } from "next";
import {
  buildBreadcrumbJsonLd,
  buildPageMetadata,
  buildWebPageJsonLd,
} from "@/lib/seo/quiznurse-seo";
import { JsonLdScript } from "@/components/seo/JsonLdScript";

const title = "Nursing Q&A Community Forum";
const description =
  "Ask nursing exam questions, review RN and LPN clinical discussions, and collaborate with peers in the QuizNurse Community Forum.";

export const metadata: Metadata = buildPageMetadata({
  title,
  description,
  path: "/forum",
  keywords: [
    "nursing Q&A forum",
    "nursing student forum",
    "RN and LPN discussions",
    "QuizNurse forum",
  ],
});

export default function ForumLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const jsonLd = [
    buildWebPageJsonLd({
      name: title,
      description,
      path: "/forum",
    }),
    buildBreadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Community Forum", path: "/forum" },
    ]),
  ];

  return (
    <>
      <JsonLdScript data={jsonLd} />
      {children}
    </>
  );
}
