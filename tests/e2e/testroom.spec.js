import { test, expect } from 'playwright/test';
import { assertClean, openTestRoom, saveScreenshot } from './helpers.js';

test.describe('static test room and prop kit', () => {
  test('merges the full prop kit into a small number of static meshes', async ({ page }) => {
    const diag = await openTestRoom(page);
    await page.waitForTimeout(350);

    const telemetry = await page.evaluate(() => window.__game.telemetry());
    expect(telemetry.room.propCount).toBeGreaterThan(80);
    expect(telemetry.room.colliders).toBeGreaterThanOrEqual(9);
    // Geometry is bucketed by material/flag, not one draw call per prop.
    expect(telemetry.room.staticMeshes).toBeGreaterThanOrEqual(8);
    expect(telemetry.room.staticMeshes).toBeLessThanOrEqual(14);
    expect(telemetry.room.staticTriangles).toBeGreaterThan(1500);
    // Static props are merged; total frame calls also include six shadow faces,
    // the animated hero, flame sprites, particles, and post. T40 trims this
    // further; the intermediate ceiling catches accidental per-prop meshes.
    expect(telemetry.render.stats.drawCalls).toBeGreaterThanOrEqual(telemetry.room.staticMeshes);
    expect(telemetry.render.stats.drawCalls).toBeLessThanOrEqual(240);

    await saveScreenshot(page, 'test-room-1280x720.png');
    assertClean(diag);
  });

  test('frames the room close at 1920x1080', async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 1080 });
    const diag = await openTestRoom(page);
    await page.waitForTimeout(350);

    const telemetry = await page.evaluate(() => window.__game.telemetry());
    expect(telemetry.render.targetWidth).toBe(960);
    expect(telemetry.render.targetHeight).toBe(540);
    await saveScreenshot(page, 'test-room-1920x1080.png');
    assertClean(diag);
  });
});
