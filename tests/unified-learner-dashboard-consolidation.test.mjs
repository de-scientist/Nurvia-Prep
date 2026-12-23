import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const ROOT = process.cwd();
const readSrc = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

test("1-2. /learner is the canonical dashboard and all /dashboards/* implementations are removed", () => {
  assert.equal(fs.existsSync(path.join(ROOT, "src/app/learner/page.tsx")), true);
  assert.equal(fs.existsSync(path.join(ROOT, "src/app/dashboards")), false);
  for (const slug of ["rn-nursing", "lpn-nursing", "hesi-a2", "ati-teas"]) {
    assert.equal(fs.existsSync(path.join(ROOT, `src/app/dashboards/${slug}`)), false);
  }
});

test("3-8. Program dashboard entry points & CTAs converge on /learner (no /dashboards/ links)", () => {
  const hesiSrc = readSrc("src/app/(web)/pages/exams/hesi-a2/page.tsx");
  const atiSrc = readSrc("src/app/(web)/pages/exams/ati-teas/page.tsx");
  const lpnSrc = readSrc("src/app/(web)/pages/exams/lpn-nursing/page.tsx");
  const rnSrc = readSrc("src/app/(web)/pages/exams/rn-nursing/page.tsx");

  for (const [name, src] of [
    ["hesi-a2", hesiSrc],
    ["ati-teas", atiSrc],
    ["lpn-nursing", lpnSrc],
    ["rn-nursing", rnSrc],
  ]) {
    assert.doesNotMatch(src, /\/dashboards\//, `${name} must not navigate to /dashboards/`);
    assert.ok(src.includes('router.push("/learner")'), `${name} Start Practice must navigate to /learner`);
    assert.ok(src.includes('href="/learner"'), `${name} Go to Dashboard must link to /learner`);
    assert.ok(src.includes('redirectPath="/learner"'), `${name} AuthModal must redirect to /learner`);
  }

  const registrySrc = readSrc("src/lib/programs/programRegistry.ts");
  assert.doesNotMatch(registrySrc, /\/dashboards\//, "programRegistry.ts must not reference /dashboards/");

  for (const rel of [
    "src/app/(web)/pages/actions/page.tsx",
    "src/app/(web)/pages/(more)/blogs/page.tsx",
    "src/app/(web)/pages/notes/page.tsx",
    "src/app/(web)/pages/shop/page.tsx",
    "src/app/(web)/auth/update/2fa/page.tsx",
    "src/app/web/(nexus)/programs/absolute/overview/page.tsx",
    "src/components/search/seekBrandConfig.ts",
  ]) {
    assert.doesNotMatch(readSrc(rel), /\/dashboards\//, `${rel} must not link to /dashboards/`);
  }
});

test("9-10. Retired /dashboards routes permanently redirect to /learner without loops", () => {
  const nextConfig = readSrc("next.config.ts");
  assert.ok(nextConfig.includes('source: "/dashboards"'));
  assert.ok(nextConfig.includes('source: "/dashboards/:path*"'));
  assert.ok(nextConfig.includes('destination: "/learner"'));

  const middleware = readSrc("src/middleware.ts");
  assert.ok(middleware.includes('pathname === "/learner"'));
  assert.ok(!middleware.includes("/dashboards"));
});

test("11-16. /learner provides unified access to all 6 program tracks, modes, review, history, and filters", () => {
  const learnerSrc = readSrc("src/app/learner/page.tsx");
  for (const track of ["RN Nursing", "LPN Nursing", "NCLEX-RN", "NCLEX-PN", "HESI A2", "ATI TEAS"]) {
    assert.ok(learnerSrc.includes(track), `/learner must provide access to ${track}`);
  }
  assert.ok(learnerSrc.includes("/learner/attempts/"), "/learner must preserve result and review links");
  assert.ok(learnerSrc.includes("?stage=review"), "/learner must preserve internal post-attempt review flow");

  const examSessionSrc = readSrc("src/app/exam-session/page.tsx");
  assert.ok(examSessionSrc.includes("Tutor") && examSessionSrc.includes("Exam"));
});

test("17-18. Zero customer-facing Qlex branding and consistent QuizNurse branding", () => {
  const learnerSrc = readSrc("src/app/learner/page.tsx");
  assert.doesNotMatch(learnerSrc, /\bqlex\b/i);
  assert.ok(learnerSrc.includes("QuizNurse"));

  const rnExamsPage = readSrc("src/app/(web)/pages/exams/rn-nursing/page.tsx");
  assert.doesNotMatch(rnExamsPage, /\bqlex\b/i);
  assert.ok(rnExamsPage.includes("QuizNurse"));
});
