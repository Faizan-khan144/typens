/**
 * TypeLens — content script (v3)
 *
 * A scoped Shadow-DOM inspector that reads the computed typography of the
 * element under the cursor and can copy it as CSS, Tailwind utilities or a
 * JS style object. It reports WCAG contrast, previews a live type specimen,
 * and supports pin / freeze.
 *
 * Design language: "specimen" — warm ink surface, hairline rules, monospace
 * numerals and a single vermilion signal accent. No gradients, no glass.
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
  bg: string;
  contrastRatio: string;
  contrastRatioNum: number;
  contrastLevel: string;
  contrastTone: 'pass' | 'ok' | 'fail';
}

const CSS_TEXT = `
:host {
  all: initial;
  --ink-0: #0a0a0c;
  --ink-1: #101014;
  --ink-2: #17171c;
  --paper: #f5f2ec;
  --muted: #97928a;
  --rule: rgba(245, 242, 236, 0.10);
  --rule-2: rgba(245, 242, 236, 0.18);
  --accent: #ff6a3d;
  --ok: #9ad18b;
  --warn: #e6b95c;
  --bad: #ff7a6a;
  --sans: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  --mono: ui-monospace, "SF Mono", "JetBrains Mono", Menlo, Consolas, monospace;
  color-scheme: dark;
}
* { box-sizing: border-box; }

/* ------------------------------------------------------------- highlight --- */
.tl-highlight {
  position: fixed;
  left: 0;
  top: 0;
  width: 0;
  height: 0;
  border: 1.5px solid var(--accent);
  border-radius: 2px;
  background: rgba(255, 106, 61, 0.05);
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.1s linear;
  z-index: 1;
}

/* ----------------------------------------------------------------- panel --- */
.tl-panel {
  position: fixed;
  left: 0;
  top: 0;
  width: 304px;
  overflow: hidden;
  border: 1px solid var(--rule-2);
  border-radius: 10px;
  background: var(--ink-0);
  box-shadow: 0 28px 56px -24px rgba(0, 0, 0, 0.92), 0 2px 10px rgba(0, 0, 0, 0.5);
  color: var(--paper);
  font-family: var(--sans);
  font-size: 12px;
  line-height: 1.4;
  text-align: left;
  opacity: 0;
  visibility: hidden;
  translate: 0 4px;
  transition: opacity 0.12s ease, translate 0.12s ease;
  pointer-events: auto;
  z-index: 2;
}
.tl-panel.is-visible { opacity: 1; visibility: visible; translate: 0 0; }

/* top bar */
.tl-top {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 34px;
  padding: 0 10px;
  border-bottom: 1px solid var(--rule);
}
.tl-mark { width: 15px; height: 15px; flex: none; display: block; }
.tl-word {
  font-size: 9.5px;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--paper);
}
.tl-tag {
  font-family: var(--mono);
  font-size: 9.5px;
  color: var(--muted);
  padding: 1px 5px;
  border: 1px solid var(--rule);
  border-radius: 3px;
}
.tl-spacer { flex: 1; }
.tl-state {
  display: none;
  align-items: center;
  gap: 5px;
  font-family: var(--mono);
  font-size: 9px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--accent);
}
.tl-state.is-on { display: inline-flex; }
.tl-dot { width: 5px; height: 5px; border-radius: 50%; background: var(--accent); }
.tl-esc {
  font-family: var(--mono);
  font-size: 9px;
  color: var(--muted);
  padding: 1px 4px;
  border: 1px solid var(--rule);
  border-radius: 3px;
}

