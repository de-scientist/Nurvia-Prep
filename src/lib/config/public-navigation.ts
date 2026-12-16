import { ROUTES } from "@/lib/routes";

export type PublicNavIconKey =
  | "home"
  | "exams"
  | "study"
  | "care-plans"
  | "mark-k"
  | "faq"
  | "nclex"
  | "ati-teas"
  | "hesi-a2";

export type PublicMoreIconKey =
  | "briefcase"
  | "file"
  | "search"
  | "info"
  | "helping-hand"
  | "mail"
  | "help-circle"
  | "star"
  | "heart"
  | "users"
  | "video"
  | "users-round"
  | "file-text"
  | "shield";

export interface PublicNavItem {
  name: string;
  href: string;
  icon: PublicNavIconKey;
  external?: boolean;
}

export interface PublicMoreLink {
  name: string;
  href: string;
  icon: PublicMoreIconKey;
  description?: string;
}

/**
 * Authoritative primary navigation items for the shared QuizNurse public navbar.
 * Matches the standardized HESI A2 public navigation order and destinations.
 */
export const PUBLIC_NAV_ITEMS: PublicNavItem[] = [
  { name: "Home", href: ROUTES.home, icon: "home" },
  { name: "Exams", href: ROUTES.exams, icon: "exams" },
  { name: "Study", href: ROUTES.study, icon: "study" },
  { name: "Care Plans", href: ROUTES.carePlans, icon: "care-plans" },
  { name: "Mark K.", href: ROUTES.markK, icon: "mark-k" },
  { name: "FAQ", href: ROUTES.faq, icon: "faq" },
  { name: "NCLEX", href: ROUTES.nclexExternal, icon: "nclex", external: true },
  { name: "ATI TEAS", href: ROUTES.teas, icon: "ati-teas" },
  { name: "HESI A2", href: ROUTES.hesiA2, icon: "hesi-a2" },
];

/**
 * Authoritative secondary QuizNurse destinations rendered inside the "More" menu.
 * All links resolve to QuizNurse-branded pages.
 */
export const PUBLIC_MORE_LINKS: PublicMoreLink[] = [
  { name: "All Exam Tracks", href: "/pages/entrance", icon: "briefcase" },
  { name: "Resource Directory", href: "/pages/resources", icon: "file" },
  { name: "Advanced Search", href: "/pages/seek", icon: "search" },
  { name: "About Us", href: "/pages/about-us", icon: "info" },
  { name: "How We Help", href: "/pages/documentation", icon: "helping-hand" },
  { name: "Contact Us", href: "/pages/contact-us", icon: "mail" },
  { name: "Frequently Asked Questions", href: "/pages/faqs", icon: "help-circle" },
  { name: "Reviews & Testimonials", href: "/pages/reviews", icon: "star" },
  { name: "Our Values", href: "/pages/values", icon: "heart" },
  { name: "Our Team", href: "/pages/team", icon: "users" },
  { name: "Live Sessions", href: "/pages/live-sessions", icon: "video" },
  { name: "Community Forum", href: "/forum", icon: "users-round" },
  { name: "Social Study Groups", href: "/pages/social-groups", icon: "users-round" },
  { name: "Blog & Articles", href: "/pages/blogs", icon: "file-text" },
  { name: "Terms of Service", href: "/pages/terms-of-service", icon: "file-text" },
  { name: "Privacy Policy", href: "/pages/privacy-policy", icon: "shield" },
];

export const SEGMENT_DASHBOARD_MAP: Record<string, string> = {
  ATI_TEAS: "ati-teas",
  HESI_A2: "hesi-a2",
  PRE_NURSING: "pre-nursing",
  RN_NURSING: "rn-nursing",
  LPN_NURSING: "lpn-nursing",
  NCLEX_RN: "nclex-rn",
  NCLEX_PN: "nclex-pn",
  CERTIFICATION: "certification",
};

export const QUIZNURSE_NAV_DESTINATIONS: Record<string, { label: string; href: string }> = {
  RN_NURSING: { label: "RN Nursing Exams", href: "/learner/library?track=RN" },
  LPN_NURSING: { label: "LPN Nursing Exams", href: "/learner/library?track=PN_LPN" },
  ATI_TEAS: { label: "ATI TEAS", href: "/teas" },
  HESI_A2: { label: "HESI A2", href: "/pages/exams/hesi-a2" },
};

export const FALLBACK_DASHBOARDS = [
  { name: "RN Nursing Exams", slug: "rn-nursing", href: "/learner/library?track=RN" },
  { name: "LPN Nursing Exams", slug: "lpn-nursing", href: "/learner/library?track=PN_LPN" },
  { name: "ATI TEAS", slug: "ati-teas", href: "/teas" },
  { name: "HESI A2", slug: "hesi-a2", href: "/pages/exams/hesi-a2" },
];

export function isPublicNavItemActive(
  pathname: string | null | undefined,
  href: string,
  external?: boolean
): boolean {
  if (external || !pathname) return false;
  if (href === "/") return pathname === "/";
  if (href === ROUTES.teas && pathname.startsWith("/pages/exams/ati-teas")) {
    return true;
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}
