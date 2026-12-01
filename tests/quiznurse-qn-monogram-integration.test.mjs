/**
 * QUIZNURSE — Official QN Monogram Integration & Brand Asset Consolidation Regression Suite
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const repoRoot = process.cwd();
const readText = (rel) => fs.readFileSync(path.join(repoRoot, rel), "utf8");
const readBuf = (rel) => fs.readFileSync(path.join(repoRoot, rel));

function readPngDimensions(buf) {
  // PNG signature: 89 50 4E 47 0D 0A 1A 0A
  assert.deepEqual(
    [...buf.subarray(0, 8)],
    [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
    "File must have a valid PNG signature"
  );
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log(`[PASS] ${passed}. ${name}`);
}

console.log("=== QUIZNURSE QN MONOGRAM INTEGRATION REGRESSION SUITE ===");

// 1. Authoritative master assets preserved and valid
const masterSvg = readText("public/brand/quiznurse-qn-monogram.svg");
check("Authoritative master QN SVG and 1024x1024 PNG are preserved and valid", () => {
  assert.ok(masterSvg.trimStart().startsWith("<svg"), "Master SVG must be valid XML SVG");
  assert.ok(masterSvg.includes('viewBox="0 0 1024 1024"'), "Master SVG must keep 1024x1024 viewBox");
  assert.ok(masterSvg.includes("#0A6265"), "Clinical Teal #0A6265 required");
  assert.ok(masterSvg.includes("#C58B43"), "Warm Amber #C58B43 required");
  assert.ok(masterSvg.includes("#FFFFFF"), "Pure White #FFFFFF required");
  assert.ok(masterSvg.includes("M 423.04 670.61"), "Exact Q geometry path required");
  assert.ok(masterSvg.includes("M 525 340 L 597 340"), "Exact N geometry path required");
  assert.ok(masterSvg.includes("M 340.98 520 L 406.66 520"), "Exact amber Q-tail geometry path required");

  const masterPng = readBuf("public/brand/quiznurse-qn-monogram.png");
  const dims = readPngDimensions(masterPng);
  assert.equal(dims.width, 1024);
  assert.equal(dims.height, 1024);
});

// 2. Symbol, app icon, and SVG favicon match authoritative master SVG verbatim
check("quiznurse-symbol.svg, quiznurse-app-icon.svg, and favicon.svg match master SVG byte-for-byte", () => {
  const masterBytes = readBuf("public/brand/quiznurse-qn-monogram.svg");
  for (const rel of [
    "public/brand/quiznurse-symbol.svg",
    "public/brand/quiznurse-app-icon.svg",
    "public/brand/favicon.svg",
  ]) {
    const bytes = readBuf(rel);
    assert.ok(
      bytes.equals(masterBytes),
      `${rel} must be byte-identical to public/brand/quiznurse-qn-monogram.svg`
    );
  }
});

// 3. Full wordmark SVGs preserve wordmarks and embed official QN monogram geometry
check("Composite wordmark SVGs preserve QuizNurse wordmark and official QN monogram geometry", () => {
  for (const rel of [
    "public/brand/quiznurse-logo-light.svg",
    "public/brand/quiznurse-logo-dark.svg",
    "public/brand/quiznurse-logo-stacked.svg",
    "public/brand/quiznurse-social-preview.svg",
  ]) {
    const svg = readText(rel);
    assert.ok(svg.includes('viewBox="0 0 1024 1024"'), `${rel} must embed 1024x1024 monogram`);
    assert.ok(svg.includes("M 423.04 670.61"), `${rel} must contain official Q path`);
    assert.ok(svg.includes("M 525 340 L 597 340"), `${rel} must contain official N path`);
    assert.ok(svg.includes("M 340.98 520 L 406.66 520"), `${rel} must contain official Q-tail path`);
    assert.ok(svg.includes("Quiz") && svg.includes("Nurse"), `${rel} must preserve QuizNurse wordmark`);
  }
});

// 4. Shared brand component supports all variants and resolves all assets to valid disk files
check("QuizNurseLogo supports full, compact, stacked, symbol, and icon variants with valid assets", () => {
  const src = readText("src/components/brand/QuizNurseLogo.tsx");
  assert.ok(src.includes('"full" | "compact" | "symbol" | "stacked" | "icon"'));
  assert.ok(src.includes('alt={decorative ? "" : alt}'), "Must support decorative and accessible alt semantics");
  assert.ok(src.includes("aria-hidden={decorative ? true : undefined}"), "Must mark decorative symbol aria-hidden");
  assert.ok(src.includes("aspect-square object-contain"), "Must preserve square aspect ratio without distortion");

  const assetMatches = [...src.matchAll(/"(\/brand\/[^"]+)"/g)].map((m) => m[1]);
  assert.ok(assetMatches.length >= 6, "Expected brand asset paths in QuizNurseLogo.tsx");
  for (const assetUrl of assetMatches) {
    const diskPath = path.join(repoRoot, "public", assetUrl.slice(1));
    assert.ok(fs.existsSync(diskPath), `Referenced asset ${assetUrl} must exist on disk`);
  }
});

// 5. Generated raster PNG icons exist with exact dimensions
check("Generated PNG favicon and application icons exist with valid PNG headers and dimensions", () => {
  const expectedPngs = [
    ["public/brand/favicon-16x16.png", 16],
    ["public/brand/favicon-32x32.png", 32],
    ["public/brand/favicon-48x48.png", 48],
    ["public/brand/apple-touch-icon.png", 180],
    ["public/brand/icon-192.png", 192],
    ["public/brand/icon-512.png", 512],
    ["public/favicons/favicon.png", 32],
    ["public/logo/logo.png", 128],
    ["public/logo/logo-dark.png", 128],
  ];
  for (const [rel, expectedSize] of expectedPngs) {
    const dims = readPngDimensions(readBuf(rel));
    assert.equal(dims.width, expectedSize, `${rel} width must be ${expectedSize}`);
    assert.equal(dims.height, expectedSize, `${rel} height must be ${expectedSize}`);
  }
});

// 6. Genuine multi-resolution ICO binary at src/app/favicon.ico
check("src/app/favicon.ico is a valid multi-size ICO binary (16x16, 32x32, 48x48)", () => {
  const ico = readBuf("src/app/favicon.ico");
  // Must NOT be a renamed PNG
  assert.notEqual(ico.readUInt32BE(0), 0x89504e47, "favicon.ico must not be a renamed PNG");
  assert.equal(ico.readUInt16LE(0), 0, "ICO reserved field must be 0");
  assert.equal(ico.readUInt16LE(2), 1, "ICO type must be 1");
  const count = ico.readUInt16LE(4);
  assert.equal(count, 3, "ICO should contain 3 resolutions (16, 32, 48)");

  const sizes = [];
  for (let i = 0; i < count; i++) {
    const off = 6 + i * 16;
    const w = ico.readUInt8(off);
    const h = ico.readUInt8(off + 1);
    const sz = ico.readUInt32LE(off + 8);
    const imgOff = ico.readUInt32LE(off + 12);
    assert.equal(w, h, `ICO entry ${i} must be square`);
    assert.ok(imgOff + sz <= ico.length, `ICO entry ${i} bounds must fit file`);
    assert.equal(ico.readUInt32LE(imgOff), 40, `ICO entry ${i} must have valid 40-byte BITMAPINFOHEADER`);
    sizes.push(w);
  }
  assert.deepEqual(sizes, [16, 32, 48]);
});

// 7. PWA manifest references valid existing icons
check("public/manifest.json references valid existing SVG and PNG icons", () => {
  const manifest = JSON.parse(readText("public/manifest.json"));
  assert.equal(manifest.short_name, "QuizNurse");
  assert.equal(manifest.theme_color, "#0A6265");
  assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 4);
  for (const icon of manifest.icons) {
    assert.ok(icon.src.startsWith("/"), `Icon src must be root-relative: ${icon.src}`);
    const diskPath = path.join(repoRoot, "public", icon.src.slice(1));
    assert.ok(fs.existsSync(diskPath), `Manifest icon ${icon.src} must exist on disk`);
  }
});

// 8. Root layout and SeoHeader icon metadata resolve to valid assets
check("src/app/layout.tsx and SeoHeader.tsx reference valid existing icon assets", () => {
  const layout = readText("src/app/layout.tsx");
  for (const expected of [
    "/brand/favicon.svg",
    "/brand/favicon-32x32.png",
    "/brand/favicon-16x16.png",
    "/favicon.ico",
    "/brand/apple-touch-icon.png",
    "/brand/quiznurse-app-icon.svg",
    "/manifest.json",
  ]) {
    assert.ok(layout.includes(expected), `Root layout metadata must reference ${expected}`);
  }
  const seo = readText("src/components/common/SeoHeader.tsx");
  assert.ok(seo.includes("/brand/favicon.svg"));
  assert.ok(seo.includes("/brand/apple-touch-icon.png"));
});

// 9. Authentication, registration, recovery, and verification pages retain AuthShell & contrast
check("Auth pages retain AuthShell and mobile banner uses inverted branding", () => {
  const authShell = readText("src/components/auth/auth-shell.tsx");
  assert.ok(authShell.includes('<QuizNurseLogo variant="full" inverted={true}'));
  assert.ok(authShell.includes('<Logo variant="compact" size="sm" inverted={true} withLink={false} />'));

  for (const rel of [
    "src/app/sign-in/page.tsx",
    "src/app/sign-up/page.tsx",
    "src/app/forgot-password/page.tsx",
    "src/app/reset-password/page.tsx",
    "src/app/(web)/auth/login/page.tsx",
    "src/app/(web)/auth/register/page.tsx",
    "src/app/(web)/auth/recovery/password/page.tsx",
    "src/app/(web)/auth/validate/ValidateClient.tsx",
  ]) {
    assert.ok(readText(rel).includes("AuthShell"), `${rel} must remain integrated with AuthShell`);
  }
});

// 10. Active navbars and shells have zero obsolete NurviaLogo imports or /logo/logo.png refs
check("Active navigation, footers, and livexam navbars use QuizNurse branding without legacy logo paths", () => {
  const webNav = readText("src/app/(web)/includes/navbar/index.tsx");
  const webFooter = readText("src/app/(web)/includes/footer/index.tsx");
  assert.ok(webNav.includes("QuizNurseLogo") && !webNav.includes("NurviaLogo"));
  assert.ok(webFooter.includes("QuizNurseLogo") && !webFooter.includes("NurviaLogo"));

  const programs = ["ati-teas", "hesi-a2", "lpn-nursing", "nclex-pn", "nclex-rn", "rn-nursing"];
  for (const prog of programs) {
    const livexamNav = readText(`src/app/web/(livexams)/${prog}/includes/navbar/Navbar.tsx`);
    assert.ok(livexamNav.includes("/brand/quiznurse-symbol.svg"), `Livexam navbar ${prog} must use /brand/quiznurse-symbol.svg`);
    assert.ok(!livexamNav.includes("/logo/logo.png"), `Livexam navbar ${prog} must not reference legacy /logo/logo.png`);
  }

  const preloader = readText("src/components/common/dashboards/elements/DashboardPreloader.tsx");
  assert.ok(preloader.includes("Loading QuizNurse Workspace") && !preloader.includes("NURVIA"));
});

console.log(`\n=== ALL ${passed}/${passed} QN MONOGRAM REGRESSION CHECKS PASSED ===`);
