import { test, expect } from 'playwright/test';
import { decodePng, meanLumaInRegion } from './image.js';
import { assertClean, openFile } from './helpers.js';

const view = (page) => page.evaluate(() => {
  const { state, telemetry } = window.__game;
  const { world, renderer, enemies } = telemetry();
  return {
    rooms: state().rooms,
    startRoomId: world.dungeon.startRoomId,
    hiddenRooms: world.hiddenRooms,
    drawnEnemies: world.drawnEnemies,
    geometries: renderer.geometries,
    enemies: enemies.enemies.map(({ roomId, alive }) => ({ roomId, alive })),
  };
});

/** Stand in the corridor, 0.8 m from a door of a sealed room that needs no key. Returns the door and its room. */
const standAtSealedDoor = (page) => page.evaluate(() => {
  const { act, state, telemetry } = window.__game;
  const { world: { dungeon }, interactables } = telemetry();
  const sealed = state().rooms.filter(({ kind }) => kind === 'sealed').map(({ id }) => id);
  const door = interactables.doors.find(({ roomId, locked }) => sealed.includes(roomId) && !locked);
  const room = dungeon.rooms[door.roomId];
  const inward = door.orientation === 'vertical'
    ? { x: Math.sign(room.cx - door.x), z: 0 } : { x: 0, z: Math.sign(room.cz - door.z) };
  act('testPlaceHero', {
    x: door.x - inward.x * 0.8, z: door.z - inward.z * 0.8, facing: Math.atan2(inward.x, inward.z),
  });
  return { roomId: room.id, inside: { x: door.x + inward.x * 1.6, z: door.z + inward.z * 1.6 } };
});

/** How bright the floor is drawn round a point, from 0 to 255. */
async function brightnessAt(page, point) {
  const at = await page.evaluate((spot) => window.__game.act('testProjectPoint', spot).result, point);
  const image = decodePng(await page.screenshot());
  const half = 0.02;
  return meanLumaInRegion(image, {
    x0: at.x - half, x1: at.x + half, y0: 1 - at.y - half, y1: 1 - at.y + half,
  });
}

const restart = (page) => page.evaluate(async () => {
  window.__game.act('testDamageHero', { amount: 9999 });
  window.__game.act('advance', { seconds: 4.5 });
  // Two frames: one draws the new floor, and by the next all of the old one is gone.
  for (let i = 0; i < 2; i += 1) await new Promise(requestAnimationFrame);
});

test('a room is dark until its door opens, shows whole in one frame, and is dark again on a restart', async ({ page }) => {
  const diag = await openFile(page, { query: '?seed=rooms' });
  await page.waitForTimeout(300);
  const start = await view(page);
  const others = start.rooms.map(({ id }) => id).filter((id) => id !== start.startRoomId);
  expect(others).toHaveLength(5);
  expect(start.hiddenRooms).toEqual(others);
  expect(start.drawnEnemies).toBe(0);

  const { roomId, inside } = await standAtSealedDoor(page);
  await page.waitForTimeout(300);
  expect(await brightnessAt(page, inside)).toBeLessThan(16);

  // Watch every frame from the press on.
  await page.evaluate((id) => {
    window.__frames = [];
    const watch = () => {
      const { world } = window.__game.telemetry();
      window.__frames.push([world.hiddenRooms.includes(id), world.drawnEnemies]);
      if (window.__frames.length < 400) requestAnimationFrame(watch);
    };
    requestAnimationFrame(watch);
  }, roomId);
  await page.keyboard.press('KeyE');
  await expect.poll(async () => (await view(page)).hiddenRooms.includes(roomId)).toBe(false);
  await page.waitForTimeout(500);

  const open = await view(page);
  const inRoom = open.enemies.filter((enemy) => enemy.alive && enemy.roomId === roomId).length;
  expect(inRoom).toBeGreaterThan(0);
  expect(open.rooms.find(({ id }) => id === roomId).state).toBe('hold');
  expect(open.hiddenRooms).toEqual(others.filter((id) => id !== roomId));
  expect(open.drawnEnemies).toBe(inRoom);
  const frames = await page.evaluate(() => window.__frames);
  expect([...new Set(frames.map(String))]).toEqual(['true,0', `false,${inRoom}`]);
  expect(await brightnessAt(page, inside)).toBeGreaterThan(40);

  await restart(page);
  const again = await view(page);
  expect(again.hiddenRooms).toEqual(others);
  expect(again.drawnEnemies).toBe(0);
  assertClean(diag);
});

test('a boss shows no health bar while its room is unseen', async ({ page }) => {
  await openFile(page, { query: '?seed=rooms' });
  const bars = await page.evaluate(() => {
    const { act, telemetry } = window.__game;
    const { world: { dungeon } } = telemetry();
    const [start, other] = [dungeon.startRoomId, dungeon.exitRoomId].map((id) => dungeon.rooms[id]);
    return [other, start].map(({ id, cx, cz }) => {
      act('testClearEnemies');
      act('testSpawnEnemy', { kind: 'bone-colossus', x: cx, z: cz, roomId: id });
      return Boolean(telemetry().hud.boss);
    });
  });
  expect(bars).toEqual([false, true]);
});

for (const [name, query] of [['a floor', '?seed=rooms'], ['the practice room', '?fixture=test-room&seed=rooms']]) {
  test(`ten restarts of ${name} leave no geometry behind`, async ({ page }) => {
    const diag = await openFile(page, { query });
    const geometries = () => page.evaluate(() => window.__game.telemetry().renderer.geometries);
    await page.waitForTimeout(300);
    await restart(page);
    const first = await geometries();
    expect(first).toBeGreaterThan(20);
    for (let i = 0; i < 9; i += 1) await restart(page);
    expect(Math.abs(await geometries() - first)).toBeLessThanOrEqual(5);
    assertClean(diag);
  });
}
