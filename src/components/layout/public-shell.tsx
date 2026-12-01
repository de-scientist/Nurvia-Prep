"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Logo } from "@/components/brand/logo";
import { Button, buttonVariants } from "@/components/ui/button";
import { ResponsiveDrawer } from "@/components/ui/responsive-drawer";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import {
  Menu,
  X,
  ArrowRight,
  ShieldCheck,
  Sparkles,
  Search,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ROUTES } from "@/lib/routes";
import { useAuth } from "@/components/auth/auth-provider";
import { SeekModal } from "@/components/common/modals/seek/SeekModal";
import { UserAccountMenu } from "@/components/layout/user-account-menu";
import { UserAvatar } from "@/components/shared/avatar/UserAvatar";
import { NavbarSupportMessaging } from "@/components/support/NavbarSupportMessaging";

interface PublicNavItem {
  name: string;
  label?: string;
  href: string;
}

// Exactly 9 approved navigation items in exact approved order (Section 5.1)
const approvedNavItems: PublicNavItem[] = [
  { name: "Home", href: ROUTES.home },
  { name: "Exams", href: ROUTES.exams },
  { name: "Study", href: ROUTES.study },
  { name: "Care Plans", href: ROUTES.carePlans },
  { name: "Mark K.", href: ROUTES.markK },
  { name: "Community", href: ROUTES.community },
  { name: "FAQ", href: ROUTES.faq },
  { name: "NCLEX", label: "Licensure", href: ROUTES.nclex },
  { name: "TEAS", href: ROUTES.teas },
];

interface PublicShellProps {
  children: React.ReactNode;
}

