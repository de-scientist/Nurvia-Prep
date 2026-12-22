"use client";

import * as React from "react";
import Link from "next/link";
import {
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
import {
  FOOTER_COPYRIGHT,
  FOOTER_DISCLAIMER,
  FOOTER_LINKS,
  type PublicMoreIconKey,
} from "@/lib/config/public-navigation";

interface SiteFooterProps {
  compact?: boolean;
  reserveFloatingSupportSpace?: boolean;
  copyrightText?: string;
  className?: string;
}

function FooterLinkIcon({ icon }: { icon: PublicMoreIconKey }) {
  const cls =
    "h-3.5 w-3.5 shrink-0 text-[#0A6265] dark:text-teal-400 opacity-80 group-hover:opacity-100 transition-opacity";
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
  reserveFloatingSupportSpace = false,
  copyrightText = FOOTER_COPYRIGHT,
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
          "mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-5",
          compact
            ? "pb-bottom-nav pb-20 lg:pb-6"
            : reserveFloatingSupportSpace
              ? "py-6 pb-[calc(5.25rem+env(safe-area-inset-bottom))] xl:pb-6"
              : "py-6"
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
              <span className="font-semibold text-foreground-secondary">
                Disclaimer:
              </span>{" "}
              {FOOTER_DISCLAIMER}
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
