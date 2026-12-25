import { expect, test } from 'playwright/test';
import { assertClean, openFile } from './helpers.js';

test.use({ viewport: { width: 1280, height: 720 } });

const offers = (page) => page.evaluate(() => window.__game.telemetry().interactables.offers);
const me = (page) => page.evaluate(() => window.__game.state().contestants[0]);

test('the rack says how each weapon differs from fists, gives one, and is gone', async ({ page }) => {
  const problems = await openFile(page, { query: '?seed=rack', map: '1' });
  const rack = await offers(page);
  expect(rack).toHaveLength(3);
  const speech = page.locator('#speech');
  for (const { x, z } of rack) {
    await page.evaluate((spot) => window.__game.act('testPlaceHero', spot), { x, z });
    await expect(speech).toContainText('Against your fists');
    await expect(speech).toContainText(/\d+% Reach/);
    await expect(speech).toContainText('or walk on: Fisticuffs gets stronger');
    await expect(speech.locator('.swing')).toBeVisible();
  }
  await page.keyboard.press('KeyE');
  await expect.poll(async () => (await me(page)).equipped.weapon).toBe(rack[2].gearId);
  await expect.poll(async () => (await offers(page)).length).toBe(0);
  await expect(page.locator('#guide .objective')).toHaveText('Clear a room. Any door will do');
  assertClean(problems);
});
