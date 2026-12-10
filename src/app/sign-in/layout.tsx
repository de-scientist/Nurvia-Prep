import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo/quiznurse-seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Log In",
  description:
    "Log in to your QuizNurse account to access RN and LPN nursing exam preparation, study libraries, and AI Tutor.",
  path: "/sign-in",
  noIndex: true,
});

export default function SignInLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
