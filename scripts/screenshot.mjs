/**
 * TypeLens — screenshot generator
 *
 * Launches the built extension, opens a polished demo page, hovers the hero
 * heading and saves a screenshot of the inspector overlay, plus a shot of the
 * popup. Used for the README.
 *
 *   node scripts/screenshot.mjs
 */
import http from 'node:http';
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const dist = path.join(root, 'dist');
const assets = path.join(root, 'assets');

const DEMO = `<!doctype html>
<html><head><meta charset="utf-8" /><title>TypeLens demo</title>
<style>
  * { box-sizing: border-box; }
  body {
    margin: 0; min-height: 100vh; padding: 72px 80px;
    background: radial-gradient(1200px 620px at 18% -10%, #1e293b 0%, #0b1120 55%, #070b14 100%);
    color: #e8eef9; font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  }
  .eyebrow { color: #22d3ee; font-size: 12px; letter-spacing: .2em; text-transform: uppercase; font-weight: 700; margin-bottom: 20px; }
  h1 { font-family: Georgia, "Times New Roman", serif; font-size: 60px; line-height: 1.03; font-weight: 700; letter-spacing: -0.02em; margin: 0 0 22px; max-width: 760px; }
  h1 em { font-style: italic; color: #7dd3fc; }
  p { font-size: 16px; line-height: 1.7; color: #9fb0c9; max-width: 520px; margin: 0 0 36px; }
  .cards { display: flex; gap: 16px; max-width: 760px; }
  .card { flex: 1; padding: 18px; border-radius: 14px; border: 1px solid rgba(148,163,184,.18); background: rgba(255,255,255,.03); }
  .card h3 { margin: 0 0 6px; font-size: 14px; }
  .card span { font-size: 12px; color: #8b98b0; }
</style></head>
<body>
  <div class="eyebrow">TypeLens · Live preview</div>
  <h1 id="hero">Design that speaks<br /><em>in type</em>.</h1>
  <p>Hover any element to reveal its font, weight, spacing and colour — then copy it as CSS, Tailwind or a JS object.</p>
  <div class="cards">
    <div class="card"><h3>Contrast aware</h3><span>WCAG AA / AAA checks</span></div>
    <div class="card"><h3>Three formats</h3><span>CSS · Tailwind · JS</span></div>
    <div class="card"><h3>Pin &amp; compare</h3><span>Freeze any selection</span></div>
  </div>
</body></html>`;

const candidates = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
].filter(Boolean).filter((p) => existsSync(p));

async function launchWithExtension() {
  for (const exe of candidates) {
    let browser = null;
    try {
      browser = await puppeteer.launch({
        executablePath: exe,
        headless: false,
        defaultViewport: { width: 1280, height: 800, deviceScaleFactor: 2 },
        args: [
          `--disable-extensions-except=${dist}`,
          `--load-extension=${dist}`,
          '--no-first-run',
          '--no-default-browser-check',
          '--disable-features=DisableLoadExtensionCommandLineSwitch',
        ],
      });
      const target = await browser.waitForTarget(
        (t) => t.type() === 'service_worker' && t.url().startsWith('chrome-extension://'),
        { timeout: 12000 },
      );
      return { browser, extId: new URL(target.url()).host };
    } catch {
      try {
        await browser?.close();
      } catch {
        /* ignore */
      }
    }
  }
  throw new Error('Could not load the extension in Chrome/Edge.');
}

async function run() {
  if (!existsSync(path.join(dist, 'manifest.json'))) {
    throw new Error('dist/manifest.json missing — run `npm run build` first');
  }
  await mkdir(assets, { recursive: true });

  const server = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(DEMO);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  const origin = `http://127.0.0.1:${port}`;

  const { browser, extId } = await launchWithExtension();

  const swTarget = await browser.waitForTarget(
    (t) => t.type() === 'service_worker' && t.url().startsWith('chrome-extension://'),
  );
  const sw = await swTarget.worker();
  await sw.evaluate(() => chrome.storage.local.set({ typensEnabled: true, typensFormat: 'css' }));

  const page = await browser.newPage();
  await page.goto(origin, { waitUntil: 'load' });
  await page.waitForFunction(() => Boolean(document.getElementById('typens-root')), { timeout: 8000 });

  const box = await page.evaluate(() => {
    const el = document.getElementById('hero');
    const r = el.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 3 };
  });
  await page.mouse.move(box.x, box.y, { steps: 10 });
  await page.waitForFunction(
    () => document.getElementById('typens-root')?.shadowRoot?.querySelector('.tl-panel')?.classList.contains('is-visible'),
    { timeout: 5000 },
  );
  await new Promise((r) => setTimeout(r, 250));
  await page.screenshot({ path: path.join(assets, 'screenshot.png') });
  console.log('✓ assets/screenshot.png');

  // Popup shot
  const popup = await browser.newPage();
  await popup.setViewport({ width: 360, height: 560, deviceScaleFactor: 2 });
  await popup.goto(`chrome-extension://${extId}/popup/popup.html`, { waitUntil: 'load' });
  await new Promise((r) => setTimeout(r, 250));
  await popup.screenshot({ path: path.join(assets, 'popup.png'), fullPage: true });
  console.log('✓ assets/popup.png');

  await browser.close();
  server.close();
}

run().catch((err) => {
  console.error('Screenshot error:', err.message);
  process.exitCode = 1;
});
