/**
 * TypeLens — content script (v2)
 *
 * A scoped Shadow-DOM inspector that reads the computed typography of the
 * element under the cursor and can copy it as CSS, Tailwind utilities or a
 * JS style object. Also reports WCAG contrast and supports pin / freeze.
 */
const HOST_ID = 'typens-root';
const ENABLED_KEY = 'typensEnabled';
const FORMAT_KEY = 'typensFormat';

type Format = 'css' | 'tailwind' | 'js';

interface Typography {
  tag: string;
  family: string;
  familyRaw: string;
  size: string;
  sizeNum: number;
  weight: string;
  weightNum: number;
  weightName: string;
  style: string;
  lineHeightRaw: string;
  lineHeight: string;
  letterSpacing: string;
  textTransform: string;
  color: string;
  contrastRatio: string;
  contrastLevel: string;
  contrastTone: 'pass' | 'ok' | 'fail';
}

const CSS_TEXT = `
:host {
  all: initial;
  --tl-bg: #0f172a;
  --tl-panel: rgba(15, 23, 42, 0.95);
  --tl-line: rgba(148, 163, 184, 0.16);
  --tl-line-strong: rgba(148, 163, 184, 0.28);
  --tl-text: #e8eef9;
  --tl-muted: #8b98b0;
  --tl-accent: #22d3ee;
  --tl-accent-2: #6366f1;
  --tl-pass: #22c55e;
  --tl-warn: #f59e0b;
  --tl-fail: #ef4444;
  --tl-mono: ui-monospace, "JetBrains Mono", "SFMono-Regular", Menlo, Consolas, monospace;
  --tl-sans: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
}
* { box-sizing: border-box; }

.tl-highlight {
  position: fixed;
  left: 0;
  top: 0;
  width: 0;
  height: 0;
  border: 2px solid var(--tl-accent);
  border-radius: 5px;
  background: rgba(34, 211, 238, 0.08);
  box-shadow: 0 0 0 1px rgba(34, 211, 238, 0.35), 0 0 24px rgba(34, 211, 238, 0.22);
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.12s ease;
  z-index: 1;
}

.tl-panel {
  position: fixed;
  left: 0;
  top: 0;
  width: 300px;
  padding: 14px;
  border-radius: 16px;
  background:
    linear-gradient(180deg, rgba(30, 41, 59, 0.55), rgba(15, 23, 42, 0) 40%),
    var(--tl-panel);
  border: 1px solid var(--tl-line-strong);
  box-shadow: 0 24px 60px rgba(2, 6, 23, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.06);
  backdrop-filter: blur(16px) saturate(140%);
  -webkit-backdrop-filter: blur(16px) saturate(140%);
  color: var(--tl-text);
  font-family: var(--tl-sans);
  font-size: 12px;
  line-height: 1.4;
  opacity: 0;
  visibility: hidden;
  translate: 0 6px;
  transition: opacity 0.16s ease, translate 0.16s cubic-bezier(0.2, 0.8, 0.2, 1);
  pointer-events: auto;
  z-index: 2;
}
.tl-panel.is-visible { opacity: 1; visibility: visible; translate: 0 0; }

.tl-head { display: flex; align-items: center; gap: 10px; margin-bottom: 12px; }
.tl-swatch {
  width: 18px;
  height: 18px;
  flex: none;
  border-radius: 5px;
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.22), 0 2px 6px rgba(0, 0, 0, 0.3);
}
.tl-title { min-width: 0; flex: 1; display: flex; flex-direction: column; gap: 1px; }
.tl-family {
  font-size: 13.5px;
  font-weight: 650;
  letter-spacing: -0.01em;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.tl-meta {
  font-size: 10px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.07em;
  color: var(--tl-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.tl-pin-dot {
  width: 7px;
  height: 7px;
  flex: none;
  border-radius: 50%;
  background: var(--tl-pass);
  box-shadow: 0 0 8px rgba(34, 197, 94, 0.9);
}

.tl-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
  margin-bottom: 10px;
}
.tl-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  padding: 7px 9px;
  border-radius: 9px;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid var(--tl-line);
}
.tl-k {
  font-size: 9px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--tl-muted);
}
.tl-v {
  font-size: 11.5px;
  font-weight: 600;
  color: var(--tl-text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.tl-mono { font-family: var(--tl-mono); font-size: 11px; letter-spacing: -0.01em; }

.tl-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 1px 6px;
  border-radius: 6px;
  font-family: var(--tl-mono);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0;
  color: #d7fbe4;
  background: rgba(34, 197, 94, 0.16);
  box-shadow: inset 0 0 0 1px rgba(34, 197, 94, 0.4);
}
.tl-badge[data-tone="ok"] {
  color: #fde9c4;
  background: rgba(245, 158, 11, 0.16);
  box-shadow: inset 0 0 0 1px rgba(245, 158, 11, 0.4);
}
.tl-badge[data-tone="fail"] {
  color: #fdd5d5;
  background: rgba(239, 68, 68, 0.16);
  box-shadow: inset 0 0 0 1px rgba(239, 68, 68, 0.4);
}

.tl-formats {
  display: flex;
  gap: 2px;
  padding: 3px;
  margin-bottom: 10px;
  border-radius: 10px;
  background: rgba(2, 6, 23, 0.5);
  border: 1px solid var(--tl-line);
}
.tl-seg {
  flex: 1;
  appearance: none;
  border: 0;
  background: transparent;
  color: var(--tl-muted);
  font: inherit;
  font-size: 11px;
  font-weight: 600;
  padding: 6px 4px;
  border-radius: 7px;
  cursor: pointer;
  transition: background 0.14s ease, color 0.14s ease;
}
.tl-seg:hover { color: var(--tl-text); }
.tl-seg.is-active {
  background: rgba(255, 255, 255, 0.09);
  color: var(--tl-text);
  box-shadow: inset 0 0 0 1px var(--tl-line-strong);
}

.tl-actions { display: flex; gap: 7px; }
.tl-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 34px;
  appearance: none;
  border: 1px solid var(--tl-line-strong);
  background: rgba(255, 255, 255, 0.04);
  color: var(--tl-text);
  font: inherit;
  font-size: 11.5px;
  font-weight: 650;
  padding: 0 12px;
  border-radius: 9px;
  cursor: pointer;
  transition: background 0.14s ease, border-color 0.14s ease, transform 0.06s ease, filter 0.14s ease;
}
.tl-btn:hover { background: rgba(255, 255, 255, 0.09); }
.tl-btn:active { transform: scale(0.985); }
.tl-btn-primary {
  flex: 1;
  border-color: transparent;
  color: #06121a;
  background: linear-gradient(135deg, var(--tl-accent-2), var(--tl-accent));
  box-shadow: 0 8px 20px rgba(99, 102, 241, 0.32);
}
.tl-btn-primary:hover { filter: brightness(1.06); }
.tl-btn-ghost.is-active {
  border-color: rgba(34, 197, 94, 0.55);
  background: rgba(34, 197, 94, 0.12);
  color: #b9f7cf;
}
.tl-ico { width: 15px; height: 15px; flex: none; }

.tl-hints {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  margin-top: 11px;
  padding-top: 9px;
  border-top: 1px solid var(--tl-line);
  font-size: 10px;
  color: var(--tl-muted);
}
.tl-hints span { display: inline-flex; align-items: center; gap: 4px; }
kbd {
  font-family: var(--tl-mono);
  font-size: 9px;
  padding: 0 4px;
  border-radius: 4px;
  border: 1px solid var(--tl-line-strong);
  border-bottom-width: 2px;
  background: rgba(255, 255, 255, 0.06);
  color: #cdd8ea;
}

.tl-toast {
  position: fixed;
  left: 50%;
  bottom: 28px;
  transform: translate(-50%, 10px);
  padding: 9px 15px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.96);
  border: 1px solid rgba(34, 211, 238, 0.45);
  color: #d7f7ff;
  font-family: var(--tl-sans);
  font-size: 11.5px;
  font-weight: 650;
  white-space: nowrap;
  box-shadow: 0 12px 34px rgba(0, 0, 0, 0.45), 0 0 22px rgba(34, 211, 238, 0.16);
  opacity: 0;
  visibility: hidden;
  transition: opacity 0.16s ease, transform 0.16s ease;
  pointer-events: none;
  z-index: 3;
}
.tl-toast.show { opacity: 1; visibility: visible; transform: translate(-50%, 0); }

@media (prefers-reduced-motion: reduce) {
  .tl-highlight, .tl-panel, .tl-toast, .tl-btn, .tl-seg { transition: none !important; }
}
`;

