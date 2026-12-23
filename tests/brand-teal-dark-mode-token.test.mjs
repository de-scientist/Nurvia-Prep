import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const GLOBALS_CSS_PATH = path.join(ROOT, 'src/app/globals.css');
const HOME_PAGE_PATH = path.join(ROOT, 'src/app/page.tsx');

function extractCssBlock(css, selectorPattern) {
  const match = css.match(selectorPattern);
  assert.ok(match, `Expected CSS block matching ${selectorPattern}`);
  return match[1];
}

function parseHexColor(hex) {
  const clean = hex.replace('#', '');
  assert.equal(clean.length, 6, `Expected 6-digit hex color, got ${hex}`);
  return [
    parseInt(clean.slice(0, 2), 16) / 255,
    parseInt(clean.slice(2, 4), 16) / 255,
    parseInt(clean.slice(4, 6), 16) / 255,
  ];
}

function relativeLuminance(hex) {
  const [r, g, b] = parseHexColor(hex).map((c) =>
    c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(fgHex, bgHex) {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

test('@theme inline maps --color-brand-teal to dynamic var(--brand-teal)', () => {
  const css = fs.readFileSync(GLOBALS_CSS_PATH, 'utf8');
  const rootBlock = extractCssBlock(css, /:root\s*\{([\s\S]*?)\n\}/);
  const darkBlock = extractCssBlock(css, /\.dark\s*\{([\s\S]*?)\n\}/);
  const themeBlock = extractCssBlock(css, /@theme\s+inline\s*\{([\s\S]*?)\n\}/);

  const rootTeal = rootBlock.match(/--brand-teal:\s*(#[0-9A-Fa-f]{6})\s*;/);
  const darkTeal = darkBlock.match(/--brand-teal:\s*(#[0-9A-Fa-f]{6})\s*;/);
  const themeTeal = themeBlock.match(/--color-brand-teal:\s*([^;]+)\s*;/);

  assert.ok(rootTeal, ':root must define --brand-teal');
  assert.ok(darkTeal, '.dark must define --brand-teal');
  assert.ok(themeTeal, '@theme inline must define --color-brand-teal');

  assert.equal(rootTeal[1].toUpperCase(), '#245558', 'Light-mode --brand-teal must remain #245558');
  assert.equal(darkTeal[1].toUpperCase(), '#2DD4BF', 'Dark-mode --brand-teal must remain #2DD4BF');
  assert.equal(
    themeTeal[1].trim(),
    'var(--brand-teal)',
    '--color-brand-teal in @theme inline must reference var(--brand-teal) instead of a hardcoded hex'
  );
});

test('Light-mode and dark-mode --brand-teal values achieve WCAG AA contrast against base backgrounds', () => {
  const css = fs.readFileSync(GLOBALS_CSS_PATH, 'utf8');
  const rootBlock = extractCssBlock(css, /:root\s*\{([\s\S]*?)\n\}/);
  const darkBlock = extractCssBlock(css, /\.dark\s*\{([\s\S]*?)\n\}/);

  const lightTeal = rootBlock.match(/--brand-teal:\s*(#[0-9A-Fa-f]{6})/)[1];
  const lightBg = rootBlock.match(/--background:\s*(#[0-9A-Fa-f]{6})/)[1];
  const darkTeal = darkBlock.match(/--brand-teal:\s*(#[0-9A-Fa-f]{6})/)[1];
  const darkBg = darkBlock.match(/--background:\s*(#[0-9A-Fa-f]{6})/)[1];

  const lightContrast = contrastRatio(lightTeal, lightBg);
  const darkContrast = contrastRatio(darkTeal, darkBg);

  assert.ok(
    lightContrast >= 4.5,
    `Light-mode contrast (${lightTeal} on ${lightBg}) must be >= 4.5:1, got ${lightContrast.toFixed(2)}:1`
  );
  assert.ok(
    darkContrast >= 4.5,
    `Dark-mode contrast (${darkTeal} on ${darkBg}) must be >= 4.5:1, got ${darkContrast.toFixed(2)}:1`
  );
});

test('Homepage hero accent text uses text-brand-teal', () => {
  const home = fs.readFileSync(HOME_PAGE_PATH, 'utf8');
  assert.match(home, /<span className="text-brand-teal">ATI<\/span>/);
  assert.match(home, /<span className="text-brand-teal">HESI<\/span>/);
  assert.match(home, /<span className="text-brand-teal">Examplify<\/span>/);
});
