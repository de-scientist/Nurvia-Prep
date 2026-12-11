import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo/quiznurse-seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Contact & Support",
  description:
    "Contact QuizNurse academic and technical support for help with your RN or LPN account, practice exams, or study resources.",
  path: "/pages/contact-us",
});

export default function ContactUsLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
