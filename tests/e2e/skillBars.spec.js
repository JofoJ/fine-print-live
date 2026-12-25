// The two skill bars: the second is filled in the Tab panel, and R changes their places.

import { test, expect } from 'playwright/test';
import { assertClean, openTestRoom, saveScreenshot } from './helpers.js';

test.use({ viewport: { width: 1280, height: 720 } });

const bars = (page) => page.evaluate(() => {
  const { bar, loadout, spare } = window.__game.state().contestants[0];
  return { bar, loadout, spare };
});

/** The picture in the first slot of the bar at hand, as the HUD has drawn it. */
const firstIcon = (page) => page.evaluate(() => {
  const canvas = document.querySelector('#hud');
  const [{ x, y, size }] = window.__game.telemetry().hud.skillSlots;
  const by = canvas.width / canvas.clientWidth;
  // Its middle, clear of the key and the price in its corners.
  return [...canvas.getContext('2d').getImageData(...[x + size * 0.35, y + size * 0.35, size * 0.3, size * 0.3].map((each) => Math.round(each * by))).data].join();
});

/** What in the panel is not in its place: a slot's words outside it, or a tag over a skill's name. */
const outOfPlace = (prep) => prep.evaluate((panel) => {
  const box = (node) => node.getBoundingClientRect();
  /** The words themselves, which may be wider than the box that holds them. */
  const words = (node) => {
    const range = document.createRange();
    range.selectNodeContents(node);
    return range.getBoundingClientRect();
  };
  const found = [];
  for (const slot of panel.querySelectorAll('[data-slot]')) {
    const [inner, outer] = [words(slot.querySelector('span:last-child')), box(slot)];
    if (inner.left < outer.left || inner.right > outer.right || inner.top < outer.top || inner.bottom > outer.bottom) found.push(`slot ${slot.dataset.slot}`);
  }
  for (const row of panel.querySelectorAll('[data-skill]')) {
    const tag = row.querySelector('.on-bars');
    if (!tag) { found.push(`${row.dataset.skill} has no tag`); continue; }
    const [a, b] = [box(tag), words(row.querySelector('strong'))];
    if (a.left < b.right && b.left < a.right && a.top < b.bottom - 1 && b.top < a.bottom - 1) found.push(`${row.dataset.skill}'s tag`);
  }
  return found;
});

test('the second bar is filled in the panel, and R changes the places of the two', async ({ page }) => {
  const diag = await openTestRoom(page, { query: '&race=hologram&class=pyromancer&level=23&monsters=0' });
  await page.keyboard.press('Tab');
  const prep = page.locator('[data-panel="prep"]');
  await expect(prep).toBeVisible();
  const known = await prep.locator('[data-skill]').evaluateAll((rows) => rows.map((row) => row.dataset.skill));
  expect(known).toContain('cpr_probably');
  const four = known.slice(0, 4);
  // The other way round on the second bar, so that the two differ.
  for (const [i, id] of [...four, ...four.toReversed()].entries()) {
    await prep.locator(`[data-slot="${i}"]`).click();
    await prep.locator(`[data-skill="${id}"]`).click();
  }
  const first = { bar: 0, loadout: four, spare: four.toReversed() };
  await expect.poll(() => bars(page)).toEqual(first);
  await expect(prep.locator(`[data-skill="${four[0]}"] .on-bars`)).toHaveText('First 1, Second 4');
  expect(await outOfPlace(prep)).toEqual([]);
  await saveScreenshot(page, 'skill-bars.png');
  await page.keyboard.press('Escape');
  await expect(prep).toHaveCount(0);

  await page.waitForTimeout(700); // the flash of a new bar is over
  const drawn = await firstIcon(page);
  await page.keyboard.press('KeyR');
  await expect.poll(() => bars(page)).toEqual({ bar: 1, loadout: first.spare, spare: first.loadout });
  await page.waitForTimeout(700);
  expect(await firstIcon(page)).not.toBe(drawn);
  await page.keyboard.press('KeyR');
  await expect.poll(() => bars(page)).toEqual(first);
  await expect.poll(() => firstIcon(page)).toBe(drawn);
  assertClean(diag);
});
