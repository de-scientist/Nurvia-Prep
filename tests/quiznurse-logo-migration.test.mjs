/**
 * QUIZNURSE — Logo Migration & Brand Asset Verification Suite
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const repoRoot = process.cwd();

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".next") continue;
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

// 1. Master logo intact
assert.ok(
  fs.existsSync(path.join(repoRoot, "public/logo/new-logo.jpg")),
  "Master source logo public/logo/new-logo.jpg must remain intact"
);

// 2. Obsolete legacy logo files removed
const obsoleteFiles = [
  "public/brand/nurvia-logo-dark.svg",
  "public/brand/nurvia-logo-light.svg",
  "public/brand/nurvia-symbol-monochrome.svg",
  "public/brand/nurvia-symbol.svg",
  "public/brand/quiznurse-qn-monogram.svg",
  "public/brand/quiznurse-qn-monogram.png",
  "public/brand/quiznurse-symbol-monochrome.svg",
  "public/brand/quiznurse-app-icon.svg",
  "public/brand/quiznurse-logo-light.svg",
  "public/brand/quiznurse-logo-dark.svg",
  "public/brand/quiznurse-logo-stacked.svg",
  "public/brand/quiznurse-social-preview.svg",
  "public/logo/logo.png",
  "public/logo/logo-dark.png",
  "public/favicons/favicon.png",
];
for (const rel of obsoleteFiles) {
  assert.ok(!fs.existsSync(path.join(repoRoot, rel)), `Obsolete file must be removed: ${rel}`);
}

// 3. Every /brand/, /icons/, /social/ asset referenced in src/ or manifest.json exists on disk
const srcFiles = [
  ...walk(path.join(repoRoot, "src")).filter((f) => /\.(ts|tsx|js|jsx|json)$/.test(f)),
  path.join(repoRoot, "public/manifest.json"),
];

const assetRefRe = /["'](\/(?:logo|icons|social)\/[a-zA-Z0-9._-]+\.(?:png|svg|ico|jpg|jpeg|webp)|\/brand\/quiznurse\/[a-zA-Z0-9._-]+\.(?:png|svg|ico|jpg|jpeg|webp))["']/g;
const checked = new Set();

for (const file of srcFiles) {
  const content = fs.readFileSync(file, "utf8");
  for (const match of content.matchAll(assetRefRe)) {
    const urlPath = match[1];
    if (checked.has(urlPath)) continue;
    checked.add(urlPath);
    const diskPath = path.join(repoRoot, "public", urlPath.slice(1));
    assert.ok(fs.existsSync(diskPath), `Referenced asset ${urlPath} (in ${path.relative(repoRoot, file)}) must exist on disk`);
  }
}

assert.ok(checked.size >= 12, `Expected >= 12 verified brand/icon/social asset references, found ${checked.size}`);
console.log(`✔ QuizNurse logo migration verified (${checked.size} referenced assets exist, ${obsoleteFiles.length} obsolete files removed).`);
