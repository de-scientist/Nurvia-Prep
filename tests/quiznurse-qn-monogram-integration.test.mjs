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

// 1. Authoritative master logo preserved and valid
check("Authoritative master QuizNurse-logo.jpg is preserved and valid", () => {
  const masterBuf = readBuf("public/logo/QuizNurse-logo.jpg");
  assert.ok(masterBuf.length > 100000, "Master QuizNurse-logo.jpg must be intact");
  assert.equal(masterBuf[0], 0xff);
  assert.equal(masterBuf[1], 0xd8);
});

// 2. Derived symbol and brand lockup PNGs exist with valid dimensions
check("Derived QuizNurse brand logo PNGs and symbol exist with valid PNG headers", () => {
  for (const [rel, expectedW, expectedH] of [
    ["public/brand/quiznurse-logo-full.png", 1024, 314],
    ["public/brand/quiznurse-logo-transparent.png", 1024, 314],
    ["public/brand/quiznurse-logo-light-bg.png", 1024, 314],
    ["public/brand/quiznurse-logo-dark-bg.png", 1064, 354],
    ["public/brand/quiznurse-logo-horizontal.png", 512, 157],
    ["public/brand/quiznurse-logo-compact.png", 320, 98],
    ["public/brand/quiznurse-symbol.png", 512, 512],
  ]) {
    const dims = readPngDimensions(readBuf(rel));
    assert.equal(dims.width, expectedW, `${rel} width must be ${expectedW}`);
    assert.equal(dims.height, expectedH, `${rel} height must be ${expectedH}`);
  }
});

// 3. Social sharing OG image exists with 1200x630 dimensions
check("Social sharing OG image public/social/quiznurse-og-image.png is 1200x630", () => {
  const dims = readPngDimensions(readBuf("public/social/quiznurse-og-image.png"));
  assert.equal(dims.width, 1200);
  assert.equal(dims.height, 630);
});

// 4. Shared brand component supports all variants and resolves all assets to valid disk files
check("QuizNurseLogo supports full, compact, stacked, symbol, and icon variants with valid assets", () => {
  const src = readText("src/components/brand/QuizNurseLogo.tsx");
  assert.ok(src.includes('"full" | "compact" | "symbol" | "stacked" | "icon"'));
  assert.ok(src.includes('alt={decorative ? "" : alt}'), "Must support decorative and accessible alt semantics");
  assert.ok(src.includes("aria-hidden={decorative ? true : undefined}"), "Must mark decorative symbol aria-hidden");
  assert.ok(src.includes("aspect-square object-contain"), "Must preserve square aspect ratio without distortion");

  const assetMatches = [...src.matchAll(/"(\/(?:brand|icons|social)\/[^"]+)"/g)].map((m) => m[1]);
  assert.ok(assetMatches.length >= 8, "Expected brand/icon/social asset paths in QuizNurseLogo.tsx");
  for (const assetUrl of assetMatches) {
    const diskPath = path.join(repoRoot, "public", assetUrl.slice(1));
    assert.ok(fs.existsSync(diskPath), `Referenced asset ${assetUrl} must exist on disk`);
  }
});

// 5. Generated raster PNG icons exist with exact dimensions
check("Generated PNG favicon and application icons exist with valid PNG headers and dimensions", () => {
  const expectedPngs = [
    ["public/icons/favicon-16x16.png", 16],
    ["public/icons/favicon-32x32.png", 32],
    ["public/icons/favicon-48x48.png", 48],
    ["public/icons/apple-touch-icon.png", 180],
    ["public/icons/icon-192.png", 192],
    ["public/icons/icon-512.png", 512],
    ["public/icons/icon-maskable-192.png", 192],
    ["public/icons/icon-maskable-512.png", 512],
    ["public/brand/quiznurse-symbol.png", 512],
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
    const magic = ico.readUInt32BE(imgOff);
    assert.ok(magic === 0x89504e47 || ico.readUInt32LE(imgOff) === 40, `ICO entry ${i} must be PNG or DIB`);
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
    "/icons/favicon.svg",
    "/icons/favicon-48x48.png",
    "/icons/favicon-32x32.png",
    "/icons/favicon-16x16.png",
    "/favicon.ico",
    "/icons/apple-touch-icon.png",
    "/manifest.json",
  ]) {
    assert.ok(layout.includes(expected), `Root layout metadata must reference ${expected}`);
  }
  const seo = readText("src/components/common/SeoHeader.tsx");
  assert.ok(seo.includes("/icons/favicon.svg"));
  assert.ok(seo.includes("/icons/apple-touch-icon.png"));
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
  assert.ok(webFooter.includes("QuizNurse") && !webFooter.includes("NurviaLogo"));

  const programs = ["ati-teas", "hesi-a2", "lpn-nursing", "nclex-pn", "nclex-rn", "rn-nursing"];
  for (const prog of programs) {
    const livexamNav = readText(`src/app/web/(livexams)/${prog}/includes/navbar/Navbar.tsx`);
    assert.ok(livexamNav.includes("/brand/quiznurse-symbol.png"), `Livexam navbar ${prog} must use /brand/quiznurse-symbol.png`);
    assert.ok(!livexamNav.includes("/logo/logo.png"), `Livexam navbar ${prog} must not reference legacy /logo/logo.png`);
  }

  const preloader = readText("src/components/common/dashboards/elements/DashboardPreloader.tsx");
  assert.ok(preloader.includes("Loading QuizNurse Workspace") && !preloader.includes("NURVIA"));
});

console.log(`\n=== ALL ${passed}/${passed} QN MONOGRAM REGRESSION CHECKS PASSED ===`);
