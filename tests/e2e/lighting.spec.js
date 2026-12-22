import { test, expect } from 'playwright/test';
import { assertClean, captureScreenshot, openTestRoom } from './helpers.js';
import { decodePng, meanAbsDiff } from './image.js';

const lightingInfo = (page) => page.evaluate(() => window.__game.telemetry().lighting);

test.describe('lighting rig', () => {
  test('has one shadowed hero torch, four lit room flames, a cold accent, and no fog or bloom', async ({ page }) => {
    const diag = await openTestRoom(page);
    await page.waitForTimeout(500);

    const info = await lightingInfo(page);
    const telemetry = await page.evaluate(() => window.__game.telemetry());

    expect(info.activeRoom).toBe('test-room');
    expect(info.activePointLights).toBe(6);
    expect(info.flameLights).toBe(4);
    expect(info.activeFlames).toBe(4);
    expect(info.coldLights).toBe(1);
    expect(info.shadowCasters).toBe(1);
    expect(info.shadowMapSize).toBe(512);
    expect(info.embers).toBe(48);
    expect(info.dust).toBe(64);
    expect(info.ambient.type).toBe('HemisphereLight');
    expect(info.ambient.intensity).toBeGreaterThan(0.5);
    expect(info.torch.castsShadow).toBe(true);
    expect(info.torch.baseIntensity).toBeGreaterThan(20);
    expect(info.torch.distance).toBeGreaterThan(10);
    expect(info.torch.decay).toBe(2);
    expect(info.fog).toBe(false);
    expect(info.bloom).toBe(false);
    expect(telemetry.render.shadowMapEnabled).toBe(true);
    expect(telemetry.render.stats.points).toBeGreaterThanOrEqual(48 + 64);

    await captureScreenshot(page, 'lighting-room-1280x720.png');
    assertClean(diag);
  });

  test('moving the torch moves light and shadows across the room', async ({ page }) => {
    const diag = await openTestRoom(page);
    await page.waitForTimeout(600);

    const stillA = decodePng((await captureScreenshot(page, 'lighting-torch-left-a.png')).buffer);
    await page.waitForTimeout(180);
    const stillB = decodePng((await captureScreenshot(page, 'lighting-torch-left-b.png')).buffer);
    const flickerOnlyDiff = meanAbsDiff(stillA, stillB, { x0: 0.1, y0: 0.15, x1: 0.9, y1: 0.85 });

    const moved = await page.evaluate(() => window.__game.act('testMoveTorch', { x: 3.4, z: 1.8 }));
    expect(moved.ok).toBe(true);
    expect(Math.abs(moved.result.x - 3.4)).toBeLessThan(0.08);
    expect(Math.abs(moved.result.z - 1.8)).toBeLessThan(0.08);
    await page.waitForTimeout(250);

    const afterInfo = await lightingInfo(page);
    // The torch light jitters by a few centimetres as part of its flicker.
    expect(Math.abs(afterInfo.torch.x - 3.4)).toBeLessThan(0.08);
    expect(Math.abs(afterInfo.torch.z - 1.8)).toBeLessThan(0.08);

    const movedShot = decodePng((await captureScreenshot(page, 'lighting-torch-right.png')).buffer);
    const movedDiff = meanAbsDiff(stillB, movedShot, { x0: 0.1, y0: 0.15, x1: 0.9, y1: 0.85 });

    // Moving the torch must change the room far more than flame flicker alone.
    expect(movedDiff).toBeGreaterThan(Math.max(1.2, flickerOnlyDiff * 2.2));
    assertClean(diag);
  });

  test('active-room culling disables room lights and restores them', async ({ page }) => {
    const diag = await openTestRoom(page);
    await page.waitForTimeout(300);

    const off = await page.evaluate(() => {
      const result = window.__game.act('testSetActiveRoom', { roomId: null });
      return { ok: result.ok, info: result.result };
    });
    expect(off.ok).toBe(true);
    expect(off.info.activeRoom).toBeNull();
    expect(off.info.activePointLights).toBe(1);
    expect(off.info.flameLights).toBe(0);
    expect(off.info.activeFlames).toBe(0);
    expect(off.info.coldLights).toBe(0);
    expect(off.info.embers).toBe(0);

    const on = await page.evaluate(() => {
      const result = window.__game.act('testSetActiveRoom', { roomId: 'test-room' });
      return { ok: result.ok, info: result.result };
    });
    expect(on.ok).toBe(true);
    expect(on.info.activePointLights).toBe(6);
    expect(on.info.flameLights).toBe(4);
    expect(on.info.coldLights).toBe(1);
    assertClean(diag);
  });
});
