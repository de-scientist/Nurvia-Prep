import type { Metadata } from "next";
import {
  buildBreadcrumbJsonLd,
  buildPageMetadata,
  buildWebPageJsonLd,
} from "@/lib/seo/quiznurse-seo";

const title = "Register for QuizNurse";
const description =
  "Create a QuizNurse account to access RN and LPN practice exams, ATI and HESI study sets, exit predictor preparation, care plans, and personalized review tools.";

export const metadata: Metadata = buildPageMetadata({
  title,
  description,
  path: "/sign-up",
  keywords: [
    "QuizNurse register",
    "create QuizNurse account",
    "nursing exam prep account",
  ],
});

export default function SignUpLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const jsonLd = [
    buildWebPageJsonLd({
      name: title,
      description,
      path: "/sign-up",
    }),
    buildBreadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Register", path: "/sign-up" },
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
