import { test, expect } from 'playwright/test';
import { assertClean, openFile, saveScreenshot } from './helpers.js';

const renderInfo = (page) => page.evaluate(() => window.__game.telemetry().render);

test.describe('render pipeline foundation', () => {
  test('renders the scene at half resolution through an orthographic isometric camera', async ({ page }) => {
    const diag = await openFile(page);
    await page.waitForTimeout(250);
    const info = await renderInfo(page);

    expect(info.renderer).toBe('webgl2');
    expect(info.cssWidth).toBe(1280);
    expect(info.cssHeight).toBe(720);
    expect(info.targetWidth).toBe(640);
    expect(info.targetHeight).toBe(360);
    expect(info.targetScale).toBe(0.5);
    expect(info.targetMinFilter).toBe('nearest');
    expect(info.targetMagFilter).toBe('nearest');
    expect(info.hasDepthTexture).toBe(true);
    expect(info.hasPostPass).toBe(true);
    expect(info.canvasWidth).toBe(1280);
    expect(info.canvasHeight).toBe(720);
    expect(info.overlayWidth).toBe(1280);
    expect(info.overlayHeight).toBe(720);

    expect(info.camera.projection).toBe('orthographic');
    expect(info.camera.type).toBe('OrthographicCamera');
    expect(info.camera.viewHeight).toBeCloseTo(10.5, 5);
    expect(info.camera.azimuthDeg).toBeCloseTo(45, 3);
    expect(info.camera.elevationDeg).toBeGreaterThan(35);
    expect(info.camera.elevationDeg).toBeLessThan(50);

    // At least the scene pass and the post pass were drawn.
    expect(info.stats.drawCalls).toBeGreaterThanOrEqual(2);
    expect(info.stats.triangles).toBeGreaterThan(0);

    await saveScreenshot(page, 'render-reference-1280x720.png');
    assertClean(diag);
  });

  test('resizes the render target, canvas, camera, and overlay cleanly', async ({ page }) => {
    const diag = await openFile(page);
    await page.setViewportSize({ width: 900, height: 600 });
    await page.waitForTimeout(250);

    const info = await renderInfo(page);
    expect(info.cssWidth).toBe(900);
    expect(info.cssHeight).toBe(600);
    expect(info.targetWidth).toBe(450);
    expect(info.targetHeight).toBe(300);
    expect(info.canvasWidth).toBe(900);
    expect(info.canvasHeight).toBe(600);
    expect(info.overlayWidth).toBe(900);
    expect(info.overlayHeight).toBe(600);
    expect(info.camera.aspect).toBeCloseTo(1.5, 5);

    const rects = await page.evaluate(() => {
      const read = (id) => {
        const rect = document.getElementById(id).getBoundingClientRect();
        return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
      };
      return { game: read('game'), hud: read('hud') };
    });
    expect(rects.game).toEqual({ x: 0, y: 0, width: 900, height: 600 });
    expect(rects.hud).toEqual({ x: 0, y: 0, width: 900, height: 600 });

    await saveScreenshot(page, 'render-reference-900x600.png');
    assertClean(diag);
  });

  test('keeps the half-CSS-resolution target at DPR 2 while the overlay stays native', async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      deviceScaleFactor: 2,
    });
    const page = await context.newPage();
    try {
      const diag = await openFile(page);
      await page.waitForTimeout(250);
      const info = await renderInfo(page);

      expect(info.dpr).toBe(2);
      expect(info.cssWidth).toBe(1280);
      expect(info.cssHeight).toBe(720);
      expect(info.targetWidth).toBe(640);
      expect(info.targetHeight).toBe(360);
      expect(info.canvasWidth).toBe(2560);
      expect(info.canvasHeight).toBe(1440);
      expect(info.overlayWidth).toBe(2560);
      expect(info.overlayHeight).toBe(1440);
      assertClean(diag);
    } finally {
      await context.close();
    }
  });
});
