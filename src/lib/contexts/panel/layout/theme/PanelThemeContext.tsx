"use client";

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  ReactNode,
} from "react";
import {
  DEFAULT_PANEL_THEME,
  readStoredPanelTheme,
  resolveEffectiveTheme,
  writeStoredPanelTheme,
  type ThemeTarget,
  type ThemeValue,
} from "@/lib/theme/theme-storage";

export type { ThemeTarget, ThemeValue };

// Add leftSidebar and rightSidebar to the type
export type CustomColors = {
  navbar: string;
  leftSidebar: string;
  rightSidebar: string;
  content: string;
  footer: string;
  text: string; // Added text color
};

// Default Dashboard Colors — Canonical NURVIA Design System
export const DEFAULT_THEME_COLORS: CustomColors = {
  navbar: "#FFFFFF",
  leftSidebar: "#F8FAFC",
  rightSidebar: "#F8FAFC",
  content: "#FFFFFF",
  footer: "#F8FAFC",
  text: "#0F172A",
};

export const USER_CUSTOM_COLORS_KEY = "userCustomColors";

interface ThemeContextType {
  theme: Record<ThemeTarget, ThemeValue>;
customColors: CustomColors | null;
  setTheme: (target: ThemeTarget, value: ThemeValue) => void;
  setCustomColors: (colors: Partial<CustomColors>) => void;
  resetCustomColors: () => void;
  toggleTheme: (target: ThemeTarget) => void;
}

const defaultTheme: Record<ThemeTarget, ThemeValue> = { ...DEFAULT_PANEL_THEME };


const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider = ({ children }: { children: ReactNode }) => {
  const [theme, setThemeState] = useState<Record<ThemeTarget, ThemeValue>>(defaultTheme);
  const [customColors, setCustomColorsState] = useState<CustomColors | null>(null);
  const hasHydrated = useRef(false);

  const effectiveColors: CustomColors = customColors ?? DEFAULT_THEME_COLORS;

  // Load persisted settings and listen for cross-tab storage updates
  useEffect(() => {
    let safeStorage: Storage | null = null;
    try {
      safeStorage = window.localStorage;
    } catch {
      safeStorage = null;
    }

    const hydratedTheme = readStoredPanelTheme(safeStorage);
    hasHydrated.current = true;
    setThemeState(hydratedTheme);

    if (safeStorage) {
      try {
        const rawColors = safeStorage.getItem(USER_CUSTOM_COLORS_KEY);
        if (rawColors) {
          const parsed = JSON.parse(rawColors);
          if (parsed && typeof parsed === "object") {
            setCustomColorsState({ ...DEFAULT_THEME_COLORS, ...parsed });
          }
        }
      } catch {
        // Ignore malformed custom colors or storage restrictions
      }
    }

    const onStorage = (e: StorageEvent) => {
      if (e.key === "theme" || e.key === "nurvia_theme" || e.key === null) {
        try {
          setThemeState(readStoredPanelTheme(window.localStorage));
        } catch {
          // Ignore storage restriction
        }
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const getSystemPrefersDark = (): boolean => {
    if (typeof window !== "undefined" && window.matchMedia) {
      return window.matchMedia("(prefers-color-scheme: dark)").matches;
    }
    return false;
  };

  // Save and apply theme
  useEffect(() => {
    if (!hasHydrated.current) return;

    const root = document.documentElement;
    const effectiveTheme = resolveEffectiveTheme(theme.global, getSystemPrefersDark());

    // Apply global theme classes
    root.classList.remove("light", "dark");
    root.classList.add(effectiveTheme);
    document.body.dataset.theme = effectiveTheme;

    // Define proper fallback light/dark colors for all components
    const lightColors: Record<keyof CustomColors, string> = {
      navbar: "#FFFFFF",
      leftSidebar: "#F8FAFC",
      rightSidebar: "#F8FAFC",
      content: "#FFFFFF",
      footer: "#F8FAFC",
      text: "#0F172A",
    };

    const darkColors: Record<keyof CustomColors, string> = {
      navbar: "#0F172A",
      leftSidebar: "#0F172A",
      rightSidebar: "#111C2E",
      content: "#0B1220",
      footer: "#0F172A",
      text: "#F8FAFC",
    };

    // Apply component-specific background and text colors
    const components: (keyof CustomColors)[] = ["navbar", "leftSidebar", "rightSidebar", "content", "footer"];
    for (const key of components) {
const componentTheme =
  theme.global === "default"
    ? "default"
    : theme[key as ThemeTarget] === "system"
      ? effectiveTheme
      : theme[key as ThemeTarget];

      if (componentTheme === "default") {
        root.style.setProperty(`--${key}-bg`, DEFAULT_THEME_COLORS[key]);
      } else if (componentTheme === "custom") {
      root.style.setProperty(`--${key}-bg`, effectiveColors[key]);
      } else if (componentTheme === "light") {
        root.style.setProperty(`--${key}-bg`, lightColors[key]);
      } else if (componentTheme === "dark") {
        root.style.setProperty(`--${key}-bg`, darkColors[key]);
      }

    }

    
    // Apply global text color and content text color
    const resolvedText =
      theme.global === "custom"
        ? effectiveColors.text
        : theme.global === "default"
          ? DEFAULT_THEME_COLORS.text
          : theme.global === "dark"
            ? "#F8FAFC"
            : "#0F172A";
    root.style.setProperty("--text-color", resolvedText);
    root.style.setProperty("--content-text", resolvedText);


    // Save to localStorage (canonical "theme" + synchronized "nurvia_theme")
    try {
      writeStoredPanelTheme(window.localStorage, theme, effectiveTheme);
    } catch {
      // Ignore storage restriction
    }
}, [theme, customColors, effectiveColors]);

  const setTheme = (target: ThemeTarget, value: ThemeValue) => {
    setThemeState((prev) => ({ ...prev, [target]: value }));
  };

  const setCustomColors = (colors: Partial<CustomColors>) => {
  setCustomColorsState((prev) => {
    const updated = { ...(prev ?? DEFAULT_THEME_COLORS), ...colors };
    try {
      localStorage.setItem(USER_CUSTOM_COLORS_KEY, JSON.stringify(updated));
    } catch {
      // Ignore storage restriction
    }
    return updated;
  });
};


const resetCustomColors = () => {
  try {
    localStorage.removeItem(USER_CUSTOM_COLORS_KEY);
  } catch {
    // Ignore storage restriction
  }
  setCustomColorsState(null);
};


  const toggleTheme = (target: ThemeTarget) => {
    const current = theme[target];
    const effective = target === "global"
      ? resolveEffectiveTheme(current, getSystemPrefersDark())
      : current;
    const next = effective === "dark" ? "light" : "dark";
    setTheme(target, next);
  };

  return (
    <ThemeContext.Provider
      value={{
        theme,
        customColors,
        setTheme,
        setCustomColors,
        resetCustomColors,
        toggleTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useOptionalThemeContext = (): ThemeContextType | undefined => {
  return useContext(ThemeContext);
};

export const useThemeContext = (): ThemeContextType => {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useThemeContext must be used within ThemeProvider");
  return context;
};
