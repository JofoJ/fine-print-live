import { test, expect } from 'playwright/test';
import { assertClean, captureScreenshot, openTestRoom } from './helpers.js';

const heroInfo = (page) => page.evaluate(() => window.__game.telemetry().hero);

test.describe('hero model and animation rig', () => {
  test('stands in the torchlight with cloak, hood, sword, and attached torch at ~10% screen height', async ({ page }) => {
    const diag = await openTestRoom(page);
    await page.waitForTimeout(800);

    const telemetry = await page.evaluate(() => window.__game.telemetry());
    const hero = telemetry.hero;

    expect(hero.anim.action).toBe('idle');
    expect(hero.anim.parts).toEqual({
      hasCloak: true,
      hasHood: true,
      hasSword: true,
      hasTorchAnchor: true,
    });
    expect(hero.bodyHeight).toBeGreaterThan(1.4);
    expect(hero.projectedHeightFraction).toBeGreaterThan(0.095);
    expect(hero.projectedHeightFraction).toBeLessThan(0.125);

    // Torch flame/light rig is re-parented to the hero's raised hand.
    expect(telemetry.lighting.torch.attached).toBe(true);
    expect(telemetry.lighting.torch.castsShadow).toBe(true);
    expect(Math.abs(hero.torch.x - telemetry.lighting.torch.x)).toBeLessThan(0.001);
    expect(Math.abs(hero.torch.z - telemetry.lighting.torch.z)).toBeLessThan(0.001);
    expect(hero.torch.y).toBeGreaterThan(1.15);
    expect(hero.torch.y).toBeLessThan(1.55);

    await captureScreenshot(page, 'hero-idle-1280x720.png');
    assertClean(diag);
  });

  test('plays distinct walk, roll, and flinch poses', async ({ page }) => {
    const diag = await openTestRoom(page);
    await page.waitForTimeout(500);

    // Walk cycle advances with the step phase and swings legs / torch.
    await page.evaluate(() => window.__game.act('testSetHeroAnim', { action: 'walk', speed: 1 }));
    await page.waitForTimeout(260);
    const walk = await heroInfo(page);
    expect(walk.anim.action).toBe('walk');
    expect(walk.anim.speed).toBe(1);
    expect(walk.anim.walkPhase).toBeGreaterThan(0.8);
    expect(Math.abs(walk.anim.pose.leftLegX) + Math.abs(walk.anim.pose.rightLegX)).toBeGreaterThan(0.15);
    await captureScreenshot(page, 'hero-walk-1280x720.png');

    // Roll tumbles the whole body around the hip pivot.
    await page.evaluate(() => window.__game.act('testSetHeroAnim', { action: 'roll' }));
    await page.waitForTimeout(90);
    const roll = await heroInfo(page);
    expect(roll.anim.action).toBe('roll');
    expect(Math.abs(roll.anim.pose.rollRotationX)).toBeGreaterThan(0.3);
    expect(roll.anim.pose.bodyY).toBeGreaterThan(-0.55);
    await captureScreenshot(page, 'hero-roll-1280x720.png');

    // Flinch leans the body away from the blow.
    await page.evaluate(() => window.__game.act('testSetHeroAnim', { action: 'flinch' }));
    await page.waitForTimeout(85);
    const flinch = await heroInfo(page);
    expect(flinch.anim.action).toBe('flinch');
    expect(flinch.anim.pose.bodyLeanX).toBeLessThan(-0.05);
    await captureScreenshot(page, 'hero-flinch-1280x720.png');

    // Back to idle.
    await page.evaluate(() => window.__game.act('testSetHeroAnim', { action: 'idle' }));
    await page.waitForTimeout(80);
    const idle = await heroInfo(page);
    expect(idle.anim.action).toBe('idle');
    expect(Math.abs(idle.anim.pose.rollRotationX)).toBeLessThan(0.001);

    assertClean(diag);
  });
});
