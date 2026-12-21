import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo/quiznurse-seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Reset Password",
  description: "Complete your QuizNurse password reset.",
  path: "/reset-password",
  noIndex: true,
});

export default function ResetPasswordLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
