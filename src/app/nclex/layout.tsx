import type { Metadata } from "next";
import {
  buildBreadcrumbJsonLd,
  buildPageMetadata,
  buildWebPageJsonLd,
} from "@/lib/seo/quiznurse-seo";
import { JsonLdScript } from "@/components/seo/JsonLdScript";

const title = "Nursing Licensure & NGN Clinical Judgment Preparation";
const description =
  "Prepare for nursing licensure and Next Generation (NGN) clinical judgment examinations across RN and LPN pathways with QuizNurse.";

export const metadata: Metadata = buildPageMetadata({
  title,
  description,
  path: "/nclex",
  keywords: [
    "nursing licensure prep",
    "NGN clinical judgment",
    "NCLEX-RN practice",
    "NCLEX-PN practice",
    "NCK nursing licensure preparation",
  ],
});

export default function NclexLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const jsonLd = [
    buildWebPageJsonLd({
      name: title,
      description,
      path: "/nclex",
    }),
    buildBreadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Licensure Preparation", path: "/nclex" },
    ]),
  ];

  return (
    <>
      <JsonLdScript data={jsonLd} />
      {children}
    </>
  );
}
