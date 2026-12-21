import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo/quiznurse-seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Access Denied",
  description: "You do not have permission to view this QuizNurse resource.",
  path: "/access-denied",
  noIndex: true,
});

export default function AccessDeniedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
