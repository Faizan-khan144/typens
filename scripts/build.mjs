/**
 * TypeLens build — bundles the TypeScript entry points with esbuild and
 * copies the static extension files into dist/.
 *
 *   npm run build       one-shot production-ish build
 *   npm run watch       rebuild on change
 *
 * Why esbuild: MV3 content scripts are classic scripts (no ES module
 * imports), so TypeScript has to be bundled into a single file per entry.
 */
import { build, context } from 'esbuild';
import { cp, mkdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const src = path.join(root, 'src');
const dist = path.join(root, 'dist');
const watch = process.argv.includes('--watch');

const options = {
  entryPoints: [
    path.join(src, 'content.ts'),
    path.join(src, 'background.ts'),
    path.join(src, 'popup/popup.ts'),
  ],
  outbase: src,
  outdir: dist,
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: ['chrome110'],
  sourcemap: true,
  logLevel: 'info',
};

async function copyStatic() {
  await cp(path.join(src, 'manifest.json'), path.join(dist, 'manifest.json'));
  await cp(path.join(src, 'popup/popup.html'), path.join(dist, 'popup/popup.html'));
  await cp(path.join(src, 'popup/popup.css'), path.join(dist, 'popup/popup.css'));

  try {
    await cp(path.join(root, 'icons'), path.join(dist, 'icons'), { recursive: true });
  } catch {
    console.warn('! icons/ missing — skipping (run `npm run icons`)');
  }
}

await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });
await copyStatic();

if (watch) {
  const ctx = await context(options);
  await ctx.watch();
  console.log('\n👀 TypeLens — watching src/ (Ctrl+C to stop)\n');
} else {
  await build(options);
  console.log('\n✓ TypeLens built → dist/  (load this folder in chrome://extensions)\n');
}
