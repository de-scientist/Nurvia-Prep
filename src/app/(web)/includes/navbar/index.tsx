"use client";

import React, { useState, useEffect, useRef, RefObject } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { APP_NAME } from "@/lib/config/config";
import {
  PUBLIC_NAV_ITEMS,
  PUBLIC_MORE_LINKS,
  QUIZNURSE_NAV_DESTINATIONS,
  FALLBACK_DASHBOARDS,
  isPublicNavItemActive,
  type PublicNavIconKey,
  type PublicMoreIconKey,
} from "@/lib/config/public-navigation";
import SeekModal from "@/components/common/modals/seek/SeekModal";
import { QuizNurseLogo } from "@/components/brand/QuizNurseLogo";
import { NavbarSupportMessaging } from "@/components/support/NavbarSupportMessaging";
import { UserAccountMenu } from "@/components/layout/user-account-menu";
import { UserAvatar } from "@/components/shared/avatar/UserAvatar";
import { useAuth } from "@/components/auth/auth-provider";
import { useCurrentSystemUser } from "@/lib/hooks/users/account/current/useCurrentSystemUser";
import { useRelativeStrataPrograms } from "@/lib/hooks/nexus/strata/learning/programs/relative/useRelativeStrataPrograms";
import { useThemeContext } from "@/lib/contexts/panel/layout/theme/PanelThemeContext";
import {
  Search,
  ChevronDown,
  X,
  Menu,
  Sparkles,
  ArrowRight,
  Sun,
  Moon,
  Home,
  BookOpen,
  GraduationCap,
  HeartHandshake,
  Mic,
  HelpCircle,
  Stethoscope,
  CheckCircle2,
  Award,
  Info,
  HelpingHand,
  Mail,
  Briefcase,
  Heart,
  FileText,
  Shield,
  File,
  Users,
  Video,
  UsersRound,
  Star,
  LayoutDashboard,
  LogIn,
  UserPlus,
  LogOut,
  Compass,
  ExternalLink,
  LayoutGrid,
  ClipboardCheck,
  ShieldCheck,
  MessageSquareText,
  Scale,
} from "lucide-react";

function NavItemIcon({ icon, className = "w-3.5 h-3.5 shrink-0" }: { icon: PublicNavIconKey; className?: string }) {
  switch (icon) {
    case "home":
      return <Home className={className} aria-hidden="true" />;
    case "exams":
      return <BookOpen className={className} aria-hidden="true" />;
    case "study":
      return <GraduationCap className={className} aria-hidden="true" />;
    case "care-plans":
      return <HeartHandshake className={className} aria-hidden="true" />;
    case "mark-k":
      return <Mic className={className} aria-hidden="true" />;
    case "faq":
      return <HelpCircle className={className} aria-hidden="true" />;
    case "nclex":
      return <Stethoscope className={className} aria-hidden="true" />;
    case "ati-teas":
      return <CheckCircle2 className={className} aria-hidden="true" />;
    case "hesi-a2":
      return <Award className={className} aria-hidden="true" />;
  }
}

function MoreLinkIcon({ icon }: { icon: PublicMoreIconKey }) {
  const cls = "w-4 h-4";
  switch (icon) {
    case "info":
      return <Info className={cls} aria-hidden="true" />;
    case "helping-hand":
      return <HelpingHand className={cls} aria-hidden="true" />;
    case "mail":
      return <Mail className={cls} aria-hidden="true" />;
    case "help-circle":
      return <HelpCircle className={cls} aria-hidden="true" />;
    case "briefcase":
      return <Briefcase className={cls} aria-hidden="true" />;
    case "search":
      return <Search className={cls} aria-hidden="true" />;
    case "star":
      return <Star className={cls} aria-hidden="true" />;
    case "heart":
      return <Heart className={cls} aria-hidden="true" />;
    case "file-text":
      return <FileText className={cls} aria-hidden="true" />;
    case "shield":
      return <Shield className={cls} aria-hidden="true" />;
    case "file":
      return <File className={cls} aria-hidden="true" />;
    case "users":
      return <Users className={cls} aria-hidden="true" />;
    case "video":
      return <Video className={cls} aria-hidden="true" />;
    case "users-round":
      return <UsersRound className={cls} aria-hidden="true" />;
    case "stethoscope":
      return <Stethoscope className={cls} aria-hidden="true" />;
    case "clipboard-check":
      return <ClipboardCheck className={cls} aria-hidden="true" />;
    case "book-open":
      return <BookOpen className={cls} aria-hidden="true" />;
    case "compass":
      return <Compass className={cls} aria-hidden="true" />;
    case "shield-check":
      return <ShieldCheck className={cls} aria-hidden="true" />;
    case "message-square":
      return <MessageSquareText className={cls} aria-hidden="true" />;
    case "scale":
      return <Scale className={cls} aria-hidden="true" />;
    default:
      return <File className={cls} aria-hidden="true" />;
  }
}

