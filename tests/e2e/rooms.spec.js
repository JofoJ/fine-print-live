import { test, expect } from 'playwright/test';
import { decodePng, meanLumaInRegion } from './image.js';
import { assertClean, openFile } from './helpers.js';

// Software rendering slows with the size of the picture, and nothing here needs a large one.
test.use({ viewport: { width: 640, height: 360 } });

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

/** Stand in the corridor, 0.8 m from a door of a sealed room: one that needs no key, or the one that does. */
const standAtSealedDoor = (page, { needsKey = false } = {}) => page.evaluate((lockedOne) => {
  const { act, state, telemetry } = window.__game;
  const { world: { dungeon }, interactables } = telemetry();
  const sealed = state().rooms.filter(({ kind }) => kind === 'sealed').map(({ id }) => id);
  const door = interactables.doors.find(({ roomId, locked }) => sealed.includes(roomId) && locked === lockedOne);
  const room = dungeon.rooms[door.roomId];
  const inward = door.orientation === 'vertical'
    ? { x: Math.sign(room.cx - door.x), z: 0 } : { x: 0, z: Math.sign(room.cz - door.z) };
  act('testPlaceHero', {
    x: door.x - inward.x * 0.8, z: door.z - inward.z * 0.8, facing: Math.atan2(inward.x, inward.z),
  });
  return { roomId: room.id, inside: { x: door.x + inward.x * 1.6, z: door.z + inward.z * 1.6 } };
}, needsKey);

/** How bright the floor is drawn round a point, from 0 to 255. */
async function brightnessAt(page, point) {
  const at = await page.evaluate((spot) => window.__game.act('testProjectPoint', spot).result, point);
  const image = decodePng(await page.screenshot());
  const half = 0.02;
  return meanLumaInRegion(image, {
    x0: at.x - half, x1: at.x + half, y0: 1 - at.y - half, y1: 1 - at.y + half,
  });
}

/** The rooms of the floor that is loaded, less the one the contestant starts in. */
const roomsBeyondStart = ({ rooms, startRoomId }) => rooms.map(({ id }) => id).filter((id) => id !== startRoomId);

const restart = (page) => page.evaluate(async () => {
  window.__game.act('testRestartFloor');
  // Two frames: one draws the new floor, and by the next all of the old one is gone.
  for (let i = 0; i < 2; i += 1) await new Promise(requestAnimationFrame);
});

test('a room is dark until its door opens, and shows whole in one frame', async ({ page }) => {
  const diag = await openFile(page, { query: '?seed=rooms' });
  await page.waitForTimeout(300);
  const start = await view(page);
  const others = roomsBeyondStart(start);
  expect(others).toHaveLength(5);
  expect(start.hiddenRooms).toEqual(others);
  expect(start.drawnEnemies).toBe(0);

  const { roomId } = await standAtSealedDoor(page);
  // Watch every frame from the press until ten have shown the room.
  await page.evaluate((id) => {
    window.__frames = [];
    const watch = () => {
      const { world } = window.__game.telemetry();
      window.__frames.push([world.hiddenRooms.includes(id), world.drawnEnemies]);
      if (window.__frames.filter(([hidden]) => !hidden).length < 10) requestAnimationFrame(watch);
      else window.__watched = true;
    };
    requestAnimationFrame(watch);
  }, roomId);
  await page.waitForFunction(() => window.__frames.length > 0); // the dark is seen before the press
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => window.__watched);

  const open = await view(page);
  const inRoom = open.enemies.filter((enemy) => enemy.alive && enemy.roomId === roomId).length;
  expect(inRoom).toBeGreaterThan(0);
  expect(open.rooms.find(({ id }) => id === roomId).state).toBe('hold');
  expect(open.hiddenRooms).toEqual(others.filter((id) => id !== roomId));
  expect(open.drawnEnemies).toBe(inRoom);
  const frames = await page.evaluate(() => window.__frames);
  expect([...new Set(frames.map(String))]).toEqual(['true,0', `false,${inRoom}`]);
  assertClean(diag);
});