export function PublicShell({ children }: PublicShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [seekOpen, setSeekOpen] = React.useState(false);
  const [scrolled, setScrolled] = React.useState(false);
  const [authError, setAuthError] = React.useState<string | null>(null);
  const pathname = usePathname();
  const router = useRouter();
  const { status, user, verificationStatus, signOut } = useAuth();

  React.useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSeekOpen((prev) => !prev);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  async function handleSignOut() {
    setAuthError(null);
    const response = await signOut();
    if (!response.success) {
      setAuthError(response.message || "Unable to sign out. Please try again.");
      return;
    }

    setMobileMenuOpen(false);
    router.replace("/");
  }

  // Scroll detection for sticky header treatment
  React.useEffect(() => {
    function onScroll() {
      if (typeof window !== "undefined") {
        setScrolled(window.scrollY > 10);
      }
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div className="flex min-h-[100dvh] flex-col bg-background text-foreground">
      {/* Top Banner */}
      <div className="bg-brand-navy dark:bg-brand-navyDeep text-white text-xs py-1.5 px-3 sm:px-4 text-center font-medium flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
        <span className="inline-flex items-center gap-1 bg-brand-teal/20 text-teal-300 px-2 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap">
          <Sparkles className="w-3 h-3 shrink-0" /> QuizNurse Education
        </span>
        <span className="hidden sm:inline">
          QuizNurse — Nursing Examination Preparation Platform. Clinical judgment, ATI &amp; HESI preparation.
        </span>
        <span className="sm:hidden text-[11px]">Nursing Examination Preparation</span>
      </div>

      {/* Main Public Header with exact 9 approved items (Direct Links, No Dropdowns) */}
      <header
        className={cn(
          "sticky top-0 z-40 w-full transition-all duration-200 bg-surface/95 backdrop-blur-md",
          scrolled ? "border-b border-border shadow-xs" : "border-b border-border/70"
        )}
      >
        <div className="mx-auto flex h-14 sm:h-15 max-w-7xl items-center justify-between gap-2 px-3 sm:px-6 lg:px-8">
          {/* Brand Logo & Wordmark */}
          <div className="min-w-0 shrink-0">
            <Logo size="md" variant="full" />
          </div>

          {/* Desktop Navigation — Exactly 9 Direct Items in Approved Order (No Dropdowns) */}
          <nav
            className="hidden xl:flex items-center gap-1 lg:gap-1.5"
            aria-label="Main Navigation"
          >
            {approvedNavItems.map((item) => {
              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : pathname === item.href || (pathname ? pathname.startsWith(item.href + "/") : false);

              return (
                <Link
                  key={item.name}
                  href={item.href}
                  className={cn(
                    "px-2.5 py-1 sm:py-1.5 rounded-md text-xs lg:text-[13px] font-medium whitespace-nowrap transition-colors",
                    isActive
                      ? "text-brand-teal dark:text-teal-400 font-bold bg-brand-teal/10"
                      : "text-foreground-secondary hover:text-foreground hover:bg-surface-muted"
                  )}
                  aria-current={isActive ? "page" : undefined}
                >
                  {item.label ?? item.name}
                </Link>
              );
            })}
          </nav>

          {/* Right Header Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setSeekOpen(true)}
              aria-label="Search exams and study resources (Ctrl+K)"
              title="Search (Ctrl+K)"
              className="hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-md border border-border bg-surface text-foreground-secondary transition-colors hover:bg-surface-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal"
            >
              <Search className="h-4 w-4" />
            </button>
            <div className="hidden md:flex items-center">
              <NavbarSupportMessaging />
            </div>
            <div className="hidden md:flex items-center">
              <ThemeToggle />
            </div>
            {status === "authenticated" && user ? (
              <div className="flex items-center">
                <UserAccountMenu avatarUrl={user.avatarUrl ?? null} />
              </div>
            ) : (
              <>
                <Link
                  href={ROUTES.signIn}
                  className={buttonVariants({
                    variant: "outline",
                    size: "sm",
                    className: "inline-flex whitespace-nowrap shrink-0 text-xs h-9 px-3",
                  })}
                >
                  Sign In
                </Link>
                <Link
                  href={ROUTES.signUp}
                  className={buttonVariants({
                    size: "sm",
                    className: "hidden sm:inline-flex whitespace-nowrap shrink-0 text-xs h-9 px-3",
                  })}
                >
                  Sign Up
                </Link>
              </>
            )}
            <Link
              href="/exams"
              className={buttonVariants({
                size: "sm",
                className:
                  "hidden md:inline-flex whitespace-nowrap shrink-0 text-xs h-9 px-3 bg-brand-navy hover:bg-brand-navyDeep text-white dark:bg-brand-teal dark:hover:bg-brand-tealDeep",
              })}
            >
              Explore Exams
            </Link>

            {/* Mobile Hamburger Button */}
            <Button
              variant="ghost"
              size="icon"
              className="xl:hidden h-11 w-11 sm:h-9 sm:w-9 text-foreground shrink-0"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={mobileMenuOpen}
            >
              <Menu className="h-5 w-5" />
            </Button>
          </div>
        </div>
      </header>

      {/* Accessible Mobile Drawer Navigation (Strict 9 Direct Items, No Dropdowns) */}
      <ResponsiveDrawer
        open={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        ariaLabel="QuizNurse Navigation Menu"
        side="right"
        className="xl:hidden"
        panelClassName="p-5 justify-between"
      >
        <div className="space-y-5">
          <div className="flex items-center justify-between pb-3.5 border-b border-border">
            <Logo size="sm" variant="full" />
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-foreground-secondary hover:text-foreground hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal"
              aria-label="Close menu"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Mobile Search Trigger */}
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              setSeekOpen(true);
            }}
            className="flex w-full min-h-[44px] items-center gap-2.5 rounded-xl border border-border bg-background px-3.5 py-2.5 text-left text-xs font-medium text-foreground-muted hover:border-brand-teal/60 hover:text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal"
          >
            <Search className="h-4 w-4 text-brand-teal shrink-0" />
            <span className="truncate">Search exams, subjects &amp; guides…</span>
          </button>

          {/* 9 Mobile Items in Exact Approved Order */}
          <nav className="flex flex-col space-y-1" aria-label="Mobile Navigation">
            {approvedNavItems.map((item, idx) => {
              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : pathname === item.href || (pathname ? pathname.startsWith(item.href + "/") : false);

              return (
                <Link
                  key={item.name}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={cn(
                    "flex min-h-[44px] items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal",
                    isActive
                      ? "bg-brand-teal/10 text-brand-teal font-bold"
                      : "text-foreground-secondary hover:text-foreground hover:bg-surface-muted"
                  )}
                  aria-current={isActive ? "page" : undefined}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span className="w-5 text-[11px] font-mono text-foreground-muted shrink-0">
                      0{idx + 1}
                    </span>
                    <span className="truncate">{item.label ?? item.name}</span>
                  </span>
                  <ArrowRight className="w-4 h-4 text-foreground-muted shrink-0" />
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Mobile Footer Links & Auth */}
        <div className="pt-5 mt-5 border-t border-border space-y-3">
          {status === "authenticated" && user ? (
            <div className="space-y-2.5">
              <div className="flex items-center gap-3 p-2.5 rounded-xl bg-surface-muted border border-border">
                <UserAvatar name={user.name} avatarUrl={user.avatarUrl ?? null} size="md" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold truncate">{user.name || "Account"}</p>
                  <p className="text-xs text-foreground-secondary truncate">{user.email}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                      {user.role}
                    </span>
                    {verificationStatus === "loading" ? (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-muted px-1.5 py-0.5 text-[9px] font-semibold text-foreground-muted">
                        Checking…
                      </span>
                    ) : verificationStatus === "error" ? (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-500/10 px-1.5 py-0.5 text-[9px] font-semibold text-amber-600 dark:text-amber-400">
                        Check Needed
                      </span>
                    ) : user.emailVerified ? (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/10 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-600 dark:text-emerald-400">
                        Verified
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-500/10 px-1.5 py-0.5 text-[9px] font-semibold text-amber-600 dark:text-amber-400">
                        Unverified
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <Link
                href={user.role === "Learner" ? "/learner" : "/admin"}
                onClick={() => setMobileMenuOpen(false)}
                className={buttonVariants({
                  className: "w-full min-h-[44px] text-xs whitespace-nowrap",
                })}
              >
                {user.role === "Learner" ? "Learner Dashboard" : "Workspace"}
              </Link>
              <Button
                type="button"
                variant="outline"
                className="w-full min-h-[44px] text-xs whitespace-nowrap"
                onClick={handleSignOut}
              >
                Sign Out
              </Button>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <Link
                  href={ROUTES.signIn}
                  onClick={() => setMobileMenuOpen(false)}
                  className={buttonVariants({
                    variant: "outline",
                    className: "w-full min-h-[44px] text-xs whitespace-nowrap",
                  })}
                >
                  Sign In
                </Link>
                <Link
                  href={ROUTES.signUp}
                  onClick={() => setMobileMenuOpen(false)}
                  className={buttonVariants({
                    className: "w-full min-h-[44px] text-xs whitespace-nowrap",
                  })}
                >
                  Sign Up
                </Link>
              </div>
              <Link
                href="/exams"
                onClick={() => setMobileMenuOpen(false)}
                className={buttonVariants({
                  className:
                    "w-full min-h-[44px] text-xs whitespace-nowrap bg-brand-navy hover:bg-brand-navyDeep text-white dark:bg-brand-teal dark:hover:bg-brand-tealDeep",
                })}
              >
                Explore Exams
              </Link>
            </div>
          )}
          {authError && <p role="alert" className="text-xs text-rose-700 dark:text-rose-300">{authError}</p>}
          <div className="flex items-center justify-between text-xs text-foreground-muted pt-2 border-t border-border/60">
            <div className="flex items-center gap-2">
              <NavbarSupportMessaging />
              <span>Support &amp; Theme</span>
            </div>
            <ThemeToggle />
          </div>
        </div>
      </ResponsiveDrawer>

      {/* Main Page Body */}
      <main className="flex-1">{children}</main>

      {/* Public Footer */}
      <footer className="border-t border-border bg-surface mt-10 transition-colors">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:py-10 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-8">
            {/* Brand column */}
            <div className="md:col-span-2 space-y-4">
              <Logo size="md" variant="full" />
              <p className="text-sm text-foreground-secondary max-w-sm">
                QuizNurse provides structured exam preparation, clinical judgment training,
                and personalized revision intelligence for nursing learners across ATI,
                HESI, RN / PN, and TEAS tracks.
              </p>
              <div className="flex items-center gap-2 text-xs text-foreground-muted">
                <ShieldCheck className="w-4 h-4 text-brand-teal" />
                <span>Evidence-based clinical education architecture</span>
              </div>
            </div>

            {/* Examination Tracks */}
            <div>
              <h4 className="font-brand font-bold text-sm text-foreground mb-3">
                Exam Tracks
              </h4>
              <ul className="space-y-2 text-sm text-foreground-secondary">
                <li><Link href="/exams?track=RN" className="hover:text-primary">RN Examinations</Link></li>
                <li><Link href="/exams?track=PN_LPN" className="hover:text-primary">LPN / PN Tracks</Link></li>
                <li><Link href="/exams?category=ATI" className="hover:text-primary">ATI Subject Sets</Link></li>
                <li><Link href="/exams?category=HESI" className="hover:text-primary">HESI Specialties</Link></li>
                <li><Link href="/exams?category=ExitPredictor" className="hover:text-primary">Exit Predictor Exams</Link></li>
                <li><Link href="/nclex" className="hover:text-primary">RN &amp; PN Licensure</Link></li>
                <li><Link href="/teas" className="hover:text-primary">TEAS Prep</Link></li>
              </ul>
            </div>

            {/* Learning Hub */}
            <div>
              <h4 className="font-brand font-bold text-sm text-foreground mb-3">
                Learning Tools
              </h4>
              <ul className="space-y-2 text-sm text-foreground-secondary">
                <li><Link href="/study" className="hover:text-primary">Study Hub</Link></li>
                <li><Link href="/care-plans" className="hover:text-primary">Care Plans</Link></li>
                <li><Link href="/mark-k" className="hover:text-primary">Mark K. Review</Link></li>
                <li><Link href="/community" className="hover:text-primary">Student Community</Link></li>
                <li><Link href="/faq" className="hover:text-primary">Frequently Asked Questions</Link></li>
                <li><Link href="/learner/ai-tutor" className="hover:text-primary">AI Clinical Tutor</Link></li>
              </ul>
            </div>

            {/* Platform & Workspaces */}
            <div>
              <h4 className="font-brand font-bold text-sm text-foreground mb-3">
                Platform Workspaces
              </h4>
              <ul className="space-y-2 text-sm text-foreground-secondary">
                <li><Link href="/learner" className="hover:text-primary">Learner Dashboard</Link></li>
                <li><Link href="/learner/library" className="hover:text-primary">Study Library</Link></li>
                <li><Link href="/exam-session" className="hover:text-primary">Exam Experience Shell</Link></li>
                <li><Link href="/design-system" className="hover:text-primary">Design System Showcase</Link></li>
              </ul>
            </div>
          </div>

          <div className="mt-12 pt-6 border-t border-border flex flex-col md:flex-row items-center justify-between text-xs text-foreground-muted gap-4">
            <p>© {new Date().getFullYear()} QuizNurse. All rights reserved. Professional Nursing Examination Preparation.</p>
            <p className="max-w-xl text-center md:text-right">
              Disclaimer: QuizNurse is an independent educational prep platform and is not affiliated with or endorsed by ATI, HESI, or NCSBN. Rationales are intended solely for academic study.
            </p>
          </div>
        </div>
      </footer>
      <SeekModal open={seekOpen} onClose={() => setSeekOpen(false)} />
    </div>
  );
}
