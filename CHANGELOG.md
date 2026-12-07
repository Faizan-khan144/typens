# Changelog

All notable changes to TypeLens are documented here.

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