const WEIGHTS: Record<number, string> = {
  100: 'Thin',
  200: 'ExtraLight',
  300: 'Light',
  400: 'Regular',
  500: 'Medium',
  600: 'SemiBold',
  700: 'Bold',
  800: 'ExtraBold',
  900: 'Black',
};

const WEIGHT_CLASS: Record<number, string> = {
  100: 'font-thin',
  200: 'font-extralight',
  300: 'font-light',
  400: 'font-normal',
  500: 'font-medium',
  600: 'font-semibold',
  700: 'font-bold',
  800: 'font-extrabold',
  900: 'font-black',
};

let enabled = false;
let ready = false;
let pinned = false;
let format: Format = 'css';
let currentEl: Element | null = null;
let rafId = 0;
let lastX = 0;
let lastY = 0;
let toastTimer: number | undefined;

let host: HTMLDivElement | null = null;
let shadow: ShadowRoot | null = null;
let highlight: HTMLDivElement | null = null;
let panel: HTMLDivElement | null = null;
let toastEl: HTMLDivElement | null = null;

/* ------------------------------------------------------------------ utils --- */
const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

function parseColor(value: string): { r: number; g: number; b: number; a: number } {
  const nums = value.match(/[\d.]+/g);
  if (!nums) return { r: 0, g: 0, b: 0, a: 1 };
  return {
    r: Number(nums[0]) || 0,
    g: Number(nums[1]) || 0,
    b: Number(nums[2]) || 0,
    a: nums[3] !== undefined ? Number(nums[3]) : 1,
  };
}

