/**
 * QUIZNURSE — Official New Brand Identity Verification Suite
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { createRequire } from "node:module";

const require = createRequire(path.join(process.cwd(), "package.json"));
const sharp = require("sharp");

const repoRoot = process.cwd();

test("Master logo asset public/logo/new-logo.jpg is present and unchanged", async () => {
  const masterPath = path.join(repoRoot, "public/logo/new-logo.jpg");
  assert.ok(fs.existsSync(masterPath), "public/logo/new-logo.jpg must exist");
  const meta = await sharp(masterPath).metadata();
  assert.equal(meta.format, "jpeg");
  assert.equal(meta.width, 1024);
  assert.equal(meta.height, 1024);
});

test("Complete logo suite exists under public/logo/", async () => {
  const requiredLogos = [
    "new-logo.webp",
    "quiznurse-primary.png",
    "quiznurse-primary-transparent.png",
    "quiznurse-horizontal.png",
    "quiznurse-stacked.png",
    "quiznurse-symbol.png",
    "quiznurse-light.png",
    "quiznurse-dark.png",
    "quiznurse-monochrome-dark.png",
    "quiznurse-monochrome-light.png",
    "quiznurse-compact.png",
    "quiznurse-small.png",
  ];

  for (const name of requiredLogos) {
    const filePath = path.join(repoRoot, "public/logo", name);
    assert.ok(fs.existsSync(filePath), `Missing logo variant: public/logo/${name}`);
    const meta = await sharp(filePath).metadata();
    assert.ok(meta.width > 0 && meta.height > 0, `Invalid dimensions for ${name}`);
  }

  // Verify transparent logo actually has an alpha channel
  const transMeta = await sharp(path.join(repoRoot, "public/logo/quiznurse-primary-transparent.png")).metadata();
  assert.equal(transMeta.hasAlpha, true, "quiznurse-primary-transparent.png must have an alpha channel");
});

test("Complete favicon and PWA icon package exists with exact dimensions", async () => {
  const expectedSizes = [
    ["favicon-16x16.png", 16, 16],
    ["favicon-32x32.png", 32, 32],
    ["favicon-48x48.png", 48, 48],
    ["apple-touch-icon.png", 180, 180],
    ["icon-192.png", 192, 192],
    ["icon-512.png", 512, 512],
    ["icon-maskable-512.png", 512, 512],
  ];

  for (const [name, w, h] of expectedSizes) {
    const filePath = path.join(repoRoot, "public/logo", name);
    assert.ok(fs.existsSync(filePath), `Missing favicon/icon: public/logo/${name}`);
    const meta = await sharp(filePath).metadata();
    assert.equal(meta.width, w, `${name} width must be ${w}`);
    assert.equal(meta.height, h, `${name} height must be ${h}`);
  }

  // ICO file exists and has valid ICO header (00 00 01 00)
  const icoPath = path.join(repoRoot, "public/logo/favicon.ico");
  assert.ok(fs.existsSync(icoPath), "public/logo/favicon.ico must exist");
  const icoBuf = fs.readFileSync(icoPath);
  assert.equal(icoBuf.readUInt16LE(0), 0);
  assert.equal(icoBuf.readUInt16LE(2), 1);
  assert.ok(icoBuf.readUInt16LE(4) >= 3, "favicon.ico must contain >= 3 icon sizes");

  // SVG favicon is true vector artwork (no embedded raster data URI)
  const svgPath = path.join(repoRoot, "public/logo/favicon.svg");
  assert.ok(fs.existsSync(svgPath), "public/logo/favicon.svg must exist");
  const svgContent = fs.readFileSync(svgPath, "utf8");
  assert.ok(svgContent.includes("<svg") && svgContent.includes("<path"), "favicon.svg must contain vector paths");
  assert.equal(svgContent.includes("data:image/"), false, "favicon.svg must not embed raster images");
});

test("Root layout metadata and PWA manifest reference valid new brand assets", () => {
  const layoutContent = fs.readFileSync(path.join(repoRoot, "src/app/layout.tsx"), "utf8");
  assert.ok(layoutContent.includes("/brand/quiznurse/favicon.svg"), "layout.tsx must reference /brand/quiznurse/favicon.svg");
  assert.ok(layoutContent.includes("/brand/quiznurse/favicon.ico"), "layout.tsx must reference /brand/quiznurse/favicon.ico");
  assert.ok(layoutContent.includes("/brand/quiznurse/apple-touch-icon.png"), "layout.tsx must reference /brand/quiznurse/apple-touch-icon.png");
  assert.ok(layoutContent.includes('themeColor: "#245558"'), "layout.tsx must set derived themeColor #245558");

  const manifest = JSON.parse(fs.readFileSync(path.join(repoRoot, "public/manifest.json"), "utf8"));
  assert.equal(manifest.theme_color, "#245558");
  assert.equal(manifest.background_color, "#FBF9F4");
  assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 4);
  for (const icon of manifest.icons) {
    const diskPath = path.join(repoRoot, "public", icon.src.slice(1));
    assert.ok(fs.existsSync(diskPath), `Manifest icon ${icon.src} must exist on disk`);
  }
});

test("Derived brand color tokens are defined in globals.css and tailwind.config.ts", () => {
  const css = fs.readFileSync(path.join(repoRoot, "src/app/globals.css"), "utf8");
  const tw = fs.readFileSync(path.join(repoRoot, "tailwind.config.ts"), "utf8");

  for (const hex of ["#245558", "#478684", "#12353B", "#C79C5E", "#F4DCAE", "#FBF9F4"]) {
    assert.ok(css.includes(hex), `globals.css must include derived brand color ${hex}`);
    assert.ok(tw.includes(hex), `tailwind.config.ts must include derived brand color ${hex}`);
  }
});
