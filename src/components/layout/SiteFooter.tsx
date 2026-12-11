"use client";

import * as React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

interface SiteFooterProps {
  compact?: boolean;
  copyrightText?: string;
  className?: string;
}

const FOOTER_LINKS = [
  { label: "RN Prep", href: "/nursing-exams/rn" },
  { label: "LPN Prep", href: "/nursing-exams/lpn" },
  { label: "Question Bank", href: "/nursing-qbank" },
  { label: "Study Guides", href: "/study-guides" },
  { label: "Blog", href: "/blog" },
  { label: "About Us", href: "/pages/about-us" },
  { label: "Editorial Policy", href: "/editorial-policy" },
  { label: "Contact", href: "/pages/contact-us" },
  { label: "Privacy", href: "/privacy" },
  { label: "Terms", href: "/terms" },
] as const;

export function SiteFooter({
  compact = false,
  copyrightText = "© 2026 QuizNurse. All rights reserved. Professional Nursing Examination Preparation.",
  className,
}: SiteFooterProps) {
  return (
    <footer
      data-testid="site-footer"
      className={cn(
        "mt-auto border-t border-border bg-[#F1F6F4]/70 dark:bg-[#0F172A] text-[#193B42] dark:text-slate-300 transition-colors",
        className
      )}
    >
      <div
        className={cn(
          "mx-auto max-w-7xl px-4 sm:px-6 lg:px-8",
          compact ? "py-5 pb-20 lg:pb-6" : "py-7 sm:py-9"
        )}
      >
        <div className="flex flex-col items-center gap-4 text-center">
          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs font-medium"
          >
            {FOOTER_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="text-[#193B42]/80 hover:text-[#0A6265] dark:text-slate-300 dark:hover:text-teal-300 transition-colors"
              >
                {item.label}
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
