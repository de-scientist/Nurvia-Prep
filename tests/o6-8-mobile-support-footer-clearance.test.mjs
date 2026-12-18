import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const readRel = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

test("SiteFooter reserves bottom clearance on mobile/tablet when floating support is active", () => {
  const siteFooter = readRel("src/components/layout/SiteFooter.tsx");

  assert.match(
    siteFooter,
    /reserveFloatingSupportSpace\?: boolean;/,
    "SiteFooterProps must expose reserveFloatingSupportSpace"
  );
  assert.ok(
    siteFooter.includes("pb-[calc(5.25rem+env(safe-area-inset-bottom))] xl:pb-6"),
    "SiteFooter must reserve safe-area-aware bottom clearance below xl while preserving xl:pb-6 on desktop"
  );
  assert.ok(
    siteFooter.includes('compact\n            ? "pb-20 lg:pb-6"'),
    "SiteFooter must preserve compact mobile bottom-navigation clearance for LearnerShell"
  );
});

test("PublicShell enables floating support footer clearance on the homepage while keeping FloatingSupportButton", () => {
  const publicShell = readRel("src/components/layout/public-shell.tsx");
  const supportMessaging = readRel("src/components/support/NavbarSupportMessaging.tsx");

  assert.ok(
    publicShell.includes('<SiteFooter reserveFloatingSupportSpace={pathname === "/"} />'),
    "PublicShell must pass reserveFloatingSupportSpace={pathname === '/'} to SiteFooter"
  );
  assert.ok(
    publicShell.includes("<FloatingSupportButton />"),
    "PublicShell must continue rendering FloatingSupportButton"
  );
  assert.ok(
    supportMessaging.includes("bottom-[calc(1rem+env(safe-area-inset-bottom))]"),
    "FloatingSupportButton must preserve safe-area-aware bottom positioning"
  );
});