test('on the screen, the floor behind a door is black until it opens', async ({ page }) => {
  await openFile(page, { query: '?seed=rooms' });
  const { inside } = await standAtSealedDoor(page);
  await page.waitForTimeout(300);
  expect(await brightnessAt(page, inside)).toBeLessThan(16);
  await page.keyboard.press('KeyE');
  await expect.poll(() => brightnessAt(page, inside)).toBeGreaterThan(40);
});

test('a room that was open is dark again on a restart', async ({ page }) => {
  const diag = await openFile(page, { query: '?seed=rooms' });
  const others = roomsBeyondStart(await view(page));
  const { roomId } = await standAtSealedDoor(page);
  await page.evaluate(async () => {
    window.__game.act('interact');
    window.__game.act('advance', { seconds: 0.1 });
    for (let i = 0; i < 2; i += 1) await new Promise(requestAnimationFrame);
  });
  const open = await view(page);
  expect(open.hiddenRooms).toEqual(others.filter((id) => id !== roomId));
  expect(open.drawnEnemies).toBeGreaterThan(0);

  await restart(page);
  const again = await view(page);
  expect(again.hiddenRooms).toEqual(others);
  expect(again.drawnEnemies).toBe(0);
  assertClean(diag);
});

test('a room its contestants died in is dark again when they wake', async ({ page }) => {
  const diag = await openFile(page, { query: '?seed=rooms' });
  const others = roomsBeyondStart(await view(page));
  const { roomId, inside } = await standAtSealedDoor(page);
  const states = await page.evaluate(async ([id, spot]) => {
    const { act, state } = window.__game;
    act('interact');
    act('advance', { seconds: 0.1 });
    act('testPlaceHero', spot);
    act('advance', { seconds: 0.1 });
    const live = state().rooms.find((room) => room.id === id).state;
    act('testDamageHero', { amount: 9999 });
    act('advance', { seconds: 4.1 });
    for (let i = 0; i < 2; i += 1) await new Promise(requestAnimationFrame);
    return [live, state().rooms.find((room) => room.id === id).state, state().gameState];
  }, [roomId, inside]);
  expect(states).toEqual(['live', 'unseen', 'playing']);
  const woken = await view(page);
  expect(woken.hiddenRooms).toEqual(others);
  expect(woken.drawnEnemies).toBe(0);
  assertClean(diag);
});

test('a shut door says that E opens it, and a locked or a barred one says why it will not', async ({ page }) => {
  await openFile(page, { query: '?seed=rooms' });
  /** What the HUD says, after pressing Interact this many times, a step apart. */
  const hud = ({ presses = 0 } = {}) => page.evaluate((times) => {
    for (let i = 0; i < times; i += 1) {
      window.__game.act('interact');
      window.__game.act('advance', { seconds: 1 / 60 });
    }
    const { doorHint, toast, toastQueue, visibleText } = window.__game.telemetry().hud;
    return { hint: doorHint?.text ?? null, toast: toast?.text ?? null, queued: toastQueue.length, visibleText };
  }, presses);
  expect((await hud()).hint).not.toBe('E  OPEN'); // There is no door at hand yet, only the cot everyone starts beside.

  await standAtSealedDoor(page, { needsKey: true });
  const locked = 'LOCKED. SOMEONE HERE HAS THE KEY.';
  const atLocked = await hud();
  expect([atLocked.hint, atLocked.toast]).toEqual(['E  OPEN', null]);
  expect(atLocked.visibleText).toContain('E  OPEN');
  const refused = await hud({ presses: 3 });
  expect(refused).toMatchObject({ toast: locked, queued: 0 });
  expect(refused.visibleText).toContain(locked);

  const { inside } = await standAtSealedDoor(page);
  await page.evaluate(() => window.__game.act('advance', { seconds: 3 }));
  expect(await hud()).toMatchObject({ hint: 'E  OPEN', toast: null });
  await page.evaluate((point) => {
    const { act } = window.__game;
    act('interact');
    act('advance', { seconds: 0.5 });
    act('testPlaceHero', point);
    act('advance', { seconds: 0.1 });
  }, inside);
  const [live] = (await view(page)).rooms.filter(({ state }) => state === 'live');
  expect(live).toBeDefined();
  expect((await hud()).hint).toBe(null);
  expect(await hud({ presses: 3 })).toMatchObject({ hint: null, toast: 'BARRED UNTIL THIS ROOM IS CLEAR.', queued: 0 });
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
