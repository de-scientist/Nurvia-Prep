"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Library,
  GraduationCap,
  BotMessageSquare,
  Menu,
} from "lucide-react";
import { cn } from "@/lib/utils";

export type LearnerBottomNavKey = "home" | "library" | "exams" | "ai-tutor" | "more";

export interface LearnerBottomNavItem {
  key: Exclude<LearnerBottomNavKey, "more">;
  label: string;
  href: string;
  icon: React.ElementType;
}

export const LEARNER_BOTTOM_NAV_ITEMS: LearnerBottomNavItem[] = [
  { key: "home", label: "Home", href: "/learner", icon: LayoutDashboard },
  { key: "library", label: "Library", href: "/learner/library", icon: Library },
  { key: "exams", label: "Exams", href: "/learner/exams", icon: GraduationCap },
  { key: "ai-tutor", label: "AI Tutor", href: "/learner/ai-tutor", icon: BotMessageSquare },
];

export function getActiveLearnerBottomNavKey(
  pathname: string | null,
  drawerOpen: boolean
): LearnerBottomNavKey {
  if (drawerOpen) return "more";
  if (!pathname) return "home";

  if (pathname === "/" || pathname === "/learner") return "home";
  if (pathname === "/learner/library" || pathname.startsWith("/learner/library/")) {
    return "library";
  }
  if (
    pathname === "/learner/exams" ||
    pathname.startsWith("/learner/exams/") ||
    pathname === "/learner/my-exams" ||
    pathname.startsWith("/learner/my-exams/") ||
    pathname === "/learner/attempt" ||
    pathname.startsWith("/learner/attempt/") ||
    pathname.startsWith("/learner/attempts/")
  ) {
    return "exams";
  }
  if (pathname === "/learner/ai-tutor" || pathname.startsWith("/learner/ai-tutor/")) {
    return "ai-tutor";
  }
  return "more";
}

interface LearnerBottomNavProps {
  drawerOpen: boolean;
  onOpenMore: () => void;
  disabled?: boolean;
}

export function LearnerBottomNav({
  drawerOpen,
  onOpenMore,
  disabled = false,
}: LearnerBottomNavProps) {
  const pathname = usePathname();
  const activeKey = getActiveLearnerBottomNavKey(pathname, drawerOpen);

  return (
    <nav
      aria-label="Learner mobile navigation"
      data-testid="learner-bottom-nav"
      className="fixed bottom-0 inset-x-0 z-40 border-t border-border bg-surface/95 backdrop-blur-md pb-safe lg:hidden shadow-[0_-4px_16px_rgb(15_23_42/0.06)]"
    >
      <div className="mx-auto grid h-16 max-w-lg grid-cols-5 items-stretch px-1">
        {LEARNER_BOTTOM_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeKey === item.key;

          return (
            <Link
              key={item.key}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              aria-disabled={disabled || undefined}
              tabIndex={disabled ? -1 : undefined}
              className={cn(
                "relative flex min-h-[44px] min-w-[44px] flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1.5 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal",
                disabled && "pointer-events-none opacity-50",
                isActive
                  ? "text-[#0A6265] dark:text-teal-400 font-bold"
                  : "text-foreground-secondary hover:text-foreground"
              )}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 left-1/2 h-0.5 w-8 -translate-x-1/2 rounded-full bg-[#0A6265] dark:bg-teal-400"
                />
              )}
              <Icon className={cn("h-5 w-5 shrink-0", isActive && "stroke-[2.25]")} aria-hidden="true" />
              <span className="truncate max-w-full leading-tight">{item.label}</span>
            </Link>
          );
        })}

        {/* 5th Item: More (Drawer trigger, not a route) */}
        <button
          type="button"
          onClick={onOpenMore}
          disabled={disabled}
          aria-expanded={drawerOpen}
          aria-controls="learner-more-drawer"
          aria-label="More learner navigation options"
          data-testid="learner-bottom-nav-more"
          className={cn(
            "relative flex min-h-[44px] min-w-[44px] flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1.5 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal disabled:pointer-events-none disabled:opacity-50",
            activeKey === "more"
              ? "text-[#0A6265] dark:text-teal-400 font-bold"
              : "text-foreground-secondary hover:text-foreground"
          )}
        >
          {activeKey === "more" && (
            <span
              aria-hidden="true"
              className="absolute top-0 left-1/2 h-0.5 w-8 -translate-x-1/2 rounded-full bg-[#0A6265] dark:bg-teal-400"
            />
          )}
          <Menu className={cn("h-5 w-5 shrink-0", activeKey === "more" && "stroke-[2.25]")} aria-hidden="true" />
          <span className="truncate max-w-full leading-tight">More</span>
        </button>
      </div>
    </nav>
  );
}
