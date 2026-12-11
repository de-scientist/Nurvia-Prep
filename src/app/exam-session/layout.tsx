import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Examination Session",
  robots: {
    index: false,
    follow: false,
  },
};

export default function ExamSessionLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
