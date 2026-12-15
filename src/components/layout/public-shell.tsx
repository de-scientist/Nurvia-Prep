"use client";

import * as React from "react";
import Navbar from "@/app/(web)/includes/navbar";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { FloatingSupportButton } from "@/components/support/NavbarSupportMessaging";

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
}

/**
 * Shared layout shell for public QuizNurse pages.
 * Renders the standardized public Navbar (with icons, More dropdown, search,
 * theme toggle, and auth-aware account navigation), main content, SiteFooter,
 * and support messaging trigger.
 */
export function PublicShell({ children }: PublicShellProps) {
  const hasOuterPublicShell = React.useContext(PublicShellPresenceContext);
  if (hasOuterPublicShell) {
    return <>{children}</>;
  }

  return (
    <PublicShellPresenceProvider>
      <div className="flex min-h-[100dvh] flex-col bg-background text-foreground">
        <Navbar />
        <main className="flex-1">{children}</main>
        <SiteFooter />
        <FloatingSupportButton />
      </div>
    </PublicShellPresenceProvider>
  );
}
