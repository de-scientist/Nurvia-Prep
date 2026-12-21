import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const root = path.resolve(path.dirname(__filename), "..");
const read = (...segments) => fs.readFileSync(path.join(root, ...segments), "utf8");

let passed = 0;
let total = 0;

function test(name, fn) {
  total++;
  try {
    fn();
    console.log(`[PASS] ${name}`);
    passed++;
  } catch (err) {
    console.error(`[FAIL] ${name}: ${err.message}`);
    throw err;
  }
}

const homePage = read("src", "app", "page.tsx");
const webHomePage = read("src", "app", "(web)", "pages", "home", "home.tsx");
const studySetsData = read("src", "lib", "study-sets-data.ts");
const carePlansPage = read("src", "app", "care-plans", "page.tsx");
const publicShell = read("src", "components", "layout", "public-shell.tsx");
const webFooter = read("src", "app", "(web)", "includes", "footer", "index.tsx");
const rootLayout = read("src", "app", "layout.tsx");
const seoLib = read("src", "lib", "seo", "quiznurse-seo.ts");
const sitemapSrc = read("src", "app", "sitemap.ts");
const robotsTsSrc = read("src", "app", "robots.ts");
const llmsTxt = read("public", "llms.txt");
const faqPage = read("src", "app", "faq", "page.tsx");
const faqLayout = read("src", "app", "faq", "layout.tsx");
const rnLayout = read("src", "app", "nursing-exams", "rn", "layout.tsx");
const lpnLayout = read("src", "app", "nursing-exams", "lpn", "layout.tsx");
const rnExitPage = read("src", "app", "nursing-exams", "rn-exit", "page.tsx");
const lpnExitPage = read("src", "app", "nursing-exams", "lpn-exit", "page.tsx");
const signUpLayout = read("src", "app", "sign-up", "layout.tsx");
const studyLibraryView = read("src", "components", "study", "study-library-view.tsx");

const APPROVED_LEGAL_FOOTER =
  "© 2026 QuizNurse. All rights reserved. Professional Nursing Examination Preparation. Disclaimer: QuizNurse is an independent educational prep platform and is not affiliated with or endorsed by ATI, HESI, or NCSBN. Rationales are intended solely for academic study.";

test("1. Homepage hero centers description on phones and keeps desktop left-aligned", () => {
  assert(
    homePage.includes("mx-auto max-w-lg px-2 text-center text-sm leading-relaxed text-foreground-secondary sm:mx-0 sm:px-0 sm:text-left sm:text-base"),
    "Hero description must center on mobile and left-align on sm+"
  );
});

test("2. Homepage hero eyebrow fits on one line with responsive clamp sizing and no overflow", () => {
  assert(
    homePage.includes("DESIGNED FOR NURSING SCHOOL EXAM SUCCESS"),
    "Eyebrow copy must be present"
  );
  assert(
    /text-\[clamp\(0\.5625rem,2\.\d+vw,0\.(?:75|8125)rem\)\]/.test(homePage) &&
      homePage.includes("tracking-[0.06em]") &&
      homePage.includes("sm:tracking-[0.22em]"),
    "Eyebrow must use responsive clamp font-size and tracking for 320px-430px viewports"
  );
});

test("3. Homepage learning headline updated consistently", () => {
  assert(
    homePage.includes("Built to Help Nursing Students Master Every Exam"),
    "Main homepage must use updated headline"
  );
  assert(
    !homePage.includes("Built for How Nursing Students Truly Learn"),
    "Main homepage must not retain old headline"
  );
  assert(
    webHomePage.includes("Built to Help Nursing Students Master Every Exam"),
    "(web) homepage must use updated headline"
  );
  assert(
    !webHomePage.includes("Built for How Nursing Students Truly Learn"),
    "(web) homepage must not retain old headline"
  );
});

test("4. Care Plans page removes internal local-first development message while preserving catalogue", () => {
  assert(
    !carePlansPage.includes("local-first library") &&
      !carePlansPage.includes("sourceNote"),
    "Internal local-first status message must be removed"
  );
  assert(
    carePlansPage.includes("loadCarePlansCatalogue") &&
      carePlansPage.includes("CARE_PLAN_WRITING_GUIDES") &&
      carePlansPage.includes("CARE_PLAN_BODY_SYSTEMS"),
    "Care plan catalogue and writing guides must remain intact"
  );
});

test("5. Public footers render only the approved QuizNurse legal statement", () => {
  const siteFooterSrc = fs.readFileSync(
    path.join(root, "src/components/layout/SiteFooter.tsx"),
    "utf8"
  );
  const publicNavSrc = fs.readFileSync(
    path.join(root, "src/lib/config/public-navigation.ts"),
    "utf8"
  );
  assert(
    publicShell.includes("<SiteFooter") &&
      siteFooterSrc.includes("FOOTER_COPYRIGHT") &&
      siteFooterSrc.includes("FOOTER_DISCLAIMER") &&
      siteFooterSrc.includes("Disclaimer:") &&
      publicNavSrc.includes("QuizNurse. All rights reserved. Professional Nursing Examination Preparation.") &&
      publicNavSrc.includes("QuizNurse is an independent educational prep platform and is not affiliated with or endorsed by ATI, HESI, or NCSBN. Rationales are intended solely for academic study."),
    "PublicShell footer must contain exact approved legal statement"
  );
  assert(
    !siteFooterSrc.includes("Exam Tracks") &&
      !siteFooterSrc.includes("Platform Workspaces") &&
      !siteFooterSrc.includes("Learning Tools"),
    "PublicShell footer must not contain extra navigation columns"
  );
  assert(
    webFooter.includes("SiteFooter") &&
      siteFooterSrc.includes("FOOTER_COPYRIGHT") &&
      siteFooterSrc.includes("FOOTER_DISCLAIMER") &&
      !webFooter.includes("Exam Tracks"),
    "(web) footer must contain only the approved legal statement"
  );
});

