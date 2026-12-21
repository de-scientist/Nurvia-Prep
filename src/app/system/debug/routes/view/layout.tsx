import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo/quiznurse-seo";

export const metadata: Metadata = buildPageMetadata({
  title: "System Routes Debug Viewer",
  description: "Internal QuizNurse route inspection tool.",
  path: "/system/debug/routes/view",
  noIndex: true,
});

export default function SystemDebugRoutesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
