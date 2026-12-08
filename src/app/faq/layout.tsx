import type { Metadata } from "next";
import {
  AEO_FAQS,
  buildBreadcrumbJsonLd,
  buildFaqPageJsonLd,
  buildPageMetadata,
  buildWebPageJsonLd,
} from "@/lib/seo/quiznurse-seo";

const title = "Frequently Asked Questions (FAQ)";
const description =
  "Find answers about QuizNurse RN and LPN practice exams, ATI and HESI preparation, nursing exit exams, NGN clinical judgment formats, and study modes.";

export const metadata: Metadata = buildPageMetadata({
  title,
  description,
  path: "/faq",
  keywords: [
    "QuizNurse FAQ",
    "nursing exam prep questions",
    "ATI and HESI preparation FAQ",
    "nursing exit exams FAQ",
  ],
});

export default function FaqLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const jsonLd = [
    buildWebPageJsonLd({
      name: title,
      description,
      path: "/faq",
    }),
    buildBreadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "FAQ", path: "/faq" },
    ]),
    buildFaqPageJsonLd(AEO_FAQS),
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
