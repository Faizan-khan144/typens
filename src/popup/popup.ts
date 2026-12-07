/**
 * TypeLens — popup (v3)
 *
 * Flips the shared `typensEnabled` flag and picks the default copy format.
 * The content script and background worker react to the same storage keys, so
 * the popup never messages tabs directly.
 */
const ENABLED_KEY = 'typensEnabled';
const FORMAT_KEY = 'typensFormat';

type Format = 'css' | 'tailwind' | 'js';

interface FormatCopy {
  description: string;
}

const FORMATS: Record<Format, FormatCopy> = {
  css: { description: 'Properties you can paste straight into a stylesheet.' },
  tailwind: { description: 'Utility classes for the same type styles.' },
  js: { description: 'A camelCase style object for inline styles.' },
};

const toggle = document.getElementById('toggle') as HTMLButtonElement;
const stateText = document.getElementById('stateText') as HTMLSpanElement;
const stateDot = document.getElementById('stateDot') as HTMLSpanElement;
const formatDesc = document.getElementById('formatDesc') as HTMLParagraphElement;
const formatButtons = Array.from(
  document.querySelectorAll<HTMLButtonElement>('[data-format]'),
);

function isFormat(value: unknown): value is Format {
  return value === 'css' || value === 'tailwind' || value === 'js';
}

function renderToggle(isOn: boolean): void {
  toggle.setAttribute('aria-checked', String(isOn));
  toggle.classList.toggle('on', isOn);
  stateDot.classList.toggle('live', isOn);
  stateText.textContent = isOn ? 'On — hover any text' : 'Off — no overlay';
}

function renderFormat(fmt: Format): void {
  for (const button of formatButtons) {
    const active = button.dataset.format === fmt;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  }
  formatDesc.textContent = FORMATS[fmt].description;
}

async function load(): Promise<void> {
  const data = await chrome.storage.local.get([ENABLED_KEY, FORMAT_KEY]);
  renderToggle(Boolean(data[ENABLED_KEY]));
  renderFormat(isFormat(data[FORMAT_KEY]) ? data[FORMAT_KEY] : 'css');
}

toggle.addEventListener('click', () => {
  void (async () => {
    const data = await chrome.storage.local.get(ENABLED_KEY);
    await chrome.storage.local.set({ [ENABLED_KEY]: !data[ENABLED_KEY] });
  })();
});

for (const button of formatButtons) {
  button.addEventListener('click', () => {
    const value = button.dataset.format;
    if (!isFormat(value)) return;
    renderFormat(value);
    void chrome.storage.local.set({ [FORMAT_KEY]: value });
  });
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  if (changes[ENABLED_KEY]) renderToggle(Boolean(changes[ENABLED_KEY].newValue));
  if (changes[FORMAT_KEY] && isFormat(changes[FORMAT_KEY].newValue)) {
    renderFormat(changes[FORMAT_KEY].newValue);
  }
});

void load();
