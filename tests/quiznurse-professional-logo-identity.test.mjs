/**
 * QUIZNURSE — Professional Non-Monogram Logo & Brand Identity Regression Suite
 */

import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { createRequire } from "node:module";

const require = createRequire(path.join(process.cwd(), "package.json"));
const sharp = require("sharp");

const repoRoot = process.cwd();
const brandDir = path.join(repoRoot, "public/brand/quiznurse");

test("Original logo master public/logo/new-logo.jpg is preserved with exact SHA256", () => {
  const masterPath = path.join(repoRoot, "public/logo/new-logo.jpg");
  assert.ok(fs.existsSync(masterPath), "public/logo/new-logo.jpg must exist");
  const hash = crypto
    .createHash("sha256")
    .update(fs.readFileSync(masterPath))
    .digest("hex")
    .toUpperCase();
  assert.equal(
    hash,
    "691F7238FBAA2DA3425FFA106782C54185503DF2C904A5B288C92E7988E3A7CD",
    "public/logo/new-logo.jpg checksum must remain unchanged"
  );
});

test("Complete SVG and PNG logo system exists under public/brand/quiznurse/", async () => {
  const svgFiles = [
    "quiznurse-logo-horizontal.svg",
    "quiznurse-logo-stacked.svg",
    "quiznurse-logo-symbol.svg",
    "quiznurse-wordmark.svg",
    "quiznurse-logo-light.svg",
    "quiznurse-logo-dark.svg",
    "quiznurse-logo-white.svg",
    "quiznurse-logo-monochrome.svg",
    "quiznurse-logo-monochrome-dark.svg",
    "favicon.svg",
  ];

  for (const name of svgFiles) {
    const svgPath = path.join(brandDir, name);
    assert.ok(fs.existsSync(svgPath), `Missing SVG: ${name}`);
    const content = fs.readFileSync(svgPath, "utf8");
    assert.ok(content.includes("<svg") && content.includes("viewBox="), `${name} must be a valid SVG with viewBox`);
    assert.ok(content.includes("<path"), `${name} must contain vector <path> geometry`);
    assert.equal(content.includes("data:image/"), false, `${name} must not embed raster data URIs`);
    assert.equal(content.includes("<text"), false, `${name} production SVG must use outlined paths, not system-dependent <text>`);
  }

  // Editable source SVG must be preserved with <text>
  const editablePath = path.join(brandDir, "source/quiznurse-editable-source.svg");
  assert.ok(fs.existsSync(editablePath), "Editable SVG source must exist");
  assert.ok(fs.readFileSync(editablePath, "utf8").includes("<text"), "Editable source must retain live <text>");

  const transparentPngs = [
    "quiznurse-logo-horizontal.png",
    "quiznurse-logo-stacked.png",
    "quiznurse-logo-symbol.png",
    "quiznurse-wordmark.png",
    "quiznurse-logo-light.png",
    "quiznurse-logo-dark.png",
    "quiznurse-logo-white.png",
    "quiznurse-logo-monochrome.png",
    "quiznurse-logo-monochrome-dark.png",
  ];

  for (const name of transparentPngs) {
    const pngPath = path.join(brandDir, name);
    assert.ok(fs.existsSync(pngPath), `Missing PNG: ${name}`);
    const meta = await sharp(pngPath).metadata();
    assert.equal(meta.format, "png");
    assert.equal(meta.hasAlpha, true, `${name} must retain transparency (alpha channel)`);
    assert.ok(meta.width > 0 && meta.height > 0);
  }
});

