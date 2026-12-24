import { test, expect } from 'playwright/test';
import { assertClean, openFile } from './helpers.js';

// Software rendering slows with the size of the picture, and nothing here needs a large one.
test.use({ viewport: { width: 640, height: 360 } });

test('the floor is the office, and Dot has something to say about it', async ({ page }) => {
  const diag = await openFile(page, { map: 'office' });
  await page.evaluate(() => {
    // Beside Dot, as src/world/office.js draws it.
    window.__game.act('testPlaceHero', { x: 9.5, z: 3.5, facing: 0 });
  });
  const speech = page.locator('#speech');
  await expect(speech).toContainText('talk');
  await page.keyboard.press('e');
  await expect(speech).toContainText('Dot from Onboarding');
  await expect(speech).toContainText('look surprised');
  assertClean(diag);
});

test('the monsters of a room are drawn once its door is open', async ({ page }) => {
  const diag = await openFile(page, { map: 'office' });
  const roomId = 1;
  await page.evaluate((id) => {
    const { act, telemetry } = window.__game;
    const { interactables, world } = telemetry();
    const door = interactables.doors.find((each) => each.roomId === id);
    const room = world.dungeon.rooms[id];
    const inward = door.orientation === 'vertical'
      ? { x: Math.sign(room.cx - door.x), z: 0 } : { x: 0, z: Math.sign(room.cz - door.z) };
    act('testPlaceHero', { x: door.x - inward.x * 0.8, z: door.z - inward.z * 0.8, facing: Math.atan2(inward.x, inward.z) });
  }, roomId);
  await page.waitForTimeout(200);
  const drawn = () => page.evaluate(() => window.__game.telemetry().world.drawnEnemies);
  expect(await drawn()).toBe(0);
  await page.keyboard.press('e');
  await expect.poll(drawn).toBe(3);
  assertClean(diag);
});
