"use client";

import * as React from "react";
import { Moon, Sun } from "lucide-react";
import { Button } from "./button";
import { useOptionalThemeContext } from "@/lib/contexts/panel/layout/theme/PanelThemeContext";
import {
  readStoredPanelTheme,
  resolveEffectiveTheme,
  writeStoredPanelTheme,
} from "@/lib/theme/theme-storage";

export function ThemeToggle({ className }: { className?: string }) {
  const themeCtx = useOptionalThemeContext();
  const [isDark, setIsDark] = React.useState<boolean>(false);
  const [mounted, setMounted] = React.useState<boolean>(false);

  React.useEffect(() => {
    setMounted(true);

    let safeStorage: Storage | null = null;
    try {
      safeStorage = window.localStorage;
    } catch {
      safeStorage = null;
    }

    if (!themeCtx) {
      const stored = readStoredPanelTheme(safeStorage);
      const prefersDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
      const activeDark = resolveEffectiveTheme(stored.global, prefersDark) === "dark";
      setIsDark(activeDark);
      document.documentElement.classList.toggle("dark", activeDark);
      document.documentElement.classList.toggle("light", !activeDark);
    } else {
      setIsDark(document.documentElement.classList.contains("dark"));
    }

    const syncFromDom = () => {
      setIsDark(document.documentElement.classList.contains("dark"));
    };

    const observer = new MutationObserver(syncFromDom);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    window.addEventListener("storage", syncFromDom);

    return () => {
      observer.disconnect();
      window.removeEventListener("storage", syncFromDom);
    };
  }, [themeCtx]);

  const toggleTheme = () => {
    const nextDark = !isDark;
    const nextMode = nextDark ? "dark" : "light";
    setIsDark(nextDark);
    document.documentElement.classList.toggle("dark", nextDark);
    document.documentElement.classList.toggle("light", !nextDark);

    if (themeCtx) {
      themeCtx.setTheme("global", nextMode);
    } else {
      let safeStorage: Storage | null = null;
      try {
        safeStorage = window.localStorage;
      } catch {
        safeStorage = null;
      }
      const current = readStoredPanelTheme(safeStorage);
      writeStoredPanelTheme(safeStorage, { ...current, global: nextMode }, nextMode);
    }
  };

  if (!mounted) {
    return (
      <Button
        variant="ghost"
        size="icon"
        className={className}
        aria-label="Toggle theme placeholder"
      >
        <span className="w-5 h-5" />
      </Button>
    );
  }

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={toggleTheme}
      className={className}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      title={isDark ? "Light Mode" : "Dark Mode"}
    >
      {isDark ? (
        <Sun className="h-5 w-5 text-amber-400 transition-transform hover:rotate-45" />
      ) : (
        <Moon className="h-5 w-5 text-slate-600 transition-transform hover:-rotate-12 dark:text-slate-300" />
      )}
    </Button>
  );
}
