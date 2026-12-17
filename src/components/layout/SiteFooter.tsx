"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  ClipboardCheck,
  Compass,
  FileText,
  Heart,
  HelpCircle,
  Info,
  Mail,
  MessageSquareText,
  Scale,
  Shield,
  ShieldCheck,
  Star,
  Stethoscope,
  UsersRound,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useOptionalAuth } from "@/components/auth/auth-provider";
import { QuizNurseLogo } from "@/components/brand/QuizNurseLogo";
import {
  FOOTER_LINK_GROUPS,
  PUBLIC_MORE_LINKS,
  type PublicMoreIconKey,
} from "@/lib/config/public-navigation";

interface SiteFooterProps {
  compact?: boolean;
  copyrightText?: string;
  className?: string;
}

function FooterLinkIcon({ icon }: { icon: PublicMoreIconKey }) {
  const cls = "h-3.5 w-3.5 shrink-0 text-[#0A6265] dark:text-teal-400 opacity-80 group-hover:opacity-100 transition-opacity";
  switch (icon) {
    case "stethoscope":
      return <Stethoscope className={cls} aria-hidden="true" />;
    case "heart":
      return <Heart className={cls} aria-hidden="true" />;
    case "clipboard-check":
      return <ClipboardCheck className={cls} aria-hidden="true" />;
    case "book-open":
      return <BookOpen className={cls} aria-hidden="true" />;
    case "file-text":
      return <FileText className={cls} aria-hidden="true" />;
    case "info":
      return <Info className={cls} aria-hidden="true" />;
    case "compass":
      return <Compass className={cls} aria-hidden="true" />;
    case "shield-check":
      return <ShieldCheck className={cls} aria-hidden="true" />;
    case "star":
      return <Star className={cls} aria-hidden="true" />;
    case "message-square":
      return <MessageSquareText className={cls} aria-hidden="true" />;
    case "users-round":
      return <UsersRound className={cls} aria-hidden="true" />;
    case "help-circle":
      return <HelpCircle className={cls} aria-hidden="true" />;
    case "mail":
      return <Mail className={cls} aria-hidden="true" />;
    case "shield":
      return <Shield className={cls} aria-hidden="true" />;
    case "scale":
      return <Scale className={cls} aria-hidden="true" />;
    default:
      return <FileText className={cls} aria-hidden="true" />;
  }
}

export function SiteFooter({
  compact = false,
  copyrightText = "© 2026 QuizNurse. All rights reserved. Professional Nursing Examination Preparation.",
  className,
}: SiteFooterProps) {
  const optionalAuth = useOptionalAuth();
  const isAuthenticated =
    optionalAuth?.status === "authenticated" && Boolean(optionalAuth?.user);

  const dashboardCtaHref = isAuthenticated
    ? "/learner"
    : `/sign-in?returnTo=${encodeURIComponent("/learner")}`;
  const dashboardCtaLabel = isAuthenticated ? "Go to Dashboard" : "Start Learning";

  if (compact) {
    return (
      <footer
        data-testid="site-footer"
        className={cn(
          "mt-auto border-t border-border bg-[#F1F6F4]/70 dark:bg-[#0F172A] text-[#193B42] dark:text-slate-300 transition-colors",
          className
        )}
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-5 pb-20 lg:pb-6">
          <div className="flex flex-col items-center gap-4 text-center">
            <nav
              aria-label="Footer navigation"
              className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs font-medium"
            >
              {PUBLIC_MORE_LINKS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="group inline-flex items-center gap-1.5 text-[#193B42]/80 hover:text-[#0A6265] dark:text-slate-300 dark:hover:text-teal-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6265] rounded"
                >
                  <FooterLinkIcon icon={item.icon} />
                  <span>{item.name}</span>
                </Link>
              ))}
            </nav>

            <p className="text-xs font-medium text-foreground-secondary">
              {copyrightText}
            </p>

            <div
              data-testid="footer-disclaimer"
              className="w-full max-w-3xl border-t border-border/70 pt-4 mt-1"
            >
              <p className="text-xs leading-relaxed text-foreground-muted">
                <span className="font-semibold text-foreground-secondary">Disclaimer:</span>{" "}
                QuizNurse is an independent educational prep platform and is not affiliated with or endorsed by ATI, HESI, or NCSBN. Rationales are intended solely for academic study.
              </p>
            </div>
          </div>
        </div>
      </footer>
    );
  }

  return (
    <footer
      data-testid="site-footer"
      className={cn(
        "mt-auto border-t border-border bg-[#F1F6F4]/80 dark:bg-[#0F172A] text-[#193B42] dark:text-slate-300 transition-colors",
        className
      )}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 sm:py-12 space-y-8">
        {/* Main Brand + CTA + Grouped Links Grid */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Brand & Learner Dashboard CTA */}
          <div className="lg:col-span-4 space-y-4">
            <QuizNurseLogo size="md" variant="full" />
            <p className="text-xs sm:text-sm leading-relaxed text-foreground-secondary max-w-sm">
              Structured RN and LPN nursing examination preparation, NGN clinical judgment practice, study guides, and AI-guided rationales.
            </p>
            <div className="pt-1">
              <Link
                href={dashboardCtaHref}
                data-testid="footer-dashboard-cta"
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#0A6265] hover:bg-[#193B42] px-5 py-2.5 text-xs sm:text-sm font-bold text-white shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6265] focus-visible:ring-offset-2"
              >
                <span>{dashboardCtaLabel}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/* 4 Grouped Footer Navigation Columns */}
          <nav
            aria-label="Footer navigation"
            className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-6 sm:gap-8"
          >
            {FOOTER_LINK_GROUPS.map((group) => (
              <div key={group.title} className="space-y-3">
                <h3 className="font-brand text-xs font-extrabold uppercase tracking-wider text-[#193B42] dark:text-white">
                  {group.title}
                </h3>
                <ul className="space-y-2">
                  {group.links.map((item) => (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        className="group inline-flex items-center gap-2 text-xs font-medium text-[#193B42]/80 hover:text-[#0A6265] dark:text-slate-300 dark:hover:text-teal-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6265] rounded py-0.5"
                      >
                        <FooterLinkIcon icon={item.icon} />
                        <span>{item.name}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        {/* Copyright & Disclaimer */}
        <div
          data-testid="footer-disclaimer"
          className="border-t border-border/80 pt-4 space-y-2 text-center sm:text-left"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <p className="text-xs font-medium text-foreground-secondary">
              {copyrightText}
            </p>
            <p className="text-[11px] text-foreground-muted">
              Independent RN &amp; LPN Exam Prep
            </p>
          </div>
          <p className="text-xs leading-relaxed text-foreground-muted max-w-4xl">
            <span className="font-semibold text-foreground-secondary">Disclaimer:</span>{" "}
            QuizNurse is an independent educational prep platform and is not affiliated with or endorsed by ATI, HESI, or NCSBN. Rationales are intended solely for academic study.
          </p>
        </div>
      </div>
    </footer>
  );
}
