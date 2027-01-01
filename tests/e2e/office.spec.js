import { test, expect } from 'playwright/test';
import { assertClean, openFile } from './helpers.js';

// Software rendering slows with the size of the picture, and nothing here needs a large one.
test.use({ viewport: { width: 640, height: 360 } });

test('the floor is the office, and Dot has something to say about it', async ({ page }) => {
  const diag = await openFile(page, { map: 'office' });
  await page.evaluate(() => {
    // Beside Dot, and out of reach of the rack, as src/world/floors/orientation.js draws them.
    window.__game.act('testPlaceHero', { x: 9.5, z: 6.7, facing: Math.PI });
  });
  const speech = page.locator('#speech');
  await expect(speech).toContainText('talk');
  await page.keyboard.press('e');
  await expect(speech).toContainText('Dot from Onboarding');
  await expect(speech).toContainText('look surprised');
  assertClean(diag);
});

/** Stand just outside the door of a room, facing it. */
const standAtDoor = (page, roomId) => page.evaluate((id) => {
  const { act, telemetry } = window.__game;
  const { interactables, world } = telemetry();
  const door = interactables.doors.find((each) => each.roomId === id);
  const room = world.dungeon.rooms[id];
  const inward = door.orientation === 'vertical'
    ? { x: Math.sign(room.cx - door.x), z: 0 } : { x: 0, z: Math.sign(room.cz - door.z) };
  act('testPlaceHero', { x: door.x - inward.x * 0.8, z: door.z - inward.z * 0.8, facing: Math.atan2(inward.x, inward.z) });
}, roomId);

test('the monsters of a room are drawn once its door is open, or through its glass', async ({ page }) => {
  const diag = await openFile(page, { map: 'office' });
  const drawn = () => page.evaluate(() => window.__game.telemetry().world.drawnEnemies);
  expect(await drawn()).toBe(0);
  await standAtDoor(page, 8); // Records, Sub-Level: the one room before the boss's with no glass.
  await page.waitForTimeout(200);
  const before = await drawn();
  await page.keyboard.press('e');
  await expect.poll(drawn).toBeGreaterThan(before);
  assertClean(diag);

  const other = await openFile(page, { map: 'office' });
  expect(await drawn()).toBe(0);
  await standAtDoor(page, 1); // Cubicle Farm, Row A
  await expect.poll(drawn).toBe(3);
  expect(await page.evaluate(() => window.__game.telemetry().interactables.doors.find(({ roomId }) => roomId === 1).open)).toBeFalsy();
  assertClean(other);
});

test('the crowd grows as a room goes live, and the screen says so', async ({ page }) => {
  const diag = await openFile(page, { map: 'office' });
  const shown = () => page.evaluate(() => window.__game.telemetry().hud.audience);
  expect((await shown()).lines).toEqual(['VIEWERS 200', 'SUBSCRIBERS 0']);
  const counted = (name) => page.locator(`#counters [data-tally="${name}"] b`);
  await expect(counted('viewers')).toHaveText('200');
  await expect(counted('subscribers')).toHaveText('0');
  // Just outside the first room's door, then through it.
  const inward = await page.evaluate(() => {
    const { act, telemetry } = window.__game;
    const { interactables, world } = telemetry();
    const door = interactables.doors.find((each) => each.roomId === 1);
    const room = world.dungeon.rooms[1];
    const way = door.orientation === 'vertical'
      ? { x: Math.sign(room.cx - door.x), z: 0 } : { x: 0, z: Math.sign(room.cz - door.z) };
    act('testPlaceHero', { x: door.x - way.x * 0.8, z: door.z - way.z * 0.8, facing: Math.atan2(way.x, way.z) });
    return { x: door.x + way.x * 2.5, z: door.z + way.z * 2.5 };
  });
  await page.waitForTimeout(200);
  await page.keyboard.press('e');
  await expect.poll(() => page.evaluate(() => window.__game.telemetry().world.drawnEnemies)).toBe(3);
  await page.evaluate((spot) => window.__game.act('testPlaceHero', { ...spot, facing: 0 }), inward);
  const viewers = async () => Number((await shown()).lines[0].replace(/\D/g, ''));
  await expect.poll(viewers).toBeGreaterThan(300);
  assertClean(diag);
});
