import { test, expect } from 'playwright/test';
import {
  assertClean,
  captureScreenshot,
  openFile,
  openTestRoom,
} from './helpers.js';
import {
  decodePng,
  imageLumaStats,
  meanLumaInRegion,
  sharpnessInBand,
} from './image.js';

const ALLOWED_TEXT = [
  /^TORCHLIGHT DEPTHS$/,
  /^GOLD \d+$/,
  /^DEPTH \d+$/,
  /^SLAIN \d+$/,
  /^BONE COLOSSUS$/,
  /^FLOOD WARDEN$/,
  /^FORGE TYRANT$/,
  /^KEY FOUND$/,
  /^DOOR UNLOCKED$/,
  /^UPGRADED: (BLADE|TORCH|VITALITY)$/,
  /^YOU DIED$/,
  /^click for sound$/,
];

test.describe('performance, adaptive fallback, and visual QA', () => {
  test('1080p reference stays within draw-call/triangle budgets and trims lights only when frames are slow', async ({ page }) => {
    test.setTimeout(60_000);
    const diag = await openFile(page, { query: '?seed=perf-test', ai: true });
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.waitForTimeout(600);

    const initial = await page.evaluate(() => {
      const t = window.__game.telemetry();
      return {
        render: t.render,
        room: t.room,
        lighting: t.lighting,
        perf: t.perf,
        hud: t.hud,
      };
    });
    expect(initial.render.camera.projection).toBe('orthographic');
    expect(initial.render.targetWidth).toBe(960);
    expect(initial.render.targetHeight).toBe(540);
    expect(initial.render.targetScale).toBe(0.5);
    expect(initial.render.targetMinFilter).toBe('nearest');
    expect(initial.render.targetMagFilter).toBe('nearest');
    expect(initial.render.hasDepthTexture).toBe(true);
    expect(initial.perf.budget).toEqual({ drawCalls: 240, triangles: 120000 });
    expect(initial.render.stats.drawCalls).toBeLessThanOrEqual(initial.perf.budget.drawCalls);
    expect(initial.render.stats.triangles).toBeLessThanOrEqual(initial.perf.budget.triangles);
    expect(initial.room.staticMeshes).toBeLessThanOrEqual(16);
    expect(initial.room.staticTriangles).toBeLessThanOrEqual(16000);
    expect(initial.lighting.activePointLights).toBeGreaterThanOrEqual(3);
    expect(initial.lighting.shadowCasters).toBe(1);
    expect(initial.perf.frames).toBeGreaterThan(0);
    expect(initial.perf.avgFrameMs).toBeGreaterThan(0);
    expect(initial.perf.fps).toBeGreaterThan(0);
    expect(initial.hud.layout.integerScale).toBe(true);
    for (const text of initial.hud.visibleText) {
      expect(ALLOWED_TEXT.some((pattern) => pattern.test(text)), `unexpected text: ${text}`).toBe(true);
    }

    const shotBefore = decodePng((await captureScreenshot(page, 'perf-1080p-before.png')).buffer);
    const lumaBefore = imageLumaStats(shotBefore);
    expect(lumaBefore.mean).toBeGreaterThan(12);
    expect(lumaBefore.clippedFraction).toBeLessThan(0.08);
    expect(lumaBefore.darkFraction).toBeLessThan(0.7);

    await page.waitForTimeout(4500);
    const after = await page.evaluate(() => {
      const t = window.__game.telemetry();
      return {
        render: t.render,
        lighting: t.lighting,
        perf: t.perf,
        hud: t.hud,
      };
    });
    expect(after.render.targetWidth).toBe(960);
    expect(after.render.targetHeight).toBe(540);
    expect(after.render.post.bandHalf).toBeCloseTo(0.36, 5);
    expect(after.render.post.feather).toBeCloseTo(0.16, 5);
    expect(after.render.post.maxBlur).toBeCloseTo(2.4, 5);
    expect(after.render.post.ditherLevels).toBe(64);
    expect(after.render.post.ditherType).toBe('bayer-4x4');
    expect(after.render.post.blurEnabled).toBe(true);
    expect(after.render.post.ditherEnabled).toBe(true);
    expect(after.render.post.fog).toBe(false);
    expect(after.render.post.bloom).toBe(false);
    expect(after.render.stats.drawCalls).toBeLessThanOrEqual(after.perf.budget.drawCalls);
    expect(after.render.stats.triangles).toBeLessThanOrEqual(after.perf.budget.triangles);
    expect(after.lighting.ambient.intensity).toBeCloseTo(0.95, 2);
    expect(after.lighting.activePointLights).toBeGreaterThanOrEqual(3);

    // On slow/software GPUs the adaptive fallback trims non-primary lights and
    // shadow resolution; on a fast GPU it stays at level 0.
    if (after.perf.avgFrameMs > 22) {
      expect(after.perf.adaptiveLevel).toBeGreaterThanOrEqual(1);
      expect(after.lighting.adaptiveLevel).toBeGreaterThanOrEqual(1);
      expect(after.lighting.activePointLights).toBeLessThan(initial.lighting.activePointLights);
      expect(after.lighting.shadowMapSize).toBeLessThanOrEqual(512);
      if (after.perf.adaptiveLevel >= 2) {
        expect(after.lighting.activePointLights).toBeLessThanOrEqual(4);
      }
    } else {
      expect(after.perf.adaptiveLevel).toBe(0);
      expect(after.lighting.adaptiveLevel).toBe(0);
    }

    const shotAfter = decodePng((await captureScreenshot(page, 'perf-1080p-after.png')).buffer);
    const lumaAfter = imageLumaStats(shotAfter);
    expect(lumaAfter.mean).toBeGreaterThan(12);
    expect(lumaAfter.clippedFraction).toBeLessThan(0.08);
    expect(lumaAfter.darkFraction).toBeLessThan(0.7);
    for (const text of after.hud.visibleText) {
      expect(ALLOWED_TEXT.some((pattern) => pattern.test(text)), `unexpected text: ${text}`).toBe(true);
    }

    assertClean(diag);
  });

  test('1080p hero band stays razor sharp outside the tilt-shift blur with a bright, readable frame', async ({ page }) => {
    test.setTimeout(60_000);
    const diag = await openTestRoom(page, { ai: false });
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.waitForTimeout(500);
    await page.evaluate(() => {
      document.getElementById('hud').style.visibility = 'hidden';
      document.getElementById('sound-hint').style.visibility = 'hidden';
      window.__game.act('testSetPost', { grain: 0 });
    });
    await page.waitForTimeout(180);
    const blurOn = decodePng((await captureScreenshot(page, 'perf-sharp-blur-on-1920x1080.png')).buffer);

    const toggled = await page.evaluate(() => window.__game.act('testSetPost', { blurEnabled: false }));
    expect(toggled.result.blurEnabled).toBe(false);
    await page.waitForTimeout(180);
    const blurOff = decodePng((await captureScreenshot(page, 'perf-sharp-blur-off-1920x1080.png')).buffer);

    const topOn = sharpnessInBand(blurOn, 0, 0.16);
    const topOff = sharpnessInBand(blurOff, 0, 0.16);
    const bottomOn = sharpnessInBand(blurOn, 0.84, 1);
    const bottomOff = sharpnessInBand(blurOff, 0.84, 1);
    const centerOn = sharpnessInBand(blurOn, 0.38, 0.62);
    const centerOff = sharpnessInBand(blurOff, 0.38, 0.62);
    expect(topOn).toBeLessThan(topOff * 0.95);
    expect(bottomOn).toBeLessThan(bottomOff * 0.95);
    expect(centerOn).toBeGreaterThan(centerOff * 0.95);
    expect(centerOn).toBeLessThan(centerOff * 1.08);

    const stats = imageLumaStats(blurOff);
    expect(stats.mean).toBeGreaterThan(22);
    expect(stats.mean).toBeLessThan(95);
    expect(stats.max).toBeGreaterThan(190);
    expect(stats.darkFraction).toBeLessThan(0.6);
    expect(meanLumaInRegion(blurOff, { x0: 0.22, y0: 0.22, x1: 0.78, y1: 0.78 })).toBeGreaterThan(45);

    await page.evaluate(() => {
      document.getElementById('hud').style.visibility = '';
      document.getElementById('sound-hint').style.visibility = '';
      window.__game.act('testSetPost', { blurEnabled: true, grain: 0.022 });
    });
    assertClean(diag);
  });

  test('boss arenas render readable frames with boss bars at 1080p', async ({ page }) => {
    test.setTimeout(60_000);
    const diag = await openTestRoom(page, { ai: false });
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.waitForTimeout(300);

    const expectedNames = {
      'bone-colossus': 'Bone Colossus',
      'flood-warden': 'Flood Warden',
      'forge-tyrant': 'Forge Tyrant',
    };
    for (const [kind, name] of Object.entries(expectedNames)) {
      await page.evaluate(({ kind, name }) => {
        const g = window.__game;
        g.act('testClearEnemies');
        g.act('testPlaceHero', { x: 0, z: 0, facing: 0 });
        g.act('testSpawnEnemy', { kind, x: 2, z: 0, hp: 16, attackCooldown: 99 });
        g.act('advance', { seconds: 0.15 });
        return name;
      }, { kind, name });
      await page.waitForTimeout(280);
      const info = await page.evaluate(() => {
        const t = window.__game.telemetry();
        return { hud: t.hud, lighting: t.lighting };
      });
      expect(info.hud.boss).not.toBeNull();
      expect(info.hud.boss.name).toBe(name);
      expect(info.hud.visibleText).toContain(name.toUpperCase());
      expect(info.lighting.ambient.intensity).toBeGreaterThan(0.5);
      for (const text of info.hud.visibleText) {
        expect(ALLOWED_TEXT.some((pattern) => pattern.test(text)), `unexpected text: ${text}`).toBe(true);
      }
      const shot = decodePng((await captureScreenshot(page, `boss-arena-${kind}-1920x1080.png`)).buffer);
      const luma = imageLumaStats(shot);
      expect(luma.mean).toBeGreaterThan(12);
      expect(luma.clippedFraction).toBeLessThan(0.08);
      expect(luma.darkFraction).toBeLessThan(0.75);
    }

    assertClean(diag);
  });
});