export default function Navbar() {
  const { status: authStatus, user: authUser, signOut } = useAuth();
  const { user: legacyUser } = useCurrentSystemUser({
    enabled: authStatus === "authenticated",
  });
  const { programs } = useRelativeStrataPrograms();
  const { theme, toggleTheme } = useThemeContext();
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);
  const [seekOpen, setSeekOpen] = useState(false);

  const isAuthenticated = (authStatus === "authenticated" && Boolean(authUser)) || Boolean(legacyUser);
  const displayName = authUser?.name || legacyUser?.userName || "My Account";
  const displayEmail = authUser?.email || legacyUser?.email || "Active Session";

  const dropdownRefs: {
    more: RefObject<HTMLDivElement | null>;
    account: RefObject<HTMLDivElement | null>;
  } = {
    more: useRef<HTMLDivElement>(null),
    account: useRef<HTMLDivElement>(null),
  };

  const navbarRef = useRef<HTMLElement>(null);

  useEffect(() => {
    setActiveDropdown(null);
    setMobileMenuOpen(false);
    setMobileMoreOpen(false);
  }, [pathname]);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 10);
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (navbarRef.current && !navbarRef.current.contains(event.target as Node)) {
        setActiveDropdown(null);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setActiveDropdown(null);
        setMobileMenuOpen(false);
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSeekOpen((prev) => !prev);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.body.style.overflow = mobileMenuOpen ? "hidden" : "";
    }
    return () => {
      if (typeof document !== "undefined") {
        document.body.style.overflow = "";
      }
    };
  }, [mobileMenuOpen]);

  const toggleDropdown = (name: string) => {
    setActiveDropdown((prev) => (prev === name ? null : name));
  };

  const isDark = theme.global === "dark";

  return (
    <>
      {/* Official QuizNurse Top Announcement Banner */}
      <div className="bg-[#193B42] dark:bg-[#10262B] text-white text-xs py-1.5 px-4 text-center font-medium flex flex-wrap items-center justify-center gap-x-2 gap-y-1 border-b border-white/10">
        <span className="inline-flex items-center gap-1 bg-[#0A6265]/50 text-teal-200 px-2.5 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap">
          <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" /> QuizNurse Education
        </span>
        <span className="hidden sm:inline">
          {APP_NAME} — Clinical judgment, ATI TEAS &amp; HESI A2 preparation.
        </span>
        <span className="sm:hidden">{APP_NAME} — Examination Preparation</span>
      </div>

      {/* Main Sticky QuizNurse Header */}
      <header
        ref={navbarRef}
        className={`sticky top-0 z-40 w-full transition-all duration-200 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-md ${
          scrolled
            ? "border-b border-slate-200 dark:border-slate-800 shadow-xs"
            : "border-b border-slate-200/80 dark:border-slate-800/80"
        }`}
      >
        <div className="mx-auto flex h-14 sm:h-15 max-w-[1440px] items-center justify-between px-3 sm:px-6 lg:px-8 gap-1.5 min-[360px]:gap-2 sm:gap-3">
          {/* Brand Logo & Wordmark */}
          <div className="shrink-0 flex items-center" onClick={() => setActiveDropdown(null)}>
            <span className="min-[400px]:hidden">
              <QuizNurseLogo size="md" variant="symbol" />
            </span>
            <span className="hidden min-[400px]:inline-flex sm:hidden">
              <QuizNurseLogo size="sm" variant="full" />
            </span>
            <span className="hidden sm:inline-flex">
              <QuizNurseLogo size="md" variant="full" />
            </span>
          </div>

          {/* Desktop Navigation — Direct QuizNurse Links + Structured More Menu */}
          <nav
            className="hidden xl:flex items-center gap-0.5 min-[1400px]:gap-1 min-w-0"
            aria-label="Main Navigation"
          >
            {PUBLIC_NAV_ITEMS.map((item) => {
              const isActive = isPublicNavItemActive(pathname, item.href, item.external);

              const classes = `inline-flex items-center gap-1 min-[1400px]:gap-1.5 px-1.5 min-[1400px]:px-2.5 py-1.5 rounded-md text-xs min-[1400px]:text-[13px] font-medium transition-colors whitespace-nowrap flex-shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6265] focus-visible:ring-offset-1 ${
                isActive
                  ? "text-[#0A6265] dark:text-teal-300 font-bold bg-[#0A6265]/10 dark:bg-teal-500/15"
                  : "text-slate-600 dark:text-slate-300 hover:text-[#193B42] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
              }`;

              if (item.external) {
                return (
                  <a
                    key={item.name}
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setActiveDropdown(null)}
                    className={classes}
                  >
                    <NavItemIcon icon={item.icon} className="w-3.5 h-3.5 shrink-0" />
                    <span>{item.name}</span>
                  </a>
                );
              }

              return (
                <Link
                  key={item.name}
                  href={item.href}
                  onClick={() => setActiveDropdown(null)}
                  className={classes}
                  aria-current={isActive ? "page" : undefined}
                >
                  <NavItemIcon icon={item.icon} className="w-3.5 h-3.5 shrink-0" />
                  <span>{item.name}</span>
                </Link>
              );
            })}

            {/* More Dropdown */}
            <div
              className="relative"
              ref={dropdownRefs.more}
              onMouseEnter={() => setActiveDropdown("more")}
              onMouseLeave={() => setActiveDropdown(null)}
            >
              <button
                type="button"
                onClick={() => toggleDropdown("more")}
                aria-expanded={activeDropdown === "more"}
                aria-haspopup="true"
                className={`inline-flex items-center gap-1 px-1.5 min-[1400px]:px-2.5 py-1.5 rounded-md text-xs min-[1400px]:text-[13px] font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6265] focus-visible:ring-offset-1 ${
                  activeDropdown === "more"
                    ? "text-[#0A6265] dark:text-teal-300 bg-[#0A6265]/10 font-semibold"
                    : "text-slate-600 dark:text-slate-300 hover:text-[#193B42] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>More</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-200 ${
                    activeDropdown === "more" ? "rotate-180" : ""
                  }`}
                  aria-hidden="true"
                />
              </button>

              {activeDropdown === "more" && (
                <div className="absolute right-0 top-full pt-2 z-50">
                  <div className="w-72 max-w-[calc(100vw-2rem)] max-h-[min(420px,calc(100dvh-6rem))] overflow-y-auto overscroll-contain rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C2E] p-2 shadow-xl">
                    <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Platform &amp; Resources
                    </div>
                    <ul className="space-y-0.5">
                      {PUBLIC_MORE_LINKS.map((item) => {
                        const isMoreActive = pathname === item.href || pathname?.startsWith(`${item.href}/`);
                        return (
                          <li key={item.href}>
                            <Link
                              href={item.href}
                              onClick={() => setActiveDropdown(null)}
                              aria-current={isMoreActive ? "page" : undefined}
                              className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium transition-colors group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6265] ${
                                isMoreActive
                                  ? "bg-[#0A6265]/10 text-[#0A6265] dark:text-teal-300 font-semibold"
                                  : "text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-[#0A6265]"
                              }`}
                            >
                              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#0A6265]/10 text-[#0A6265] dark:text-teal-300 group-hover:bg-[#0A6265] group-hover:text-white transition-colors">
                                <MoreLinkIcon icon={item.icon} />
                              </span>
                              <span>{item.name}</span>
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </div>
              )}
            </div>
          </nav>

          {/* Right Header Controls */}
          <div className="flex items-center gap-1 min-[360px]:gap-2 sm:gap-2.5 shrink-0">
            {/* Search Button (Ctrl+K) */}
            <button
              type="button"
              onClick={() => {
                setActiveDropdown(null);
                setSeekOpen(true);
              }}
              aria-label="Search exams and study resources (Ctrl+K)"
              title="Search (Ctrl+K)"
              className="inline-flex h-8 min-[360px]:h-9 items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800/80 px-2 min-[360px]:px-2.5 text-xs font-medium text-slate-600 dark:text-slate-300 transition-colors hover:border-[#0A6265]/50 hover:text-slate-900 dark:hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6265]"
            >
              <Search className="h-4 w-4 text-[#0A6265] dark:text-teal-400" aria-hidden="true" />
              <span className="hidden md:inline xl:hidden min-[1400px]:inline text-slate-500 dark:text-slate-400">
                Search…
              </span>
              <kbd className="hidden lg:inline-flex xl:hidden min-[1400px]:inline-flex items-center rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-1.5 py-0.5 text-[10px] font-mono text-slate-400">
                Ctrl K
              </kbd>
            </button>

            {/* Support Messaging Interface */}
            <NavbarSupportMessaging listenForOpenEvent />

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={() => toggleTheme("global")}
              aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
              title={isDark ? "Switch to light mode" : "Switch to dark mode"}
              className="inline-flex h-8 w-8 min-[360px]:h-9 min-[360px]:w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 transition-colors hover:border-[#0A6265]/50 hover:text-[#0A6265] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6265]"
            >
              {isDark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
            </button>

            {/* Authenticated vs Unauthenticated Controls */}
            {!isAuthenticated ? (
              <div className="flex items-center gap-1.5 sm:gap-2">
                <Link
                  href="/auth/login"
                  className="inline-flex h-8 min-[360px]:h-9 items-center justify-center gap-1.5 rounded-lg border border-[#C58B43] bg-[#C58B43] hover:bg-[#A67232] hover:border-[#A67232] active:bg-[#8E6129] px-2.5 sm:px-3.5 text-xs font-semibold text-[#10262B] shadow-2xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C58B43] focus-visible:ring-offset-2 whitespace-nowrap shrink-0"
                >
                  <LogIn className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Log In</span>
                </Link>
                <Link
                  href="/auth/register"
                  className="hidden sm:inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#0A6265] hover:bg-[#193B42] px-3.5 text-xs font-semibold text-white shadow-2xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6265] focus-visible:ring-offset-2 whitespace-nowrap shrink-0"
                >
                  <UserPlus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Register</span>
                </Link>
                <Link
                  href="/exams"
                  className="hidden 2xl:inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#193B42] hover:bg-[#10262B] px-3.5 text-xs font-semibold text-white shadow-2xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#193B42] focus-visible:ring-offset-2 whitespace-nowrap shrink-0"
                >
                  <Compass className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Explore Exams</span>
                </Link>
              </div>
            ) : authUser ? (
              <div className="flex items-center">
                <UserAccountMenu avatarUrl={authUser.avatarUrl ?? null} />
              </div>
            ) : (
              <div
                className="relative hidden sm:block"
                ref={dropdownRefs.account}
                onMouseEnter={() => setActiveDropdown("account")}
                onMouseLeave={() => setActiveDropdown(null)}
              >
                <button
                  type="button"
                  onClick={() => toggleDropdown("account")}
                  aria-expanded={activeDropdown === "account"}
                  aria-haspopup="true"
                  className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#193B42] hover:bg-[#10262B] px-3.5 text-xs font-semibold text-white shadow-2xs transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6265]"
                >
                  <LayoutDashboard className="w-3.5 h-3.5 text-[#2DD4BF] shrink-0" aria-hidden="true" />
                  <span className="max-w-[110px] truncate whitespace-nowrap">
                    {displayName}
                  </span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 shrink-0 transition-transform ${
                      activeDropdown === "account" ? "rotate-180" : ""
                    }`}
                    aria-hidden="true"
                  />
                </button>

                {activeDropdown === "account" && (
                  <div className="absolute right-0 top-full pt-2 z-50">
                    <div className="w-64 max-w-[calc(100vw-2rem)] max-h-[calc(100dvh-5.5rem)] overflow-y-auto overscroll-contain rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C2E] p-2 shadow-xl">
                      <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-800">
                        <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {displayName}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {displayEmail}
                        </p>
                      </div>

                      <div className="py-1.5">
                        <Link
                          href="/learner"
                          onClick={() => setActiveDropdown(null)}
                          className="flex items-center justify-between rounded-xl px-3 py-2 text-xs font-bold text-white bg-[#0A6265] hover:bg-[#193B42] mb-2 mx-1 shadow-xs transition-colors"
                        >
                          <span className="flex items-center gap-1.5">
                            <LayoutDashboard className="w-3.5 h-3.5" aria-hidden="true" />
                            Learner Dashboard
                          </span>
                          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </Link>
                        <p className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Exam Tracks
                        </p>
                        <ul className="space-y-0.5 max-h-52 overflow-y-auto">
                          {programs.length > 0
                            ? programs.map((program) => {
                                const dest = QUIZNURSE_NAV_DESTINATIONS[program.segment ?? ""];
                                if (!dest) return null;
                                return (
                                  <li key={program.guidId}>
                                    <Link
                                      href={dest.href}
                                      onClick={() => setActiveDropdown(null)}
                                      className="flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[#0A6265] transition-colors"
                                    >
                                      <span>{dest.label}</span>
                                      <ArrowRight className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                                    </Link>
                                  </li>
                                );
                              })
                            : FALLBACK_DASHBOARDS.map((d) => (
                                <li key={d.slug}>
                                  <Link
                                    href={d.href}
                                    onClick={() => setActiveDropdown(null)}
                                    className="flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[#0A6265] transition-colors"
                                  >
                                    <span>{d.name}</span>
                                    <ArrowRight className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                                  </Link>
                                </li>
                              ))}
                        </ul>
                      </div>

                      <div className="border-t border-slate-100 dark:border-slate-800 pt-1.5 space-y-0.5">
                        <Link
                          href="/pages/actions"
                          onClick={() => setActiveDropdown(null)}
                          className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Compass className="w-3.5 h-3.5 text-[#0A6265]" aria-hidden="true" />
                          <span>Study Tracks Hub</span>
                        </Link>
                        <Link
                          href="/pages/contact-us"
                          onClick={() => setActiveDropdown(null)}
                          className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Mail className="w-3.5 h-3.5 text-[#0A6265]" aria-hidden="true" />
                          <span>Contact Support</span>
                        </Link>
                        <Link
                          href="/auth/logout"
                          onClick={() => setActiveDropdown(null)}
                          className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                        >
                          <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Sign Out</span>
                        </Link>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Mobile Hamburger Button */}
            <button
              type="button"
              data-testid="public-navbar-mobile-toggle"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={mobileMenuOpen}
              className="xl:hidden inline-flex h-8 w-8 min-[360px]:h-9 min-[360px]:w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6265]"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Drawer Backdrop and Slide-Over Navigation */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-[60] xl:hidden" role="dialog" aria-modal="true" aria-label="QuizNurse Navigation Menu">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs transition-opacity"
            onClick={() => setMobileMenuOpen(false)}
          />

          <div className="fixed top-0 right-0 bottom-0 z-50 w-full max-w-xs max-h-[100dvh] bg-white dark:bg-[#0F172A] border-l border-slate-200 dark:border-slate-800 p-5 shadow-2xl flex flex-col justify-between overflow-y-auto overscroll-contain">
            <div className="space-y-5">
              <div className="flex items-center justify-between pb-3.5 border-b border-slate-200 dark:border-slate-800">
                <QuizNurseLogo size="sm" variant="full" />
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close menu"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6265]"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>

              <nav className="flex flex-col space-y-1" aria-label="Mobile Navigation">
                {PUBLIC_NAV_ITEMS.map((item) => {
                  const isActive = isPublicNavItemActive(pathname, item.href, item.external);

                  const classes = `flex min-h-[44px] items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6265] ${
                    isActive
                      ? "bg-[#0A6265]/10 text-[#0A6265] dark:text-teal-300 font-bold"
                      : "text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                  }`;

                  const inner = (
                    <>
                      <span className="flex items-center gap-2.5 min-w-0">
                        <NavItemIcon
                          icon={item.icon}
                          className={`w-4 h-4 shrink-0 ${isActive ? "text-[#0A6265] dark:text-teal-300" : "text-slate-400"}`}
                        />
                        <span className="truncate">{item.name}</span>
                      </span>
                      {item.external ? (
                        <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                      ) : (
                        <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                      )}
                    </>
                  );

                  if (item.external) {
                    return (
                      <a
                        key={item.name}
                        href={item.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => setMobileMenuOpen(false)}
                        className={classes}
                      >
                        {inner}
                      </a>
                    );
                  }

                  return (
                    <Link
                      key={item.name}
                      href={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                      aria-current={isActive ? "page" : undefined}
                      className={classes}
                    >
                      {inner}
                    </Link>
                  );
                })}

                {/* Collapsible More Resources & Support in Mobile Drawer */}
                <div className="pt-3 mt-2 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setMobileMoreOpen((prev) => !prev)}
                    aria-expanded={mobileMoreOpen}
                    className="flex w-full min-h-[44px] items-center justify-between px-3.5 py-2 rounded-xl text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <span>More Resources &amp; Support</span>
                    <ChevronDown
                      className={`w-4 h-4 transition-transform ${mobileMoreOpen ? "rotate-180" : ""}`}
                      aria-hidden="true"
                    />
                  </button>
                  {(mobileMoreOpen ? PUBLIC_MORE_LINKS : PUBLIC_MORE_LINKS.slice(0, 6)).map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex min-h-[40px] items-center justify-between px-3.5 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <span className="flex items-center gap-2.5">
                        <span className="text-[#0A6265] dark:text-teal-400">
                          <MoreLinkIcon icon={item.icon} />
                        </span>
                        <span>{item.name}</span>
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                    </Link>
                  ))}
                  {!mobileMoreOpen && (
                    <button
                      type="button"
                      onClick={() => setMobileMoreOpen(true)}
                      className="w-full px-3.5 py-1.5 text-left text-[11px] font-semibold text-[#0A6265] dark:text-teal-300 hover:underline"
                    >
                      Show all {PUBLIC_MORE_LINKS.length} resources
                    </button>
                  )}
                </div>
              </nav>
            </div>

            <div className="pt-5 mt-5 border-t border-slate-200 dark:border-slate-800 space-y-3">
              {!isAuthenticated ? (
                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <Link
                      href="/auth/login"
                      onClick={() => setMobileMenuOpen(false)}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#C58B43] bg-[#C58B43] hover:bg-[#A67232] text-xs font-semibold text-[#10262B]"
                    >
                      <LogIn className="w-3.5 h-3.5" aria-hidden="true" /> Log In
                    </Link>
                    <Link
                      href="/auth/register"
                      onClick={() => setMobileMenuOpen(false)}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#0A6265] hover:bg-[#193B42] text-xs font-semibold text-white"
                    >
                      <UserPlus className="w-3.5 h-3.5" aria-hidden="true" /> Register
                    </Link>
                  </div>
                  <Link
                    href="/exams"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[#193B42] hover:bg-[#10262B] text-xs font-semibold text-white"
                  >
                    Explore Exams
                  </Link>
                </div>
              ) : (
                <div className="space-y-2">
                  {authUser && (
                    <div className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-100/80 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                      <UserAvatar name={displayName} avatarUrl={authUser.avatarUrl ?? null} size="md" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold truncate">{displayName}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{displayEmail}</p>
                      </div>
                    </div>
                  )}
                  <Link
                    href={authUser?.role && authUser.role !== "Learner" ? "/admin" : "/learner"}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#193B42] text-xs font-semibold text-white"
                  >
                    <GraduationCap className="w-4 h-4 text-[#2DD4BF]" aria-hidden="true" />
                    {authUser?.role && authUser.role !== "Learner" ? "Workspace" : "Learner Dashboard"}
                  </Link>
                  <button
                    type="button"
                    onClick={async () => {
                      await signOut();
                      setMobileMenuOpen(false);
                    }}
                    className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-rose-200 dark:border-rose-900 text-xs font-semibold text-rose-600 dark:text-rose-400"
                  >
                    <LogOut className="w-3.5 h-3.5" aria-hidden="true" /> Sign Out
                  </button>
                </div>
              )}

              <div className="flex items-center justify-between text-xs text-slate-500 pt-2">
                <span className="flex items-center gap-1.5">
                  <Stethoscope className="w-3.5 h-3.5 text-[#0A6265]" aria-hidden="true" />
                  {APP_NAME} Platform
                </span>
                <Link
                  href="/explore"
                  onClick={() => setMobileMenuOpen(false)}
                  className="text-[#0A6265] dark:text-teal-300 font-semibold hover:underline"
                >
                  Directory
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      <SeekModal open={seekOpen} onClose={() => setSeekOpen(false)} />
    </>
  );
}
