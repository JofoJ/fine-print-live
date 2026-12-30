// What is laid over the floor keeps clear of itself, with as much of it up at once as there can be.

import { test, expect } from 'playwright/test';
import { assertClean, openFile } from './helpers.js';

const PARTS = ['#guide .map', '#guide .objective', '#clause', '#prompt', '#notices', '#room-card', '#left-of-bar', '#xp', '#sound-hint'];

/** Every pair of the parts on the screen that share any of it, and which parts there are. */
const overlaps = (page) => page.evaluate((parts) => {
  const boxes = parts.flatMap((name) => [...document.querySelectorAll(name)]
    .filter((node) => node.checkVisibility({ visibilityProperty: true }) && node.getBoundingClientRect().height > 0)
    .map((node) => ({ name, ...node.getBoundingClientRect().toJSON() })));
  const pairs = boxes.flatMap((a, i) => boxes.slice(i + 1)
    .filter((b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1)
    .map((b) => `${a.name} and ${b.name}`));
  return { up: boxes.map(({ name }) => name), pairs };
}, PARTS);

for (const [width, height] of [[1280, 720], [1440, 900], [1920, 1080]]) {
  test(`at ${width}x${height} nothing over the floor covers anything else over it`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const diag = await openFile(page, { query: '?seed=rest', map: '2' });
    const inside = await page.evaluate(() => {
      const { act, telemetry, state } = window.__game;
      act('testShow', { sheet: {
        subscribers: 640, gold: 212, parcels: [{ id: 'p1', tier: 'notarized', from: 'grubb' }], parcelsGiven: 1,
        sponsors: [{ id: 'grubb', favor: 2, deliveries: 0 }, { id: 'duchess', favor: 1, deliveries: 0 }],
      } });
      const { interactables, world: { dungeon } } = telemetry();
      const sealed = state().rooms.filter(({ kind }) => kind === 'sealed').map(({ id }) => id);
      const door = interactables.doors.find(({ roomId, locked }) => sealed.includes(roomId) && !locked);
      const room = dungeon.rooms.find(({ id }) => id === door.roomId);
      const way = door.orientation === 'vertical' ? { x: Math.sign(room.cx - door.x), z: 0 } : { x: 0, z: Math.sign(room.cz - door.z) };
      act('testPlaceHero', { x: door.x - way.x * 0.8, z: door.z - way.z * 0.8, facing: Math.atan2(way.x, way.z) });
      return { x: door.x + way.x * 1.8, z: door.z + way.z * 1.8 };
    });
    await page.keyboard.press('KeyE');
    await expect(page.locator('#room-card')).toBeVisible();
    let seen = await overlaps(page);
    expect(seen.pairs).toEqual([]);
    expect(seen.up).toEqual(expect.arrayContaining(['#guide .objective', '#room-card', '#left-of-bar', '#xp']));

    await page.evaluate((spot) => window.__game.act('testPlaceHero', spot), inside);
    await expect(page.locator('#clause')).toBeVisible();
    await expect(page.locator('#guide .map')).toBeVisible();
    seen = await overlaps(page);
    expect(seen.pairs).toEqual([]);
    expect(seen.up).toEqual(expect.arrayContaining(['#guide .map', '#guide .objective', '#clause', '#left-of-bar', '#xp']));
    assertClean(diag);
  });
}
