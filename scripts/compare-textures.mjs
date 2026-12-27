// Whether the textures of this checkout are those of another one, to the last pixel:
//   node scripts/compare-textures.mjs <folder of the other checkout>
// A canvas is drawn by the graphics card, so there is no list of right answers to keep in a
// test: both are drawn in one page of one browser. Here they are asked for last to first, as
// a floor may ask for them in any order.

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright';

const here = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const there = path.resolve(process.argv[2] ?? here);

/** A script that leaves the pixels of every texture of a checkout in `window[name]`. */
async function drawing(checkout, name, { backwards = false } = {}) {
  const { outputFiles } = await build({
    stdin: {
      resolveDir: checkout,
      contents: `import { createTextureLibrary } from './src/render/textures.js';
        const { textures } = createTextureLibrary();
        const names = Object.keys(textures);
        window.${name} = Object.fromEntries((${backwards} ? names.reverse() : names).map((key) => {
          const { image } = textures[key];
          const { width, height } = image;
          const ctx = Object.assign(document.createElement('canvas'), { width, height }).getContext('2d', { willReadFrequently: true });
          ctx.drawImage(image, 0, 0);
          return [key, [width, height, ...ctx.getImageData(0, 0, width, height).data]];
        }));`,
    },
    bundle: true, write: false, format: 'iife',
  });
  return outputFiles[0].text;
}

const args = process.platform === 'darwin' ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] : [];
const browser = await chromium.launch({ args });
try {
  const page = await browser.newPage();
  await page.evaluate(await drawing(there, 'other'));
  await page.evaluate(await drawing(here, 'ours', { backwards: true }));
  const { count, differ } = await page.evaluate(() => {
    const names = [...new Set([...Object.keys(window.other), ...Object.keys(window.ours)])];
    const same = (a, b) => a?.length === b?.length && a.every((value, i) => value === b[i]);
    return { count: names.length, differ: names.filter((key) => !same(window.other[key], window.ours[key])) };
  });
  console.log(`${count - differ.length} of ${count} textures are the same${differ.length ? `. Not: ${differ.join(', ')}` : ''}`);
  process.exitCode = differ.length ? 1 : 0;
} finally {
  await browser.close();
}
