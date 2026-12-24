# QuizNurse — Official Brand & Identity Guidelines

## 1. Brand Concept & Symbol Meaning

**The Clinical Codex & Ascending Beacon**

The QuizNurse symbol unites two core pillars of healthcare education:

- **The Open Clinical Codex (Dual Teal Wings):** Represents structured nursing science, clinical judgment frameworks, and evidence-based examination preparation. The left wing in Primary Deep Teal (`#245558`) anchors foundational knowledge; the right wing in Secondary Teal (`#478684`) conveys clinical application and learner progression.
- **The Ascending Clinical Beacon (Metallic Gold Crest):** A precision 4-point clinical star rising from the codex spine, symbolizing clarity under pressure, academic readiness, and clinical excellence—without relying on overused hospital crosses, stethoscopes, or letter monograms.

---

## 2. Official Brand Color Palette

| Brand Role | Color Name | Hex | Usage |
| --- | --- | --- | --- |
| Primary Identity | Primary Deep Teal | `#245558` | Primary symbol wing, wordmark accent, theme color, maskable background |
| Supporting Identity | Secondary Teal | `#478684` | Secondary symbol wing, dark-surface primary wing, supporting UI accents |
| Deep Contrast | Dark Teal | `#12353B` | Wordmark primary text on light surfaces, dark gradients |
| Premium Accent | Metallic Gold | `#C79C5E` | Ascending beacon, selective premium highlights (never overwhelms teal) |
| Highlight Accent | Gold Highlight | `#F4DCAE` | Beacon inner facet, dark-mode wordmark accent |
| Light Neutral | Warm Off-White | `#FBF9F4` | Light surfaces, Apple Touch icon background, dark-mode wordmark |

---

## 3. Typography Recommendations

- **Primary Brand & Display Typeface:** `Plus Jakarta Sans` (Weights: `600` SemiBold, `700` Bold, `800` ExtraBold)
- **UI & Body Typeface:** `Inter` (Weights: `400` Regular, `500` Medium, `600` SemiBold)
- **Vector Wordmark Rendering:** Production SVG assets convert the `QuizNurse` wordmark to device-independent vector `<path>` outlines derived from humanist/geometric sans-serif forms (`segoeuib.ttf`), while preserving live `<text>` in `public/brand/quiznurse/source/quiznurse-editable-source.svg`.

---

## 4. Logo Configurations & Usage

1. **Primary Horizontal (`quiznurse-logo-horizontal`):** Default lockup for website headers, navigation bars, modals, and general brand placement.
2. **Stacked (`quiznurse-logo-stacked`):** Vertical symbol-above-wordmark lockup for square cards, splash screens, and compact centered layouts.
3. **Symbol-Only (`quiznurse-logo-symbol`):** Standalone codex-and-beacon mark for collapsed sidebars, favicons, app icons, and constrained spaces (`16px–64px`).
4. **Wordmark-Only (`quiznurse-wordmark`):** Standalone `QuizNurse` typography for narrow horizontal headers where the symbol is already present.
5. **Theme & Monochrome Variants:**
   - **Light (`quiznurse-logo-light`):** For `#FFFFFF` and `#FBF9F4` surfaces.
   - **Dark (`quiznurse-logo-dark`):** High-contrast luminous teal + `#FBF9F4`/`#F4DCAE` treatment for `#12353B` and `#0F172A` surfaces.
   - **White (`quiznurse-logo-white`):** Solid `#FFFFFF` single-color treatment for photography or dark overlays.
   - **Monochrome Teal (`quiznurse-logo-monochrome`):** Solid `#245558` single-color print/emboss treatment.
   - **Monochrome Dark (`quiznurse-logo-monochrome-dark`):** Solid `#12353B` single-color treatment.

---

## 5. Clear-Space & Minimum-Size Rules

- **Clear Space:** Maintain a minimum clear-space buffer around the logo equal to **0.25× the symbol height** (or the height of the capital `Q` in horizontal lockups) on all four sides.
- **Minimum Sizes:**
  - **Horizontal Lockup:** Minimum `112px` width (digital) / `28mm` (print).
  - **Stacked Lockup:** Minimum `88px` width (digital).
  - **Symbol-Only:** Minimum `16px × 16px` (favicons) and `28px × 28px` (UI chrome).

---

## 6. Incorrect Logo Usage

