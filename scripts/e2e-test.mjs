/**
 * TypeLens — end-to-end test (v3)
 *
 * Launches real Chrome/Edge with the built extension, serves a small styled
 * page, then drives mouse/keyboard to verify: typography reading, live
 * specimen preview, WCAG contrast, CSS/Tailwind/JS copy, pin/freeze, Esc and
 * the popup.
 *
 *   node scripts/e2e-test.mjs
 */
import http from 'node:http';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const dist = path.join(root, 'dist');

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  —  ${detail}` : ''}`);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const candidates = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
]
  .filter(Boolean)
  .filter((p) => existsSync(p));

const pageHtml = `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <style>body { margin: 0; padding: 40px; font-family: sans-serif; background: #ffffff; }</style>
  </head>
  <body>
    <p id="other" style="color:#333">Some other paragraph text.</p>
    <h1
      id="target"
      style="font-family: Georgia, serif; font-size: 24px; font-weight: 700;
             line-height: 30px; color: rgb(20, 30, 40); letter-spacing: 1px;"
    >Hello TypeLens</h1>
  </body>
</html>`;

async function waitForServiceWorker(browser, timeout = 45000) {
  return browser.waitForTarget(
    (t) => t.type() === 'service_worker' && t.url().startsWith('chrome-extension://'),
    { timeout },
  );
}

function shadowAction(page, selector) {
  return page.evaluate((sel) => {
    const sr = document.getElementById('typens-root')?.shadowRoot;
    sr?.querySelector(sel)?.click();
  }, selector);
}

function readPanel(page) {
  return page.evaluate(() => {
    const sr = document.getElementById('typens-root').shadowRoot;
    const text = (sel) => sr.querySelector(sel)?.textContent ?? null;
    const specimen = sr.querySelector('.tl-specimen-text');
    const specimenStyle = specimen ? getComputedStyle(specimen) : null;
    const fill = sr.querySelector('.tl-meter i');
    return {
      tag: text('.tl-tag'),
      family: text('.tl-family'),
      meta: text('.tl-meta'),
      size: text('[data-k="size"]'),
      line: text('[data-k="line"]'),
      tracking: text('[data-k="tracking"]'),
      color: text('[data-k="color"]'),
      contrast: text('[data-k="contrast"]'),
      contrastTone: sr.querySelector('[data-k="contrast"]')?.getAttribute('data-tone'),
      meterWidth: fill?.style.width ?? null,
      specimenFamily: specimenStyle?.fontFamily ?? null,
      specimenSize: specimenStyle?.fontSize ?? null,
      specimenColor: specimenStyle?.color ?? null,
      specimenBg: specimenStyle?.backgroundColor ?? null,
      pinned: Boolean(sr.querySelector('.tl-state.is-on')),
      highlight: sr.querySelector('.tl-highlight').style.opacity,
      copyLabel: text('.tl-copy-label'),
      activeFormat: sr.querySelector('.tl-seg.is-active')?.getAttribute('data-format'),
    };
  });
}

async function hover(page, selector) {
  const box = await page.evaluate((sel) => {
    const el = document.querySelector(sel);
    const r = el.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  }, selector);
  await page.mouse.move(box.x, box.y, { steps: 8 });
  await page.waitForFunction(
    () => {
      const p = document.getElementById('typens-root')?.shadowRoot?.querySelector('.tl-panel');
      return p?.classList.contains('is-visible');
    },
    { timeout: 5000 },
  );
  await sleep(60);
  return box;
}

const readClipboard = (page) =>
  page.evaluate(() => navigator.clipboard.readText().catch((e) => `ERR:${e.message}`));

