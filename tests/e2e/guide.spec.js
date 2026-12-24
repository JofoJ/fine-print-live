import { expect, test } from 'playwright/test';
import { assertClean, openFile } from './helpers.js';

test.use({ viewport: { width: 800, height: 450 } });

const guide = (page) => page.evaluate(() => window.__game.telemetry().guide);
const act = (page, name, args = {}) => page.evaluate(([n, a]) => window.__game.act(n, a), [name, args]);
async function open(page) {
  const problems = await openFile(page, { query: '?seed=guide', map: '1' });
  await expect(page.locator('#guide .objective')).toHaveText('Clear a room. Any door will do');
  return problems;
}

test('M makes the map large and small, Esc only shuts it, and a walk does not draw it again', async ({ page }) => {
  const problems = await open(page);
  const { draws } = await guide(page);
  await act(page, 'testPlaceHero', { x: 6, z: 5 });
  await act(page, 'advance', { seconds: 1 });
  expect((await guide(page)).draws).toBe(draws);
  await page.keyboard.press('KeyM');
  await expect(page.locator('#guide')).toHaveClass(/large/);
  await page.keyboard.press('Escape');
  await expect(page.locator('#guide')).not.toHaveClass(/large/);
  expect(await page.evaluate(() => window.__game.telemetry().ui.paused)).toBe(false);
  assertClean(problems);
});

test('a click makes the map large, and is no attack', async ({ page }) => {
  const problems = await open(page);
  const { x, y, width, height } = await page.locator('#guide .map').boundingBox();
  await page.mouse.click(x + width / 2, y + height / 2);
  await expect(page.locator('#guide')).toHaveClass(/large/);
  await act(page, 'advance', { seconds: 0.1 });
  expect(await page.evaluate(() => window.__game.telemetry().movement.attack)).toBeNull();
  assertClean(problems);
});

test('in a fight, a click where the map is goes to the floor under it', async ({ page }) => {
  const problems = await open(page);
  await act(page, 'testPlaceHero', { x: 23, z: 6 });
  await act(page, 'advance', { seconds: 0.5 });
  await expect(page.locator('#guide')).toHaveClass(/fight/);
  const under = await page.evaluate(() => {
    const { x, y, width, height } = document.querySelector('#guide .map').getBoundingClientRect();
    return document.elementFromPoint(x + width / 2, y + height / 2).closest('#guide') === null;
  });
  expect(under).toBe(true);
  assertClean(problems);
});

test('it points the way after 20 seconds with nothing done, until something is', async ({ page }) => {
  const problems = await open(page);
  expect((await guide(page)).pointing).toBe(false);
  await act(page, 'advance', { seconds: 21 });
  await expect.poll(() => guide(page)).toMatchObject({ pointing: true });
  await act(page, 'testSetGold', { gold: 5 });
  await expect.poll(() => guide(page)).toMatchObject({ pointing: false });
  assertClean(problems);
});
