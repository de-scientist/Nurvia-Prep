import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const repoRoot = process.cwd();
const siteFooterSrc = fs.readFileSync(path.join(repoRoot, "src/components/layout/SiteFooter.tsx"), "utf8");
const publicNavSrc = fs.readFileSync(path.join(repoRoot, "src/lib/config/public-navigation.ts"), "utf8");
const webFooterSrc = fs.readFileSync(path.join(repoRoot, "src/app/(web)/includes/footer/index.tsx"), "utf8");
const publicShellSrc = fs.readFileSync(path.join(repoRoot, "src/components/layout/public-shell.tsx"), "utf8");
const learnerShellSrc = fs.readFileSync(path.join(repoRoot, "src/components/layout/learner-shell.tsx"), "utf8");

console.log("=== FOOTER CONSISTENCY & DISCLAIMER SPACING TESTS ===");

assert.ok(siteFooterSrc.includes('data-testid="footer-disclaimer"'), "SiteFooter defines dedicated disclaimer container");
assert.ok(siteFooterSrc.includes("border-t") && siteFooterSrc.includes("pt-4"), "Disclaimer has visible border and top spacing");
assert.ok(siteFooterSrc.includes("pb-20 lg:pb-6"), "Compact footer clears fixed mobile bottom nav");
assert.ok(
  siteFooterSrc.includes("ATI, HESI, or NCSBN") ||
    (siteFooterSrc.includes("FOOTER_DISCLAIMER") && publicNavSrc.includes("ATI, HESI, or NCSBN")),
  "Legal disclaimer preserved"
);

assert.ok(webFooterSrc.includes("SiteFooter"), "Web footer reuses SiteFooter");
assert.ok(publicShellSrc.includes("<SiteFooter"), "PublicShell reuses SiteFooter");
assert.ok(learnerShellSrc.includes("<SiteFooter compact"), "LearnerShell reuses SiteFooter");

console.log("[PASS] Footer consistency and disclaimer spacing verified.");