function rgbToHex(value: string): string {
  if (!value) return '—';
  if (value.startsWith('#')) return value;
  const { r, g, b } = parseColor(value);
  return `#${[r, g, b].map((n) => Math.round(n).toString(16).padStart(2, '0')).join('')}`;
}

function relativeLuminance(r: number, g: number, b: number): number {
  const channel = (c: number): number => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function effectiveBackground(el: Element): { r: number; g: number; b: number } {
  let node: Element | null = el;
  while (node) {
    const bg = parseColor(getComputedStyle(node).backgroundColor);
    if (bg.a >= 0.999) return { r: bg.r, g: bg.g, b: bg.b };
    if (bg.a > 0.01) {
      return {
        r: bg.r * bg.a + 255 * (1 - bg.a),
        g: bg.g * bg.a + 255 * (1 - bg.a),
        b: bg.b * bg.a + 255 * (1 - bg.a),
      };
    }
    node = node.parentElement;
  }
  return { r: 255, g: 255, b: 255 };
}

function weightName(weight: number): string {
  return WEIGHTS[weight] ?? String(weight);
}

/* --------------------------------------------------------- reading styles --- */
function readTypography(el: Element): Typography {
  const cs = getComputedStyle(el);
  const familyRaw = cs.fontFamily || 'inherit';
  const families = familyRaw.split(',').map((part) => part.trim().replace(/^["']|["']$/g, ''));
  const family = families[0] || 'inherit';

  const sizeRaw = cs.fontSize;
  const sizeNum = parseFloat(sizeRaw) || 0;

  const lhRaw = cs.lineHeight;
  let lineHeight = lhRaw;
  if (lhRaw !== 'normal' && sizeNum > 0) {
    const lhNum = parseFloat(lhRaw);
    if (!Number.isNaN(lhNum)) lineHeight = `${lhNum}px · ${(lhNum / sizeNum).toFixed(2)}`;
  }
  if (!lineHeight) lineHeight = 'normal';

  const weightNum = parseInt(cs.fontWeight, 10) || 400;

  const text = parseColor(cs.color);
  const bg = effectiveBackground(el);
  const l1 = relativeLuminance(text.r, text.g, text.b);
  const l2 = relativeLuminance(bg.r, bg.g, bg.b);
  const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  const large = sizeNum >= 24 || (sizeNum >= 18.66 && weightNum >= 700);

  let contrastLevel = 'Fail';
  let contrastTone: 'pass' | 'ok' | 'fail' = 'fail';
  if (ratio >= 7) {
    contrastLevel = 'AAA';
    contrastTone = 'pass';
  } else if (ratio >= 4.5) {
    contrastLevel = 'AA';
    contrastTone = 'pass';
  } else if (ratio >= 3 && large) {
    contrastLevel = 'AA Large';
    contrastTone = 'ok';
  }

  return {
    tag: el.tagName.toLowerCase(),
    family,
    familyRaw,
    size: sizeRaw,
    sizeNum,
    weight: cs.fontWeight,
    weightNum,
    weightName: weightName(weightNum),
    style: cs.fontStyle,
    lineHeightRaw: lhRaw,
    lineHeight,
    letterSpacing: cs.letterSpacing,
    textTransform: cs.textTransform,
    color: rgbToHex(cs.color),
    contrastRatio: `${ratio.toFixed(2)}:1`,
    contrastLevel,
    contrastTone,
  };
}

/* ------------------------------------------------------------- output --- */
function tailwindFamily(family: string, raw: string): string {
  const all = `${family} ${raw}`.toLowerCase();
  if (all.includes('mono') || all.includes('code')) return 'font-mono';
  if (
    all.includes('sans-serif') ||
    /system-ui|ui-sans-serif|\binter\b|roboto|helvetica|arial|segoe|open sans|lato|poppins|montserrat|geist/.test(all)
  ) {
    return 'font-sans';
  }
  if (all.includes('serif')) return 'font-serif';
  return `font-['${family.trim().replace(/\s+/g, '_')}']`;
}

function buildCss(t: Typography): string {
  const out = [
    `font-family: ${t.familyRaw};`,
    `font-size: ${t.size};`,
    `font-weight: ${t.weight};`,
  ];
  if (t.style && t.style !== 'normal') out.push(`font-style: ${t.style};`);
  out.push(`line-height: ${t.lineHeightRaw};`);
  if (t.letterSpacing && t.letterSpacing !== 'normal') out.push(`letter-spacing: ${t.letterSpacing};`);
  if (t.textTransform && t.textTransform !== 'none') out.push(`text-transform: ${t.textTransform};`);
  out.push(`color: ${t.color};`);
  return out.join('\n');
}

function buildTailwind(t: Typography): string {
  const parts = [tailwindFamily(t.family, t.familyRaw), `text-[${t.size}]`, WEIGHT_CLASS[t.weightNum] ?? `font-[${t.weight}]`];
  parts.push(t.lineHeightRaw === 'normal' ? 'leading-normal' : `leading-[${t.lineHeightRaw}]`);
  if (t.letterSpacing !== 'normal') parts.push(`tracking-[${t.letterSpacing}]`);
  if (t.style === 'italic' || t.style === 'oblique') parts.push('italic');
  if (t.textTransform !== 'none') parts.push(t.textTransform);
  parts.push(`text-[${t.color}]`);
  return parts.join(' ');
}

function buildJs(t: Typography): string {
  const obj = {
    fontFamily: t.familyRaw,
    fontSize: t.size,
    fontWeight: t.weight,
    fontStyle: t.style,
    lineHeight: t.lineHeightRaw,
    letterSpacing: t.letterSpacing,
    textTransform: t.textTransform,
    color: t.color,
  };
  return `{\n${Object.entries(obj)
    .map(([key, value]) => `  ${key}: ${JSON.stringify(value)},`)
    .join('\n')}\n}`;
}

function buildOutput(t: Typography, fmt: Format): string {
  if (fmt === 'tailwind') return buildTailwind(t);
  if (fmt === 'js') return buildJs(t);
  return buildCss(t);
}

/* ---------------------------------------------------------------- UI --- */
function setText(selector: string, text: string): void {
  const node = shadow?.querySelector<HTMLElement>(selector);
  if (node) node.textContent = text;
}

function formatLabel(fmt: Format): string {
  return fmt === 'css' ? 'CSS' : fmt === 'tailwind' ? 'Tailwind' : 'JS';
}

function render(t: Typography): void {
  const swatch = shadow?.querySelector<HTMLElement>('.tl-swatch');
  if (swatch) swatch.style.background = t.color;

  const meta = [t.tag, t.size];
  if (t.style !== 'normal') meta.push(t.style);
  if (t.textTransform !== 'none') meta.push(t.textTransform);

  setText('.tl-family', t.family);
  setText('.tl-meta', meta.join(' · '));
  setText('[data-k="size"]', t.size);
  setText('[data-k="weight"]', t.weightName);
  setText('[data-k="line"]', t.lineHeight);
  setText('[data-k="tracking"]', t.letterSpacing === 'normal' ? 'normal' : t.letterSpacing);
  setText('[data-k="color"]', t.color);

  const badge = shadow?.querySelector<HTMLElement>('[data-k="contrast"]');
  if (badge) {
    badge.textContent = `${t.contrastLevel} · ${t.contrastRatio}`;
    badge.dataset.tone = t.contrastTone;
  }

  const familyEl = shadow?.querySelector<HTMLElement>('.tl-family');
  if (familyEl) familyEl.title = t.familyRaw;
  const weightEl = shadow?.querySelector<HTMLElement>('[data-k="weight"]');
  if (weightEl) weightEl.title = `${t.weight} · ${t.style}`;
  const colorEl = shadow?.querySelector<HTMLElement>('[data-k="color"]');
  if (colorEl) colorEl.title = t.color;
}

function applyFormatUI(): void {
  if (!ready || !shadow) return;
  shadow.querySelectorAll<HTMLButtonElement>('.tl-seg').forEach((btn) => {
    const active = btn.dataset.format === format;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
  });
  const label = shadow.querySelector<HTMLElement>('.tl-copy-label');
  if (label) label.textContent = `Copy ${formatLabel(format)}`;
}

function applyPinUI(): void {
  if (!ready || !shadow) return;
  const btn = shadow.querySelector<HTMLButtonElement>('[data-act="pin"]');
  if (btn) {
    btn.classList.toggle('is-active', pinned);
    btn.setAttribute('aria-pressed', String(pinned));
    const label = btn.querySelector<HTMLElement>('.tl-pin-label');
    if (label) label.textContent = pinned ? 'Pinned' : 'Pin';
  }
  const dot = shadow.querySelector<HTMLElement>('.tl-pin-dot');
  if (dot) dot.hidden = !pinned;
}

function position(rect: DOMRect): void {
  if (!panel || !highlight) return;
  const pad = 8;
  panel.classList.add('is-visible');
  const pw = panel.offsetWidth;
  const ph = panel.offsetHeight;

  let left = rect.left;
  let top = rect.top - ph - pad;
  if (top < pad) top = rect.bottom + pad;
  if (top + ph > window.innerHeight - pad) top = Math.max(pad, window.innerHeight - ph - pad);
  left = clamp(left, pad, Math.max(pad, window.innerWidth - pw - pad));

  panel.style.left = `${left}px`;
  panel.style.top = `${top}px`;

  highlight.style.left = `${rect.left}px`;
  highlight.style.top = `${rect.top}px`;
  highlight.style.width = `${rect.width}px`;
  highlight.style.height = `${rect.height}px`;
  highlight.style.opacity = '1';
}

function inspect(x: number, y: number): void {
  const el = document.elementFromPoint(x, y);
  if (!el) return;
  if (host && el === host) return;
  if (el.closest(`#${HOST_ID}`)) return;
  currentEl = el;
  render(readTypography(el));
  position(el.getBoundingClientRect());
}

function hideUI(): void {
  panel?.classList.remove('is-visible');
  if (highlight) highlight.style.opacity = '0';
  currentEl = null;
}

function toast(message: string): void {
  if (!toastEl) return;
  toastEl.textContent = message;
  toastEl.classList.add('show');
  if (toastTimer) window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toastEl?.classList.remove('show');
  }, 1600);
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through */
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.cssText = 'position:fixed;top:-9999px;left:-9999px;opacity:0;';
    (document.body ?? document.documentElement).appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  } catch {
    return false;
  }
}

function copyCurrent(): void {
  if (!currentEl) return;
  const t = readTypography(currentEl);
  void copyText(buildOutput(t, format)).then((ok) => {
    if (ok) toast(`Copied ${formatLabel(format)} — ${t.family}`);
  });
}

function setFormat(next: Format): void {
  format = next;
  applyFormatUI();
  void chrome.storage.local.set({ [FORMAT_KEY]: next });
}

function setPinned(value: boolean): void {
  pinned = value;
  applyPinUI();
}

function onPanelClick(event: MouseEvent): void {
  const target = event.target as HTMLElement | null;
  if (!target) return;

  const formatBtn = target.closest<HTMLElement>('[data-format]');
  if (formatBtn) {
    event.stopPropagation();
    const value = formatBtn.dataset.format;
    if (value === 'css' || value === 'tailwind' || value === 'js') setFormat(value);
    return;
  }

  const button = target.closest<HTMLElement>('[data-act]');
  if (!button) return;
  event.stopPropagation();
  if (button.dataset.act === 'pin') {
    setPinned(!pinned);
    return;
  }
  if (button.dataset.act === 'copy') copyCurrent();
}

function ensureUI(): void {
  if (ready || !document.documentElement) return;

  host = document.createElement('div');
  host.id = HOST_ID;
  host.style.cssText = 'position:fixed;inset:0;z-index:2147483647;pointer-events:none;display:block;';
  shadow = host.attachShadow({ mode: 'open' });

  shadow.innerHTML = `
    <div class="tl-highlight"></div>
    <div class="tl-panel" role="dialog" aria-label="TypeLens inspector">
      <div class="tl-head">
        <span class="tl-swatch" aria-hidden="true"></span>
        <div class="tl-title">
          <span class="tl-family">—</span>
          <span class="tl-meta">—</span>
        </div>
        <span class="tl-pin-dot" hidden aria-label="Pinned"></span>
      </div>
      <div class="tl-grid">
        <div class="tl-cell"><span class="tl-k">Size</span><span class="tl-v" data-k="size">—</span></div>
        <div class="tl-cell"><span class="tl-k">Weight</span><span class="tl-v" data-k="weight">—</span></div>
        <div class="tl-cell"><span class="tl-k">Line height</span><span class="tl-v" data-k="line">—</span></div>
        <div class="tl-cell"><span class="tl-k">Tracking</span><span class="tl-v" data-k="tracking">—</span></div>
        <div class="tl-cell"><span class="tl-k">Color</span><span class="tl-v tl-mono" data-k="color">—</span></div>
        <div class="tl-cell"><span class="tl-k">Contrast</span><span class="tl-v"><span class="tl-badge" data-k="contrast" data-tone="pass">—</span></span></div>
      </div>
      <div class="tl-formats" role="tablist" aria-label="Copy format">
        <button class="tl-seg is-active" data-format="css" type="button" role="tab" aria-selected="true">CSS</button>
        <button class="tl-seg" data-format="tailwind" type="button" role="tab" aria-selected="false">Tailwind</button>
        <button class="tl-seg" data-format="js" type="button" role="tab" aria-selected="false">JS</button>
      </div>
      <div class="tl-actions">
        <button class="tl-btn tl-btn-primary" data-act="copy" type="button">
          <svg class="tl-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
          <span class="tl-copy-label">Copy CSS</span>
        </button>
        <button class="tl-btn tl-btn-ghost" data-act="pin" type="button" aria-pressed="false">
          <svg class="tl-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>
          <span class="tl-pin-label">Pin</span>
        </button>
      </div>
      <div class="tl-hints">
        <span><kbd>Esc</kbd> exit</span>
        <span><kbd>F</kbd> pin</span>
        <span><kbd>C</kbd> copy</span>
        <span><kbd>1-3</kbd> format</span>
      </div>
    </div>
    <div class="tl-toast" role="status" aria-live="polite"></div>
  `;

  if ('adoptedStyleSheets' in Document.prototype && 'replaceSync' in CSSStyleSheet.prototype) {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(CSS_TEXT);
    shadow.adoptedStyleSheets = [sheet];
  } else {
    const styleEl = document.createElement('style');
    styleEl.textContent = CSS_TEXT;
    shadow.appendChild(styleEl);
  }

  document.documentElement.appendChild(host);

  highlight = shadow.querySelector<HTMLDivElement>('.tl-highlight');
  panel = shadow.querySelector<HTMLDivElement>('.tl-panel');
  toastEl = shadow.querySelector<HTMLDivElement>('.tl-toast');
  panel?.addEventListener('click', onPanelClick);

  ready = true;
  applyFormatUI();
  applyPinUI();
}

/* ----------------------------------------------------------- listeners --- */
function onMove(event: MouseEvent): void {
  if (!enabled || pinned) return;
  const path = typeof event.composedPath === 'function' ? event.composedPath() : [];
  if (host && path.includes(host)) return;
  lastX = event.clientX;
  lastY = event.clientY;
  if (rafId) return;
  rafId = window.requestAnimationFrame(() => {
    rafId = 0;
    inspect(lastX, lastY);
  });
}

function onClick(event: MouseEvent): void {
  if (!enabled) return;
  const path = typeof event.composedPath === 'function' ? event.composedPath() : [];
  if (host && path.includes(host)) return;
  if (!currentEl) return;
  event.preventDefault();
  event.stopPropagation();
  copyCurrent();
}

function onKey(event: KeyboardEvent): void {
  if (!enabled) return;
  if (event.key === 'Escape') {
    event.preventDefault();
    setEnabled(false, true);
    return;
  }
  if (event.ctrlKey || event.metaKey || event.altKey) return;

  const target = event.target as HTMLElement | null;
  const editable =
    target &&
    (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
  if (editable) return;

  switch (event.key) {
    case 'f':
    case 'F':
      event.preventDefault();
      setPinned(!pinned);
      break;
    case 'c':
    case 'C':
      event.preventDefault();
      copyCurrent();
      break;
    case '1':
      setFormat('css');
      break;
    case '2':
      setFormat('tailwind');
      break;
    case '3':
      setFormat('js');
      break;
    default:
      break;
  }
}

function onViewportChange(): void {
  if (!enabled || !currentEl || !panel?.classList.contains('is-visible')) return;
  position(currentEl.getBoundingClientRect());
}

/* --------------------------------------------------------- enable / init --- */
function activate(): void {
  ensureUI();
  if (host) host.style.display = 'block';
  window.addEventListener('mousemove', onMove, true);
  window.addEventListener('click', onClick, true);
  document.addEventListener('keydown', onKey, true);
  window.addEventListener('scroll', onViewportChange, true);
  window.addEventListener('resize', onViewportChange);
}

function deactivate(): void {
  if (host) host.style.display = 'none';
  hideUI();
  setPinned(false);
  window.removeEventListener('mousemove', onMove, true);
  window.removeEventListener('click', onClick, true);
  document.removeEventListener('keydown', onKey, true);
  window.removeEventListener('scroll', onViewportChange, true);
  window.removeEventListener('resize', onViewportChange);
}

function setEnabled(next: boolean, persist: boolean): void {
  if (next === enabled) {
    if (persist) void chrome.storage.local.set({ [ENABLED_KEY]: next });
    return;
  }
  enabled = next;
  if (enabled) activate();
  else deactivate();
  if (persist) void chrome.storage.local.set({ [ENABLED_KEY]: next });
}

function init(): void {
  void chrome.storage.local.get([ENABLED_KEY, FORMAT_KEY]).then((data) => {
    const storedFormat = data[FORMAT_KEY];
    if (storedFormat === 'css' || storedFormat === 'tailwind' || storedFormat === 'js') {
      format = storedFormat;
    }
    if (data[ENABLED_KEY]) setEnabled(true, false);
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (changes[ENABLED_KEY]) setEnabled(Boolean(changes[ENABLED_KEY].newValue), false);
    if (changes[FORMAT_KEY]) {
      const value = changes[FORMAT_KEY].newValue;
      if (value === 'css' || value === 'tailwind' || value === 'js') {
        format = value;
        applyFormatUI();
      }
    }
  });
}

const win = window as Window & { __typensInjected?: boolean };
if (!win.__typensInjected) {
  win.__typensInjected = true;
  init();
}
