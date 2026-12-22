"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Logo } from "@/components/brand/logo";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { Button, buttonVariants } from "@/components/ui/button";
import { ResponsiveDrawer } from "@/components/ui/responsive-drawer";
import { LearnerBottomNav } from "@/components/layout/learner-bottom-nav";
import { SiteFooter } from "@/components/layout/SiteFooter";
import {
  LayoutDashboard,
  TrendingUp,
  CalendarCheck,
  Library,
  BookMarked,
  FileSpreadsheet,
  History,
  Layers,
  FileText,
  CreditCard,
  HeartHandshake,
  Calculator,
  BotMessageSquare,
  Bookmark,
  Users,
  User,
  Settings,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  X,
  Search,
  Bell,
  Award,
  GraduationCap,
  Stethoscope,
  Sparkles,
  MessageSquare,
  Compass,
  Headphones,
  BookOpen,
  Home,
  AlertTriangle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/components/auth/auth-provider";
import { PageLoader, RedirectScreen } from "@/components/shared/feedback";
import { UserAccountMenu } from "@/components/layout/user-account-menu";
import { SuperadminSwitcher } from "@/components/layout/superadmin-switcher";
import { NavbarSubscriptionButton } from "@/components/layout/NavbarSubscriptionButton";
import { NavbarSupportMessaging } from "@/components/support/NavbarSupportMessaging";
import { FloatingAiTutorButton } from "@/components/ai-tutor/FloatingAiTutorButton";
import { SeekModal } from "@/components/common/modals/seek/SeekModal";
import {
  LearnerVerificationModal,
  VerificationStatusRecoveryCard,
} from "@/components/auth/LearnerVerificationModal";
interface NavSubItem {
  name: string;
  href: string;
}

interface NavItem {
  name: string;
  href: string;
  icon: React.ElementType;
  badge?: string;
  subItems?: NavSubItem[];
  external?: boolean;
}

interface NavSection {
  title: string;
  items: NavItem[];
}

export const learnerNavigation: NavSection[] = [
  {
    title: "OVERVIEW",
    items: [
      { name: "Dashboard", href: "/learner", icon: LayoutDashboard },
      { name: "Daily Question", href: "/qotd", icon: Sparkles, badge: "Daily" },
      { name: "Performance", href: "/learner/performance", icon: TrendingUp },
      { name: "Study Planner", href: "/learner/planner", icon: CalendarCheck, badge: "New" },
    ],
  },
  {
    title: "EXAMS",
    items: [
      {
        name: "RN Nursing Exams",
        href: "/learner/exams?track=RN",
        icon: GraduationCap,
        subItems: [
          { name: "ATI Assessments", href: "/learner/exams?track=RN&category=ATI" },
          { name: "HESI Specialty", href: "/learner/exams?track=RN&category=HESI" },
          { name: "Regular Courses", href: "/learner/exams?track=RN&category=RegularCourse" },
          { name: "Certifications", href: "/learner/exams?track=RN&category=Certification" },
        ],
      },
      {
        name: "LPN Nursing Exams", /* LPN / PN Exams */
        href: "/learner/exams?track=PN_LPN",
        icon: Stethoscope,
        subItems: [
          { name: "ATI Practical", href: "/learner/exams?track=PN_LPN&category=ATI" },
          { name: "HESI LPN", href: "/learner/exams?track=PN_LPN&category=HESI" },
          { name: "Regular Courses", href: "/learner/exams?track=PN_LPN&category=RegularCourse" },
          { name: "Core Series", href: "/learner/exams?track=PN_LPN&category=CORE%20SERIES" },
        ],
      },
      {
        name: "RN Exit",
        href: "/learner/exams?track=RN_Exit",
        icon: Award,
        badge: "Predictor",
        subItems: [
          { name: "Comprehensive Predictor", href: "/learner/exams?track=RN_Exit&category=ExitPredictor" },
          { name: "HESI Exit Assessment", href: "/learner/exams?track=RN_Exit&category=HESI" },
        ],
      },
      {
        name: "LPN Exit",
        href: "/learner/exams?track=PN_Exit",
        icon: Award,
        badge: "Predictor",
        subItems: [
          { name: "LPN Exit Predictor", href: "/learner/exams?track=PN_Exit&category=ExitPredictor" },
        ],
      },
    ],
  },
  {
    title: "PRACTICE",
    items: [
      { name: "Study Library", href: "/learner/library", icon: Library },
      { name: "My Library", href: "/learner/my-exams", icon: BookMarked },
      { name: "Custom Practice", href: "/learner/custom-practice", icon: FileSpreadsheet },
      { name: "Attempt History", href: "/learner/history", icon: History },
    ],
  },
  {
    title: "RESOURCES",
    items: [
      { name: "Study Hub", href: "/learner/hub", icon: Layers },
      { name: "NCLEX Prep Hub", href: "https://www.prepford.com/", icon: GraduationCap, badge: "PrepFord", external: true },
      { name: "Study Guides", href: "/study-guides", icon: FileText },
      { name: "Flashcards", href: "/learner/flashcards", icon: Layers, badge: "SRS" },
      { name: "Care Plans", href: "/care-plans", icon: HeartHandshake },
      { name: "Mark K. Lectures", href: "/mark-k", icon: Headphones },
      { name: "Exam Directory", href: "/nursing-exams", icon: BookOpen },
      { name: "Calculators", href: "/learner/calculators", icon: Calculator },
    ],
  },
  {
    title: "COMMUNITY & COLLABORATION",
    items: [
      { name: "Community Forum", href: "/forum", icon: MessageSquare },
      { name: "Category Directory", href: "/community/categories", icon: Layers },
      { name: "Study Groups", href: "/groups", icon: Users },
      { name: "Nurse Mentors", href: "/mentors", icon: Compass },
      { name: "Community Insights", href: "/insights", icon: TrendingUp },
    ],
  },
  {
    title: "PERSONALIZED LEARNING",
    items: [
      { name: "AI Tutor", href: "/learner/ai-tutor", icon: BotMessageSquare, badge: "AI" },
      { name: "Saved Questions", href: "/learner/saved-questions", icon: Bookmark },
      { name: "Community", href: "/learner/community", icon: Users },
    ],
  },
  {
    title: "ACCOUNT",
    items: [
      { name: "My Account", href: "/learner/account", icon: User },
      { name: "Notifications", href: "/learner/notifications", icon: Bell },
      { name: "Settings", href: "/learner/settings", icon: Settings },
      { name: "Subscription", href: "/learner/subscription", icon: CreditCard },
    ],
  },
];

export function LearnerShell({
  children,
  allowPublic = false,
}: {
  children: React.ReactNode;
  allowPublic?: boolean;
}) {
  const [collapsed, setCollapsed] = React.useState(false);
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [expandedSections, setExpandedSections] = React.useState<Record<string, boolean>>({});
  const [topSearch, setTopSearch] = React.useState("");
  const router = useRouter();
  const pathname = usePathname();
  const {
    status,
    user,
    error,
    verificationStatus,
    verificationError,
    requiresEmailVerification,
    refresh,
    recheckVerification,
    signOut,
  } = useAuth();
  const [retryingVerification, setRetryingVerification] = React.useState(false);
  const avatarUrl = status === "authenticated" ? (user?.avatarUrl ?? null) : null;
  const currentReturnTo = typeof window === "undefined"
    ? pathname
    : `${pathname}${window.location.search}`;

  React.useEffect(() => {
    if (status === "unauthenticated" && !allowPublic) {
      const returnTo = typeof window === "undefined"
        ? pathname
        : `${pathname}${window.location.search}`;
      router.replace(`/sign-in?returnTo=${encodeURIComponent(returnTo)}`);
    } else if (
      status === "authenticated" &&
      user &&
      user.role.trim().toLowerCase() !== "learner" &&
      user.role.trim().toLowerCase() !== "superadmin"
    ) {
      router.replace("/access-denied");
    }
  }, [status, user, pathname, router, allowPublic]);

  const toggleSubmenu = (itemName: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setExpandedSections((prev) => ({
      ...prev,
      [itemName]: !prev[itemName],
    }));
  };

  React.useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const [seekOpen, setSeekOpen] = React.useState(false);

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSeekOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const handleGlobalSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (topSearch.trim()) {
      setMobileOpen(false);
      router.push(`/learner/library?q=${encodeURIComponent(topSearch.trim())}`);
    }
  };

  // Superadmin is explicitly admitted to the learner experience with the same
  // authenticated identity; other staff roles are redirected to access-denied.
  if (status === "loading" && !allowPublic) {
    return <PageLoader fullscreen message="Verifying your learner session…" />;
  }

  if (status === "unauthenticated" && !allowPublic) {
    return (
      <RedirectScreen
        heading="Session Expired"
        description="Redirecting you securely to the sign-in portal…"
        destination="/sign-in"
      />
    );
  }

  if (
    status === "authenticated" &&
    user?.role?.trim().toLowerCase() !== "learner" &&
    user?.role?.trim().toLowerCase() !== "superadmin"
  ) {
    return (
      <RedirectScreen
        heading="Access Restricted"
        description="Redirecting to your authorized workspace…"
        destination="/access-denied"
      />
    );
  }

  if (status === "error") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background px-4">
        <div className="w-full max-w-md rounded-2xl border border-rose-300 dark:border-rose-900/60 bg-surface p-6 sm:p-8 shadow-sm space-y-4 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h2 className="font-brand text-lg font-bold text-foreground">
            Session Verification Failed
          </h2>
          <p role="alert" className="text-xs text-foreground-secondary leading-relaxed">
            {error || "Unable to verify your sign-in status. Check your connection and try again."}
          </p>
          <div className="pt-2 flex justify-center gap-3">
            <Button
              variant="primary"
              size="sm"
              onClick={() => void refresh()}
              className="text-xs"
            >
              Retry Verification
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => router.replace("/sign-in")}
              className="text-xs"
            >
              Log In
            </Button>
          </div>
        </div>
      </main>
    );
  }

  const isVerificationBlocked = Boolean(
    status === "authenticated" && requiresEmailVerification && user?.emailVerified === false
  );

  const renderNavSections = (isMobileDrawer: boolean) => (
    <div className={cn("flex-1 overflow-y-auto px-3 py-4 space-y-5", isMobileDrawer && "py-3 space-y-4")}>
      {learnerNavigation.map((section) => (
        <div key={section.title} className="space-y-1">
          {!collapsed || isMobileDrawer ? (
            <div className="px-3 text-[10px] font-bold uppercase tracking-wider text-foreground-muted/80 mb-1.5">
              {section.title}
            </div>
          ) : (
            <div className="h-px bg-border my-2" />
          )}

          {section.items.map((item) => {
            const Icon = item.icon;
            const isActive =
              pathname === item.href ||
              (item.subItems && item.subItems.some((s) => pathname === s.href));
            const isSubmenuOpen = expandedSections[item.name];
            const showLabel = isMobileDrawer || !collapsed;

            return (
              <div key={item.name} className="space-y-1">
                <div className="flex items-center gap-1">
                  {item.external ? (
                    <a
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setMobileOpen(false)}
                      className={cn(
                        "group flex flex-1 min-w-0 items-center gap-2.5 rounded-lg px-2.5 text-xs font-medium transition-colors text-foreground-secondary hover:bg-surface-muted hover:text-foreground",
                        isMobileDrawer ? "min-h-[44px] py-2.5 text-sm" : "py-1.5",
                        !showLabel && "justify-center px-2"
                      )}
                      title={!showLabel ? `${item.name} (PrepFord)` : undefined}
                    >
                      <Icon className="h-4 w-4 shrink-0 transition-transform group-hover:scale-110 text-foreground-muted" />
                      {showLabel && <span className="flex-1 truncate">{item.name}</span>}
                      {showLabel && item.badge && (
                        <span className="shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase bg-brand-teal/15 text-brand-teal dark:text-teal-300">
                          {item.badge}
                        </span>
                      )}
                    </a>
                  ) : (
                    <Link
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      aria-current={isActive ? "page" : undefined}
                      className={cn(
                        "group flex flex-1 min-w-0 items-center gap-2.5 rounded-lg px-2.5 text-xs font-medium transition-colors",
                        isMobileDrawer ? "min-h-[44px] py-2.5 text-sm" : "py-1.5",
                        isActive
                          ? "bg-brand-navy text-white shadow-xs font-semibold dark:bg-brand-teal/20 dark:text-brand-teal"
                          : "text-foreground-secondary hover:bg-surface-muted hover:text-foreground",
                        !showLabel && "justify-center px-2"
                      )}
                      title={!showLabel ? item.name : undefined}
                    >
                      <Icon
                        className={cn(
                          "h-4 w-4 shrink-0 transition-transform group-hover:scale-110",
                          isActive ? "text-brand-teal" : "text-foreground-muted"
                        )}
                      />
                      {showLabel && <span className="flex-1 truncate">{item.name}</span>}
                      {showLabel && item.badge && (
                        <span
                          className={cn(
                            "shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase",
                            isActive
                              ? "bg-white/20 text-white"
                              : "bg-brand-teal/15 text-brand-teal dark:text-teal-300"
                          )}
                        >
                          {item.badge}
                        </span>
                      )}
                    </Link>
                  )}

                  {/* Expand Submenu Chevron if subitems exist */}
                  {showLabel && item.subItems && (
                    <button
                      type="button"
                      onClick={(e) => toggleSubmenu(item.name, e)}
                      aria-expanded={Boolean(isSubmenuOpen)}
                      className={cn(
                        "inline-flex items-center justify-center rounded-md hover:bg-surface-muted text-foreground-muted hover:text-foreground transition-colors shrink-0",
                        isMobileDrawer ? "h-11 w-11" : "p-1"
                      )}
                      aria-label={`Toggle ${item.name} subcategories`}
                    >
                      <ChevronDown
                        className={cn(
                          "h-3.5 w-3.5 transition-transform duration-200",
                          isSubmenuOpen && "rotate-180"
                        )}
                      />
                    </button>
                  )}
                </div>

                {/* Expandable Sub-items */}
                {showLabel && item.subItems && isSubmenuOpen && (
                  <div className="pl-6 pr-1 space-y-0.5 border-l-2 border-brand-teal/20 ml-3 py-1">
                    {item.subItems.map((sub) => {
                      const isSubActive = pathname === sub.href;
                      return (
                        <Link
                          key={sub.name}
                          href={sub.href}
                          onClick={() => setMobileOpen(false)}
                          aria-current={isSubActive ? "page" : undefined}
                          className={cn(
                            "flex items-center rounded-md px-2 font-medium transition-colors",
                            isMobileDrawer ? "min-h-[40px] py-2 text-xs" : "py-1 text-[11px]",
                            isSubActive
                              ? "text-brand-teal font-semibold bg-brand-teal/10"
                              : "text-foreground-muted hover:text-foreground hover:bg-surface-muted"
                          )}
                        >
                          {sub.name}
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );

  return (
    <div className="min-h-[100dvh] bg-background text-foreground flex overflow-x-clip">
      {/* Mobile "More" Full Navigation Drawer (reusing Batch 1 ResponsiveDrawer) */}
      <ResponsiveDrawer
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        ariaLabel="Learner Navigation Menu"
        side="left"
        className="lg:hidden"
        panelClassName="w-[min(19.5rem,88vw)] p-0"
      >
        <div id="learner-more-drawer" className="flex h-full flex-col">
          {/* Drawer Brand Header */}
          <div className="flex h-14 shrink-0 items-center justify-between px-4 border-b border-border">
            <Link
              href="/"
              onClick={() => setMobileOpen(false)}
              className="flex items-center gap-2 overflow-hidden"
            >
              <Logo size="sm" variant="full" withLink={false} />
            </Link>
            <Button
              variant="ghost"
              size="icon"
              className="h-11 w-11 text-foreground-muted hover:text-foreground shrink-0"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation menu"
            >
              <X className="h-5 w-5" />
            </Button>
          </div>

          {/* Mobile Search & Quick Status */}
          <div className="shrink-0 space-y-2.5 border-b border-border bg-surface-muted/30 px-3.5 py-3">
            <form onSubmit={handleGlobalSearch} className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-foreground-muted" />
              <input
                type="search"
                aria-label="Search exams, subjects, or keywords"
                value={topSearch}
                onChange={(e) => setTopSearch(e.target.value)}
                placeholder="Search exams, subjects..."
                className="w-full h-11 rounded-xl border border-border bg-background pl-9 pr-3 text-base sm:text-sm placeholder:text-foreground-muted focus:outline-none focus:ring-2 focus:ring-brand-teal"
              />
            </form>
            <div className="flex flex-wrap items-center gap-2">
              <NavbarSubscriptionButton />
              {user && <SuperadminSwitcher />}
            </div>
          </div>

          {/* All 7 Existing Learner Navigation Sections */}
          {renderNavSections(true)}

          {/* Mobile Drawer Footer */}
          <div className="shrink-0 p-3.5 border-t border-border bg-surface-muted/40 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <Link
                href="/"
                onClick={() => setMobileOpen(false)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-xs font-medium text-foreground-secondary hover:bg-surface-muted hover:text-foreground transition-colors"
              >
                <Home className="h-4 w-4 shrink-0" />
                <span>Homepage</span>
              </Link>
              <ThemeToggle />
            </div>

            <div className="rounded-xl border border-border bg-surface p-3 space-y-2">
              <p className="truncate text-xs font-semibold text-foreground">
                {user ? user.name : "Guest Learner"}
              </p>
              {user ? (
                <Link
                  href="/learner/exams"
                  onClick={() => setMobileOpen(false)}
                  className={buttonVariants({
                    size: "sm",
                    className: "w-full min-h-[44px] text-xs",
                  })}
                >
                  Browse Practice Exams
                </Link>
              ) : (
                <Link
                  href={`/sign-in?returnTo=${encodeURIComponent(currentReturnTo)}`}
                  onClick={() => setMobileOpen(false)}
                  className={buttonVariants({
                    size: "sm",
                    className: "w-full min-h-[44px] text-xs",
                  })}
                >
                  Log In to Save Progress
                </Link>
              )}
            </div>
          </div>
        </div>
      </ResponsiveDrawer>

      {/* Desktop Sidebar Container (Preserved on lg+) */}
      <aside
        className={cn(
          "hidden lg:flex fixed inset-y-0 left-0 z-50 flex-col border-r border-border bg-surface transition-all duration-300 ease-in-out",
          collapsed ? "w-[76px]" : "w-[264px]"
        )}
      >
        {/* Brand Header */}
        <div className="flex h-16 items-center justify-between px-4 border-b border-border">
          <Link href="/" className="flex items-center gap-2 overflow-hidden">
            <Logo size={collapsed ? "sm" : "md"} variant={collapsed ? "symbol" : "full"} withLink={false} />
          </Link>
          <Button
            variant="ghost"
            size="icon"
            className="text-foreground-muted hover:text-foreground h-8 w-8"
            onClick={() => setCollapsed(!collapsed)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </Button>
        </div>

        {/* Navigation Sections */}
        {renderNavSections(false)}

        {/* Sidebar Footer */}
        <div className="p-3 border-t border-border bg-surface-muted/40">
          {!collapsed ? (
            <div className="rounded-xl border border-border bg-surface p-3 space-y-2">
              <p className="truncate text-xs font-semibold text-foreground">
                {user ? user.name : "Guest Learner"}
              </p>
              {user ? (
                <Link
                  href="/learner/exams"
                  className={buttonVariants({ size: "sm", className: "w-full text-xs h-8" })}
                >
                  Browse Practice Exams
                </Link>
              ) : (
                <Link
                  href={`/sign-in?returnTo=${encodeURIComponent(currentReturnTo)}`}
                  className={buttonVariants({ size: "sm", className: "w-full text-xs h-8" })}
                >
                  Log In to Save Progress
                </Link>
              )}
            </div>
          ) : (
            <div className="flex justify-center py-2">
              <Award className="w-5 h-5 text-brand-teal" />
            </div>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div
        className={cn(
          "flex-1 flex flex-col min-w-0",
          collapsed ? "lg:ml-[76px]" : "lg:ml-[264px]"
        )}
      >
        {/* Compact Top Learner Navbar (Mobile-first hybrid; desktop controls preserved) */}
        <header className="sticky top-0 z-40 flex h-14 pt-safe items-center justify-between gap-2 border-b border-border bg-surface/95 backdrop-blur-md px-3 sm:px-6">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
            {/* QuizNurse Logo + Brand Text on Mobile/Tablet (<lg) */}
            <div className="flex lg:hidden items-center gap-1.5 shrink-0">
              <Logo size="sm" variant="symbol" href="/" />
              <Link
                href="/"
                className="font-brand text-sm sm:text-base font-extrabold tracking-tight leading-none whitespace-nowrap"
              >
                <span className="text-[#193B42] dark:text-white">Quiz</span>
                <span className="text-[#0A6265] dark:text-teal-400">Nurse</span>
              </Link>
            </div>

            {/* Global Search Bar (sm+ in header; <sm in More drawer) */}
            <form onSubmit={handleGlobalSearch} className="relative hidden sm:block w-full max-w-44 md:max-w-64 lg:max-w-80 min-w-0">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-foreground-muted" />
              <input
                type="search"
                aria-label="Search exams, subjects, or keywords"
                value={topSearch}
                onChange={(e) => setTopSearch(e.target.value)}
                placeholder="Search exams, subjects, or keywords..."
                className="w-full rounded-full border border-border bg-background pl-9 pr-4 py-1.5 text-sm placeholder:text-foreground-muted focus:outline-none focus:ring-2 focus:ring-brand-teal"
              />
            </form>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <div className="hidden sm:flex items-center">
              <NavbarSubscriptionButton />
            </div>
            <button
              type="button"
              onClick={() => setSeekOpen(true)}
              aria-label="Global Search (Ctrl+K)"
              title="Global Search (Ctrl+K)"
              data-testid="navbar-global-search-trigger"
              className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-border bg-surface text-foreground-secondary transition-colors hover:bg-surface-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal shrink-0"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
            </button>
            <NavbarSupportMessaging />
            {user && (
              <div className="hidden xl:flex items-center">
                <SuperadminSwitcher />
              </div>
            )}
            <div className="hidden md:flex items-center">
              <ThemeToggle />
            </div>
            {user ? (
              <UserAccountMenu avatarUrl={avatarUrl} />
            ) : (
              <div className="flex items-center gap-1.5 sm:gap-2">
                <Link
                  href={`/sign-in?returnTo=${encodeURIComponent(currentReturnTo)}`}
                  className={buttonVariants({
                    variant: "ghost",
                    size: "sm",
                    className: "text-xs whitespace-nowrap shrink-0 h-9 px-2.5",
                  })}
                >
                  Log In
                </Link>
                <Link
                  href={`/sign-up?returnTo=${encodeURIComponent(currentReturnTo)}`}
                  className={buttonVariants({
                    size: "sm",
                    className: "hidden sm:inline-flex text-xs whitespace-nowrap shrink-0 h-9 px-3",
                  })}
                >
                  Register
                </Link>
              </div>
            )}
            <Link
              href="/"
              className="hidden lg:flex ml-2 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground-secondary hover:bg-surface-muted hover:text-foreground transition-colors whitespace-nowrap"
              aria-label="Back to homepage"
            >
              <Home className="h-4 w-4 shrink-0" />
              <span>Homepage</span>
            </Link>
          </div>
        </header>

        {/* Page Content Body (with safe-area bottom-nav + floating AI button clearance) */}
        <main className="flex-1 min-w-0 p-3.5 sm:p-5 lg:p-6 pb-bottom-nav lg:pb-6 max-w-7xl w-full mx-auto">
          {status === "authenticated" && verificationStatus === "loading" ? (
            <VerificationStatusRecoveryCard mode="loading" />
          ) : status === "authenticated" && verificationStatus === "error" ? (
            <VerificationStatusRecoveryCard
              mode="error"
              errorMessage={verificationError}
              retrying={retryingVerification}
              onRetry={() => {
                setRetryingVerification(true);
                void recheckVerification({ force: true }).finally(() =>
                  setRetryingVerification(false)
                );
              }}
              onSignOut={() => void signOut()}
            />
          ) : isVerificationBlocked ? (
            <div className="py-16 text-center space-y-3">
              <p className="text-sm font-semibold text-foreground">
                Email Verification Required
              </p>
              <p className="text-xs text-foreground-secondary max-w-md mx-auto">
                Please complete email verification to access your examination library.
              </p>
            </div>
          ) : (
            children
          )}
        </main>
        <SiteFooter compact />
        {isVerificationBlocked && (
          <LearnerVerificationModal isOpen={true} returnTo={currentReturnTo} />
        )}
      </div>

      {/* Persistent 5-Item Mobile Bottom Navigation (<lg) */}
      <LearnerBottomNav
        drawerOpen={mobileOpen}
        onOpenMore={() => setMobileOpen(true)}
        disabled={isVerificationBlocked}
      />
      {!isVerificationBlocked && <FloatingAiTutorButton />}
      <SeekModal isOpen={seekOpen} onClose={() => setSeekOpen(false)} />
    </div>
  );
}
