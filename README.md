# TypeLens

> Hover any text. Read its typography. Check its contrast. Copy it as CSS, Tailwind or JS.

<p align="center">
  <img src="assets/logo.svg" width="56" height="56" alt="TypeLens mark" />
</p>

<p align="center">
  <img src="assets/screenshot.png" alt="TypeLens inspector over an editorial page: font family, live specimen, size, line-height, tracking, colour and WCAG contrast" width="100%" />
</p>

<p align="center">
  <img alt="Manifest V3" src="https://img.shields.io/badge/manifest-v3-FF6A3D" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white" />
  <img alt="Runtime deps" src="https://img.shields.io/badge/runtime%20deps-0-9AD18B" />
  <img alt="License" src="https://img.shields.io/badge/license-MIT-111114" />
</p>

A small, dependency-free **Manifest V3** extension for designers and front-end developers. Switch it on, point at any text on any site, and TypeLens reads the real computed styles — family, size, weight, line-height, tracking, colour and **WCAG contrast** — previews them live, then copies the whole thing as **CSS**, **Tailwind utilities** or a **JS object**.

---

## ✨ What it does

- **Hover to inspect** — reads `getComputedStyle()` from whatever is under the cursor.
- **Live specimen preview** — renders `Hamburgefonstiv` in the inspected font, size, weight, tracking and colour, on the element's real background.
- **WCAG contrast meter** — real ratio against the effective background, graded **AAA / AA / AA Large / Fail** with a filled meter.
- **Three copy formats** — CSS properties, Tailwind classes, or a camelCase JS style object.
- **Pin / freeze** — lock a selection, move around, copy whenever.
- **Keyboard first** — `Alt+Shift+T` toggle, `F` pin, `C` copy, `1`–`3` format, `Esc` exit.
- **Isolated by construction** — Shadow DOM + constructable stylesheets, so site CSS never leaks in and your overlay never leaks out.
- **Private by default** — no network calls, no analytics; only `storage` and `clipboardWrite`.
- **Zero runtime dependencies** — one ~28 KB content script.

---

## 🎬 Copy formats

| Format | Output |
| --- | --- |
| **CSS** | `font-family: Georgia, serif;`<br>`font-size: 24px;`<br>`font-weight: 700;`<br>`line-height: 30px;`<br>`letter-spacing: 1px;`<br>`color: #141e28;` |
| **Tailwind** | `font-serif text-[24px] font-bold leading-[30px] tracking-[1px] text-[#141e28]` |
| **JS** | `{ fontFamily: "Georgia, serif", fontSize: "24px", … }` |

---

## 🚀 Install (development)

```bash
git clone https://github.com/Faizan-khan144/typens.git
cd typens
npm install
npm run build
```

Then:

1. Open `chrome://extensions` (or `edge://extensions`, `brave://extensions`).
2. Turn on **Developer mode**.
3. Click **Load unpacked** and choose the **`dist/`** folder.
4. Pin **TypeLens**, open the popup and switch the inspector on.

> `npm run watch` rebuilds on save. Reload the extension from the extensions page after structural changes.

---

## 🖱️ Usage

1. Toggle the inspector on from the popup (or press **Alt+Shift+T**).
2. Hover any text — the panel shows the type metrics, a live specimen and the contrast grade.
3. Press **Copy**, click the element, or hit **C**.
4. Press **Esc** to stop.

| Key | Action |
| --- | --- |
| `Alt`+`Shift`+`T` | Toggle the inspector |
| `F` | Pin / unpin the current element |
| `C` | Copy in the selected format |
| `1` / `2` / `3` | CSS / Tailwind / JS |
| `Esc` | Stop inspecting |

> While inspecting, page clicks are intercepted so they copy instead of navigating. Press **Esc** to exit.

---

## 🖼️ Popup

<p align="center">
  <img src="assets/popup.png" alt="TypeLens popup: inspector switch, copy format selector and shortcuts" width="340" />
</p>

---

## 🎨 Design language

The UI follows one idea: **a type-specimen book, rendered as an instrument.** Warm ink surfaces, hairline rules, monospace numerals and a single signal accent. No gradients, no glass, no glow.

| Token | Value | Use |
| --- | --- | --- |
| Ink | `#0A0A0C` | Panel / popup surface |
| Ink raised | `#17171C` | Segmented control, keys |
| Paper | `#F5F2EC` | Text on ink |
| Rule | `rgba(245,242,236,.10)` | Hairlines |
| Signal | `#FF6A3D` | Accent, highlight, primary action |
| Pass / Warn / Fail | `#9AD18B` / `#E6B95C` / `#FF7A6A` | Contrast grades |
| Sans | system UI stack | Interface |
| Mono | `ui-monospace, "SF Mono", "JetBrains Mono", Menlo, Consolas` | Every measured value |

