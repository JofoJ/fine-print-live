import { test, expect } from 'playwright/test';
import { assertClean, captureScreenshot, openFile, openTestRoom } from './helpers.js';

test.describe('doors, chests, stairs, and shrine interactions', () => {
  test('wooden doors open on proximity and stop blocking', async ({ page }) => {
    test.setTimeout(60_000);
    const diag = await openFile(page, { query: '?seed=interact-test' });
    await page.waitForTimeout(500);
    await page.evaluate(() => window.__game.act('testClearEnemies'));

    const result = await page.evaluate(() => {
      const game = window.__game;
      const dungeon = game.telemetry().world.dungeon;
      const door = game.telemetry().interactables.doors.find((candidate) => !candidate.locked);
      const corridor = dungeon.corridors.find((candidate) => candidate.id === door.corridorId);
      const cx = corridor.x + corridor.width / 2;
      const cz = corridor.z + corridor.depth / 2;
      const dx = cx - door.x;
      const dz = cz - door.z;
      const length = Math.hypot(dx, dz);
      const point = { x: door.x + (dx / length) * 1.2, z: door.z + (dz / length) * 1.2 };
      const before = game.telemetry().interactables;
      game.act('testPlaceHero', { x: point.x, z: point.z, facing: 0 });
      game.act('advance', { seconds: 0.08 });
      const opening = game.telemetry().interactables;
      game.act('advance', { seconds: 0.5 });
      const opened = game.telemetry().interactables;
      return { doorId: door.id, before, opening, opened };
    });

    const beforeDoor = result.before.doors.find((door) => door.id === result.doorId);
    const openingDoor = result.opening.doors.find((door) => door.id === result.doorId);
    const openedDoor = result.opened.doors.find((door) => door.id === result.doorId);

    expect(beforeDoor.state).toBe('closed');
    expect(beforeDoor.blocking).toBe(true);
    expect(openingDoor.state).toBe('opening');
    expect(openingDoor.blocking).toBe(false);
    expect(openedDoor.state).toBe('open');
    expect(openedDoor.openProgress).toBe(1);
    expect(result.opened.eventCounts.doorOpened).toBeGreaterThanOrEqual(1);

    await captureScreenshot(page, 'interactables-doors.png');
    assertClean(diag);
  });

  test('the locked stair door blocks without a key and unlocks with one', async ({ page }) => {
    test.setTimeout(60_000);
    const diag = await openFile(page, { query: '?seed=interact-test' });
    await page.waitForTimeout(500);
    await page.evaluate(() => window.__game.act('testClearEnemies'));

    const result = await page.evaluate(() => {
      const game = window.__game;
      const dungeon = game.telemetry().world.dungeon;
      const door = game.telemetry().interactables.doors.find((candidate) => candidate.locked);
      const corridor = dungeon.corridors.find((candidate) => candidate.id === door.corridorId);
      const cx = corridor.x + corridor.width / 2;
      const cz = corridor.z + corridor.depth / 2;
      let dx = door.x - cx;
      let dz = door.z - cz;
      const length = Math.hypot(dx, dz);
      dx /= length;
      dz /= length;

      game.act('testPlaceHero', { x: cx, z: cz, facing: 0 });
      game.act('move', { x: dx, z: dz });
      game.act('advance', { seconds: 1.5 });
      const blocked = {
        hero: game.state().hero,
        door: game.telemetry().interactables.doors.find((candidate) => candidate.id === door.id),
        events: game.telemetry().interactables.eventCounts,
        hasKey: game.state().hasKey,
      };

      game.act('testGiveKey', { hasKey: true });
      game.act('advance', { seconds: 0.9 });
      const unlocked = {
        hero: game.state().hero,
        door: game.telemetry().interactables.doors.find((candidate) => candidate.id === door.id),
        events: game.telemetry().interactables.eventCounts,
        hasKey: game.state().hasKey,
      };
      game.act('releaseMove');
      return { door, dir: { x: dx, z: dz }, blocked, unlocked };
    });

    const { door, dir } = result;
    // Without the key the hero stops on the corridor side of the door.
    const beforeAlong = (result.blocked.hero.x - door.x) * dir.x + (result.blocked.hero.z - door.z) * dir.z;
    expect(result.blocked.door.state).toBe('locked');
    expect(result.blocked.door.blocking).toBe(true);
    expect(beforeAlong).toBeLessThan(-0.4);
    expect(beforeAlong).toBeGreaterThan(-0.7);
    expect(result.blocked.hasKey).toBe(false);
    expect(result.blocked.events.doorLocked).toBeGreaterThanOrEqual(1);
    expect(result.blocked.events.doorUnlocked).toBeUndefined();

    // With the key the door unlocks, opens, and the hero walks through.
    const afterAlong = (result.unlocked.hero.x - door.x) * dir.x + (result.unlocked.hero.z - door.z) * dir.z;
    expect(result.unlocked.door.locked).toBe(false);
    expect(['opening', 'open']).toContain(result.unlocked.door.state);
    expect(result.unlocked.door.blocking).toBe(false);
    expect(result.unlocked.events.doorUnlocked).toBe(1);
    expect(afterAlong).toBeGreaterThan(0.3);

    await captureScreenshot(page, 'interactables-locked-door.png');
    assertClean(diag);
  });

  test('chests block until interacted with, open once, and animate open', async ({ page }) => {
    test.setTimeout(60_000);
    const diag = await openFile(page, { query: '?seed=interact-test' });
    await page.waitForTimeout(500);
    await page.evaluate(() => window.__game.act('testClearEnemies'));

    const result = await page.evaluate(() => {
      const game = window.__game;
      const dungeon = game.telemetry().world.dungeon;
      const chest = game.telemetry().interactables.chests[0];
      const room = dungeon.rooms.find((candidate) => candidate.id === chest.roomId);
      let dx = room.cx - chest.x;
      let dz = room.cz - chest.z;
      const length = Math.hypot(dx, dz);
      dx /= length;
      dz /= length;
      const start = { x: chest.x + dx * 1.6, z: chest.z + dz * 1.6 };

      game.act('testPlaceHero', { x: start.x, z: start.z, facing: 0 });
      game.act('move', { x: -dx, z: -dz });
      game.act('advance', { seconds: 0.7 });
      game.act('releaseMove');
      const blockedHero = game.state().hero;
      const closed = game.telemetry().interactables.chests.find((candidate) => candidate.id === chest.id);

      game.act('interact');
      game.act('advance', { seconds: 0.08 });
      const opening = game.telemetry().interactables;
      game.act('advance', { seconds: 0.5 });
      const opened = game.telemetry().interactables;
      game.act('interact');
      game.act('advance', { seconds: 0.1 });
      const afterSecond = game.telemetry().interactables;

      return { chest, blockedHero, closed, opening, opened, afterSecond };
    });

    const gap = Math.hypot(result.blockedHero.x - result.chest.x, result.blockedHero.z - result.chest.z);
    expect(gap).toBeGreaterThanOrEqual(0.55 + 0.26 - 0.02);
    expect(gap).toBeLessThan(1.05);
    expect(result.closed.state).toBe('closed');
    expect(result.closed.blocking).toBe(true);

    const openingChest = result.opening.chests.find((chest) => chest.id === result.chest.id);
    expect(openingChest.opened).toBe(true);
    expect(openingChest.blocking).toBe(false);
    expect(openingChest.state).toBe('opening');
    expect(result.opening.eventCounts.chestOpened).toBe(1);

    const openedChest = result.opened.chests.find((chest) => chest.id === result.chest.id);
    expect(openedChest.state).toBe('open');
    expect(openedChest.openProgress).toBe(1);
    expect(result.afterSecond.eventCounts.chestOpened).toBe(1);

    await captureScreenshot(page, 'interactables-chest.png');
    assertClean(diag);
  });

  test('stairs and shrine trigger once per entry and the shrine accepts interaction', async ({ page }) => {
    test.setTimeout(60_000);
    const diag = await openFile(page, { query: '?seed=interact-test' });
    await page.waitForTimeout(500);
    await page.evaluate(() => window.__game.act('testClearEnemies'));

    const result = await page.evaluate(() => {
      const game = window.__game;
      const dungeon = game.telemetry().world.dungeon;
      const exitRoom = dungeon.rooms.find((room) => room.role === 'exit');
      const before = game.telemetry().interactables;
      game.act('testPlaceHero', { x: exitRoom.cx, z: exitRoom.cz, facing: 0 });
      game.act('advance', { seconds: 0.05 });
      const atCenter = game.telemetry().interactables;

      const stairs = atCenter.stairs;
      game.act('testPlaceHero', { x: stairs.x + 0.25, z: stairs.z, facing: 0 });
      game.act('advance', { seconds: 0.05 });
      const onStairs = game.telemetry().interactables;
      game.act('testPlaceHero', { x: exitRoom.cx, z: exitRoom.cz, facing: 0 });
      game.act('advance', { seconds: 0.05 });
      game.act('testPlaceHero', { x: stairs.x - 0.25, z: stairs.z, facing: 0 });
      game.act('advance', { seconds: 0.05 });
      const onStairsAgain = game.telemetry().interactables;

      const shrine = atCenter.shrine;
      game.act('testPlaceHero', { x: shrine.x + 0.95, z: shrine.z, facing: 0 });
      game.act('advance', { seconds: 0.05 });
      const atShrine = game.telemetry().interactables;
      game.act('interact');
      game.act('advance', { seconds: 0.05 });
      const shrineUsed = game.telemetry().interactables;
      game.act('interact');
      game.act('advance', { seconds: 0.05 });
      const shrineUsedAgain = game.telemetry().interactables;
      game.act('testPlaceHero', { x: exitRoom.cx, z: exitRoom.cz, facing: 0 });
      game.act('advance', { seconds: 0.05 });
      const after = game.telemetry().interactables;
      return { before, atCenter, onStairs, onStairsAgain, atShrine, shrineUsed, shrineUsedAgain, after };
    });

    expect(result.before.stairs.inside).toBe(false);
    expect(result.before.shrine.inside).toBe(false);
    expect(result.atCenter.stairs.inside).toBe(false);
    expect(result.atCenter.shrine.inside).toBe(false);

    expect(result.onStairs.stairs.inside).toBe(true);
    expect(result.onStairs.stairs.triggeredCount).toBe(1);
    expect(result.onStairs.eventCounts.stairsReached).toBe(1);
    expect(result.onStairsAgain.stairs.inside).toBe(true);
    expect(result.onStairsAgain.stairs.triggeredCount).toBe(2);
    expect(result.onStairsAgain.eventCounts.stairsReached).toBe(2);

    expect(result.atShrine.shrine.inside).toBe(true);
    expect(result.atShrine.eventCounts.shrineReached).toBe(1);
    expect(result.shrineUsed.shrine.interactCount).toBe(1);
    expect(result.shrineUsed.eventCounts.shrineInteract).toBe(1);
    expect(result.shrineUsedAgain.shrine.interactCount).toBe(2);
    expect(result.shrineUsedAgain.eventCounts.shrineInteract).toBe(2);
    expect(result.after.shrine.inside).toBe(false);

    await captureScreenshot(page, 'interactables-exit-room.png');
    assertClean(diag);
  });

  test('the fixture test room has no dungeon interactables', async ({ page }) => {
    const diag = await openTestRoom(page);
    await page.waitForTimeout(250);
    const info = await page.evaluate(() => window.__game.telemetry().interactables);
    expect(info.fixture).toBe(true);
    expect(info.doors).toEqual([]);
    expect(info.chests).toEqual([]);
    expect(info.stairs).toBeNull();
    expect(info.shrine).toBeNull();
    assertClean(diag);
  });
});
