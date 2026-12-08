# Changelog

All notable changes to TypeLens are documented here.

## [3.0.0] — 2026-12-07

### Added
- **Live type specimen** inside the panel: `Hamburgefonstiv` rendered in the
  inspected family, size, weight, tracking, transform and colour, on the
  element's real background.
- **Contrast meter** with a filled bar against the WCAG 7:1 ceiling, alongside
  the existing AAA / AA / AA Large / Fail grade.
- **New brand mark** — an aperture ring with a typographic baseline rule —
  defined once in `scripts/logo.mjs` and rendered to every icon size plus
  `assets/logo.svg`.
- Popup copy-format descriptions and a sharper switch.

### Changed
- The whole interface moved to the **specimen** design language: warm ink
  surfaces, hairline rules, monospace numerals and a single vermilion accent.
  Gradients, glass blur and glow shadows were removed.
- Panel restructured as a document: top bar, name block, specimen, metric
  rows, actions, shortcut hints.
- Icons are now rasterised from shared geometry, replacing the old gradient
  tile and white `T`.
- E2E suite extended to **31 checks** (specimen colours, background, meter,
  popup descriptions).

### Removed
- The v2 gradient/glass panel styling and the old icon generator.

## [2.0.0] — 2026-12-07

### Added
- **Tailwind** and **JS object** copy formats alongside CSS.
- **WCAG contrast badge** with real ratio and AAA / AA / AA Large / Fail grades.
- **Pin / freeze** to lock the current element while moving around.
- Keyboard shortcuts: `F` pin, `C` copy, `1–3` format switch.
- New inspector panel design (dark OLED, glass, token-driven).
- New popup with inspector toggle and copy-format selector.
- Automated **real-browser E2E tests** (25 checks) and screenshot generation.
- `prefers-reduced-motion` support and clearer focus states.

### Changed
- Rebuilt UI with CSS custom properties and a refined type scale.
- Project moved to strict TypeScript with `moduleDetection: force`.
- Content script now ~25 KB with zero runtime dependencies.

## [1.0.0] — 2026-12-07

### Added
- Initial release: hover-to-inspect typography, copy CSS, `Alt+Shift+T`, Shadow-DOM overlay, generated icons, MV3 manifest.
