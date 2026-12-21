import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo/quiznurse-seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Forgot Password",
  description: "Reset your QuizNurse account password.",
  path: "/forgot-password",
  noIndex: true,
});

export default function ForgotPasswordLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
