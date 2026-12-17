"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, GraduationCap } from "lucide-react";
import { useOptionalAuth } from "@/components/auth/auth-provider";
import { cn } from "@/lib/utils";

interface LearnerDashboardCtaProps {
  /** Custom label shown to unauthenticated visitors */
  guestLabel?: string;
  /** Custom label shown to authenticated learners */
  authenticatedLabel?: string;
  /** Optional banner heading */
  heading?: string;
  /** Optional banner description */
  description?: string;
  /** Destination inside the learner workspace (defaults to /learner) */
  returnTo?: string;
  /** "banner" renders a full QuizNurse-branded CTA card; "button" renders an inline CTA button */
  variant?: "banner" | "button";
  className?: string;
}

export function LearnerDashboardCta({
  guestLabel = "Start Learning with QuizNurse",
  authenticatedLabel = "Continue to Dashboard",
  heading = "Ready to put this into practice?",
  description = "Access RN & LPN practice exams, clinical rationales, study plans, and performance tracking in your QuizNurse learner dashboard.",
  returnTo = "/learner",
  variant = "banner",
  className,
}: LearnerDashboardCtaProps) {
  const optionalAuth = useOptionalAuth();
  const isAuthenticated =
    optionalAuth?.status === "authenticated" && Boolean(optionalAuth?.user);

  const href = isAuthenticated
    ? returnTo
    : `/sign-in?returnTo=${encodeURIComponent(returnTo)}`;
  const label = isAuthenticated ? authenticatedLabel : guestLabel;

  if (variant === "button") {
    return (
      <Link
        href={href}
        data-testid="page-dashboard-cta"
        className={cn(
          "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#0A6265] hover:bg-[#193B42] px-5 py-2.5 text-xs sm:text-sm font-bold text-white shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6265] focus-visible:ring-offset-2",
          className
        )}
      >
        <span>{label}</span>
        <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
      </Link>
    );
  }

  return (
    <section
      data-testid="page-dashboard-cta"
      aria-label="Learner dashboard call to action"
      className={cn(
        "rounded-2xl border border-[#0A6265]/25 bg-gradient-to-r from-[#F1F6F4] via-surface to-[#F5EDE2]/50 dark:from-[#193B42]/60 dark:via-surface dark:to-surface p-6 sm:p-8 shadow-xs",
        className
      )}
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0A6265] dark:text-teal-300">
            <GraduationCap className="h-4 w-4" aria-hidden="true" />
            <span>QuizNurse Learning Workspace</span>
          </div>
          <h2 className="font-brand text-lg sm:text-xl font-extrabold text-foreground">
            {heading}
          </h2>
          <p className="text-xs sm:text-sm text-foreground-secondary leading-relaxed">
            {description}
          </p>
        </div>

        <div className="shrink-0">
          <Link
            href={href}
            className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-[#0A6265] hover:bg-[#193B42] px-5 py-2.5 text-xs sm:text-sm font-bold text-white shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6265] focus-visible:ring-offset-2"
          >
            <span>{label}</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
