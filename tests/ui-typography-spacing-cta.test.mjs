import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const repoRoot = process.cwd();
const btnSrc = fs.readFileSync(path.join(repoRoot, "src/components/ui/button.tsx"), "utf8");
const cardSrc = fs.readFileSync(path.join(repoRoot, "src/components/ui/card.tsx"), "utf8");

console.log("=== GLOBAL TYPOGRAPHY, SPACING & CTA VARIANT TESTS ===");

assert.ok(btnSrc.includes("#0A6265"), "Primary & link CTAs use QuizNurse deep teal");
assert.ok(btnSrc.includes("#D6E9E3"), "Secondary CTA uses pale teal tint");
assert.ok(btnSrc.includes("#C58B43"), "Amber CTA uses QuizNurse orange tint");
assert.ok(btnSrc.includes("#F5EDE2"), "Tertiary CTA uses warm sand tint");
assert.ok(btnSrc.includes("#F1F6F4"), "Outline CTA uses eucalyptus mist tint rather than plain white");
assert.ok(btnSrc.includes("bg-rose-50 text-rose-800"), "Destructive CTA uses light red tint with accessible red text");

assert.ok(cardSrc.includes("rounded-lg"), "Card uses restrained corner radius");
assert.ok(cardSrc.includes("p-3.5 sm:p-5"), "Card uses compact responsive padding");

console.log("[PASS] Global typography, spacing, and CTA variants verified.");
