/**
 * QuizNurse — Official Brand Asset Generator
 *
 * Generates device-independent vector SVGs (with outlined wordmark paths from Segoe UI Bold
 * plus editable <text> source), transparent PNGs, multi-resolution ICO, PWA/maskable icons,
 * and social sharing banners under public/brand/quiznurse/ (and synced legacy paths).
 *
 * Usage: node scripts/brand/generate-quiznurse-brand-assets.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const sharp = require("sharp");

const repoRoot = process.cwd();
const outDir = path.join(repoRoot, "public/brand/quiznurse");
const sourceDir = path.join(outDir, "source");
fs.mkdirSync(outDir, { recursive: true });
fs.mkdirSync(sourceDir, { recursive: true });

// ---------------------------------------------------------------------------
// 1. Brand Color Palette (Preserved Official QuizNurse Tokens)
// ---------------------------------------------------------------------------
const PALETTE = {
  deepTeal: "#245558",
  secondaryTeal: "#478684",
  darkTeal: "#12353B",
  lightTeal: "#7AB3B1",
  gold: "#C79C5E",
  goldHighlight: "#F4DCAE",
  warmOffWhite: "#FBF9F4",
  white: "#FFFFFF",
};

// ---------------------------------------------------------------------------
// 2. Minimal TrueType (TTF) Glyph Outline Extractor for Device-Independent SVGs
// ---------------------------------------------------------------------------
function loadTtfFont(fontPath) {
  const buf = fs.readFileSync(fontPath);
  const numTables = buf.readUInt16BE(4);
  const tables = {};
  for (let i = 0; i < numTables; i++) {
    const off = 12 + i * 16;
    const tag = buf.toString("ascii", off, off + 4);
    tables[tag] = {
      offset: buf.readUInt32BE(off + 8),
      length: buf.readUInt32BE(off + 12),
    };
  }

  const headOff = tables.head.offset;
  const unitsPerEm = buf.readUInt16BE(headOff + 18);
  const indexToLocFormat = buf.readInt16BE(headOff + 50);

  const hheaOff = tables.hhea.offset;
  const numberOfHMetrics = buf.readUInt16BE(hheaOff + 34);

  // Parse cmap format 4 (Windows Unicode BMP)
  const cmapOff = tables.cmap.offset;
  const numSubtables = buf.readUInt16BE(cmapOff + 2);
  let subtableOff = -1;
  for (let i = 0; i < numSubtables; i++) {
    const recOff = cmapOff + 4 + i * 8;
    const platformId = buf.readUInt16BE(recOff);
    const encodingId = buf.readUInt16BE(recOff + 2);
    const offset = buf.readUInt32BE(recOff + 4);
    if ((platformId === 3 && encodingId === 1) || platformId === 0) {
      const fmt = buf.readUInt16BE(cmapOff + offset);
      if (fmt === 4) {
        subtableOff = cmapOff + offset;
        break;
      }
    }
  }
  if (subtableOff === -1) throw new Error("No cmap format 4 subtable found");

  const segCount = buf.readUInt16BE(subtableOff + 6) / 2;
  const endCodesOff = subtableOff + 14;
  const startCodesOff = endCodesOff + segCount * 2 + 2;
  const idDeltaOff = startCodesOff + segCount * 2;
  const idRangeOffsetOff = idDeltaOff + segCount * 2;

  function getGlyphIndex(codePoint) {
    for (let i = 0; i < segCount; i++) {
      const endCode = buf.readUInt16BE(endCodesOff + i * 2);
      if (codePoint <= endCode) {
        const startCode = buf.readUInt16BE(startCodesOff + i * 2);
        if (codePoint < startCode) return 0;
        const idDelta = buf.readInt16BE(idDeltaOff + i * 2);
        const idRangeOffset = buf.readUInt16BE(idRangeOffsetOff + i * 2);
        if (idRangeOffset === 0) {
          return (codePoint + idDelta) & 0xffff;
        }
        const ptr =
          idRangeOffsetOff +
          i * 2 +
          idRangeOffset +
          (codePoint - startCode) * 2;
        const glyphId = buf.readUInt16BE(ptr);
        return glyphId === 0 ? 0 : (glyphId + idDelta) & 0xffff;
      }
    }
    return 0;
  }

  function getAdvanceWidth(glyphId) {
    const hmtxOff = tables.hmtx.offset;
    if (glyphId < numberOfHMetrics) {
      return buf.readUInt16BE(hmtxOff + glyphId * 4);
    }
    return buf.readUInt16BE(hmtxOff + (numberOfHMetrics - 1) * 4);
  }

  function getGlyphOffset(glyphId) {
    const locaOff = tables.loca.offset;
    if (indexToLocFormat === 0) {
      const o1 = buf.readUInt16BE(locaOff + glyphId * 2) * 2;
      const o2 = buf.readUInt16BE(locaOff + (glyphId + 1) * 2) * 2;
      return o1 === o2 ? -1 : tables.glyf.offset + o1;
    }
    const o1 = buf.readUInt32BE(locaOff + glyphId * 4);
    const o2 = buf.readUInt32BE(locaOff + (glyphId + 1) * 4);
    return o1 === o2 ? -1 : tables.glyf.offset + o1;
  }

  function getGlyphContours(glyphId) {
    const gOff = getGlyphOffset(glyphId);
    if (gOff === -1) return [];
    const numberOfContours = buf.readInt16BE(gOff);
    if (numberOfContours < 0) {
      throw new Error(`Composite glyph ${glyphId} not expected for ASCII`);
    }
    let p = gOff + 10;
    const endPtsOfContours = [];
    for (let i = 0; i < numberOfContours; i++) {
      endPtsOfContours.push(buf.readUInt16BE(p));
      p += 2;
    }
    const instructionLength = buf.readUInt16BE(p);
    p += 2 + instructionLength;

    const totalPoints = endPtsOfContours[numberOfContours - 1] + 1;
    const flags = [];
    while (flags.length < totalPoints) {
      const flag = buf.readUInt8(p++);
      flags.push(flag);
      if (flag & 0x08) {
        const repeat = buf.readUInt8(p++);
        for (let r = 0; r < repeat; r++) flags.push(flag);
      }
    }

    const xs = [];
    let x = 0;
    for (let i = 0; i < totalPoints; i++) {
      const f = flags[i];
      if (f & 0x02) {
        const dx = buf.readUInt8(p++);
        x += f & 0x10 ? dx : -dx;
      } else if (!(f & 0x10)) {
        x += buf.readInt16BE(p);
        p += 2;
      }
      xs.push(x);
    }

    const ys = [];
    let y = 0;
    for (let i = 0; i < totalPoints; i++) {
      const f = flags[i];
      if (f & 0x04) {
        const dy = buf.readUInt8(p++);
        y += f & 0x20 ? dy : -dy;
      } else if (!(f & 0x20)) {
        y += buf.readInt16BE(p);
        p += 2;
      }
      ys.push(y);
    }

    const contours = [];
    let start = 0;
    for (const end of endPtsOfContours) {
      const pts = [];
      for (let i = start; i <= end; i++) {
        pts.push({
          x: xs[i],
          y: ys[i],
          onCurve: Boolean(flags[i] & 0x01),
        });
      }
      contours.push(pts);
      start = end + 1;
    }
    return contours;
  }

  function textToSvgPaths(text, { x = 0, y = 0, fontSize = 40, letterSpacing = -0.6 } = {}) {
    const scale = fontSize / unitsPerEm;
    let cursorX = x;
    const segments = [];
    const perChar = [];

    for (let idx = 0; idx < text.length; idx++) {
      const ch = text[idx];
      const glyphId = getGlyphIndex(ch.charCodeAt(0));
      const contours = getGlyphContours(glyphId);
      const adv = getAdvanceWidth(glyphId) * scale;
      let charD = "";

      for (const pts of contours) {
        if (pts.length === 0) continue;
        // Build quadratic bezier path from TrueType contour
        const expanded = [];
        for (let i = 0; i < pts.length; i++) {
          const curr = pts[i];
          const next = pts[(i + 1) % pts.length];
          expanded.push(curr);
          if (!curr.onCurve && !next.onCurve) {
            expanded.push({
              x: (curr.x + next.x) / 2,
              y: (curr.y + next.y) / 2,
              onCurve: true,
            });
          }
        }

        // Rotate so we start on an on-curve point
        let firstOn = expanded.findIndex((pt) => pt.onCurve);
        if (firstOn === -1) firstOn = 0;
        const ordered = [
          ...expanded.slice(firstOn),
          ...expanded.slice(0, firstOn),
        ];

        const tx = (px) => +(cursorX + px * scale).toFixed(2);
        const ty = (py) => +(y - py * scale).toFixed(2);

        charD += `M${tx(ordered[0].x)} ${ty(ordered[0].y)}`;
        let i = 1;
        while (i < ordered.length) {
          const p1 = ordered[i];
          if (p1.onCurve) {
            charD += `L${tx(p1.x)} ${ty(p1.y)}`;
            i += 1;
          } else {
            const p2 = ordered[(i + 1) % ordered.length];
            charD += `Q${tx(p1.x)} ${ty(p1.y)} ${tx(p2.x)} ${ty(p2.y)}`;
            i += 2;
          }
        }
        charD += "Z";
      }

      segments.push(charD);
      perChar.push({ ch, d: charD, startX: cursorX, width: adv });
      cursorX += adv + (idx < text.length - 1 ? letterSpacing : 0);
    }

    return {
      fullD: segments.join(" "),
      perChar,
      endX: cursorX,
    };
  }

  return { textToSvgPaths };
}

const font = loadTtfFont("C:/Windows/Fonts/segoeuib.ttf");

// ---------------------------------------------------------------------------
// 3. Official Symbol SVG Artwork ("The Clinical Codex & Ascending Beacon")
// ---------------------------------------------------------------------------
// Designed on a 64x64 coordinate grid with balanced padding (active bounds: x 7..57, y 6..56).
// - Left Codex Wing: Deep structured nursing knowledge
// - Right Codex Wing: Clinical application & adaptive learning
// - Ascending 4-Point Clinical Beacon: Guiding clarity, readiness & clinical precision
function buildSymbolPaths({ leftFill, rightFill, beaconFill, beaconHighlightFill = null }) {
  // Left architectural open-codex wing
  const leftWing =
    "M30.2 54.5C22.4 51.6 13.8 48.2 9.2 44.8C8.1 44 7.5 42.8 7.5 41.4V19.6C7.5 17.6 9.5 16.3 11.3 17.1C17.2 19.6 24.4 23.1 30.2 27.2V54.5Z";
  // Right architectural open-codex wing (mirrored across x=32)
  const rightWing =
    "M33.8 54.5C41.6 51.6 50.2 48.2 54.8 44.8C55.9 44 56.5 42.8 56.5 41.4V19.6C56.5 17.6 54.5 16.3 52.7 17.1C46.8 19.6 39.6 23.1 33.8 27.2V54.5Z";
  // Ascending 4-point clinical beacon rising from the codex cradle
  const beaconOuter =
    "M32 6.5Q34.1 14.4 41.5 16.5Q34.1 18.6 32 26.5Q29.9 18.6 22.5 16.5Q29.9 14.4 32 6.5Z";
  // Subtle inner highlight facet on the beacon (used on primary/dark full-color marks)
  const beaconInner =
    "M32 10.8Q33.1 15.4 37.2 16.5Q33.1 17.6 32 22.2Q30.9 17.6 26.8 16.5Q30.9 15.4 32 10.8Z";

  return `
    <path d="${leftWing}" fill="${leftFill}"/>
    <path d="${rightWing}" fill="${rightFill}"/>
    <path d="${beaconOuter}" fill="${beaconFill}"/>
    ${beaconHighlightFill ? `<path d="${beaconInner}" fill="${beaconHighlightFill}" opacity="0.55"/>` : ""}
  `.trim();
}

function makeSymbolSvg({ leftFill, rightFill, beaconFill, beaconHighlightFill = null, size = 64 }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${size}" height="${size}" fill="none" role="img" aria-label="QuizNurse symbol">
  ${buildSymbolPaths({ leftFill, rightFill, beaconFill, beaconHighlightFill })}
</svg>
`;
}

// ---------------------------------------------------------------------------
// 4. Wordmark & Lockup Builders
// ---------------------------------------------------------------------------
function makeWordmarkSvg({ quizFill, nurseFill }) {
  const { perChar, endX } = font.textToSvgPaths("QuizNurse", {
    x: 8,
    y: 48,
    fontSize: 44,
    letterSpacing: -0.9,
  });
  const quizD = perChar.slice(0, 4).map((c) => c.d).join(" ");
  const nurseD = perChar.slice(4).map((c) => c.d).join(" ");
  const viewW = Math.ceil(endX + 8);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${viewW} 64" width="${viewW}" height="64" fill="none" role="img" aria-label="QuizNurse">
  <path d="${quizD}" fill="${quizFill}"/>
  <path d="${nurseD}" fill="${nurseFill}"/>
</svg>
`;
}

function makeHorizontalSvg({
  leftFill,
  rightFill,
  beaconFill,
  beaconHighlightFill = null,
  quizFill,
  nurseFill,
}) {
  const { perChar, endX } = font.textToSvgPaths("QuizNurse", {
    x: 78,
    y: 47.5,
    fontSize: 42,
    letterSpacing: -0.8,
  });
  const quizD = perChar.slice(0, 4).map((c) => c.d).join(" ");
  const nurseD = perChar.slice(4).map((c) => c.d).join(" ");
  const viewW = Math.ceil(endX + 12);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${viewW} 64" width="${viewW}" height="64" fill="none" role="img" aria-label="QuizNurse">
  <g transform="translate(8, 5) scale(0.84375)">
    ${buildSymbolPaths({ leftFill, rightFill, beaconFill, beaconHighlightFill })}
  </g>
  <path d="${quizD}" fill="${quizFill}"/>
  <path d="${nurseD}" fill="${nurseFill}"/>
</svg>
`;
}

function makeStackedSvg({
  leftFill,
  rightFill,
  beaconFill,
  beaconHighlightFill = null,
  quizFill,
  nurseFill,
}) {
  const { perChar, endX } = font.textToSvgPaths("QuizNurse", {
    x: 0,
    y: 128,
    fontSize: 36,
    letterSpacing: -0.7,
  });
  const textWidth = endX;
  const viewW = 220;
  const offsetX = +((viewW - textWidth) / 2).toFixed(2);
  const quizD = perChar.slice(0, 4).map((c) => c.d).join(" ");
  const nurseD = perChar.slice(4).map((c) => c.d).join(" ");

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${viewW} 152" width="${viewW}" height="152" fill="none" role="img" aria-label="QuizNurse">
  <g transform="translate(68, 12) scale(1.3125)">
    ${buildSymbolPaths({ leftFill, rightFill, beaconFill, beaconHighlightFill })}
  </g>
  <g transform="translate(${offsetX}, 0)">
    <path d="${quizD}" fill="${quizFill}"/>
    <path d="${nurseD}" fill="${nurseFill}"/>
  </g>
</svg>
`;
}

function makeEditableSourceSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 64" width="280" height="64" fill="none" role="img" aria-label="QuizNurse Editable Source">
  <!-- Editable Brand Source: Symbol + Live Text (Plus Jakarta Sans / Segoe UI Bold) -->
  <g id="quiznurse-symbol" transform="translate(8, 5) scale(0.84375)">
    ${buildSymbolPaths({
      leftFill: PALETTE.deepTeal,
      rightFill: PALETTE.secondaryTeal,
      beaconFill: PALETTE.gold,
      beaconHighlightFill: PALETTE.goldHighlight,
    })}
  </g>
  <text
    id="quiznurse-wordmark"
    x="78"
    y="47.5"
    font-family="'Plus Jakarta Sans', 'Segoe UI', 'Inter', system-ui, sans-serif"
    font-size="42"
    font-weight="700"
    letter-spacing="-0.8"
  ><tspan fill="${PALETTE.darkTeal}">Quiz</tspan><tspan fill="${PALETTE.deepTeal}">Nurse</tspan></text>
</svg>
`;
}

// ---------------------------------------------------------------------------
// 5. Multi-Resolution ICO Builder (Valid 00 00 01 00 header + PNG payloads)
// ---------------------------------------------------------------------------
function buildIcoBuffer(pngBuffersWithSize) {
  const count = pngBuffersWithSize.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // Reserved
  header.writeUInt16LE(1, 2); // Type: 1 = ICO
  header.writeUInt16LE(count, 4);

  const dirEntries = [];
  let offset = 6 + count * 16;

  for (const { size, buf } of pngBuffersWithSize) {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size === 256 ? 0 : size, 0);
    entry.writeUInt8(size === 256 ? 0 : size, 1);
    entry.writeUInt8(0, 2); // Color palette
    entry.writeUInt8(0, 3); // Reserved
    entry.writeUInt16LE(1, 4); // Color planes
    entry.writeUInt16LE(32, 6); // Bits per pixel
    entry.writeUInt32LE(buf.length, 8);
    entry.writeUInt32LE(offset, 12);
    dirEntries.push(entry);
    offset += buf.length;
  }

  return Buffer.concat([header, ...dirEntries, ...pngBuffersWithSize.map((p) => p.buf)]);
}

// ---------------------------------------------------------------------------
// 6. Generate All Brand Assets
// ---------------------------------------------------------------------------
async function renderSvgToPng(svgString, outPath, { width, height }) {
  const buf = Buffer.from(svgString, "utf8");
  await sharp(buf, { density: 300 })
    .resize(width, height, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png({ compressionLevel: 9 })
    .toFile(outPath);
}

async function generateSocialImage({ width, height, outPath, layout = "landscape" }) {
  const isSquare = layout === "square";
  const symbolScale = isSquare ? 3.2 : 2.2;
  const symbolX = isSquare ? Math.round((width - 64 * symbolScale) / 2) : 96;
  const symbolY = isSquare ? 210 : 120;

  const { perChar, endX } = font.textToSvgPaths("QuizNurse", {
    x: 0,
    y: 0,
    fontSize: isSquare ? 92 : 76,
    letterSpacing: -1.8,
  });
  const quizD = perChar.slice(0, 4).map((c) => c.d).join(" ");
  const nurseD = perChar.slice(4).map((c) => c.d).join(" ");
  const wordmarkX = isSquare ? Math.round((width - endX) / 2) : 96;
  const wordmarkY = isSquare ? 530 : 355;

  const tagline = font.textToSvgPaths("Clinical Judgment & Nursing Exam Preparation", {
    x: 0,
    y: 0,
    fontSize: isSquare ? 30 : 28,
    letterSpacing: -0.3,
  });
  const tagX = isSquare ? Math.round((width - tagline.endX) / 2) : 96;
  const tagY = isSquare ? 600 : 418;

  const domain = font.textToSvgPaths("www.quiznurse.com", {
    x: 0,
    y: 0,
    fontSize: 22,
    letterSpacing: 0.2,
  });
  const domX = isSquare ? Math.round((width - domain.endX) / 2) : 96;
  const domY = isSquare ? 940 : height - 72;

  // Decorative architectural codex motif in right/background
  const bgMotif = isSquare
    ? `<g transform="translate(${width - 260}, -40) scale(5.5)" opacity="0.06">
        ${buildSymbolPaths({ leftFill: PALETTE.white, rightFill: PALETTE.lightTeal, beaconFill: PALETTE.goldHighlight })}
      </g>`
    : `<g transform="translate(${width - 420}, ${Math.round((height - 340) / 2)}) scale(5.4)" opacity="0.14">
        ${buildSymbolPaths({ leftFill: PALETTE.secondaryTeal, rightFill: PALETTE.lightTeal, beaconFill: PALETTE.goldHighlight })}
      </g>`;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
  <defs>
    <linearGradient id="bgGrad" x1="0" y1="0" x2="${width}" y2="${height}" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#12353B"/>
      <stop offset="55%" stop-color="#245558"/>
      <stop offset="100%" stop-color="#163E44"/>
    </linearGradient>
    <linearGradient id="goldBar" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#C79C5E"/>
      <stop offset="50%" stop-color="#F4DCAE"/>
      <stop offset="100%" stop-color="#C79C5E"/>
    </linearGradient>
  </defs>
  <rect width="${width}" height="${height}" fill="url(#bgGrad)"/>
  <rect x="0" y="0" width="${width}" height="8" fill="url(#goldBar)"/>
  ${bgMotif}
  <g transform="translate(${symbolX}, ${symbolY}) scale(${symbolScale})">
    ${buildSymbolPaths({
      leftFill: PALETTE.secondaryTeal,
      rightFill: PALETTE.lightTeal,
      beaconFill: PALETTE.goldHighlight,
      beaconHighlightFill: PALETTE.white,
    })}
  </g>
  <g transform="translate(${wordmarkX}, ${wordmarkY})">
    <path d="${quizD}" fill="${PALETTE.warmOffWhite}"/>
    <path d="${nurseD}" fill="${PALETTE.goldHighlight}"/>
  </g>
  <g transform="translate(${tagX}, ${tagY})">
    <path d="${tagline.fullD}" fill="#D6E9E3"/>
  </g>
  <rect x="${isSquare ? Math.round((width - 120) / 2) : 96}" y="${tagY + 42}" width="120" height="4" rx="2" fill="${PALETTE.gold}"/>
  <g transform="translate(${domX}, ${domY})">
    <path d="${domain.fullD}" fill="${PALETTE.goldHighlight}" opacity="0.9"/>
  </g>
</svg>`;

  await sharp(Buffer.from(svg, "utf8"), { density: 150 })
    .resize(width, height)
    .png({ compressionLevel: 9 })
    .toFile(outPath);
}

async function main() {
  console.log("Generating QuizNurse official brand assets...");

  // 1. Editable source SVG
  fs.writeFileSync(
    path.join(sourceDir, "quiznurse-editable-source.svg"),
    makeEditableSourceSvg(),
    "utf8"
  );

  // 2. Primary & Theme SVGs
  const svgSpecs = {
    "quiznurse-logo-horizontal.svg": makeHorizontalSvg({
      leftFill: PALETTE.deepTeal,
      rightFill: PALETTE.secondaryTeal,
      beaconFill: PALETTE.gold,
      beaconHighlightFill: PALETTE.goldHighlight,
      quizFill: PALETTE.darkTeal,
      nurseFill: PALETTE.deepTeal,
    }),
    "quiznurse-logo-stacked.svg": makeStackedSvg({
      leftFill: PALETTE.deepTeal,
      rightFill: PALETTE.secondaryTeal,
      beaconFill: PALETTE.gold,
      beaconHighlightFill: PALETTE.goldHighlight,
      quizFill: PALETTE.darkTeal,
      nurseFill: PALETTE.deepTeal,
    }),
    "quiznurse-logo-symbol.svg": makeSymbolSvg({
      leftFill: PALETTE.deepTeal,
      rightFill: PALETTE.secondaryTeal,
      beaconFill: PALETTE.gold,
      beaconHighlightFill: PALETTE.goldHighlight,
    }),
    "quiznurse-wordmark.svg": makeWordmarkSvg({
      quizFill: PALETTE.darkTeal,
      nurseFill: PALETTE.deepTeal,
    }),
    "quiznurse-logo-light.svg": makeHorizontalSvg({
      leftFill: PALETTE.deepTeal,
      rightFill: PALETTE.secondaryTeal,
      beaconFill: PALETTE.gold,
      beaconHighlightFill: PALETTE.goldHighlight,
      quizFill: PALETTE.darkTeal,
      nurseFill: PALETTE.deepTeal,
    }),
    "quiznurse-logo-dark.svg": makeHorizontalSvg({
      leftFill: PALETTE.secondaryTeal,
      rightFill: PALETTE.lightTeal,
      beaconFill: PALETTE.goldHighlight,
      beaconHighlightFill: PALETTE.white,
      quizFill: PALETTE.warmOffWhite,
      nurseFill: PALETTE.goldHighlight,
    }),
    "quiznurse-logo-white.svg": makeHorizontalSvg({
      leftFill: PALETTE.white,
      rightFill: PALETTE.white,
      beaconFill: PALETTE.white,
      quizFill: PALETTE.white,
      nurseFill: PALETTE.white,
    }),
    "quiznurse-logo-monochrome.svg": makeHorizontalSvg({
      leftFill: PALETTE.deepTeal,
      rightFill: PALETTE.deepTeal,
      beaconFill: PALETTE.deepTeal,
      quizFill: PALETTE.deepTeal,
      nurseFill: PALETTE.deepTeal,
    }),
    "quiznurse-logo-monochrome-dark.svg": makeHorizontalSvg({
      leftFill: PALETTE.darkTeal,
      rightFill: PALETTE.darkTeal,
      beaconFill: PALETTE.darkTeal,
      quizFill: PALETTE.darkTeal,
      nurseFill: PALETTE.darkTeal,
    }),
    "favicon.svg": makeSymbolSvg({
      leftFill: PALETTE.deepTeal,
      rightFill: PALETTE.secondaryTeal,
      beaconFill: PALETTE.gold,
      beaconHighlightFill: PALETTE.goldHighlight,
    }),
  };

  for (const [filename, svg] of Object.entries(svgSpecs)) {
    fs.writeFileSync(path.join(outDir, filename), svg, "utf8");
  }

  // 3. Render Primary & Theme PNGs (high-res transparent)
  const horizMatch = svgSpecs["quiznurse-logo-horizontal.svg"].match(/viewBox="0 0 (\d+) (\d+)"/);
  const horizW = Number(horizMatch[1]);
  const horizH = Number(horizMatch[2]);
  const pngScale = 4; // 4x -> ~1120 x 256 px crisp transparent PNG

  const wmMatch = svgSpecs["quiznurse-wordmark.svg"].match(/viewBox="0 0 (\d+) (\d+)"/);
  const wmW = Number(wmMatch[1]);
  const wmH = Number(wmMatch[2]);

  await renderSvgToPng(
    svgSpecs["quiznurse-logo-horizontal.svg"],
    path.join(outDir, "quiznurse-logo-horizontal.png"),
    { width: horizW * pngScale, height: horizH * pngScale }
  );
  await renderSvgToPng(
    svgSpecs["quiznurse-logo-stacked.svg"],
    path.join(outDir, "quiznurse-logo-stacked.png"),
    { width: 880, height: 608 }
  );
  await renderSvgToPng(
    svgSpecs["quiznurse-logo-symbol.svg"],
    path.join(outDir, "quiznurse-logo-symbol.png"),
    { width: 512, height: 512 }
  );
  await renderSvgToPng(
    svgSpecs["quiznurse-wordmark.svg"],
    path.join(outDir, "quiznurse-wordmark.png"),
    { width: wmW * pngScale, height: wmH * pngScale }
  );
  await renderSvgToPng(
    svgSpecs["quiznurse-logo-light.svg"],
    path.join(outDir, "quiznurse-logo-light.png"),
    { width: horizW * pngScale, height: horizH * pngScale }
  );
  await renderSvgToPng(
    svgSpecs["quiznurse-logo-dark.svg"],
    path.join(outDir, "quiznurse-logo-dark.png"),
    { width: horizW * pngScale, height: horizH * pngScale }
  );
  await renderSvgToPng(
    svgSpecs["quiznurse-logo-white.svg"],
    path.join(outDir, "quiznurse-logo-white.png"),
    { width: horizW * pngScale, height: horizH * pngScale }
  );
  await renderSvgToPng(
    svgSpecs["quiznurse-logo-monochrome.svg"],
    path.join(outDir, "quiznurse-logo-monochrome.png"),
    { width: horizW * pngScale, height: horizH * pngScale }
  );
  await renderSvgToPng(
    svgSpecs["quiznurse-logo-monochrome-dark.svg"],
    path.join(outDir, "quiznurse-logo-monochrome-dark.png"),
    { width: horizW * pngScale, height: horizH * pngScale }
  );

  // 4. Favicons & App Icons (transparent PNGs + Apple Touch + Maskable)
  const symbolSvg = svgSpecs["favicon.svg"];
  for (const size of [16, 32, 48, 192, 512]) {
    const name =
      size <= 48 ? `favicon-${size}x${size}.png` : `icon-${size}.png`;
    await renderSvgToPng(symbolSvg, path.join(outDir, name), {
      width: size,
      height: size,
    });
  }

  // Multi-resolution favicon.ico (16x16, 32x32, 48x48)
  const icoBuffers = [];
  for (const size of [16, 32, 48]) {
    icoBuffers.push({
      size,
      buf: fs.readFileSync(path.join(outDir, `favicon-${size}x${size}.png`)),
    });
  }
  fs.writeFileSync(path.join(outDir, "favicon.ico"), buildIcoBuffer(icoBuffers));

  // Apple touch icon (180x180 on Warm Off-White #FBF9F4 with generous padding)
  const appleSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180" width="180" height="180">
  <rect width="180" height="180" fill="${PALETTE.warmOffWhite}"/>
  <g transform="translate(26, 26) scale(2)">
    ${buildSymbolPaths({
      leftFill: PALETTE.deepTeal,
      rightFill: PALETTE.secondaryTeal,
      beaconFill: PALETTE.gold,
      beaconHighlightFill: PALETTE.goldHighlight,
    })}
  </g>
</svg>`;
  await sharp(Buffer.from(appleSvg, "utf8"), { density: 300 })
    .resize(180, 180)
    .png({ compressionLevel: 9 })
    .toFile(path.join(outDir, "apple-touch-icon.png"));

  // Maskable icons (192x192 & 512x512): full-bleed #245558 background, symbol inside 64% safe zone
  for (const size of [192, 512]) {
    const scale = (size * 0.62) / 64;
    const pad = (size - 64 * scale) / 2;
    const maskableSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">
  <rect width="${size}" height="${size}" fill="${PALETTE.deepTeal}"/>
  <g transform="translate(${pad.toFixed(2)}, ${pad.toFixed(2)}) scale(${scale.toFixed(4)})">
    ${buildSymbolPaths({
      leftFill: PALETTE.warmOffWhite,
      rightFill: PALETTE.lightTeal,
      beaconFill: PALETTE.goldHighlight,
      beaconHighlightFill: PALETTE.white,
    })}
  </g>
</svg>`;
    await sharp(Buffer.from(maskableSvg, "utf8"), { density: 300 })
      .resize(size, size)
      .png({ compressionLevel: 9 })
      .toFile(path.join(outDir, `icon-maskable-${size}.png`));
  }

  // 5. Social & Sharing Assets
  await generateSocialImage({
    width: 1200,
    height: 630,
    outPath: path.join(outDir, "quiznurse-og-image.png"),
    layout: "landscape",
  });
  await generateSocialImage({
    width: 1080,
    height: 1080,
    outPath: path.join(outDir, "quiznurse-social-square.png"),
    layout: "square",
  });
  await generateSocialImage({
    width: 1200,
    height: 675,
    outPath: path.join(outDir, "quiznurse-social-landscape.png"),
    layout: "landscape",
  });

  // 6. Sync canonical favicon/icon/social/legacy paths so all app & test references stay consistent
  const syncPairs = [
    ["favicon.ico", "public/icons/favicon.ico"],
    ["favicon.ico", "public/logo/favicon.ico"],
    ["favicon.ico", "src/app/favicon.ico"],
    ["favicon.svg", "public/icons/favicon.svg"],
    ["favicon.svg", "public/logo/favicon.svg"],
    ["favicon-16x16.png", "public/icons/favicon-16x16.png"],
    ["favicon-16x16.png", "public/logo/favicon-16x16.png"],
    ["favicon-32x32.png", "public/icons/favicon-32x32.png"],
    ["favicon-32x32.png", "public/logo/favicon-32x32.png"],
    ["favicon-48x48.png", "public/icons/favicon-48x48.png"],
    ["favicon-48x48.png", "public/logo/favicon-48x48.png"],
    ["apple-touch-icon.png", "public/icons/apple-touch-icon.png"],
    ["apple-touch-icon.png", "public/logo/apple-touch-icon.png"],
    ["icon-192.png", "public/icons/icon-192.png"],
    ["icon-192.png", "public/logo/icon-192.png"],
    ["icon-512.png", "public/icons/icon-512.png"],
    ["icon-512.png", "public/logo/icon-512.png"],
    ["icon-maskable-192.png", "public/icons/icon-maskable-192.png"],
    ["icon-maskable-512.png", "public/icons/icon-maskable-512.png"],
    ["icon-maskable-512.png", "public/logo/icon-maskable-512.png"],
    ["quiznurse-og-image.png", "public/social/quiznurse-og-image.png"],
    ["quiznurse-logo-symbol.svg", "public/brand/quiznurse-symbol.svg"],
    ["quiznurse-logo-symbol.png", "public/brand/quiznurse-symbol.png"],
    ["quiznurse-logo-symbol.png", "public/logo/quiznurse-symbol.png"],
    ["quiznurse-logo-horizontal.png", "public/brand/quiznurse-logo-horizontal.png"],
    ["quiznurse-logo-horizontal.png", "public/logo/quiznurse-horizontal.png"],
    ["quiznurse-logo-horizontal.png", "public/logo/quiznurse-primary.png"],
    ["quiznurse-logo-horizontal.png", "public/logo/quiznurse-primary-transparent.png"],
    ["quiznurse-logo-light.png", "public/brand/quiznurse-logo-light-bg.png"],
    ["quiznurse-logo-light.png", "public/logo/quiznurse-light.png"],
    ["quiznurse-logo-dark.png", "public/brand/quiznurse-logo-dark-bg.png"],
    ["quiznurse-logo-dark.png", "public/logo/quiznurse-dark.png"],
    ["quiznurse-logo-stacked.png", "public/logo/quiznurse-stacked.png"],
    ["quiznurse-logo-white.png", "public/logo/quiznurse-monochrome-light.png"],
    ["quiznurse-logo-monochrome-dark.png", "public/logo/quiznurse-monochrome-dark.png"],
  ];

  for (const [srcName, destRel] of syncPairs) {
    const destPath = path.join(repoRoot, destRel);
    fs.mkdirSync(path.dirname(destPath), { recursive: true });
    fs.copyFileSync(path.join(outDir, srcName), destPath);
  }

  console.log("✔ Generated all QuizNurse brand, favicon, PWA, and social assets.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
