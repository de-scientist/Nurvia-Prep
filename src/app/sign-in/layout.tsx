import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sign In | QuizNurse",
  description:
    "Sign in to your QuizNurse account to access RN and LPN nursing exam preparation, study libraries, and AI Tutor.",
};

export default function SignInLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
