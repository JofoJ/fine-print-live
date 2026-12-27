import { expect, test } from 'playwright/test';
import { assertClean, openFile } from './helpers.js';

test.use({ viewport: { width: 800, height: 450 } });

const guide = (page) => page.evaluate(() => window.__game.telemetry().guide);
const act = (page, name, args = {}) => page.evaluate(([n, a]) => window.__game.act(n, a), [name, args]);
async function open(page) {
  const problems = await openFile(page, { query: '?seed=guide', map: '1' });
  await expect(page.locator('#guide .objective')).toHaveText('Choose a weapon, or walk on with your fists');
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
  const inside = await page.evaluate(() => {
    const { act: does, telemetry, state } = window.__game;
    const { interactables, world: { dungeon } } = telemetry();
    const sealed = state().rooms.filter(({ kind }) => kind === 'sealed').map(({ id }) => id);
    const door = interactables.doors.find(({ roomId, locked }) => sealed.includes(roomId) && !locked);
    const room = dungeon.rooms.find(({ id }) => id === door.roomId);
    const way = door.orientation === 'vertical' ? { x: Math.sign(room.cx - door.x), z: 0 } : { x: 0, z: Math.sign(room.cz - door.z) };
    does('testPlaceHero', { x: door.x - way.x * 0.8, z: door.z - way.z * 0.8, facing: Math.atan2(way.x, way.z) });
    return { x: door.x + way.x * 1.8, z: door.z + way.z * 1.8 };
  });
  await page.keyboard.press('KeyE');
  await expect(page.locator('#room-card')).toBeVisible();
  await act(page, 'testPlaceHero', inside);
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