- Do **not** stretch, skew, or distort the aspect ratio.
- Do **not** place the light-mode dark-teal wordmark on dark backgrounds without switching to `quiznurse-logo-dark`.
- Do **not** enclose the transparent symbol inside an arbitrary white/off-white rectangular box on dark UI surfaces.
- Do **not** recolor the symbol with unapproved palettes or make gold the dominant color.
- Do **not** squeeze the full horizontal logo into `16px–48px` favicon slots—always use the standalone symbol.

---

## 7. Favicon, App Icon & Theme Usage

- **Browser Tabs:** Serve `favicon.svg` (scalable vector) alongside multi-resolution `favicon.ico` (`16×16`, `32×32`, `48×48`) and PNG fallbacks.
- **iOS Home Screen:** `apple-touch-icon.png` (`180×180`) uses `#FBF9F4` Warm Off-White full-bleed background with generous padding.
- **Android / PWA Maskable Icons:** `icon-maskable-192.png` and `icon-maskable-512.png` place the high-contrast symbol inside the central **62% safe zone** on a `#245558` Primary Deep Teal canvas so circular/squircle OS masks never clip the wings or beacon.

---

## 8. Complete Asset Inventory (`public/brand/quiznurse/`)

| File | Format | Dimensions | Intended Usage |
| --- | --- | --- | --- |
| `quiznurse-logo-horizontal.svg` | SVG | Vector (`290×64`) | Default header & web horizontal lockup |
| `quiznurse-logo-horizontal.png` | PNG (alpha) | `1160×256` | High-res transparent horizontal raster |
| `quiznurse-logo-stacked.svg` | SVG | Vector (`220×152`) | Vertical stacked lockup |
| `quiznurse-logo-stacked.png` | PNG (alpha) | `880×608` | High-res transparent stacked raster |
| `quiznurse-logo-symbol.svg` | SVG | Vector (`64×64`) | Standalone symbol for UI & collapsed nav |
| `quiznurse-logo-symbol.png` | PNG (alpha) | `512×512` | High-res transparent symbol raster |
| `quiznurse-wordmark.svg` | SVG | Vector (`225×64`) | Wordmark-only horizontal lockup |
| `quiznurse-wordmark.png` | PNG (alpha) | `900×256` | High-res transparent wordmark raster |
| `quiznurse-logo-light.svg` / `.png` | SVG / PNG | `290×64` / `1160×256` | Light-surface (`#FFFFFF` / `#FBF9F4`) lockup |
| `quiznurse-logo-dark.svg` / `.png` | SVG / PNG | `290×64` / `1160×256` | Dark-surface (`#12353B` / `#0F172A`) lockup |
| `quiznurse-logo-white.svg` / `.png` | SVG / PNG | `290×64` / `1160×256` | Solid `#FFFFFF` monochrome lockup |
| `quiznurse-logo-monochrome.svg` / `.png` | SVG / PNG | `290×64` / `1160×256` | Single-color `#245558` teal lockup |
| `quiznurse-logo-monochrome-dark.svg` / `.png` | SVG / PNG | `290×64` / `1160×256` | Single-color `#12353B` dark lockup |
| `favicon.svg` | SVG | Vector (`64×64`) | Modern browser SVG tab icon |
| `favicon.ico` | ICO | `16×16, 32×32, 48×48` | Legacy & desktop browser multi-res icon |
| `favicon-16x16.png` | PNG (alpha) | `16×16` | Browser tab 16px fallback |
| `favicon-32x32.png` | PNG (alpha) | `32×32` | Browser tab 32px fallback |
| `favicon-48x48.png` | PNG (alpha) | `48×48` | Browser shortcut 48px icon |
| `apple-touch-icon.png` | PNG | `180×180` | iOS home screen icon |
| `icon-192.png` | PNG (alpha) | `192×192` | PWA standard icon |
| `icon-512.png` | PNG (alpha) | `512×512` | PWA splash & store icon |
| `icon-maskable-192.png` | PNG | `192×192` | Android adaptive maskable icon |
| `icon-maskable-512.png` | PNG | `512×512` | Android adaptive maskable icon (hi-res) |
| `quiznurse-og-image.png` | PNG | `1200×630` | Open Graph & Twitter/X link preview |
| `quiznurse-social-square.png` | PNG | `1080×1080` | Square social profile & post banner |
| `quiznurse-social-landscape.png` | PNG | `1200×675` | 16:9 landscape social sharing banner |
| `source/quiznurse-editable-source.svg` | SVG | Vector (`280×64`) | Editable live-text vector source |
