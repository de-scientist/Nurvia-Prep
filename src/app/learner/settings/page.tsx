"use client";

import * as React from "react";
import Link from "next/link";
import { LearnerShell } from "@/components/layout/learner-shell";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Shield, User, Bell } from "lucide-react";
import { useOptionalThemeContext } from "@/lib/contexts/panel/layout/theme/PanelThemeContext";
import {
  readStoredPanelTheme,
  resolveEffectiveTheme,
  writeStoredPanelTheme,
} from "@/lib/theme/theme-storage";

type ThemeMode = "light" | "dark" | "system";

function applyThemePreference(mode: ThemeMode) {
  if (typeof window === "undefined") return;
  const prefersDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
  const effective = resolveEffectiveTheme(mode, prefersDark);
  let safeStorage: Storage | null = null;
  try {
    safeStorage = window.localStorage;
  } catch {
    safeStorage = null;
  }
  const current = readStoredPanelTheme(safeStorage);
  writeStoredPanelTheme(safeStorage, { ...current, global: mode }, effective);
  const root = document.documentElement;
  root.classList.toggle("dark", effective === "dark");
  root.classList.toggle("light", effective === "light");
}

export default function SettingsPage() {
  const themeCtx = useOptionalThemeContext();
  const [theme, setTheme] = React.useState<ThemeMode>("light");
  const [message, setMessage] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (themeCtx) {
      const g = themeCtx.theme.global;
      if (g === "light" || g === "dark" || g === "system") {
        setTheme(g);
      } else {
        setTheme("light");
      }
      return;
    }
    try {
      const stored = readStoredPanelTheme(window.localStorage);
      if (stored.global === "light" || stored.global === "dark" || stored.global === "system") {
        setTheme(stored.global);
      }
    } catch {
      // Ignore storage restriction
    }
  }, [themeCtx]);

  const handleThemeChange = (nextTheme: ThemeMode) => {
    setTheme(nextTheme);
    if (themeCtx) {
      themeCtx.setTheme("global", nextTheme);
    } else {
      applyThemePreference(nextTheme);
    }
    setMessage(`Display theme updated to ${nextTheme}.`);
  };

  return (
    <LearnerShell>
      <div className="mx-auto max-w-2xl space-y-5 min-w-0">
        <div className="space-y-1">
          <h1 className="font-brand text-2xl font-bold text-foreground sm:text-3xl">Settings</h1>
          <p className="text-sm text-foreground-secondary">Manage your display preferences and access account security tools.</p>
        </div>

        <nav aria-label="Settings sections" className="flex flex-nowrap items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          <Link
            href="/learner/settings"
            className="whitespace-nowrap shrink-0 rounded-full border border-brand-teal bg-brand-teal/10 px-3.5 py-2 text-xs font-semibold text-brand-teal"
          >
            General
          </Link>
          <Link
            href="/learner/settings/security"
            className="whitespace-nowrap shrink-0 rounded-full border border-border bg-surface px-3.5 py-2 text-xs font-semibold text-foreground-secondary hover:text-foreground"
          >
            Security
          </Link>
          <Link
            href="/learner/profile"
            className="whitespace-nowrap shrink-0 rounded-full border border-border bg-surface px-3.5 py-2 text-xs font-semibold text-foreground-secondary hover:text-foreground"
          >
            Profile
          </Link>
          <Link
            href="/learner/notifications"
            className="whitespace-nowrap shrink-0 rounded-full border border-border bg-surface px-3.5 py-2 text-xs font-semibold text-foreground-secondary hover:text-foreground"
          >
            Server Inbox
          </Link>
        </nav>

        {message && (
          <Alert variant="default" role="status">
            <AlertDescription>{message}</AlertDescription>
          </Alert>
        )}

        <section className="rounded-xl border border-border bg-surface p-4 sm:p-6 space-y-5 min-w-0">
          <div className="space-y-3">
            <h2 className="text-base sm:text-lg font-semibold text-foreground">Display Preferences</h2>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-border p-3.5 sm:p-4">
              <div className="min-w-0">
                <Label htmlFor="theme" className="font-medium">Color Theme</Label>
                <p className="text-xs sm:text-sm text-foreground-secondary">Choose your preferred color scheme for this browser</p>
              </div>
              <select
                id="theme"
                value={theme}
                onChange={(e) => handleThemeChange(e.target.value as ThemeMode)}
                className="min-h-[44px] sm:min-h-[38px] w-full sm:w-auto sm:min-w-[140px] rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
              >
                <option value="system">System</option>
                <option value="light">Light</option>
                <option value="dark">Dark</option>
              </select>
            </div>
          </div>

          <div className="pt-2 space-y-3">
            <h2 className="text-base sm:text-lg font-semibold text-foreground">Account &amp; Security</h2>

            <div className="space-y-3">
              <div className="rounded-lg border border-border p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <User className="w-4 h-4 mt-1 text-brand-teal shrink-0" />
                  <div className="min-w-0">
                    <p className="font-medium text-sm">Profile &amp; Account Details</p>
                    <p className="text-xs text-foreground-secondary">Update your display name, biography, and nursing pathway</p>
                  </div>
                </div>
                <Link href="/learner/profile" className="w-full sm:w-auto shrink-0">
                  <Button variant="outline" size="sm" className="w-full sm:w-auto min-h-[44px] sm:min-h-[36px]">Manage Profile</Button>
                </Link>
              </div>

              <div className="rounded-lg border border-border p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <Shield className="w-4 h-4 mt-1 text-brand-teal shrink-0" />
                  <div className="min-w-0">
                    <p className="font-medium text-sm">Password, 2FA &amp; Sessions</p>
                    <p className="text-xs text-foreground-secondary">Change your password, configure two-factor authentication, or sign out all devices</p>
                  </div>
                </div>
                <Link href="/learner/settings/security" className="w-full sm:w-auto shrink-0">
                  <Button variant="outline" size="sm" className="w-full sm:w-auto min-h-[44px] sm:min-h-[36px]">Security Settings</Button>
                </Link>
              </div>

              <div className="rounded-lg border border-border p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <Bell className="w-4 h-4 mt-1 text-brand-teal shrink-0" />
                  <div className="min-w-0">
                    <p className="font-medium text-sm">Notifications &amp; Support Inbox</p>
                    <p className="text-xs text-foreground-secondary">View server notifications and support messages</p>
                  </div>
                </div>
                <Link href="/learner/notifications" className="w-full sm:w-auto shrink-0">
                  <Button variant="outline" size="sm" className="w-full sm:w-auto min-h-[44px] sm:min-h-[36px]">Open Inbox</Button>
                </Link>
              </div>
            </div>
          </div>
        </section>
      </div>
    </LearnerShell>
  );
}
