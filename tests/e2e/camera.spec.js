import { test, expect } from 'playwright/test';
import {
  assertClean,
  attachDiagnostics,
  fixtureUrl,
  openTestRoom,
} from './helpers.js';

const cameraInfo = (page) => page.evaluate(() => window.__game.telemetry().camera);

test.describe('camera follow and framing', () => {
  test('keeps the hero at ~10% height and the room filling most of the frame at every viewport', async ({ page }) => {
    const diag = attachDiagnostics(page);
    const viewports = [
      { width: 1280, height: 720 },
      { width: 1440, height: 900 },
      { width: 1920, height: 1080 },
      { width: 800, height: 1000 },
    ];

    for (const viewport of viewports) {
      await page.setViewportSize(viewport);
      await page.goto(fixtureUrl(), { waitUntil: 'load' });
      await page.waitForTimeout(450);
      const camera = await cameraInfo(page);

      expect(camera.projection).toBe('orthographic');
      expect(camera.viewHeight).toBeCloseTo(11.2, 5);
      expect(camera.heroHeightFraction).toBeGreaterThan(0.095);
      expect(camera.heroHeightFraction).toBeLessThan(0.115);
      expect(camera.heroScreen.x).toBeCloseTo(0.5, 2);
      expect(camera.heroScreen.y).toBeCloseTo(0.5, 2);

      // The room fills most of the frame; in a narrow window it fills the
      // width and is cropped rather than shrinking away.
      expect(camera.roomScreen.width).toBeGreaterThanOrEqual(0.78);
      expect(camera.roomScreen.height).toBeGreaterThanOrEqual(0.9);
      if (viewport.width < viewport.height) {
        expect(camera.roomScreen.width).toBeGreaterThan(1.2);
      }
    }

    assertClean(diag);
  });

  test('follows smoothly with look-ahead, settles without jitter, and keeps the focus band on the hero', async ({ page }) => {
    const diag = await openTestRoom(page);
    await page.waitForTimeout(500);

    const start = await cameraInfo(page);
    expect(start.target[0]).toBeCloseTo(0, 3);
    expect(start.target[2]).toBeCloseTo(0, 3);

    await page.evaluate(() => window.__game.act('testSetHeroAnim', {
      action: 'walk',
      speed: 1,
      x: 2.8,
      z: 1.4,
      moveX: 1,
      moveZ: 0.3,
    }));

    await page.waitForTimeout(70);
    const early = await cameraInfo(page);
    expect(early.target[0]).toBeGreaterThan(0);
    expect(early.target[0]).toBeLessThan(3.4);
    expect(early.follow.distanceToDesired).toBeGreaterThan(0.2);

    await page.waitForTimeout(1050);
    const settled = await cameraInfo(page);
    expect(settled.follow.lookAhead[0]).toBeGreaterThan(0.7);
    expect(settled.follow.lookAhead[0]).toBeLessThanOrEqual(0.851);
    expect(settled.follow.lookAhead[1]).toBeGreaterThan(0.15);
    expect(settled.follow.lookAhead[1]).toBeLessThanOrEqual(0.256);
    expect(settled.follow.desired[0]).toBeCloseTo(3.4, 5);
    expect(settled.follow.desired[2]).toBeCloseTo(1.655, 4);
    expect(settled.follow.distanceToDesired).toBeLessThan(0.03);
    expect(settled.target[0]).toBeLessThanOrEqual(3.4001);
    expect(settled.target[2]).toBeLessThanOrEqual(2.5001);
    expect(settled.heroScreen.x).toBeGreaterThan(0.36);
    expect(settled.heroScreen.x).toBeLessThan(0.64);
    expect(settled.heroScreen.y).toBeGreaterThan(0.42);
    expect(settled.heroScreen.y).toBeLessThan(0.58);

    // The tilt-shift focus band tracks the hero's projected screen position.
    const post = await page.evaluate(() => window.__game.telemetry().render.post);
    expect(Math.abs(post.focusY - settled.heroScreen.y)).toBeLessThan(0.003);

    // Once settled, the camera holds steady (no oscillation or jitter).
    const samples = [];
    for (let i = 0; i < 5; i += 1) {
      await page.waitForTimeout(50);
      samples.push((await cameraInfo(page)).target);
    }
    for (let i = 1; i < samples.length; i += 1) {
      expect(Math.abs(samples[i][0] - samples[i - 1][0])).toBeLessThan(0.006);
      expect(Math.abs(samples[i][2] - samples[i - 1][2])).toBeLessThan(0.006);
    }

    assertClean(diag);
  });

  test('clamps the follow target to the room camera bounds', async ({ page }) => {
    const diag = await openTestRoom(page);
    await page.waitForTimeout(400);

    await page.evaluate(() => window.__game.act('testSetHeroAnim', {
      action: 'walk',
      speed: 1,
      x: 12,
      z: 12,
      moveX: 1,
      moveZ: 1,
    }));
    await page.waitForTimeout(1000);

    const camera = await cameraInfo(page);
    expect(camera.follow.desired[0]).toBeCloseTo(3.4, 5);
    expect(camera.follow.desired[2]).toBeCloseTo(2.5, 5);
    expect(camera.target[0]).toBeLessThanOrEqual(3.4001);
    expect(camera.target[2]).toBeLessThanOrEqual(2.5001);
    expect(camera.follow.distanceToDesired).toBeLessThan(0.03);
    assertClean(diag);
  });
});