async function run() {
  if (!existsSync(path.join(dist, 'manifest.json'))) {
    throw new Error('dist/manifest.json missing — run `npm run build` first');
  }
  if (candidates.length === 0) throw new Error('No Chrome/Edge executable found');

  const server = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(pageHtml);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const origin = `http://127.0.0.1:${port}`;

  let browser = null;
  let extId = null;
  for (const exe of candidates) {
    console.log(`\n▶ Trying ${exe}`);
    let b = null;
    try {
      b = await puppeteer.launch({
        executablePath: exe,
        headless: false,
        defaultViewport: { width: 1280, height: 860 },
        args: [
          `--disable-extensions-except=${dist}`,
          `--load-extension=${dist}`,
          '--no-first-run',
          '--no-default-browser-check',
          '--disable-features=DisableLoadExtensionCommandLineSwitch',
        ],
      });
      const target = await waitForServiceWorker(b);
      extId = new URL(target.url()).host;
      browser = b;
      console.log(`  ✓ extension loaded → ${extId}`);
      break;
    } catch (err) {
      console.log(`  ✗ ${String(err.message).split('\n')[0]}`);
      try {
        await b?.close();
      } catch {
        /* ignore */
      }
    }
  }

  if (!browser || !extId) {
    throw new Error('Could not load the extension (load-extension may be blocked on this build).');
  }

  const getWorker = async () => {
    const t = await waitForServiceWorker(browser, 10000);
    return t.worker();
  };

  check('Extension service worker registered', true, extId);
  await browser
    .defaultBrowserContext()
    .overridePermissions(origin, ['clipboard-read', 'clipboard-write']);

  let sw = await getWorker();
  await sw.evaluate(() => chrome.storage.local.set({ typensEnabled: true, typensFormat: 'css' }));

  const page = await browser.newPage();
  await page.goto(origin, { waitUntil: 'load' });
  await page.waitForFunction(() => Boolean(document.getElementById('typens-root')), { timeout: 8000 });
  check('Content script injects overlay host', true);

  const box = await hover(page, '#target');
  check('Panel opens on hover', true);

  let p = await readPanel(page);
  check('Reads element tag (h1)', p.tag === 'h1', String(p.tag));
  check('Reads font family (Georgia)', p.family === 'Georgia', String(p.family));
  check('Shows weight name (Bold)', p.meta === 'Bold', String(p.meta));
  check('Reads font size (24px)', p.size === '24px', String(p.size));
  check('Reads line-height (30px · 1.25)', p.line === '30px · 1.25', String(p.line));
  check('Reads tracking (1px)', p.tracking === '1px', String(p.tracking));
  check('Converts colour to hex (#141e28)', p.color === '#141e28', String(p.color));
  check('Shows element highlight', p.highlight === '1', String(p.highlight));

  check('Specimen uses the inspected font', /Georgia/.test(String(p.specimenFamily)), String(p.specimenFamily));
  check('Specimen uses the inspected size', p.specimenSize === '24px', String(p.specimenSize));
  check('Specimen uses the inspected colour', p.specimenColor === 'rgb(20, 30, 40)', String(p.specimenColor));
  check('Specimen paints the effective background', p.specimenBg === 'rgb(255, 255, 255)', String(p.specimenBg));

  check(
    'Shows WCAG contrast badge',
    /:\d/.test(String(p.contrast)) && ['pass', 'ok', 'fail'].includes(p.contrastTone),
    String(p.contrast),
  );
  check('Contrast meter has a width', /\d/.test(String(p.meterWidth)), String(p.meterWidth));

  // Default CSS copy by clicking the element.
  await page.mouse.click(box.x, box.y);
  await page.waitForFunction(
    () => document.getElementById('typens-root')?.shadowRoot?.querySelector('.tl-toast')?.classList.contains('show'),
    { timeout: 4000 },
  );
  const toast = await page.evaluate(
    () => document.getElementById('typens-root').shadowRoot.querySelector('.tl-toast')?.textContent ?? '',
  );
  check('Click copies CSS + shows toast', /Copied CSS/.test(toast), toast);
  let clip = await readClipboard(page);
  check('Clipboard holds CSS', /font-family:\s*Georgia/.test(clip), clip.split('\n')[0]);

  // Tailwind.
  await shadowAction(page, '[data-format="tailwind"]');
  await sleep(80);
  p = await readPanel(page);
  check(
    'Format switches to Tailwind',
    p.activeFormat === 'tailwind' && /Tailwind/.test(String(p.copyLabel)),
    `${p.activeFormat} / ${p.copyLabel}`,
  );
  await shadowAction(page, '[data-act="copy"]');
  await sleep(120);
  clip = await readClipboard(page);
  check('Copies Tailwind utilities', /text-\[24px\]/.test(clip) && /font-bold/.test(clip), clip);

  // JS via keyboard.
  await page.keyboard.press('3');
  await sleep(80);
  p = await readPanel(page);
  check('Keyboard 1–3 switches format (JS)', p.activeFormat === 'js', String(p.activeFormat));
  await shadowAction(page, '[data-act="copy"]');
  await sleep(120);
  clip = await readClipboard(page);
  check('Copies JS object', /fontFamily:\s*"Georgia, serif"/.test(clip), clip.split('\n')[0]);

  // Pin / freeze.
  await page.keyboard.press('f');
  await sleep(80);
  p = await readPanel(page);
  check('Pin activates', p.pinned, String(p.pinned));
  await hover(page, '#target');
  await page.mouse.move(10, 10, { steps: 4 });
  await page.mouse.move(60, 60, { steps: 4 });
  await sleep(150);
  p = await readPanel(page);
  check('Pinned panel keeps selection while hovering away', p.family === 'Georgia', String(p.family));

  await page.keyboard.press('f');
  await sleep(80);
  await hover(page, '#other');
  p = await readPanel(page);
  check('Unpin resumes hover selection', p.family !== 'Georgia', String(p.family));

  // Esc turns it off.
  await page.keyboard.press('Escape');
  await page.waitForFunction(
    () => document.getElementById('typens-root')?.style.display === 'none',
    { timeout: 4000 },
  );
  check('Esc turns the inspector off', true);

  // Popup.
  const popup = await browser.newPage();
  await popup.goto(`chrome-extension://${extId}/popup/popup.html`, { waitUntil: 'load' });
  const offBefore = await popup.$eval('#toggle', (el) => el.getAttribute('aria-checked'));
  await popup.click('#toggle');
  const onAfter = await popup.$eval('#toggle', (el) => el.getAttribute('aria-checked'));
  check('Popup renders off state after Esc', offBefore === 'false', `before=${offBefore}`);
  check('Popup toggles inspector on', onAfter === 'true', `after=${onAfter}`);

  await popup.click('[data-format="tailwind"]');
  const tailwindDesc = await popup.$eval('#formatDesc', (el) => el.textContent.trim());
  await popup.click('[data-format="css"]');
  await sleep(200);
  check('Popup explains the selected format', /utility classes/i.test(tailwindDesc), tailwindDesc);

  sw = await getWorker();
  const stored = await sw.evaluate(() => chrome.storage.local.get(['typensEnabled', 'typensFormat']));
  check(
    'Popup writes enable + format to storage',
    stored.typensEnabled === true && stored.typensFormat === 'css',
    JSON.stringify(stored),
  );

  await browser.close();
  server.close();

  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  if (failed.length) {
    console.log('Failed: ' + failed.map((f) => f.name).join(', '));
    process.exitCode = 1;
  }
}

run().catch((err) => {
  console.error('\nE2E ERROR:', err.message);
  process.exitCode = 1;
});
