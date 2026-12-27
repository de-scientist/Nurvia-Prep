import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const repoRoot = process.cwd();
const themeStoragePath = path.join(repoRoot, "src", "lib", "theme", "theme-storage.ts");
const panelThemePath = path.join(repoRoot, "src", "lib", "contexts", "panel", "layout", "theme", "PanelThemeContext.tsx");
const themeTogglePath = path.join(repoRoot, "src", "components", "ui", "theme-toggle.tsx");
const settingsPagePath = path.join(repoRoot, "src", "app", "learner", "settings", "page.tsx");
const layoutPath = path.join(repoRoot, "src", "app", "layout.tsx");

function extractPrehydrationScript() {
  const src = fs.readFileSync(themeStoragePath, "utf8");
  const m = src.match(/export const THEME_PREHYDRATION_SCRIPT = `([^`]+)`;/);
  assert.ok(m, "THEME_PREHYDRATION_SCRIPT must be exported from theme-storage.ts");
  return m[1];
}

function runPrehydration(initialStorage = {}, prefersDark = false, throwStorage = false) {
  const store = new Map(Object.entries(initialStorage));
  const classes = new Set(["light"]);
  const localStorageMock = throwStorage
    ? {
        getItem() {
          throw new Error("SecurityError: storage blocked");
        },
        setItem() {
          throw new Error("SecurityError: storage blocked");
        },
      }
    : {
        getItem(k) {
          return store.has(k) ? store.get(k) : null;
        },
        setItem(k, v) {
          store.set(k, String(v));
        },
      };

  const script = extractPrehydrationScript();
  vm.runInNewContext(script, {
    localStorage: localStorageMock,
    window: {
      matchMedia: () => ({ matches: prefersDark }),
    },
    document: {
      documentElement: {
        classList: {
          add(c) { classes.add(c); },
          remove(...cs) { cs.forEach((c) => classes.delete(c)); },
          contains(c) { return classes.has(c); },
        },
      },
    },
  });

  return classes;
}

test("Pre-hydration script resolves first visit, canonical JSON, legacy nurvia_theme, raw string, and blocked storage", () => {
  // First visit -> light even if OS prefers dark
  let classes = runPrehydration({}, true);
  assert.equal(classes.has("light"), true);
  assert.equal(classes.has("dark"), false);

  // Canonical JSON dark
  classes = runPrehydration({ theme: JSON.stringify({ global: "dark" }) });
  assert.equal(classes.has("dark"), true);
  assert.equal(classes.has("light"), false);

  // Legacy nurvia_theme dark when canonical theme is default
  classes = runPrehydration({
    theme: JSON.stringify({ global: "default", navbar: "default" }),
    nurvia_theme: "dark",
  });
  assert.equal(classes.has("dark"), true);
  assert.equal(classes.has("light"), false);

  // Legacy raw string "dark" from learner/settings
  classes = runPrehydration({ theme: "dark" });
  assert.equal(classes.has("dark"), true);

  // System preference when global === "system"
  classes = runPrehydration({ theme: JSON.stringify({ global: "system" }) }, true);
  assert.equal(classes.has("dark"), true);

  // Storage blocked -> does not throw, defaults to light
  classes = runPrehydration({}, true, true);
  assert.equal(classes.has("light"), true);
});

test("ThemeProvider, ThemeToggle, SettingsPage, and RootLayout use unified theme-storage contract", () => {
  const panelSrc = fs.readFileSync(panelThemePath, "utf8");
  const toggleSrc = fs.readFileSync(themeTogglePath, "utf8");
  const settingsSrc = fs.readFileSync(settingsPagePath, "utf8");
  const layoutSrc = fs.readFileSync(layoutPath, "utf8");

  assert.ok(panelSrc.includes("readStoredPanelTheme"), "PanelThemeContext must use readStoredPanelTheme");
  assert.ok(panelSrc.includes("writeStoredPanelTheme"), "PanelThemeContext must use writeStoredPanelTheme");
  assert.ok(panelSrc.includes("hasHydrated"), "PanelThemeContext must hydrate before persisting");
  assert.ok(panelSrc.includes("useOptionalThemeContext"), "PanelThemeContext must export useOptionalThemeContext");

  assert.ok(toggleSrc.includes("useOptionalThemeContext"), "ThemeToggle must synchronize with PanelThemeContext");
  assert.ok(toggleSrc.includes("MutationObserver"), "ThemeToggle must preserve MutationObserver for multi-toggle sync");
  assert.ok(toggleSrc.includes("writeStoredPanelTheme"), "ThemeToggle fallback must write both canonical and legacy keys");

  assert.ok(settingsSrc.includes("useOptionalThemeContext"), "SettingsPage must synchronize with PanelThemeContext");
  assert.ok(!settingsSrc.includes('localStorage.setItem("theme", mode)'), "SettingsPage must not write raw string directly to 'theme'");

  assert.ok(layoutSrc.includes("THEME_PREHYDRATION_SCRIPT"), "RootLayout must embed THEME_PREHYDRATION_SCRIPT");
});
