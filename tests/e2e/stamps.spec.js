// A stamp gives the very pixels its dots would: the same words and icons on two canvases, one of
// which cannot say how it stands and so has every dot drawn on it, as the HUD had before stamps.

import { build } from 'esbuild';
import { expect, test } from 'playwright/test';
import { ROOT } from './helpers.js';

async function drawingScript() {
  const { outputFiles: [file] } = await build({
    stdin: {
      contents: `export { drawPixelText } from './src/render/pixelFont.js';
        export { SKILL_ICONS, drawSkillIcon } from './src/render/skillIcons.js';`,
      resolveDir: ROOT,
    },
    bundle: true, format: 'iife', globalName: 'Drawing', write: false,
  });
  return file.text;
}

test('stamped words and icons are the same pixels as their dots', async ({ page }) => {
  await page.addScriptTag({ content: await drawingScript() });
  const results = await page.evaluate(() => {
    const { SKILL_ICONS, drawPixelText, drawSkillIcon } = window.Drawing;
    const [WIDTH, HEIGHT] = [640, 360];
    const ids = Object.keys(SKILL_ICONS);

    /** The same numbers for both canvases. */
    function numbers(seed) {
      let state = seed;
      return () => {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        return state / 2 ** 32;
      };
    }

    function draw(ratio, stamped) {
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(WIDTH * ratio);
      canvas.height = Math.round(HEIGHT * ratio);
      const ctx = canvas.getContext('2d');
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      if (!stamped) ctx.getTransform = undefined;
      let stamps = 0;
      const drawImage = ctx.drawImage.bind(ctx);
      ctx.drawImage = (...args) => { stamps += 1; drawImage(...args); };
      const next = numbers(7);
      const pick = (list) => list[Math.floor(next() * list.length)];
      // Half of it stands on nothing, as most of the HUD does, and half on every shade of panel.
      for (let i = 0; i < 400; i += 1) {
        ctx.fillStyle = `rgba(${[0, 0, 0].map(() => Math.floor(next() * 256))},${pick([0.4, 0.8, 0.86, 1])})`;
        ctx.fillRect(Math.floor(next() * WIDTH), Math.floor(next() * HEIGHT / 2), 40, 20);
      }
      for (let i = 0; i < 600; i += 1) {
        const [x, y] = [next() * WIDTH, next() * HEIGHT];
        const faded = next() < 0.2 ? next() : 1;
        ctx.globalAlpha = next() < 0.1 ? 0.7 : 1;
        drawPixelText(ctx, pick(['12!', '-7', 'Refund · 3', 'Depth 1/3', 'KEY FOUND', "Clause's 100%"]), x, y, {
          scale: pick([1, 2, 3, 4, 5]),
          color: pick(['#ffe0a8', '#f4eee0', '#b83a2c', '#5c8a3a']),
          shadow: pick(['rgba(0,0,0,0.75)', 'rgba(0,0,0,0.9)', null]),
          align: pick(['left', 'center', 'right']),
          alpha: faded,
        });
      }
      for (let i = 0; i < 200; i += 1) {
        const whole = next() < 0.8;
        ctx.globalAlpha = next() < 0.1 ? 0.7 : 1;
        drawSkillIcon(ctx, pick(ids), whole ? Math.floor(next() * WIDTH) : next() * WIDTH, Math.floor(next() * HEIGHT), pick([1, 1.5, 2, 3, 4]), {
          grey: next() < 0.4, cooling: next() < 0.5 ? next() : 0,
        });
      }
      return { stamps, pixels: ctx.getImageData(0, 0, canvas.width, canvas.height).data };
    }

    return [1, 1.25, 1.5, 2, 3].map((ratio) => {
      const today = draw(ratio, false);
      const now = draw(ratio, true);
      let different = 0;
      let most = 0;
      for (let i = 0; i < today.pixels.length; i += 1) {
        const by = Math.abs(today.pixels[i] - now.pixels[i]);
        if (by) different += 1;
        most = Math.max(most, by);
      }
      return { ratio, dotted: today.stamps, stamped: now.stamps > 0, different, most };
    });
  });
  expect(results).toEqual([1, 1.25, 1.5, 2, 3].map((ratio) => ({ ratio, dotted: 0, stamped: true, different: 0, most: 0 })));
});
