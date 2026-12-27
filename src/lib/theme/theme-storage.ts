export type ThemeTarget = "global" | "navbar" | "leftSidebar" | "rightSidebar" | "content" | "footer";
export type ThemeValue = "default" | "light" | "dark" | "custom" | "system";

export const CANONICAL_THEME_KEY = "theme";
export const LEGACY_THEME_KEY = "nurvia_theme";

export const DEFAULT_PANEL_THEME: Record<ThemeTarget, ThemeValue> = {
  global: "default",
  navbar: "default",
  leftSidebar: "default",
  rightSidebar: "default",
  content: "default",
  footer: "default",
};

const VALID_THEME_VALUES = new Set<ThemeValue>(["default", "light", "dark", "custom", "system"]);

function isValidThemeValue(v: unknown): v is ThemeValue {
  return typeof v === "string" && VALID_THEME_VALUES.has(v as ThemeValue);
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

/**
 * Reads and migrates persisted theme state with deterministic precedence:
 * 1. Canonical JSON object in `localStorage["theme"]` (if `global` is explicitly set, i.e. not "default").
 * 2. Legacy raw string `"light" | "dark" | "system"` in `localStorage["theme"]`.
 * 3. Legacy `localStorage["nurvia_theme"]` (`"light" | "dark"`), including when canonical `global` is still `"default"`.
 * 4. `DEFAULT_PANEL_THEME` fallback.
 */
export function readStoredPanelTheme(storage: StorageLike | null | undefined): Record<ThemeTarget, ThemeValue> {
  const merged: Record<ThemeTarget, ThemeValue> = { ...DEFAULT_PANEL_THEME };
  if (!storage) return merged;

  let rawTheme: string | null = null;
  let rawLegacy: string | null = null;
  try {
    rawTheme = storage.getItem(CANONICAL_THEME_KEY);
    rawLegacy = storage.getItem(LEGACY_THEME_KEY);
  } catch {
    return merged;
  }

  if (rawTheme === "light" || rawTheme === "dark" || rawTheme === "system") {
    merged.global = rawTheme;
    return merged;
  }

  if (rawTheme) {
    try {
      const parsed = JSON.parse(rawTheme);
      if (parsed && typeof parsed === "object") {
        (Object.keys(merged) as ThemeTarget[]).forEach((key) => {
          const val = (parsed as Record<string, unknown>)[key];
          if (isValidThemeValue(val)) {
            merged[key] = val;
          }
        });
      }
    } catch {
      // Ignore malformed JSON
    }
  }

  if (merged.global === "default" && (rawLegacy === "dark" || rawLegacy === "light")) {
    merged.global = rawLegacy;
  }

  return merged;
}

export function resolveEffectiveTheme(globalTheme: ThemeValue, prefersDark: boolean): "light" | "dark" {
  if (globalTheme === "system") {
    return prefersDark ? "dark" : "light";
  }
  if (globalTheme === "dark") {
    return "dark";
  }
  return "light";
}

export function writeStoredPanelTheme(
  storage: StorageLike | null | undefined,
  theme: Record<ThemeTarget, ThemeValue>,
  effectiveTheme: "light" | "dark"
): void {
  if (!storage) return;
  try {
    storage.setItem(CANONICAL_THEME_KEY, JSON.stringify(theme));
    storage.setItem(LEGACY_THEME_KEY, effectiveTheme);
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

/**
 * Inline pre-hydration script to apply persisted `light`/`dark` class before first paint.
 * Mirrors `readStoredPanelTheme` + `resolveEffectiveTheme` without external imports.
 */
export const THEME_PREHYDRATION_SCRIPT = `(function(){try{var t=localStorage.getItem("theme"),l=localStorage.getItem("nurvia_theme"),g="default";if(t==="light"||t==="dark"||t==="system"){g=t;}else if(t){try{var p=JSON.parse(t);if(p&&typeof p==="object"&&typeof p.global==="string"){g=p.global;}}catch(e){}}if(g==="default"&&(l==="dark"||l==="light")){g=l;}var d=g==="dark"||(g==="system"&&window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches);var r=document.documentElement;r.classList.remove("light","dark");r.classList.add(d?"dark":"light");}catch(e){}})();`;