test("Favicon, PWA, maskable, and social assets have exact dimensions and valid formats", async () => {
  const exactPngs = [
    ["favicon-16x16.png", 16, 16],
    ["favicon-32x32.png", 32, 32],
    ["favicon-48x48.png", 48, 48],
    ["apple-touch-icon.png", 180, 180],
    ["icon-192.png", 192, 192],
    ["icon-512.png", 512, 512],
    ["icon-maskable-192.png", 192, 192],
    ["icon-maskable-512.png", 512, 512],
    ["quiznurse-og-image.png", 1200, 630],
    ["quiznurse-social-square.png", 1080, 1080],
    ["quiznurse-social-landscape.png", 1200, 675],
  ];

  for (const [name, w, h] of exactPngs) {
    const p = path.join(brandDir, name);
    assert.ok(fs.existsSync(p), `Missing asset: ${name}`);
    const meta = await sharp(p).metadata();
    assert.equal(meta.width, w, `${name} width must be ${w}`);
    assert.equal(meta.height, h, `${name} height must be ${h}`);
  }

  // Multi-resolution ICO check
  for (const icoRel of ["public/brand/quiznurse/favicon.ico", "src/app/favicon.ico"]) {
    const ico = fs.readFileSync(path.join(repoRoot, icoRel));
    assert.notEqual(ico.readUInt32BE(0), 0x89504e47, `${icoRel} must not be a renamed PNG`);
    assert.equal(ico.readUInt16LE(0), 0);
    assert.equal(ico.readUInt16LE(2), 1);
    assert.equal(ico.readUInt16LE(4), 3, `${icoRel} must contain 3 resolutions (16, 32, 48)`);
  }
});

test("QuizNurseLogo component, layout metadata, manifest, and service worker reference valid assets", () => {
  const logoSrc = fs.readFileSync(path.join(repoRoot, "src/components/brand/QuizNurseLogo.tsx"), "utf8");
  assert.ok(logoSrc.includes('"wordmark"'), "QuizNurseLogo must support wordmark variant");
  assert.ok(logoSrc.includes('alt={decorative ? "" : alt}'), "Decorative symbols must not duplicate screen reader text");
  assert.ok(logoSrc.includes("aria-hidden={decorative ? true : undefined}"), "Decorative symbols must set aria-hidden");

  for (const m of logoSrc.matchAll(/"(\/brand\/quiznurse\/[^"]+)"/g)) {
    const diskPath = path.join(repoRoot, "public", m[1].slice(1));
    assert.ok(fs.existsSync(diskPath), `QuizNurseLogo asset ${m[1]} must exist`);
  }

  const layoutSrc = fs.readFileSync(path.join(repoRoot, "src/app/layout.tsx"), "utf8");
  for (const url of [
    "/brand/quiznurse/favicon.svg",
    "/brand/quiznurse/favicon-48x48.png",
    "/brand/quiznurse/favicon-32x32.png",
    "/brand/quiznurse/favicon-16x16.png",
    "/brand/quiznurse/favicon.ico",
    "/brand/quiznurse/apple-touch-icon.png",
  ]) {
    assert.ok(layoutSrc.includes(url), `layout.tsx must reference ${url}`);
    assert.ok(fs.existsSync(path.join(repoRoot, "public", url.slice(1))), `${url} must exist on disk`);
  }

  const manifest = JSON.parse(fs.readFileSync(path.join(repoRoot, "public/manifest.json"), "utf8"));
  assert.equal(manifest.theme_color, "#245558");
  assert.equal(manifest.background_color, "#FBF9F4");
  for (const icon of manifest.icons) {
    assert.ok(icon.src.startsWith("/brand/quiznurse/"), `Manifest icon ${icon.src} must use /brand/quiznurse/`);
    assert.ok(fs.existsSync(path.join(repoRoot, "public", icon.src.slice(1))), `Manifest icon ${icon.src} must exist`);
  }

  const swSrc = fs.readFileSync(path.join(repoRoot, "public/sw.js"), "utf8");
  assert.ok(swSrc.includes("quiznurse-shell-v3"), "sw.js cache version must be bumped to evict stale logo assets");
  assert.ok(swSrc.includes('url.pathname.startsWith("/brand/")'), "sw.js must handle /brand/ assets");
});