**The mark:** an aperture ring with a typographic baseline rule passing behind it — a lens focused on a letter `T`. It is defined once in `scripts/logo.mjs` (unit geometry) and rendered both to PNG icons and to `assets/logo.svg` from that same source.

Accessibility: WCAG AA text contrast in the UI, visible focus rings, 120–160 ms transitions and `prefers-reduced-motion` support.

---

## 🧱 Tech stack

| Concern | Choice |
| --- | --- |
| Extension standard | Manifest V3 |
| Language | TypeScript (strict, `moduleDetection: force`) |
| Bundler | [esbuild](https://esbuild.github.io/) — content scripts are classic scripts, so each entry is bundled |
| UI isolation | Shadow DOM + constructable stylesheets |
| Styling | Hand-written CSS with design tokens, no framework |
| State | `chrome.storage.local`, shared by popup, content script and worker |
| Icons | Rasterised from one geometry module with a zero-dependency Node script |
| Testing | Puppeteer E2E against real Chromium (31 checks) |

---

## 📁 Project structure

```
typens/
├── src/
│   ├── manifest.json      # MV3 manifest (copied to dist/)
│   ├── content.ts         # inspector overlay, specimen, contrast, formats
│   ├── background.ts      # badge + keyboard shortcut
│   └── popup/
│       ├── popup.html
│       ├── popup.css
│       └── popup.ts
├── scripts/
│   ├── build.mjs          # esbuild build + static copy
│   ├── logo.mjs           # brand geometry + SVG emitter
│   ├── make-icons.mjs     # PNG icons + assets/logo.svg
│   ├── e2e-test.mjs       # real-browser end-to-end tests
│   └── screenshot.mjs     # README screenshots
├── assets/                # logo.svg, screenshot.png, popup.png
├── icons/                 # generated icon{16,32,48,128}.png
├── dist/                  # build output — load this folder
├── tsconfig.json
└── package.json
```

---

## 🔄 How it works

```
toolbar click / Alt+Shift+T  →  chrome.storage.local { typensEnabled: true }
        │
        ▼  (content script reacts to storage)
mousemove → elementFromPoint() → getComputedStyle()
        │
        ├─ read typography + effective background
        ├─ compute WCAG contrast (AAA / AA / AA Large / Fail)
        ├─ preview a live specimen in the inspected type
        └─ render the Shadow-DOM panel + highlight
        │
        ▼
click / Copy / C  → clipboard (CSS · Tailwind · JS) → toast
        │
        ▼
F = pin the selection   ·   Esc = stop
```

---

## 🛠️ Scripts

| Command | What it does |
| --- | --- |
| `npm run build` | Generate icons + bundle TS into `dist/` |
| `npm run watch` | Rebuild on change |
| `npm run typecheck` | `tsc --noEmit`, strict |
| `npm run icons` | Rasterise icons + `assets/logo.svg` |
| `npm run test:e2e` | Launch real Chromium and run 31 checks |
| `npm run screenshot` | Regenerate the README screenshots |

---

## 📚 Design notes

Three decisions worth explaining:

1. **Specimen over numbers.** A list of tokens is data; seeing `Hamburgefonstiv` at that exact size and weight is the thing you actually judge. The preview is capped at 34 px so display type never blows up the panel, and it always paints the element's true background colour.
2. **Contrast belongs next to colour.** Reading `#141e28` tells you nothing about legality; the ratio and grade tell you everything. The meter fills against the 7:1 AAA ceiling.
3. **One accent, used once.** The vermilion is reserved for the highlight, the primary action and the signal dot. Everything else is ink, paper and hairlines, which keeps the panel readable over arbitrary pages.

---

## 🔒 Privacy

TypeLens makes **no network requests** and collects **no data**. It reads computed styles locally in the tab and writes to the clipboard only when you ask. Permissions: `storage` and `clipboardWrite`.

---

## 🛣️ Roadmap

- [ ] Multi-element comparison board
- [ ] Page-wide type-scale scan
- [ ] Export a typography report (Markdown / JSON)
- [ ] Font identification for custom webfonts
- [ ] Firefox build (`browser_specific_settings`)

---

## 📄 License

MIT © Muhammad Faizan Khan

---

If TypeLens saved you a trip to DevTools, a ⭐ helps. Built by [Faizan Khan](https://github.com/Faizan-khan144).
