import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

test("1. Centralized public navigation config defines approved 9 items with icons and More links", () => {
  const config = read("src/lib/config/public-navigation.ts");
  const expectedItems = [
    "Home",
    "Exams",
    "Study",
    "Care Plans",
    "Mark K.",
    "FAQ",
    "NCLEX",
    "ATI TEAS",
    "HESI A2",
  ];

  let lastIdx = -1;
  for (const name of expectedItems) {
    const idx = config.indexOf(`name: "${name}"`);
    assert.ok(idx > lastIdx, `Expected ${name} in PUBLIC_NAV_ITEMS in order`);
    lastIdx = idx;
  }

  assert.match(config, /PUBLIC_MORE_LINKS/);
  assert.doesNotMatch(config, /qlex/i, "Public navigation config must not reference Qlex");
});

test("2. Shared public navbar is used by PublicShell and (web) layouts without duplication", () => {
  const publicShell = read("src/components/layout/public-shell.tsx");
  const webLayout = read("src/app/(web)/layout.tsx");
  const nexusLayout = read("src/app/web/(nexus)/layout.tsx");
  const navbar = read("src/app/(web)/includes/navbar/index.tsx");

  assert.match(publicShell, /import Navbar from "@\/app\/\(web\)\/includes\/navbar"/);
  assert.match(publicShell, /<Navbar \/>/);
  assert.doesNotMatch(publicShell, /<header[\s>]/, "PublicShell must not duplicate <header>");
  assert.doesNotMatch(publicShell, /<ResponsiveDrawer/, "PublicShell must not duplicate mobile drawer");

  assert.match(webLayout, /import Navbar from "@\/app\/\(web\)\/includes\/navbar"/);
  assert.match(webLayout, /<Navbar \/>/);
  assert.match(nexusLayout, /import Navbar from '@\/app\/\(web\)\/includes\/navbar'/);
  assert.match(nexusLayout, /<Navbar \/>/);

  assert.match(navbar, /PUBLIC_NAV_ITEMS/);
  assert.match(navbar, /PUBLIC_MORE_LINKS/);
  assert.match(navbar, /NavItemIcon/);
  assert.match(navbar, /MoreLinkIcon/);
  assert.match(navbar, /UserAccountMenu/);
  assert.doesNotMatch(navbar, /qlex/i, "Shared public navbar must not reference Qlex");
});

test("3. WhatsApp and Back-to-top floating buttons are removed from public layouts", () => {
  const webLayout = read("src/app/(web)/layout.tsx");
  const nexusLayout = read("src/app/web/(nexus)/layout.tsx");
  const publicShell = read("src/components/layout/public-shell.tsx");

  assert.doesNotMatch(webLayout, /Whastapp/);
  assert.doesNotMatch(webLayout, /ScrollToTopButton/);
  assert.doesNotMatch(nexusLayout, /ScrollToTopButton/);
  assert.doesNotMatch(publicShell, /Whastapp/);
  assert.doesNotMatch(publicShell, /ScrollToTopButton/);
});

test("4. Learner Dashboard and Exam Session retain independent navigation", () => {
  const learnerShell = read("src/components/layout/learner-shell.tsx");
  const examShell = read("src/components/layout/exam-shell.tsx");

  assert.doesNotMatch(learnerShell, /includes\/navbar/);
  assert.doesNotMatch(examShell, /includes\/navbar/);
  assert.match(learnerShell, /LearnerBottomNav/);
});

test("5. HESI A2 and ATI TEAS public pages integrate backend-driven 2026 Exam Card catalogue", () => {
  const section = read("src/components/study/Verified2026ExamsSection.tsx");
  const hesiPage = read("src/app/(web)/pages/exams/hesi-a2/page.tsx");
  const teasRootPage = read("src/app/teas/page.tsx");
  const teasWebPage = read("src/app/(web)/pages/exams/ati-teas/page.tsx");

  assert.match(section, /nurviaApi\.getStudyLibrary/);
  assert.match(section, /academicYear:\s*2026/);
  assert.match(section, /isVerified2026Exam/);
  assert.match(section, /isAtiBody/);
  assert.match(section, /isHesiBody/);
  assert.match(section, /isExitExam/);
  assert.match(section, /<StudySetCard\s+key=\{exam\.id\}\s+studySet=\{exam\}\s+isPublic\s*\/>/);
  assert.match(section, /hasNextPage/);

  assert.match(hesiPage, /<Verified2026ExamsSection\s+examFamily="HESI_A2"\s*\/>/);
  assert.match(teasRootPage, /<Verified2026ExamsSection\s+examFamily="ATI_TEAS"\s*\/>/);
  assert.match(teasWebPage, /<Verified2026ExamsSection\s+examFamily="ATI_TEAS"\s*\/>/);
});
