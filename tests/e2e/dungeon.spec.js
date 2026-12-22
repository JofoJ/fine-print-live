import { test, expect } from 'playwright/test';
import {
  assertClean,
  attachDiagnostics,
  captureScreenshot,
  fileUrl,
  openFile,
} from './helpers.js';

const worldInfo = (page) => page.evaluate(() => window.__game.telemetry().world);

test.describe('seeded dungeon floor', () => {
  test('same seed repeats the floor; different seeds produce different layouts', async ({ page }) => {
    const diag = attachDiagnostics(page);

    await page.goto(`${fileUrl()}?seed=floor-alpha&ai=0`, { waitUntil: 'load' });
    await page.evaluate(() => window.__game.act('testClearEnemies'));
    await page.waitForTimeout(300);
    const alpha1 = await worldInfo(page);
    const hero1 = await page.evaluate(() => window.__game.state().hero);
    await captureScreenshot(page, 'dungeon-seed-alpha.png');

    await page.goto(`${fileUrl()}?seed=floor-alpha&ai=0`, { waitUntil: 'load' });
    await page.evaluate(() => window.__game.act('testClearEnemies'));
    await page.waitForTimeout(300);
    const alpha2 = await worldInfo(page);

    await page.goto(`${fileUrl()}?seed=floor-beta&ai=0`, { waitUntil: 'load' });
    await page.evaluate(() => window.__game.act('testClearEnemies'));
    await page.waitForTimeout(300);
    const beta = await worldInfo(page);
    await captureScreenshot(page, 'dungeon-seed-beta.png');

    expect(alpha1.fixture).toBe(false);
    expect(alpha1.theme).toBe('oldHalls');
    expect(alpha1.dungeon.validation.ok).toBe(true);
    expect(alpha1.dungeon.validation.connected).toBe(true);
    expect(alpha1.dungeon.rooms.length).toBeGreaterThanOrEqual(5);
    expect(alpha1.dungeon.rooms.length).toBeLessThanOrEqual(6);
    expect(alpha1.dungeon.corridors.length).toBe(alpha1.dungeon.rooms.length - 1);
    expect(alpha1.dungeon.wallCount).toBeGreaterThan(80);
    expect(alpha1.dungeon.floorTiles).toBeGreaterThan(300);
    expect(alpha1.dungeon.startRoomId).toBe(0);
    expect(alpha1.dungeon.keyRoomId).not.toBe(alpha1.dungeon.startRoomId);
    expect(alpha1.dungeon.keyRoomId).not.toBe(alpha1.dungeon.exitRoomId);
    expect(alpha1.dungeon.exitRoomId).not.toBe(alpha1.dungeon.startRoomId);

    // Repeatable for the same seed.
    expect(alpha2.dungeon.rooms).toEqual(alpha1.dungeon.rooms);
    expect(alpha2.dungeon.corridors).toEqual(alpha1.dungeon.corridors);
    expect(alpha2.dungeon.doors).toEqual(alpha1.dungeon.doors);
    expect(alpha2.floorSeed).toBe(alpha1.floorSeed);

    // Different seed gives a different layout.
    expect(beta.dungeon.rooms).not.toEqual(alpha1.dungeon.rooms);
    expect(beta.dungeon.corridors).not.toEqual(alpha1.dungeon.corridors);
    expect(beta.floorSeed).not.toBe(alpha1.floorSeed);

    // Hero starts in the centre of the start room and the current room is lit.
    const start = alpha1.dungeon.rooms[alpha1.dungeon.startRoomId];
    expect(hero1.x).toBeCloseTo(start.cx, 3);
    expect(hero1.z).toBeCloseTo(start.cz, 3);
    expect(alpha1.currentRoom).toBe(alpha1.dungeon.startRoomId);
    expect(alpha1.activeRooms[0]).toBe(alpha1.dungeon.startRoomId);
    expect(alpha1.activeRooms).toEqual(expect.arrayContaining(start.connections));

    assertClean(diag);
  });

  test('renders the generated floor, builds collision/navigation, and connects start, key, and exit', async ({ page }) => {
    const diag = await openFile(page, { query: '?seed=floor-path' });
    await page.waitForTimeout(500);

    const result = await page.evaluate(() => {
      const game = window.__game;
      game.act('testClearEnemies');
      const telemetry = game.telemetry();
      const dungeon = telemetry.world.dungeon;
      const byId = (id) => dungeon.rooms.find((room) => room.id === id);
      const start = byId(dungeon.startRoomId);
      const key = byId(dungeon.keyRoomId);
      const exit = byId(dungeon.exitRoomId);
      // Path audit opens doors first; closed-door blocking is tested separately.
      game.act('testOpenAllDoors');
      const toKey = game.act('testFindPath', { from: { x: start.cx, z: start.cz }, to: { x: key.cx, z: key.cz } });
      const toExit = game.act('testFindPath', { from: { x: start.cx, z: start.cz }, to: { x: exit.cx, z: exit.cz } });
      const keyCheck = game.act('testCheckPath', { points: toKey.result.points });
      const exitCheck = game.act('testCheckPath', { points: toExit.result.points });

      // Try to walk out of the floor in all four directions for 3 seconds each.
      const escapes = [];
      for (const move of [{ x: -1, z: 0 }, { x: 1, z: 0 }, { x: 0, z: -1 }, { x: 0, z: 1 }]) {
        game.act('releaseMove');
        game.act('testPlaceHero', { x: start.cx, z: start.cz, facing: 0 });
        game.act('move', move);
        game.act('advance', { seconds: 3 });
        const hero = game.state().hero;
        escapes.push({ move, hero, at: game.act('testWorldAt', { x: hero.x, z: hero.z }).result });
      }
      game.act('releaseMove');
      return { telemetry, toKey: toKey.result, toExit: toExit.result, keyCheck: keyCheck.result, exitCheck: exitCheck.result, escapes };
    });

    const { telemetry, toKey, toExit } = result;
    expect(telemetry.room.staticMeshes).toBeLessThanOrEqual(16);
    expect(telemetry.room.staticTriangles).toBeGreaterThan(5000);
    expect(telemetry.room.colliders).toBeGreaterThan(100);
    expect(telemetry.lighting.activeRooms[0]).toBe(telemetry.world.currentRoom);
    expect(telemetry.lighting.activePointLights).toBeGreaterThan(1);
    expect(telemetry.navigation.cols).toBeGreaterThan(20);
    expect(telemetry.navigation.rows).toBeGreaterThan(20);
    expect(telemetry.navigation.walkableCells).toBeGreaterThan(300);
    expect(telemetry.navigation.blockedCells).toBeGreaterThan(300);

    expect(toKey.reached).toBe(true);
    expect(toKey.points.length).toBeGreaterThanOrEqual(2);
    expect(result.keyCheck.allFree).toBe(true);
    expect(result.keyCheck.allSegments).toBe(true);

    expect(toExit.reached).toBe(true);
    expect(toExit.points.length).toBeGreaterThanOrEqual(2);
    expect(result.exitCheck.allFree).toBe(true);
    expect(result.exitCheck.allSegments).toBe(true);
    expect(toExit.length).toBeGreaterThan(10);

    // Wall collision keeps the hero on floor tiles in every direction.
    for (const escape of result.escapes) {
      expect(escape.at.floor).not.toBeNull();
      expect(escape.at.fixture).toBe(false);
    }

    await captureScreenshot(page, 'dungeon-generated-1280x720.png');
    assertClean(diag);
  });

  test('every room is reachable through the generated navigation grid across ten seeds', async ({ page }) => {
    test.setTimeout(120_000);
    const diag = attachDiagnostics(page);
    for (let i = 0; i < 10; i += 1) {
      await page.goto(`${fileUrl()}?seed=audit-${i}&ai=0`, { waitUntil: 'load' });
      await page.waitForTimeout(180);
      const audit = await page.evaluate(() => window.__game.act('testAuditFloor').result);
      expect(audit.fixture).toBe(false);
      expect(audit.allReachable, `seed audit-${i}: ${JSON.stringify(audit.rooms)}`).toBe(true);
      expect(audit.rooms.length).toBeGreaterThanOrEqual(5);
      expect(audit.rooms.every((room) => room.role === 'start' || room.length > 0)).toBe(true);
    }
    assertClean(diag);
  });

  test('active-room lighting follows the hero through rooms and corridors', async ({ page }) => {
    const diag = await openFile(page, { query: '?seed=floor-lights' });
    await page.waitForTimeout(400);

    const result = await page.evaluate(() => {
      const game = window.__game;
      game.act('testClearEnemies');
      const dungeon = game.telemetry().world.dungeon;
      const exit = dungeon.rooms.find((room) => room.role === 'exit');
      const corridor = dungeon.corridors[0];
      const corridorPoint = {
        x: corridor.x + corridor.width / 2,
        z: corridor.z + corridor.depth / 2,
      };
      game.act('testPlaceHero', { x: exit.cx, z: exit.cz, facing: 0 });
      const inExit = { world: game.telemetry().world, lighting: game.telemetry().lighting };
      game.act('testPlaceHero', { x: corridorPoint.x, z: corridorPoint.z, facing: 0 });
      const inCorridor = { world: game.telemetry().world, lighting: game.telemetry().lighting };
      return { dungeon, corridor, inExit, inCorridor };
    });

    expect(result.inExit.world.currentRoom).toBe(result.dungeon.exitRoomId);
    expect(result.inExit.world.activeRooms[0]).toBe(result.dungeon.exitRoomId);
    expect(result.inExit.lighting.activeRooms).toEqual(result.inExit.world.activeRooms);
    expect(result.inExit.lighting.activePointLights).toBeGreaterThanOrEqual(3);

    expect(result.inCorridor.world.currentCorridor).toBe(result.corridor.id);
    expect(result.inCorridor.world.currentRoom).toBeNull();
    expect(result.inCorridor.world.activeRooms).toEqual([result.corridor.from, result.corridor.to]);
    expect(result.inCorridor.lighting.activeRooms).toEqual([result.corridor.from, result.corridor.to]);

    assertClean(diag);
  });
});
