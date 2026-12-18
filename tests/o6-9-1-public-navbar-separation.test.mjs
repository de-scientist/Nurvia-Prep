import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { registerHooks } from "node:module";
import { describe, it } from "node:test";

const repoRoot = process.cwd();
const readSrc = (rel) => fs.readFileSync(path.join(repoRoot, rel), "utf8");

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      const target = path.join(repoRoot, "src", `${specifier.slice(2)}.ts`);
      return nextResolve(pathToFileURL(target).href, context);
    }
    return nextResolve(specifier, context);
  },
});

const {
  PUBLIC_NAV_ITEMS,
  FOOTER_LINKS,
  PUBLIC_MORE_LINKS,
  normalizeDestination,
} = await import(pathToFileURL(path.join(repoRoot, "src/lib/config/public-navigation.ts")).href);

describe("Phase O6.9.1 — Public Navbar Cleanup & Learner Sidebar Separation", () => {
  it("removes Care Plans and Mark K. from PUBLIC_NAV_ITEMS and PUBLIC_MORE_LINKS", () => {
    const navNames = PUBLIC_NAV_ITEMS.map((item) => item.name);
    const navHrefs = PUBLIC_NAV_ITEMS.map((item) => normalizeDestination(item.href));

    assert.ok(!navNames.includes("Care Plans"), "Care Plans must not appear in PUBLIC_NAV_ITEMS");
    assert.ok(!navNames.includes("Mark K."), "Mark K. must not appear in PUBLIC_NAV_ITEMS");
    assert.ok(!navHrefs.includes("/care-plans"), "/care-plans must not appear in PUBLIC_NAV_ITEMS");
    assert.ok(!navHrefs.includes("/mark-k"), "/mark-k must not appear in PUBLIC_NAV_ITEMS");

    const moreHrefs = PUBLIC_MORE_LINKS.map((item) => normalizeDestination(item.href));
    assert.ok(!moreHrefs.includes("/care-plans"), "Care Plans must not leak into PUBLIC_MORE_LINKS");
    assert.ok(!moreHrefs.includes("/mark-k"), "Mark K. must not leak into PUBLIC_MORE_LINKS");
  });

  it("preserves all other public navigation entries, destinations, and 15 footer links", () => {
    assert.deepEqual(
      PUBLIC_NAV_ITEMS.map((item) => item.name),
      ["Home", "Exams", "Study", "FAQ", "NCLEX", "ATI TEAS", "HESI A2"]
    );
    assert.equal(FOOTER_LINKS.length, 15);
    assert.equal(PUBLIC_MORE_LINKS.length, 14);
  });

  it("preserves Care Plans and Mark K. Lectures in LearnerShell sidebar with valid routes", () => {
    const learnerShell = readSrc("src/components/layout/learner-shell.tsx");
    assert.match(learnerShell, /name:\s*"Care Plans",\s*href:\s*"\/care-plans"/);
    assert.match(learnerShell, /name:\s*"Mark K\. Lectures",\s*href:\s*"\/mark-k"/);
    assert.ok(fs.existsSync(path.join(repoRoot, "src/app/care-plans/page.tsx")), "/care-plans route must exist");
    assert.ok(fs.existsSync(path.join(repoRoot, "src/app/mark-k/page.tsx")), "/mark-k route must exist");
  });

  it("uses scoped PUBLIC_NAV_ITEMS for both desktop and mobile menus with viewport-safe dropdowns and scroll-lock cleanup", () => {
    const navbar = readSrc("src/app/(web)/includes/navbar/index.tsx");
    const navMatches = navbar.match(/PUBLIC_NAV_ITEMS\.map/g) ?? [];
    assert.equal(navMatches.length, 2, "Both desktop and mobile menus must render from PUBLIC_NAV_ITEMS");
    assert.match(navbar, /max-h-\[min\(420px,calc\(100dvh-6rem\)\)\]/);
    assert.match(navbar, /overscroll-contain/);
    assert.match(navbar, /document\.body\.style\.overflow\s*=\s*""/);
  });
});
