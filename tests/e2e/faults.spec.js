import { expect, test } from 'playwright/test';

import { attachDiagnostics, fileUrl } from './helpers.js';

// A fault in what is drawn must not stop the game: the next frame is asked for at the end of this one.

test('the game goes on when the bars cannot be drawn, says so once, and draws them again when they can', async ({ page }) => {
  const diag = attachDiagnostics(page);
  await page.goto(`${fileUrl()}?guest=1&floor=1&seed=fault`);
  await page.waitForFunction(() => window.__game?.state().tick > 20);
  await page.evaluate(() => {
    const { prototype } = CanvasRenderingContext2D;
    const real = prototype.fillRect;
    window.__mend = () => { prototype.fillRect = real; window.__drawn = 0; prototype.fillRect = function count(...at) { window.__drawn += 1; return real.apply(this, at); }; };
    prototype.fillRect = () => { throw new Error('no paint'); };
  });
  const tick = () => page.evaluate(() => window.__game.state().tick);
  const at = await tick();
  await expect.poll(tick, { timeout: 5000 }).toBeGreaterThan(at + 60);
  const faults = diag.pageErrors.filter((error) => error.includes('no paint'));
  expect(faults.length).toBeGreaterThan(0);
  expect(faults.length).toBeLessThan(6); // once for each view that paints, however many frames went by
  expect(diag.pageErrors).toEqual(faults);
  await page.evaluate(() => window.__mend());
  await expect.poll(() => page.evaluate(() => window.__drawn)).toBeGreaterThan(20);
});
