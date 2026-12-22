import { test, expect } from 'playwright/test';
import { assertClean, openTestRoom, saveScreenshot } from './helpers.js';

test.describe('procedural textures and materials', () => {
  test('builds the full texture library locally and renders the material test room', async ({ page }) => {
    const diag = await openTestRoom(page);
    await page.waitForTimeout(300);

    const telemetry = await page.evaluate(() => window.__game.telemetry());
    expect(telemetry.assets.textures).toBeGreaterThanOrEqual(16);
    expect(telemetry.assets.materials).toBeGreaterThanOrEqual(8);
    expect(telemetry.render.stats.drawCalls).toBeGreaterThanOrEqual(2);
    expect(telemetry.render.stats.triangles).toBeGreaterThan(100);

    // No image, font, or texture requests: every surface is generated in code.
    expect(diag.requests).toEqual([diag.requests[0]]);
    expect(diag.requests[0]).toMatch(/^file:/);

    await saveScreenshot(page, 'textures-reference-1280x720.png');
    assertClean(diag);
  });
});
