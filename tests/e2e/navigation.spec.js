import { test, expect } from 'playwright/test';
import { assertClean, openTestRoom } from './helpers.js';

test.describe('navigation grid and A*', () => {
  test('builds the walkable grid for the test room and exposes path telemetry', async ({ page }) => {
    const diag = await openTestRoom(page);
    await page.waitForTimeout(250);

    const result = await page.evaluate(() => {
      const game = window.__game;
      const before = game.telemetry().navigation;
      const path = game.act('testFindPath', { from: { x: -5.2, z: -3.5 }, to: { x: 5.2, z: 3.5 } });
      const check = game.act('testCheckPath', { points: path.result.points });
      const after = game.telemetry().navigation;
      return { before, path: path.result, check: check.result, after };
    });

    expect(result.before.cols).toBe(24);
    expect(result.before.rows).toBe(18);
    expect(result.before.cellSize).toBe(0.5);
    expect(result.before.clearance).toBeCloseTo(0.32, 5);
    expect(result.before.blockedCells).toBeGreaterThan(40);
    expect(result.before.walkableCells).toBeGreaterThan(250);
    expect(result.before.walkableCells + result.before.blockedCells).toBe(24 * 18);

    const path = result.path;
    expect(path.reached).toBe(true);
    expect(path.partial).toBe(false);
    expect(path.startAdjusted).toBe(false);
    expect(path.goalAdjusted).toBe(false);
    expect(path.points.length).toBeGreaterThanOrEqual(2);
    expect(path.points.length).toBeLessThan(12);
    expect(path.points[0]).toEqual({ x: -5.2, z: -3.5 });
    expect(path.points[path.points.length - 1]).toEqual({ x: 5.2, z: 3.5 });
    expect(path.length).toBeGreaterThan(Math.hypot(10.4, 7));
    expect(path.length).toBeLessThan(20);
    expect(path.expanded).toBeGreaterThan(10);

    // Every waypoint and every straight segment is collision-free.
    expect(result.check.allFree).toBe(true);
    expect(result.check.allSegments).toBe(true);
    expect(result.check.free.every(Boolean)).toBe(true);

    expect(result.after.lastQuery.reached).toBe(true);
    expect(result.after.lastQuery.points).toBe(path.points.length);
    expect(result.after.lastQuery.length).toBeCloseTo(path.length, 2);

    assertClean(diag);
  });

  test('routes a path around the pillar instead of through it', async ({ page }) => {
    const diag = await openTestRoom(page);
    const result = await page.evaluate(() => {
      const game = window.__game;
      const path = game.act('testFindPath', { from: { x: -5.0, z: -2.5 }, to: { x: -2.5, z: -2.5 } });
      const check = game.act('testCheckPath', { points: path.result.points });
      return { path: path.result, check: check.result };
    });

    expect(result.path.reached).toBe(true);
    expect(result.path.length).toBeGreaterThan(2.5);
    expect(result.path.points.length).toBeGreaterThanOrEqual(3);
    // The pillar at (-3.9, -2.5) forces the path to one side.
    expect(result.path.points.some((point) => Math.abs(point.z + 2.5) > 0.6)).toBe(true);
    expect(result.check.allFree).toBe(true);
    expect(result.check.allSegments).toBe(true);
    const end = result.path.points[result.path.points.length - 1];
    expect(Math.hypot(end.x + 2.5, end.z + 2.5)).toBeLessThan(0.5);
    // No point may sit inside the pillar footprint (plus clearance).
    for (const point of result.path.points) {
      const dx = Math.max(0, Math.abs(point.x + 3.9) - 0.52);
      const dz = Math.max(0, Math.abs(point.z + 2.5) - 0.52);
      expect(Math.hypot(dx, dz)).toBeGreaterThanOrEqual(0.3);
    }

    assertClean(diag);
  });

  test('snaps a blocked start to the nearest walkable cell', async ({ page }) => {
    const diag = await openTestRoom(page);
    const result = await page.evaluate(() => {
      const game = window.__game;
      const path = game.act('testFindPath', { from: { x: -3.9, z: -2.5 }, to: { x: 0, z: 0 } });
      const check = game.act('testCheckPath', { points: path.result.points });
      return { path: path.result, check: check.result };
    });

    expect(result.path.reached).toBe(true);
    expect(result.path.startAdjusted).toBe(true);
    expect(result.path.points[0]).not.toEqual({ x: -3.9, z: -2.5 });
    expect(result.check.allFree).toBe(true);
    expect(result.check.allSegments).toBe(true);
    assertClean(diag);
  });
});
