import type { Metadata } from "next";
import {
  buildBreadcrumbJsonLd,
  buildPageMetadata,
  buildWebPageJsonLd,
} from "@/lib/seo/quiznurse-seo";
import { JsonLdScript } from "@/components/seo/JsonLdScript";

const title = "Nursing Question of the Day (QOTD)";
const description =
  "Practice a daily nursing clinical judgment question with immediate rationale and streak tracking on QuizNurse.";

export const metadata: Metadata = buildPageMetadata({
  title,
  description,
  path: "/qotd",
  keywords: [
    "nursing question of the day",
    "daily nursing practice question",
    "clinical judgment question",
  ],
});

export default function QotdLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const jsonLd = [
    buildWebPageJsonLd({
      name: title,
      description,
      path: "/qotd",
    }),
    buildBreadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Question of the Day", path: "/qotd" },
    ]),
  ];

  return (
    <>
      <JsonLdScript data={jsonLd} />
      {children}
    </>
  );
}
