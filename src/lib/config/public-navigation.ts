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
  | "shield"
  | "stethoscope"
  | "clipboard-check"
  | "book-open"
  | "compass"
  | "shield-check"
  | "message-square"
  | "scale";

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
 * Authoritative footer links — single source of truth for SiteFooter.
 * Must contain only these 15 approved links in this exact order.
 */
export const FOOTER_LINKS: PublicMoreLink[] = [
  { name: "RN Exam Prep", href: "/nursing-exams/rn", icon: "stethoscope" },
  { name: "LPN Exam Prep", href: "/nursing-exams/lpn", icon: "heart" },
  { name: "Question Bank", href: "/nursing-qbank", icon: "clipboard-check" },
  { name: "Study Guides", href: "/study-guides", icon: "book-open" },
  { name: "Blog", href: "/blog", icon: "file-text" },
  { name: "About Us", href: "/pages/about-us", icon: "info" },
  { name: "How It Works", href: "/pages/documentation", icon: "compass" },
  { name: "Editorial Policy", href: "/editorial-policy", icon: "shield-check" },
  { name: "Reviews", href: "/pages/reviews", icon: "star" },
  { name: "Message Support", href: "/pages/heed/relative", icon: "message-square" },
  { name: "Community Forum", href: "/forum", icon: "users-round" },
  { name: "FAQs", href: "/pages/faqs", icon: "help-circle" },
  { name: "Contact Us", href: "/pages/contact-us", icon: "mail" },
  { name: "Privacy Policy", href: "/privacy", icon: "shield" },
  { name: "Terms of Service", href: "/terms", icon: "scale" },
];

export const FOOTER_COPYRIGHT =
  "© 2026 QuizNurse. All rights reserved. Professional Nursing Examination Preparation.";

export const FOOTER_DISCLAIMER =
  "QuizNurse is an independent educational prep platform and is not affiliated with or endorsed by ATI, HESI, or NCSBN. Rationales are intended solely for academic study.";

const INTERNAL_SITE_HOSTS = new Set([
  "www.quiznurse.com",
  "quiznurse.com",
  "localhost",
  "127.0.0.1",
]);

const ROUTE_ALIAS_MAP: Record<string, string> = {
  "/pages/faqs": "/faq",
  "/pages/exams/ati-teas": "/teas",
  "/pages/privacy-policy": "/privacy",
  "/pages/terms-of-service": "/terms",
  "/pages/blogs": "/blog",
  "/pages/social-groups": "/forum",
  "/study-guide": "/study-guides",
};

/**
 * Normalizes a navigation destination URL or path for reliable deduplication:
 * - Resolves QuizNurse origins to relative internal paths
 * - Strips hash fragments and trailing slashes (preserving root "/")
 * - Lowercases paths and maps known equivalent route aliases
 */
export function normalizeDestination(href: string): string {
  const trimmed = href.trim();
  if (!trimmed) return "";

  let pathWithQuery = trimmed;

  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      const host = parsed.hostname.toLowerCase();
      if (INTERNAL_SITE_HOSTS.has(host)) {
        pathWithQuery = `${parsed.pathname}${parsed.search}`;
      } else {
        const extPath =
          parsed.pathname.length > 1
            ? parsed.pathname.replace(/\/+$/, "")
            : parsed.pathname || "/";
        return `${parsed.protocol.toLowerCase()}//${host}${extPath.toLowerCase()}${parsed.search}`;
      }
    } catch {
      pathWithQuery = trimmed;
    }
  }

  const withoutHash = pathWithQuery.split("#")[0] ?? "";
  const qIndex = withoutHash.indexOf("?");
  const rawPath = qIndex >= 0 ? withoutHash.slice(0, qIndex) : withoutHash;
  const rawSearch = qIndex >= 0 ? withoutHash.slice(qIndex) : "";

  let normalizedPath = rawPath.startsWith("/") ? rawPath : `/${rawPath}`;
  normalizedPath = normalizedPath.toLowerCase();
  if (normalizedPath.length > 1) {
    normalizedPath = normalizedPath.replace(/\/+$/, "");
  }

  normalizedPath = ROUTE_ALIAS_MAP[normalizedPath] ?? normalizedPath;

  const normalizedSearch = rawSearch === "?" ? "" : rawSearch;
  return `${normalizedPath}${normalizedSearch}`;
}

/**
 * Filters secondary More dropdown links so no destination already present
 * in primary navigation (`navItems`) appears again in More.
 */
export function getUniqueMoreLinks(
  navItems: PublicNavItem[] = PUBLIC_NAV_ITEMS,
  moreLinks: PublicMoreLink[] = FOOTER_LINKS
): PublicMoreLink[] {
  const normalizedPrimaryDestinations = new Set(
    navItems.map((item) => normalizeDestination(item.href)).filter(Boolean)
  );
  const seenMoreDestinations = new Set<string>();

  return moreLinks.filter((item) => {
    const normalized = normalizeDestination(item.href);
    if (!normalized) return false;
    if (normalizedPrimaryDestinations.has(normalized)) return false;
    if (seenMoreDestinations.has(normalized)) return false;
    seenMoreDestinations.add(normalized);
    return true;
  });
}

/**
 * Authoritative secondary QuizNurse destinations rendered inside the "More" menu.
 * Derived from FOOTER_LINKS with primary navigation destinations deduplicated.
 */
export const PUBLIC_MORE_LINKS: PublicMoreLink[] = getUniqueMoreLinks(
  PUBLIC_NAV_ITEMS,
  FOOTER_LINKS
);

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
