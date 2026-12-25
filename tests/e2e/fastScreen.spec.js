// A screen of 120 Hz is imitated: requestAnimationFrame is called on by a timer, with exact times.
import { expect, test } from 'playwright/test';
import { assertClean, openFile } from './helpers.js';

async function openAt(page, hz) {
  await page.addInitScript((rate) => {
    let now = 0;
    let waiting = [];
    window.requestAnimationFrame = (callback) => waiting.push(callback);
    window.__refresh = (times) => { // `times` refreshes of the screen, at once
      for (let i = 0; i < times; i += 1) {
        now += 1000 / rate;
        const due = waiting;
        waiting = [];
        for (const callback of due) callback(now);
      }
    };
    window.setInterval(() => { if (!window.__held) window.__refresh(1); }, 8);
    window.performance.now = () => now;
  }, hz);
  const diag = await openFile(page, { query: '?seed=fast', map: '1' });
  await expect.poll(() => page.evaluate(() => window.__game.telemetry().perf.frames)).toBeGreaterThan(5);
  await page.evaluate(() => { window.__held = true; });
  return diag;
}

/** Pictures and steps in `times` refreshes. */
const over = (page, times) => page.evaluate((count) => {
  const read = () => [window.__game.telemetry().perf.frames, window.__game.state().tick];
  const from = read();
  window.__refresh(count);
  return read().map((value, at) => value - from[at]);
}, times);

test('at 120 Hz there is one picture for each step, and a pause is still drawn', async ({ page }) => {
  const diag = await openAt(page, 120);
  await over(page, 130); // it has seen what screen this is
  const [pictures, steps] = await over(page, 120);
  expect(steps).toBeGreaterThanOrEqual(59);
  expect(steps).toBeLessThanOrEqual(61);
  expect(pictures).toBe(steps);
  await page.keyboard.press('Escape');
  const [still, none] = await over(page, 20);
  expect(none).toBe(0);
  expect(still).toBe(20);
  await page.keyboard.press('Escape');
  expect((await over(page, 120))[1]).toBeGreaterThanOrEqual(59);
  assertClean(diag);
});

test('at 144 Hz every refresh is drawn', async ({ page }) => {
  const diag = await openAt(page, 144);
  await over(page, 130);
  const [pictures, steps] = await over(page, 144);
  expect(pictures).toBe(144);
  expect(steps).toBeGreaterThanOrEqual(59);
  assertClean(diag);
});
