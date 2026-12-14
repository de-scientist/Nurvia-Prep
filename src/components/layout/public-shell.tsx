"use client";

import * as React from "react";
import Navbar from "@/app/(web)/includes/navbar";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { FloatingSupportButton } from "@/components/support/NavbarSupportMessaging";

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
  return (
    <div className="flex min-h-[100dvh] flex-col bg-background text-foreground">
      <Navbar />
      <main className="flex-1">{children}</main>
      <SiteFooter />
      <FloatingSupportButton />
    </div>
  );
}