/* name block */
.tl-head {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 12px 12px 10px;
}
.tl-title { min-width: 0; flex: 1; display: flex; flex-direction: column; gap: 3px; }
.tl-family {
  font-size: 17px;
  font-weight: 600;
  letter-spacing: -0.015em;
  line-height: 1.15;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.tl-meta {
  font-family: var(--mono);
  font-size: 10px;
  letter-spacing: 0.02em;
  color: var(--muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.tl-chip {
  width: 9px;
  height: 9px;
  flex: none;
  border-radius: 2px;
  box-shadow: inset 0 0 0 1px var(--rule-2);
}
.tl-color-dd { display: flex; align-items: center; gap: 7px; }

/* live specimen */
.tl-specimen { padding: 0 12px; }
.tl-specimen-text {
  display: block;
  height: 56px;
  line-height: 56px;
  padding: 0 10px;
  overflow: hidden;
  white-space: nowrap;
  border-radius: 4px;
  box-shadow: inset 0 0 0 1px var(--rule);
}

/* metrics */
.tl-rows { margin: 10px 12px 0; border-top: 1px solid var(--rule); }
.tl-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  height: 26px;
  border-bottom: 1px solid var(--rule);
}
.tl-row:last-child { border-bottom: 0; }
.tl-row dt {
  font-size: 9.5px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: var(--muted);
}
.tl-row dd {
  margin: 0;
  font-family: var(--mono);
  font-size: 11px;
  letter-spacing: -0.01em;
  color: var(--paper);
  white-space: nowrap;
}
.tl-row dd.tl-mono { font-size: 11px; }
.tl-contrast-dd { display: flex; align-items: center; gap: 8px; }
.tl-badge {
  font-family: var(--mono);
  font-size: 9.5px;
  font-weight: 600;
  letter-spacing: 0.01em;
  color: #0d1508;
  background: var(--ok);
  padding: 1px 5px;
  border-radius: 3px;
}
.tl-badge[data-tone="ok"] { background: var(--warn); color: #1a1204; }
.tl-badge[data-tone="fail"] { background: var(--bad); color: #1a0806; }
.tl-meter {
  display: block;
  width: 58px;
  height: 3px;
  border-radius: 2px;
  background: var(--rule-2);
  overflow: hidden;
}
.tl-meter i { display: block; height: 100%; width: 0; background: var(--ok); }
.tl-meter[data-tone="ok"] i { background: var(--warn); }
.tl-meter[data-tone="fail"] i { background: var(--bad); }

/* actions */
.tl-foot { display: flex; flex-direction: column; gap: 8px; padding: 12px; }
.tl-formats {
  display: flex;
  gap: 2px;
  padding: 2px;
  border: 1px solid var(--rule);
  border-radius: 6px;
  background: var(--ink-1);
}
.tl-seg {
  flex: 1;
  height: 24px;
  appearance: none;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: var(--muted);
  font-family: var(--mono);
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.06em;
  cursor: pointer;
  transition: background 0.12s ease, color 0.12s ease;
}
.tl-seg:hover { color: var(--paper); }
.tl-seg.is-active {
  background: var(--ink-2);
  color: var(--paper);
  box-shadow: inset 0 0 0 1px var(--rule-2);
}
.tl-actions { display: flex; gap: 6px; }
.tl-copy {
  display: inline-flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 32px;
  appearance: none;
  border: 0;
  border-radius: 6px;
  background: var(--accent);
  color: #170a05;
  font-family: var(--sans);
  font-size: 11.5px;
  font-weight: 700;
  letter-spacing: 0.01em;
  cursor: pointer;
  transition: filter 0.12s ease;
}
.tl-copy:hover { filter: brightness(1.08); }
.tl-pin {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 32px;
  padding: 0 9px;
  appearance: none;
  border: 1px solid var(--rule-2);
  border-radius: 6px;
  background: transparent;
  color: var(--muted);
  font-family: var(--sans);
  font-size: 10.5px;
  font-weight: 600;
  cursor: pointer;
  transition: color 0.12s ease, border-color 0.12s ease, background 0.12s ease;
}
.tl-pin:hover { color: var(--paper); border-color: var(--muted); }
.tl-pin.is-active {
  color: var(--accent);
  border-color: rgba(255, 106, 61, 0.55);
  background: rgba(255, 106, 61, 0.08);
}
.tl-ico { width: 13px; height: 13px; flex: none; }

.tl-hints {
  display: flex;
  gap: 12px;
  padding: 0 12px 11px;
  font-size: 9.5px;
  color: var(--muted);
}
.tl-hints span { display: inline-flex; align-items: center; gap: 4px; }
kbd {
  font-family: var(--mono);
  font-size: 9px;
  color: var(--paper);
  background: var(--ink-2);
  border: 1px solid var(--rule-2);
  border-radius: 3px;
  padding: 0 4px;
}

.tl-copy:focus-visible,
.tl-pin:focus-visible,
.tl-seg:focus-visible {
  outline: 2px solid var(--paper);
  outline-offset: 1px;
}

/* ----------------------------------------------------------------- toast --- */
.tl-toast {
  position: fixed;
  left: 50%;
  bottom: 28px;
  display: flex;
  align-items: center;
  padding: 8px 13px 8px 11px;
  border-left: 2px solid var(--accent);
  border-radius: 4px;
  background: var(--ink-0);
  color: var(--paper);
  font-family: var(--mono);
  font-size: 10.5px;
  letter-spacing: 0.02em;
  white-space: nowrap;
  box-shadow: 0 14px 30px -14px rgba(0, 0, 0, 0.9), 0 0 0 1px var(--rule);
  opacity: 0;
  visibility: hidden;
  transform: translate(-50%, 6px);
  transition: opacity 0.14s ease, transform 0.14s ease;
  pointer-events: none;
  z-index: 3;
}
.tl-toast.show { opacity: 1; visibility: visible; transform: translate(-50%, 0); }

@media (prefers-reduced-motion: reduce) {
  .tl-highlight, .tl-panel, .tl-toast, .tl-copy, .tl-pin, .tl-seg { transition: none !important; }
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

/** Widest size the specimen strip renders at; larger type is scaled to fit. */
const SPECIMEN_MAX = 34;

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
    bg: rgbToHex(`rgb(${bg.r}, ${bg.g}, ${bg.b})`),
    contrastRatio: `${ratio.toFixed(2)}:1`,
    contrastRatioNum: ratio,
    contrastLevel,
    contrastTone,
  };
}

/* --------------------------------------------------------------- output --- */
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
  const parts = [
    tailwindFamily(t.family, t.familyRaw),
    `text-[${t.size}]`,
    WEIGHT_CLASS[t.weightNum] ?? `font-[${t.weight}]`,
  ];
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

/* ------------------------------------------------------------------ UI --- */
function setText(selector: string, text: string): void {
  const node = shadow?.querySelector<HTMLElement>(selector);
  if (node) node.textContent = text;
}

function formatLabel(fmt: Format): string {
  return fmt === 'css' ? 'CSS' : fmt === 'tailwind' ? 'Tailwind' : 'JS';
}

function renderSpecimen(t: Typography): void {
  const text = shadow?.querySelector<HTMLElement>('.tl-specimen-text');
  if (!text) return;
  text.style.fontFamily = t.familyRaw;
  text.style.fontSize = `${Math.min(t.sizeNum || 16, SPECIMEN_MAX)}px`;
  text.style.fontWeight = t.weight;
  text.style.fontStyle = t.style;
  text.style.letterSpacing = t.letterSpacing;
  text.style.textTransform = t.textTransform;
  text.style.color = t.color;
  text.style.background = t.bg;
  text.title = `${t.family} at ${t.size}${t.sizeNum > SPECIMEN_MAX ? ' (preview scaled to fit)' : ''}`;
}

function render(t: Typography): void {
  setText('.tl-tag', t.tag);
  setText('.tl-family', t.family);
  setText('[data-k="size"]', t.size);
  setText('[data-k="line"]', t.lineHeight);
  setText('[data-k="tracking"]', t.letterSpacing === 'normal' ? 'normal' : t.letterSpacing);
  setText('[data-k="color"]', t.color);

  const metaParts = [t.weightName];
  if (t.style !== 'normal') metaParts.push(t.style);
  if (t.textTransform !== 'none') metaParts.push(t.textTransform);
  setText('.tl-meta', metaParts.join(' · '));

  const chip = shadow?.querySelector<HTMLElement>('.tl-chip');
  if (chip) {
    chip.style.background = t.color;
    chip.title = t.color;
  }

  const badge = shadow?.querySelector<HTMLElement>('[data-k="contrast"]');
  if (badge) {
    badge.textContent = `${t.contrastLevel} · ${t.contrastRatio}`;
    badge.dataset.tone = t.contrastTone;
    badge.title = `WCAG contrast ${t.contrastRatio}`;
  }

  const meter = shadow?.querySelector<HTMLElement>('.tl-meter');
  const fill = meter?.querySelector<HTMLElement>('i');
  if (meter && fill) {
    meter.dataset.tone = t.contrastTone;
    fill.style.width = `${clamp((t.contrastRatioNum / 7) * 100, 4, 100).toFixed(1)}%`;
  }

  renderSpecimen(t);

  const familyEl = shadow?.querySelector<HTMLElement>('.tl-family');
  if (familyEl) familyEl.title = t.familyRaw;
  const metaEl = shadow?.querySelector<HTMLElement>('.tl-meta');
  if (metaEl) metaEl.title = `${t.weightName} (${t.weight}) · ${t.style}`;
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
  const state = shadow.querySelector<HTMLElement>('.tl-state');
  if (state) state.classList.toggle('is-on', pinned);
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

const MARK_SVG = `
  <svg class="tl-mark" viewBox="0 0 48 48" aria-hidden="true">
    <rect width="48" height="48" rx="10.8" fill="#111114"/>
    <rect x="5.76" y="15.84" width="36.48" height="4.08" fill="#ff6a3d"/>
    <rect x="20.88" y="15.84" width="6.24" height="19.44" fill="#f5f2ec"/>
    <path d="M28.35 37.63A12.72 12.72 0 1 1 35.95 30.03" fill="none" stroke="#f5f2ec" stroke-width="3.6" stroke-linecap="round"/>
  </svg>`;

function ensureUI(): void {
  if (ready || !document.documentElement) return;

  host = document.createElement('div');
  host.id = HOST_ID;
  host.style.cssText = 'position:fixed;inset:0;z-index:2147483647;pointer-events:none;display:block;';
  shadow = host.attachShadow({ mode: 'open' });

  shadow.innerHTML = `
    <div class="tl-highlight"></div>
    <div class="tl-panel" role="dialog" aria-label="TypeLens inspector">
      <div class="tl-top">
        ${MARK_SVG}
        <span class="tl-word">TypeLens</span>
        <span class="tl-tag">—</span>
        <span class="tl-spacer"></span>
        <span class="tl-state"><i class="tl-dot"></i>Pinned</span>
        <span class="tl-esc">Esc</span>
      </div>

      <div class="tl-head">
        <div class="tl-title">
          <span class="tl-family">—</span>
          <span class="tl-meta">—</span>
        </div>
      </div>

      <div class="tl-specimen" aria-hidden="true">
        <span class="tl-specimen-text">Hamburgefonstiv</span>
      </div>

      <dl class="tl-rows">
        <div class="tl-row"><dt>Size</dt><dd data-k="size">—</dd></div>
        <div class="tl-row"><dt>Line height</dt><dd data-k="line">—</dd></div>
        <div class="tl-row"><dt>Tracking</dt><dd data-k="tracking">—</dd></div>
        <div class="tl-row"><dt>Colour</dt><dd class="tl-mono tl-color-dd"><span class="tl-chip"></span><span data-k="color">—</span></dd></div>
        <div class="tl-row">
          <dt>Contrast</dt>
          <dd class="tl-contrast-dd">
            <span class="tl-badge" data-k="contrast" data-tone="pass">—</span>
            <span class="tl-meter" data-tone="pass" aria-hidden="true"><i></i></span>
          </dd>
        </div>
      </dl>

      <div class="tl-foot">
        <div class="tl-formats" role="tablist" aria-label="Copy format">
          <button class="tl-seg is-active" data-format="css" type="button" role="tab" aria-selected="true" title="CSS properties">CSS</button>
          <button class="tl-seg" data-format="tailwind" type="button" role="tab" aria-selected="false" title="Tailwind utilities">Tailwind</button>
          <button class="tl-seg" data-format="js" type="button" role="tab" aria-selected="false" title="JS style object">JS</button>
        </div>
        <div class="tl-actions">
          <button class="tl-copy" data-act="copy" type="button">
            <span class="tl-copy-label">Copy CSS</span>
          </button>
          <button class="tl-pin" data-act="pin" type="button" aria-pressed="false" title="Pin selection (F)">
            <svg class="tl-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>
            <span class="tl-pin-label">Pin</span>
          </button>
        </div>
      </div>

      <div class="tl-hints">
        <span><kbd>1</kbd><kbd>2</kbd><kbd>3</kbd> format</span>
        <span><kbd>F</kbd> pin</span>
        <span><kbd>C</kbd> copy</span>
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

/* ------------------------------------------------------------ listeners --- */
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
