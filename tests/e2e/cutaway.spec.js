import { test, expect } from 'playwright/test';
import { assertClean, captureScreenshot, openFile, openTestRoom } from './helpers.js';

test.describe('dynamic wall cut-away', () => {
  test('tall walls lower in front of the hero and rise again behind them', async ({ page }) => {
    test.setTimeout(60_000);
    const diag = await openFile(page, { query: '?seed=cutaway-test' });
    await page.waitForTimeout(600);

    const initial = await page.evaluate(() => window.__game.telemetry().world.cutaway);
    expect(initial.mode).toBe('instanced');
    expect(initial.tallWalls).toBeGreaterThan(20);
    expect(initial.loweredWalls + initial.raisedWalls + initial.transitioning).toBe(initial.tallWalls);
    expect(initial.cutWalls).toBe(initial.cutWallIndices.length);
    await captureScreenshot(page, 'cutaway-start-1280x720.png');

    const result = await page.evaluate(() => {
      const game = window.__game;
      const walls = game.act('testTallWalls').result;
      let scenario = null;
      for (const wall of walls) {
        const candidate = { x: wall.x - 2.0, z: wall.z - 2.0 };
        const at = game.act('testWorldAt', candidate).result;
        if (at.floor) {
          scenario = { wall, candidate, at };
          break;
        }
      }
      if (!scenario) return { scenario: null };

      // Snap off: targets change immediately, heights animate over the next frames.
      game.act('testPlaceHero', { ...scenario.candidate, facing: 0, snapCutaway: false });
      const immediate = game.telemetry().world.cutaway;
      return { scenario, immediate };
    });

    expect(result.scenario).not.toBeNull();
    const immediate = result.immediate;
    expect(immediate.cutWalls).toBeGreaterThan(0);
    expect(immediate.loweredWalls).toBeLessThan(immediate.cutWalls + immediate.loweredWalls);
    expect(immediate.raisedWalls + immediate.loweredWalls + immediate.transitioning).toBe(immediate.tallWalls);

    await page.waitForTimeout(450);
    const settled = await page.evaluate(() => window.__game.telemetry().world.cutaway);
    expect(settled.loweredWalls).toBe(settled.cutWalls);
    expect(settled.transitioning).toBe(0);
    expect(settled.raisedWalls).toBe(settled.tallWalls - settled.cutWalls);
    expect(settled.cutWalls).toBeGreaterThan(0);
    await captureScreenshot(page, 'cutaway-cut-1280x720.png');

    // Moving back snaps the walls back up and keeps the invariant.
    await page.evaluate(() => {
      const game = window.__game;
      const start = game.telemetry().world.dungeon.rooms.find((room) => room.role === 'start');
      game.act('testPlaceHero', { x: start.cx, z: start.cz, facing: 0 });
    });
    const restored = await page.evaluate(() => window.__game.telemetry().world.cutaway);
    expect(restored.transitioning).toBe(0);
    expect(restored.loweredWalls + restored.raisedWalls).toBe(restored.tallWalls);
    expect(restored.raisedWalls).toBeGreaterThan(20);

    assertClean(diag);
  });

  test('lowering walls never removes their collision: the hero still cannot walk through', async ({ page }) => {
    test.setTimeout(60_000);
    const diag = await openFile(page, { query: '?seed=cutaway-test' });
    await page.waitForTimeout(500);

    const result = await page.evaluate(() => {
      const game = window.__game;
      game.act('testClearEnemies');
      const dungeon = game.telemetry().world.dungeon;
      const start = dungeon.rooms.find((room) => room.role === 'start');
      const attempts = [];
      for (const move of [{ x: -1, z: 0 }, { x: 0, z: -1 }, { x: 1, z: 0 }, { x: 0, z: 1 }]) {
        game.act('releaseMove');
        game.act('testPlaceHero', { x: start.cx, z: start.cz, facing: 0 });
        game.act('move', move);
        game.act('advance', { seconds: 2.5 });
        const hero = game.state().hero;
        const at = game.act('testWorldAt', { x: hero.x, z: hero.z }).result;
        const cutaway = game.telemetry().world.cutaway;
        attempts.push({ hero, at, cutaway });
      }
      game.act('releaseMove');
      return attempts;
    });

    for (const attempt of result) {
      expect(attempt.at.floor).not.toBeNull();
      expect(attempt.at.fixture).toBe(false);
      expect(attempt.cutaway.raisedWalls + attempt.cutaway.loweredWalls + attempt.cutaway.transitioning)
        .toBe(attempt.cutaway.tallWalls);
    }

    assertClean(diag);
  });

  test('the fixture test room has no dynamic cut-away layer', async ({ page }) => {
    const diag = await openTestRoom(page);
    await page.waitForTimeout(300);
    const world = await page.evaluate(() => window.__game.telemetry().world);
    expect(world.fixture).toBe(true);
    expect(world.cutaway).toBeNull();
    assertClean(diag);
  });
});
