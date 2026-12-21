import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo/quiznurse-seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Account Authentication",
  description: "Sign in, register, or recover your QuizNurse learner account.",
  path: "/auth",
  noIndex: true,
});

export default function AuthRoutesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
