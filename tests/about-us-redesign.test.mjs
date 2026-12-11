import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const repoRoot = process.cwd();
const aboutSrc = fs.readFileSync(
  path.join(repoRoot, "src/app/(web)/pages/(more)/about-us/page.tsx"),
  "utf8"
);
const waSrc = fs.readFileSync(
  path.join(repoRoot, "src/app/(web)/includes/partials/Whastapp.tsx"),
  "utf8"
);
const scrollSrc = fs.readFileSync(
  path.join(repoRoot, "src/components/common/ScrollToTopButton.tsx"),
  "utf8"
);

console.log("=== ABOUT US REDESIGN & BRANDING TESTS ===");

assert.ok(aboutSrc.includes("Rhenis State"), "About Us lists Rhenis State");
assert.ok(aboutSrc.includes("Mark K."), "About Us lists Mark K.");
assert.ok(!aboutSrc.includes("Skew Blanc"), "About Us has no Skew Blanc");
assert.ok(!aboutSrc.includes("Alex M."), "About Us has no Alex M.");
assert.ok(!/qlex|castoline/i.test(aboutSrc), "About Us has no legacy Qlex/Castoline branding");
assert.ok(aboutSrc.includes("#0A6265") && aboutSrc.includes("#193B42") && aboutSrc.includes("#C58B43"), "About Us uses Clinical Warmth palette");
assert.ok(aboutSrc.includes("canonical"), "About Us sets canonical URL");
assert.ok(aboutSrc.includes("application/ld+json"), "About Us includes JSON-LD structured data");
assert.ok(aboutSrc.includes("getPublicQuestions"), "About Us links approved public questions");

assert.ok(waSrc.includes("/pages/about-us"), "WhatsApp widget is suppressed on About Us");
assert.ok(scrollSrc.includes("/pages/about-us"), "Back-to-top button is suppressed on About Us");

console.log("[PASS] About Us redesign and branding verified.");
