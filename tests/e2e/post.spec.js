import { test, expect } from 'playwright/test';
import { assertClean, captureScreenshot, openTestRoom } from './helpers.js';
import {
  decodePng,
  imageLumaStats,
  meanLumaInRegion,
  sharpnessInBand,
} from './image.js';

const postInfo = (page) => page.evaluate(() => window.__game.telemetry().render.post);

test.describe('post-processing', () => {
  test('uses a subtle 64-level Bayer dither, ACES grade, vignette, grain, and depth-aware tilt-shift', async ({ page }) => {
    const diag = await openTestRoom(page);
    await page.waitForTimeout(700);

    const telemetry = await page.evaluate(() => window.__game.telemetry());
    const post = telemetry.render.post;

    expect(post.tiltShift).toBe(true);
    expect(post.depthAware).toBe(true);
    expect(post.focusY).toBeCloseTo(0.5, 2);
    expect(post.bandHalf).toBeCloseTo(0.36, 5);
    expect(post.feather).toBeCloseTo(0.16, 5);
    expect(post.maxBlur).toBeCloseTo(2.4, 5);
    expect(post.depthThreshold).toBeGreaterThan(0);
    expect(post.blurEnabled).toBe(true);
    expect(post.ditherEnabled).toBe(true);
    expect(post.ditherLevels).toBe(64);
    expect(post.ditherType).toBe('bayer-4x4');
    expect(post.toneMap).toBe('aces-filmic');
    expect(post.exposure).toBeGreaterThan(1);
    expect(post.vignette).toBeGreaterThan(0.2);
    expect(post.grain).toBeGreaterThan(0.01);
    expect(post.fog).toBe(false);
    expect(post.bloom).toBe(false);
    expect(telemetry.render.hasDepthTexture).toBe(true);

    const shot = decodePng((await captureScreenshot(page, 'post-1280x720.png')).buffer);
    const stats = imageLumaStats(shot);
    expect(stats.mean).toBeGreaterThan(22);
    expect(stats.mean).toBeLessThan(95);
    expect(stats.max).toBeGreaterThan(190);
    expect(stats.darkFraction).toBeLessThan(0.6);

    // The lit play area stays bright and contrasty.
    const centerLuma = meanLumaInRegion(shot, { x0: 0.22, y0: 0.22, x1: 0.78, y1: 0.78 });
    expect(centerLuma).toBeGreaterThan(45);
    assertClean(diag);
  });

  test('tilt-shift softens only the top and bottom bands, leaving the hero band razor sharp', async ({ page }) => {
    const diag = await openTestRoom(page);
    await page.waitForTimeout(700);

    // Isolate the WebGL post-process from the crisp HUD overlay.
    await page.evaluate(() => {
      document.getElementById('hud').style.visibility = 'hidden';
      document.getElementById('sound-hint').style.visibility = 'hidden';
      window.__game.act('testSetPost', { grain: 0 });
    });
    await page.waitForTimeout(150);
    const blurOn = decodePng((await captureScreenshot(page, 'post-blur-on.png')).buffer);

    const toggled = await page.evaluate(() => window.__game.act('testSetPost', { blurEnabled: false }));
    expect(toggled.ok).toBe(true);
    expect(toggled.result.blurEnabled).toBe(false);
    await page.waitForTimeout(150);
    const blurOff = decodePng((await captureScreenshot(page, 'post-blur-off.png')).buffer);

    const topOn = sharpnessInBand(blurOn, 0, 0.16);
    const topOff = sharpnessInBand(blurOff, 0, 0.16);
    const bottomOn = sharpnessInBand(blurOn, 0.84, 1);
    const bottomOff = sharpnessInBand(blurOff, 0.84, 1);
    const centerOn = sharpnessInBand(blurOn, 0.38, 0.62);
    const centerOff = sharpnessInBand(blurOff, 0.38, 0.62);

    expect(topOn).toBeLessThan(topOff * 0.95);
    expect(bottomOn).toBeLessThan(bottomOff * 0.95);
    // The wide hero band is untouched by blur (only tiny flicker noise).
    expect(centerOn).toBeGreaterThan(centerOff * 0.95);
    expect(centerOn).toBeLessThan(centerOff * 1.08);

    const restored = await page.evaluate(() => {
      document.getElementById('hud').style.visibility = '';
      document.getElementById('sound-hint').style.visibility = '';
      return window.__game.act('testSetPost', { blurEnabled: true, grain: 0.022 });
    });
    expect(restored.result.blurEnabled).toBe(true);
    assertClean(diag);
  });

  test('vignette darkens the frame edges without flattening the lit center', async ({ page }) => {
    const diag = await openTestRoom(page);
    await page.waitForTimeout(600);

    await page.evaluate(() => {
      document.getElementById('hud').style.visibility = 'hidden';
      document.getElementById('sound-hint').style.visibility = 'hidden';
      window.__game.act('testSetPost', { grain: 0, blurEnabled: false, vignette: 0 });
    });
    await page.waitForTimeout(150);
    const noVignette = decodePng(await page.screenshot());

    await page.evaluate(() => window.__game.act('testSetPost', { vignette: 0.6 }));
    await page.waitForTimeout(150);
    const withVignette = decodePng((await captureScreenshot(page, 'post-vignette.png')).buffer);

    const corners = [
      { x0: 0, y0: 0, x1: 0.12, y1: 0.12 },
      { x0: 0.88, y0: 0, x1: 1, y1: 0.12 },
      { x0: 0, y0: 0.88, x1: 0.12, y1: 1 },
      { x0: 0.88, y0: 0.88, x1: 1, y1: 1 },
    ];
    const meanCorners = (image) => corners.reduce((sum, region) => sum + meanLumaInRegion(image, region), 0) / corners.length;

    const cornerBefore = meanCorners(noVignette);
    const cornerAfter = meanCorners(withVignette);
    expect(cornerBefore).toBeGreaterThan(0);
    expect(cornerAfter).toBeLessThan(cornerBefore * 0.85);

    const centerBefore = meanLumaInRegion(noVignette, { x0: 0.38, y0: 0.38, x1: 0.62, y1: 0.62 });
    const centerAfter = meanLumaInRegion(withVignette, { x0: 0.38, y0: 0.38, x1: 0.62, y1: 0.62 });
    expect(centerAfter).toBeGreaterThan(centerBefore * 0.9);

    assertClean(diag);
  });
});
