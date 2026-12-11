import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Learner Dashboard",
  description:
    "Track your RN and LPN exam readiness, resume recent attempts, and explore nursing study sets on QuizNurse.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function LearnerLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
