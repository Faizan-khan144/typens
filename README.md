# TypeLens

> Hover any text. Read its typography. Check its contrast. Copy it as CSS, Tailwind or JS.

<p align="center">
  <img src="assets/screenshot.png" alt="TypeLens inspector overlay showing font, size, weight, line-height, colour and contrast" width="100%" />
</p>

<p align="center">
  <img alt="Manifest V3" src="https://img.shields.io/badge/manifest-v3-4F46E5" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white" />
  <img alt="Runtime deps" src="https://img.shields.io/badge/runtime%20deps-0-22C55E" />
  <img alt="License" src="https://img.shields.io/badge/license-MIT-0891B2" />
</p>

A tiny, dependency-free **Manifest V3** browser extension for designers and front-end developers. Toggle it on, point at any text on any site, and TypeLens shows the font family, size, weight, line-height, tracking, colour **and WCAG contrast** — then copies the whole style as **CSS**, **Tailwind utilities** or a **JS object** in one click.

---

## ✨ Features

- **Hover to inspect** — reads `getComputedStyle()` from the element under the cursor.
- **Complete type read-out** — family, size, weight, style, line-height (px + ratio), tracking, text-transform, colour swatch.
- **WCAG contrast badge** — computes the real contrast ratio against the effective background and grades it **AAA / AA / AA Large / Fail**.
- **Three copy formats** — CSS properties, Tailwind utility classes, or a JS style object.
- **Pin / freeze** — lock the current element so you can move around and copy without losing it.
- **Keyboard first** — `Alt+Shift+T`, `F` pin, `C` copy, `1–3` format, `Esc` stop.
- **Bulletproof overlay** — rendered in a **Shadow DOM** with constructable stylesheets, so page CSS never leaks in or out.
- **Privacy-safe** — zero network requests, zero analytics. Everything stays local.
- **Zero runtime dependencies** — a single ~25 KB content script.
- **Respects reduced motion** and exposes labelled, focusable controls.

---

## 🎬 Copy formats

| Format | Output |
| --- | --- |
| **CSS** | `font-family: Georgia, serif; font-size: 24px; font-weight: 700; line-height: 30px; letter-spacing: 1px; color: #141e28;` |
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
3. Click **Load unpacked** and select the **`dist/`** folder.
4. Pin **TypeLens**, open the popup and switch the inspector on.

> `npm run watch` rebuilds on save. Reload the extension from the extensions page after structural changes.

---

## 🖱️ Usage

1. Toggle the inspector on from the popup (or press **Alt+Shift+T**).
2. Move the cursor over any text — the panel shows its typography and contrast.
3. **Click the element** or the **Copy** button to copy in the selected format.
4. Press **Esc** or toggle off to stop.

### Keyboard shortcuts

| Key | Action |
| --- | --- |
| `Alt`+`Shift`+`T` | Toggle the inspector |
| `F` | Pin / unpin the current element |
| `C` | Copy the current format |
| `1` / `2` / `3` | Switch to CSS / Tailwind / JS |
| `Esc` | Stop inspecting |

> While inspecting, page clicks are intercepted so you copy instead of navigating. Press **Esc** to exit.

---

## 🖼️ Popup

<p align="center">
  <img src="assets/popup.png" alt="TypeLens popup with inspector toggle and copy format selector" width="320" />
</p>

---

## 🧱 Tech stack

| Concern | Choice |
| --- | --- |
| Extension standard | Manifest V3 |
| Language | TypeScript (strict, `moduleDetection: force`) |
| Bundler | [esbuild](https://esbuild.github.io/) — MV3 content scripts are classic scripts, so TS is bundled per entry |
| UI isolation | Shadow DOM + constructable stylesheets |
| Styling | Hand-written CSS, design-token driven, no framework |
| State | `chrome.storage.local` (shared by popup, content script, worker) |
| Icons | Generated PNGs via a zero-dependency Node script |
| Testing | Puppeteer-driven E2E against real Chrome/Edge |

---

## 📁 Project structure

```
typens/
├── src/
│   ├── manifest.json      # MV3 manifest (copied to dist/)
│   ├── content.ts         # inspector overlay, formats, contrast, pin
│   ├── background.ts      # badge + keyboard shortcut
│   └── popup/
│       ├── popup.html
│       ├── popup.css
│       └── popup.ts
├── scripts/
│   ├── build.mjs          # esbuild build + static copy
│   ├── make-icons.js      # PNG icon generator (no deps)
│   ├── e2e-test.mjs       # real-browser end-to-end tests
│   └── screenshot.mjs     # generates README screenshots
├── assets/                # screenshot.png, popup.png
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
        ├─ compute WCAG contrast (AAA / AA / Fail)
        └─ render Shadow-DOM panel + highlight
        │
        ▼
click / Copy / C  → clipboard (CSS · Tailwind · JS)  → toast
        │
        ▼
F = pin the selection   ·   Esc = stop
```

---

## 🎨 Design system

Grounded in a dark OLED, developer-tool aesthetic.

| Token | Value |
| --- | --- |
| Background | `#0F172A` |
| Surface / glass | `rgba(15,23,42,0.95)` |
| Foreground | `#E8EEF9` |
| Muted | `#8B98B0` |
| Accent (gradient) | `#6366F1` → `#22D3EE` |
| Success / warning / danger | `#22C55E` / `#F59E0B` / `#EF4444` |
| Sans | system UI stack |
| Mono | `ui-monospace, "JetBrains Mono", Menlo, Consolas` |

Design follows WCAG AA (4.5:1) for text, visible focus rings, 150–300 ms transitions, and `prefers-reduced-motion` support.

---

## 🛠️ Scripts

| Command | What it does |
| --- | --- |
| `npm run build` | Generate icons + bundle TS into `dist/` |
| `npm run watch` | Rebuild on change |
| `npm run typecheck` | `tsc --noEmit` strict check |
| `npm run test:e2e` | Launch real Chrome/Edge and run 25 E2E checks |
| `npm run screenshot` | Regenerate README screenshots into `assets/` |

---

## 🔒 Privacy

TypeLens makes **no network requests** and collects **no data**. It reads computed styles locally in the tab and writes to the clipboard only when you ask. Permissions: `storage` (remember state/format) and `clipboardWrite` (copy styles).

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
