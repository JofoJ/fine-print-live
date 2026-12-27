import { test, expect } from 'playwright/test';
import { SCREENSHOTS, assertClean, openFile } from './helpers.js';

test.use({ viewport: { width: 640, height: 360 } });

test('a sponsor throws something into a fight that is going badly, and it is there to pick up', async ({ page }) => {
  const diag = await openFile(page, { map: 'office' });
  // Just outside the first room's door, then through it.
  await page.evaluate(() => {
    const { act, telemetry } = window.__game;
    const { interactables, world } = telemetry();
    const door = interactables.doors.find((each) => each.roomId === 1);
    const room = world.dungeon.rooms[1];
    const inward = door.orientation === 'vertical'
      ? { x: Math.sign(room.cx - door.x), z: 0 } : { x: 0, z: Math.sign(room.cz - door.z) };
    window.inside = { x: door.x + inward.x * 3, z: door.z + inward.z * 3 };
    act('testPlaceHero', { x: door.x - inward.x * 0.8, z: door.z - inward.z * 0.8, facing: Math.atan2(inward.x, inward.z) });
  });
  await page.keyboard.press('e');
  await expect.poll(() => page.evaluate(() => window.__game.telemetry().world.drawnEnemies)).toBe(3);
  await page.evaluate(() => {
    const { act } = window.__game;
    act('testPlaceHero', window.inside);
    // Grit enough to outlive the wait, however slow the page is.
    act('testShow', { sheet: { stats: { brawn: 5, reflex: 5, grit: 400, smarts: 5, charm: 5 } } });
    act('testShow', { sheet: { sponsors: [{ id: 'grubb', favor: 0, deliveries: 0 }] }, viewers: 9000, health: 0.25 });
  });
  await expect.poll(() => page.evaluate(() => window.__game.act('testShow').result.sheet.items.healing_potion ?? 0), { timeout: 15_000 }).toBe(1);
  assertClean(diag);
});

test('a Full House is seen to fill, by whoever has a perk for one', async ({ page }) => {
  const diag = await openFile(page, { map: 'office' });
  const corner = async (name) => { await page.waitForTimeout(400); await page.screenshot({ path: `${SCREENSHOTS}/${name}.png` }); };
  const house = () => page.evaluate(() => window.__game.state().contestants[0].audience);
  await page.evaluate(() => {
    const { act, telemetry } = window.__game;
    const { interactables, world } = telemetry();
    const door = interactables.doors.find((each) => each.roomId === 1);
    const room = world.dungeon.rooms[1];
    const inward = door.orientation === 'vertical'
      ? { x: Math.sign(room.cx - door.x), z: 0 } : { x: 0, z: Math.sign(room.cz - door.z) };
    window.inside = { x: door.x + inward.x * 3, z: door.z + inward.z * 3 };
    act('testPlaceHero', { x: door.x - inward.x * 0.8, z: door.z - inward.z * 0.8, facing: Math.atan2(inward.x, inward.z) });
  });
  await page.keyboard.press('e');
  await expect.poll(() => page.evaluate(() => window.__game.telemetry().world.drawnEnemies)).toBe(3);
  await page.evaluate(() => {
    window.__game.act('testPlaceHero', window.inside);
    window.__game.act('testShow', { sheet: { stats: { brawn: 5, reflex: 5, grit: 400, smarts: 5, charm: 5 }, subscriberPerks: ['roar_of_the_crowd'] } });
  });
  await corner('house-empty');
  await page.evaluate(() => window.__game.act('testShow', { viewers: 9000 }));
  await expect.poll(async () => (await house()).full).toBe(true);
  await corner('house-full');
  assertClean(diag);
});
