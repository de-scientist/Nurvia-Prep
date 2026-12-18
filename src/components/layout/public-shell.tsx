"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import Navbar from "@/app/(web)/includes/navbar";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { FloatingSupportButton } from "@/components/support/NavbarSupportMessaging";
import { useOptionalAuth } from "@/components/auth/auth-provider";
import { LearnerShell } from "@/components/layout/learner-shell";

const PublicShellPresenceContext = React.createContext(false);

/**
 * Marks an ancestor layout (e.g. `(web)/layout.tsx`) as already providing the
 * public Navbar and Footer so nested `PublicShell` / `AuthShell` wrappers do
 * not mount a duplicate header or footer.
 */
export function PublicShellPresenceProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <PublicShellPresenceContext.Provider value={true}>
      {children}
    </PublicShellPresenceContext.Provider>
  );
}

interface PublicShellProps {
  children: React.ReactNode;
  /**
   * When true, authenticated learners (and superadmins) retain the LearnerShell
   * sidebar and authenticated navigation while unauthenticated visitors see the
   * public Navbar and SiteFooter. NCLEX routes are always excluded.
   */
  learnerSidebar?: boolean;
}

/**
 * Shared layout shell for public QuizNurse pages.
 * Renders the standardized public Navbar (with icons, More dropdown, search,
 * theme toggle, and auth-aware account navigation), main content, SiteFooter,
 * and support messaging trigger.
 */
export function PublicShell({ children, learnerSidebar = false }: PublicShellProps) {
  const hasOuterPublicShell = React.useContext(PublicShellPresenceContext);
  const optionalAuth = useOptionalAuth();
  const pathname = usePathname();

  if (hasOuterPublicShell) {
    return <>{children}</>;
  }

  const isNclexRoute = Boolean(
    pathname && (pathname === "/nclex" || pathname.startsWith("/nclex/"))
  );
  const role = optionalAuth?.user?.role?.trim().toLowerCase() ?? "";
  const shouldUseLearnerShell =
    learnerSidebar &&
    !isNclexRoute &&
    optionalAuth?.status === "authenticated" &&
    Boolean(optionalAuth.user) &&
    (role === "learner" || role === "superadmin");

  if (shouldUseLearnerShell) {
    return <LearnerShell allowPublic>{children}</LearnerShell>;
  }

  return (
    <PublicShellPresenceProvider>
      <div className="flex min-h-[100dvh] flex-col bg-background text-foreground">
        <Navbar />
        <main className="flex-1">{children}</main>
        <SiteFooter reserveFloatingSupportSpace={pathname === "/"} />
        <FloatingSupportButton />
      </div>
    </PublicShellPresenceProvider>
  );
}
