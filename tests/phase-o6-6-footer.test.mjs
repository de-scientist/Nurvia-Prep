import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

const repoRoot = process.cwd();
const readRel = (relPath) => fs.readFileSync(path.join(repoRoot, relPath), "utf8");

const APPROVED_FOOTER_LINKS = [
  { name: "RN Exam Prep", href: "/nursing-exams/rn", fullUrl: "https://www.quiznurse.com/nursing-exams/rn" },
  { name: "LPN Exam Prep", href: "/nursing-exams/lpn", fullUrl: "https://www.quiznurse.com/nursing-exams/lpn" },
  { name: "Question Bank", href: "/nursing-qbank", fullUrl: "https://www.quiznurse.com/nursing-qbank" },
  { name: "Study Guides", href: "/study-guides", fullUrl: "https://www.quiznurse.com/study-guides" },
  { name: "Blog", href: "/blog", fullUrl: "https://www.quiznurse.com/blog" },
  { name: "About Us", href: "/pages/about-us", fullUrl: "https://www.quiznurse.com/pages/about-us" },
  { name: "How It Works", href: "/pages/documentation", fullUrl: "https://www.quiznurse.com/pages/documentation" },
  { name: "Editorial Policy", href: "/editorial-policy", fullUrl: "https://www.quiznurse.com/editorial-policy" },
  { name: "Reviews", href: "/pages/reviews", fullUrl: "https://www.quiznurse.com/pages/reviews" },
  { name: "Message Support", href: "/pages/heed/relative", fullUrl: "https://www.quiznurse.com/pages/heed/relative" },
  { name: "Community Forum", href: "/forum", fullUrl: "https://www.quiznurse.com/forum" },
  { name: "FAQs", href: "/pages/faqs", fullUrl: "https://www.quiznurse.com/pages/faqs" },
  { name: "Contact Us", href: "/pages/contact-us", fullUrl: "https://www.quiznurse.com/pages/contact-us" },
  { name: "Privacy Policy", href: "/privacy", fullUrl: "https://www.quiznurse.com/privacy" },
  { name: "Terms of Service", href: "/terms", fullUrl: "https://www.quiznurse.com/terms" },
];

const EXPECTED_COPYRIGHT =
  "© 2026 QuizNurse. All rights reserved. Professional Nursing Examination Preparation.";
const EXPECTED_DISCLAIMER =
  "QuizNurse is an independent educational prep platform and is not affiliated with or endorsed by ATI, HESI, or NCSBN. Rationales are intended solely for academic study.";

describe("Phase O6.6 — Global Footer Standardisation", () => {
  it("defines exactly 15 approved footer links in exact order with exact labels and destinations", () => {
    const navConfig = readRel("src/lib/config/public-navigation.ts");
    const blockMatch = navConfig.match(
      /export const FOOTER_LINKS:\s*PublicMoreLink\[\]\s*=\s*\[([\s\S]*?)\];/
    );
    assert.ok(blockMatch, "FOOTER_LINKS array must be exported from public-navigation.ts");

    const entries = [...blockMatch[1].matchAll(/\{\s*name:\s*"([^"]+)",\s*href:\s*"([^"]+)"/g)].map(
      (m) => ({ name: m[1], href: m[2] })
    );

    assert.equal(entries.length, 15, `Expected exactly 15 footer links, got ${entries.length}`);

    APPROVED_FOOTER_LINKS.forEach((expected, index) => {
      assert.equal(entries[index].name, expected.name, `Link #${index + 1} label mismatch`);
      assert.equal(entries[index].href, expected.href, `Link #${index + 1} href mismatch`);
      assert.equal(
        `https://www.quiznurse.com${entries[index].href}`,
        expected.fullUrl,
        `Link #${index + 1} canonical URL mismatch`
      );
    });
  });

  it("defines exact approved copyright and disclaimer copy and renders them in SiteFooter", () => {
    const navConfig = readRel("src/lib/config/public-navigation.ts");
    const siteFooter = readRel("src/components/layout/SiteFooter.tsx");

    assert.ok(navConfig.includes(EXPECTED_COPYRIGHT), "Exact copyright statement must be defined");
    assert.ok(navConfig.includes(EXPECTED_DISCLAIMER), "Exact disclaimer statement must be defined");

    assert.ok(siteFooter.includes("FOOTER_LINKS"), "SiteFooter must render FOOTER_LINKS");
    assert.ok(siteFooter.includes("FOOTER_COPYRIGHT"), "SiteFooter must use FOOTER_COPYRIGHT");
    assert.ok(siteFooter.includes("FOOTER_DISCLAIMER"), "SiteFooter must use FOOTER_DISCLAIMER");
    assert.ok(!siteFooter.includes("footer-dashboard-cta"), "SiteFooter must not render a Dashboard CTA");
    assert.ok(!siteFooter.includes("FOOTER_LINK_GROUPS"), "SiteFooter must not render separate link groups");
    assert.ok(!siteFooter.includes("QuizNurseLogo"), "SiteFooter must not render extra brand logo/promo blocks");
  });

  it("uses the shared SiteFooter across all applicable application layouts without duplicate footers", () => {
    const layoutFiles = [
      "src/app/(web)/includes/footer/index.tsx",
      "src/components/layout/public-shell.tsx",
      "src/components/layout/learner-shell.tsx",
      ...["ati-teas", "hesi-a2", "lpn-nursing", "nclex-pn", "nclex-rn", "rn-nursing"].flatMap(
        (prog) => [
          `src/app/dashboards/${prog}/includes/footer/Footer.tsx`,
          `src/app/web/(livexams)/${prog}/includes/footer/Footer.tsx`,
        ]
      ),
    ];

    for (const file of layoutFiles) {
      const src = readRel(file);
      assert.ok(src.includes("SiteFooter"), `${file} must delegate to shared SiteFooter`);
      assert.doesNotMatch(src, /<footer[\s>]/, `${file} must not define a separate <footer> element`);
    }

    const authShell = readRel("src/components/auth/auth-shell.tsx");
    assert.doesNotMatch(
      authShell,
      /<footer[\s>]/,
      "AuthShell must not render a duplicate <footer> alongside PublicShell's SiteFooter"
    );
  });
});