test("6. ATI Leadership card resolves Find an exam and Browse matching exams to exact filters", () => {
  assert(
    studySetsData.includes('id: "set-ati-lead"') &&
      studySetsData.includes('pathway: "RN"') &&
      studySetsData.includes('examTrack: "ATI"') &&
      studySetsData.includes('subject: "Leadership"'),
    "ATI Leadership study set must define RN, ATI, and Leadership"
  );
  assert(
    homePage.includes('if (set.subject) {\n    params.set("subject", set.subject);\n    return `/exams?${params.toString()}`;') ||
      homePage.includes('if (set.subject) {\r\n    params.set("subject", set.subject);\r\n    return `/exams?${params.toString()}`;'),
    "Browse matching exams must navigate to /exams?track=RN&subject=Leadership without category=ATI"
  );
  assert(
    studyLibraryView.includes('searchParams?.get("track")') &&
      studyLibraryView.includes('searchParams?.get("category")') &&
      studyLibraryView.includes('searchParams?.get("subject")'),
    "StudyLibraryView must read track, category, and subject from URL query params"
  );
});

test("7. SEO metadata, canonical URLs, JSON-LD, and 5 priority destinations are configured", () => {
  assert(
    rootLayout.includes("QuizNurse | RN & LPN Nursing Practice Exams and Exam Preparation") &&
      rootLayout.includes("Prepare for nursing school examinations with QuizNurse.") &&
      rootLayout.includes("buildOrganizationJsonLd") &&
      rootLayout.includes("buildWebSiteJsonLd") &&
      rootLayout.includes("buildPriorityDestinationsItemListJsonLd"),
    "Root layout must include QuizNurse metadata and global JSON-LD"
  );
  for (const [label, src] of [
    ["rnLayout", rnLayout],
    ["lpnLayout", lpnLayout],
    ["rnExitPage", rnExitPage],
    ["lpnExitPage", lpnExitPage],
    ["signUpLayout", signUpLayout],
    ["faqLayout", faqLayout],
  ]) {
    assert(
      src.includes("buildPageMetadata") && src.includes("application/ld+json"),
      `${label} must export metadata via buildPageMetadata and emit JSON-LD`
    );
  }
  for (const dest of [
    "/nursing-exams/rn",
    "/nursing-exams/lpn",
    "/nursing-exams/rn-exit",
    "/nursing-exams/lpn-exit",
  ]) {
    assert(
      homePage.includes(`href="${dest}"`),
      `Homepage must have crawlable link to ${dest}`
    );
  }
  assert(homePage.includes("href={ROUTES.signUp}"), "Homepage must link to Sign Up");
  assert(!seoLib.toLowerCase().includes("prepford"), "SEO lib must not reference PrepFord");
  assert(!rootLayout.toLowerCase().includes("prepford"), "Root layout must not reference PrepFord");
});

test("8. GEO/AEO, sitemap, robots, and llms.txt are valid and consistent", () => {
  assert(faqPage.includes("AEO_FAQS"), "FAQ page must visibly render AEO_FAQS");
  assert(faqLayout.includes("buildFaqPageJsonLd(AEO_FAQS)"), "FAQ layout must emit FAQPage JSON-LD for AEO_FAQS");
  for (const route of [
    "/nursing-exams/rn",
    "/nursing-exams/lpn",
    "/nursing-exams/rn-exit",
    "/nursing-exams/lpn-exit",
    "/sign-up",
    "/care-plans",
    "/faq",
  ]) {
    assert(sitemapSrc.includes(`"${route}"`), `sitemap.ts must include ${route}`);
  }
  assert(
    sitemapSrc.includes("QUIZNURSE_SITE_URL") && seoLib.includes('https://www.quiznurse.com'),
    "Sitemap must use canonical https://www.quiznurse.com host"
  );
  assert(
    robotsTsSrc.includes('"/api/"') &&
      robotsTsSrc.includes('"/admin/"') &&
      robotsTsSrc.includes('"/learner/account/"') &&
      robotsTsSrc.includes('"/exam-session/"') &&
      robotsTsSrc.includes("QUIZNURSE_SITE_URL") &&
      robotsTsSrc.includes("/sitemap.xml") &&
      !fs.existsSync(path.join(process.cwd(), "public", "robots.txt")),
    "Robots config must protect private routes and point to canonical sitemap"
  );
  assert(
    llmsTxt.includes("https://www.quiznurse.com/nursing-exams/rn") &&
      llmsTxt.includes("https://www.quiznurse.com/nursing-exams/lpn") &&
      llmsTxt.includes("https://www.quiznurse.com/nursing-exams/rn-exit") &&
      llmsTxt.includes("https://www.quiznurse.com/nursing-exams/lpn-exit") &&
      llmsTxt.includes("https://www.quiznurse.com/sign-up") &&
      llmsTxt.includes("not affiliated with or endorsed by ATI, HESI, or NCSBN"),
    "llms.txt must list all 5 priority destinations and independence disclaimer"
  );
});

console.log(`\nAll ${total} QuizNurse enhancement tests PASSED (${passed}/${total})!`);
