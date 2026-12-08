/**
 * TypeLens — screenshot generator
 *
 * Launches the built extension against a small editorial demo page, hovers a
 * large type specimen and captures the inspector, then captures the popup.
 * Used for the README.
 *
 *   node scripts/screenshot.mjs
 */
import http from 'node:http';
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { markSvg } from './logo.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const dist = path.join(root, 'dist');
const assets = path.join(root, 'assets');

const MARK = markSvg(28).replace('<svg ', '<svg class="nav-mark" ');

const DEMO = `<!doctype html>
<html><head><meta charset="utf-8" /><title>Kern — editorial demo</title>
<style>
  * { box-sizing: border-box; }
  body {
    margin: 0; min-height: 100vh; padding: 40px 64px;
    background: #f4f1ea; color: #16150f;
    font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  nav {
    display: flex; align-items: center; gap: 12px;
    padding-bottom: 18px; border-bottom: 1px solid rgba(22,21,15,.14);
  }
  .nav-mark { width: 26px; height: 26px; display: block; }
  .nav-name { font-size: 13px; font-weight: 700; letter-spacing: -.01em; }
  .nav-meta {
    margin-left: auto; display: flex; gap: 24px;
    font-family: ui-monospace, "SF Mono", Menlo, monospace;
    font-size: 9.5px; letter-spacing: .12em; text-transform: uppercase; color: #7d776a;
  }

  main {
    display: grid; grid-template-columns: 1.08fr .92fr; gap: 56px;
    align-items: start; padding-top: 42px;
  }

  .eyebrow {
    margin: 0 0 16px; font-family: ui-monospace, "SF Mono", Menlo, monospace;
    font-size: 10px; letter-spacing: .18em; text-transform: uppercase; color: #b8451f;
  }
  h1 {
    margin: 0 0 22px; font-family: Georgia, "Times New Roman", serif;
    font-size: 54px; line-height: 1.04; font-weight: 700; letter-spacing: -.025em;
  }
  h1 em { font-style: italic; color: #b8451f; }
  .lede { margin: 0 0 34px; max-width: 430px; font-size: 14.5px; line-height: 1.7; color: #57534a; }
  .cols { display: flex; border-top: 1px solid rgba(22,21,15,.14); }
  .cols div { flex: 1; padding: 13px 16px 0 0; }
  .cols div + div { padding-left: 16px; border-left: 1px solid rgba(22,21,15,.14); }
  .cols b {
    display: block; margin-bottom: 4px;
    font-family: ui-monospace, "SF Mono", Menlo, monospace;
    font-size: 9.5px; letter-spacing: .1em; text-transform: uppercase; color: #7d776a;
  }
  .cols span { font-size: 12.5px; }

  .card {
    border: 1px solid rgba(22,21,15,.16); background: rgba(255,255,255,.42);
    padding: 20px 22px 16px;
  }
  .aa {
    font-family: Georgia, "Times New Roman", serif;
    font-size: 164px; line-height: .86; letter-spacing: -.03em;
    color: #16150f; margin: 0 0 18px;
  }
  .card-foot {
    display: flex; justify-content: space-between;
    border-top: 1px solid rgba(22,21,15,.14); padding-top: 10px;
    font-family: ui-monospace, "SF Mono", Menlo, monospace;
    font-size: 9.5px; letter-spacing: .1em; text-transform: uppercase; color: #7d776a;
  }
</style></head>
<body>
  <nav>
    ${MARK}
    <span class="nav-name">Kern</span>
    <span class="nav-meta"><span>Specimen 01</span><span>Karachi</span><span>2026</span></span>
  </nav>
  <main>
    <section>
      <div class="eyebrow">Type &amp; editorial design</div>
      <h1>Typography is a decision,<br /><em>not a default.</em></h1>
      <p class="lede">Every size, weight and tracking value on this page was chosen. Hover any of them to read the tokens — then copy them out in the format your stack already speaks.</p>
      <div class="cols">
        <div><b>Typeface</b><span>Georgia, serif</span></div>
        <div><b>Scale</b><span>164 / 54 / 14</span></div>
        <div><b>Accent</b><span>#B8451F</span></div>
      </div>
    </section>
    <aside class="card">
      <div class="aa" id="hero">Aa</div>
      <div class="card-foot"><span>Georgia</span><span>Display · 164px</span></div>
    </aside>
  </main>
</body></html>`;

// Edge first: recent Chrome builds ignore `--load-extension`, so trying Chrome
// only burns the timeout before falling through.
const candidates = [
  process.env.CHROME_PATH,
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
]
  .filter(Boolean)
  .filter((p) => existsSync(p));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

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
          '--disable-gpu',
          '--renderer-process-limit=2',
        ],
      });
      const target = await browser.waitForTarget(
        (t) => t.type() === 'service_worker' && t.url().startsWith('chrome-extension://'),
        { timeout: 45000 },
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
    return { x: r.x + r.width * 0.3, y: r.y + r.height * 0.45 };
  });

  await page.mouse.move(box.x, box.y, { steps: 12 });
  // Wait for the panel to actually describe the specimen, not a pass-through frame.
  await page.waitForFunction(
    () => {
      const sr = document.getElementById('typens-root')?.shadowRoot;
      const panel = sr?.querySelector('.tl-panel');
      const family = sr?.querySelector('.tl-family')?.textContent ?? '';
      return panel?.classList.contains('is-visible') && /Georgia/.test(family);
    },
    { timeout: 6000 },
  );
  await sleep(320);
  await page.screenshot({ path: path.join(assets, 'screenshot.png') });
  console.log('✓ assets/screenshot.png');

  const popup = await browser.newPage();
  await popup.setViewport({ width: 340, height: 640, deviceScaleFactor: 2 });
  await popup.goto(`chrome-extension://${extId}/popup/popup.html`, { waitUntil: 'load' });
  await sleep(300);
  // Crop to the popup's real height instead of leaving a dark void below it.
  const popupHeight = await popup.evaluate(() => Math.ceil(document.body.getBoundingClientRect().height));
  await popup.setViewport({ width: 340, height: popupHeight, deviceScaleFactor: 2 });
  await sleep(120);
  await popup.screenshot({ path: path.join(assets, 'popup.png') });
  console.log(`✓ assets/popup.png  (340×${popupHeight})`);

  await browser.close();
  server.close();
}

run().catch((err) => {
  console.error('Screenshot error:', err.message);
  process.exitCode = 1;
});
