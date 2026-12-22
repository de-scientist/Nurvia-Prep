import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const repoRoot = process.cwd();

function read(relPath) {
  return fs.readFileSync(path.join(repoRoot, relPath), "utf8");
}

test("O6.12 E1: QuizNurseLogo improves dark-mode badge contrast and keyboard focus ring", () => {
  const logoSrc = read("src/components/brand/QuizNurseLogo.tsx");

  assert.ok(
    logoSrc.includes("dark:bg-[#E8F1EE] dark:p-1 dark:ring-1 dark:ring-teal-300/40"),
    "Symbol variant must use clinical mint badge with 4px padding and teal ring in dark mode"
  );
  assert.ok(
    logoSrc.includes("dark:ring-1 dark:ring-teal-300/35"),
    "Full/compact dark-mode logo asset must include subtle teal border ring"
  );
  assert.ok(
    logoSrc.includes("dark:focus-visible:ring-teal-400"),
    "Logo link must preserve visible keyboard focus ring in dark mode"
  );
});

test("O6.12 E2: LearnerShell, SiteFooter, and FloatingAiTutorButton clear mobile bottom nav and floating AI button", () => {
  const globalsCss = read("src/app/globals.css");
  const learnerShellSrc = read("src/components/layout/learner-shell.tsx");
  const siteFooterSrc = read("src/components/layout/SiteFooter.tsx");
  const fabSrc = read("src/components/ai-tutor/FloatingAiTutorButton.tsx");

  assert.ok(
    globalsCss.includes("calc(8.25rem + env(safe-area-inset-bottom, 0px))"),
    ".pb-bottom-nav must clear both mobile bottom nav and floating QuizNurse AI button"
  );
  assert.ok(
    learnerShellSrc.includes("pb-bottom-nav lg:pb-6"),
    "LearnerShell main content must preserve pb-bottom-nav lg:pb-6"
  );
  assert.ok(
    siteFooterSrc.includes("pb-bottom-nav pb-20 lg:pb-6"),
    "Compact SiteFooter must clear both mobile bottom nav and floating QuizNurse AI button"
  );
  assert.ok(
    fabSrc.includes("<span>QuizNurse AI</span>") &&
      fabSrc.includes("bottom-[calc(4.5rem+env(safe-area-inset-bottom))]"),
    "FloatingAiTutorButton must preserve QuizNurse AI label and safe-area mobile offset"
  );
});

test("O6.12 E3: AuthShell serves local loginFoto.jpg directly without failing /_next/image optimization", () => {
  const authShellSrc = read("src/components/auth/auth-shell.tsx");
  const loginFotoPath = path.join(repoRoot, "public/web/auth/login/loginFoto.jpg");

  assert.ok(fs.existsSync(loginFotoPath), "public/web/auth/login/loginFoto.jpg must exist");
  assert.ok(
    authShellSrc.includes('image: "/web/auth/login/loginFoto.jpg"'),
    "AuthShell sign-in story must reference /web/auth/login/loginFoto.jpg"
  );
  const storyImages = authShellSrc.match(/<Image[\s\S]*?src=\{story\.image\}[\s\S]*?\/>/g) || [];
  assert.ok(
    storyImages.length >= 2,
    "AuthShell must render both desktop and mobile storytelling <Image> elements"
  );
  for (const imgBlock of storyImages) {
    assert.ok(
      imgBlock.includes("unoptimized"),
      "Every AuthShell storytelling <Image> (desktop and mobile) must pass unoptimized for local static asset delivery"
    );
  }
});
