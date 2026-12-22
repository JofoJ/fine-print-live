import { test, expect } from 'playwright/test';
import { assertClean, captureScreenshot, openTestRoom } from './helpers.js';

test.describe('hero movement and static collision', () => {
  test('moves with real acceleration, walk gait, footsteps, and a following torch', async ({ page }) => {
    const diag = await openTestRoom(page);
    await page.waitForTimeout(400);

    const result = await page.evaluate(() => {
      const game = window.__game;
      game.act('testPlaceHero', { x: -2, z: 0, facing: 0 });
      const before = {
        hero: game.state().hero,
        torch: game.telemetry().lighting.torch,
        movement: game.telemetry().movement,
      };
      game.act('move', { x: 1, z: 0 });
      game.act('advance', { seconds: 1 });
      const moving = {
        hero: game.state().hero,
        torch: game.telemetry().lighting.torch,
        movement: game.telemetry().movement,
        anim: game.telemetry().hero.anim,
        intent: game.telemetry().intent,
      };
      game.act('releaseMove');
      game.act('advance', { seconds: 1 });
      const stopped = {
        hero: game.state().hero,
        movement: game.telemetry().movement,
        anim: game.telemetry().hero.anim,
      };
      return { before, moving, stopped };
    });

    expect(result.before.hero.x).toBeCloseTo(-2, 5);
    expect(result.moving.hero.x).toBeGreaterThan(1.25);
    expect(result.moving.hero.x).toBeLessThan(1.9);
    expect(Math.abs(result.moving.hero.z)).toBeLessThan(1e-6);
    expect(result.moving.hero.vx).toBeCloseTo(3.8, 3);
    expect(result.moving.hero.action).toBe('walk');
    expect(result.moving.movement.speed).toBeCloseTo(3.8, 3);
    expect(result.moving.movement.footsteps).toBeGreaterThanOrEqual(4);
    expect(result.moving.movement.footsteps).toBeGreaterThan(result.before.movement.footsteps);
    expect(result.moving.movement.walkPhase).toBeGreaterThan(Math.PI);
    expect(result.moving.anim.action).toBe('walk');
    expect(result.moving.hero.facing).toBeCloseTo(Math.PI / 2, 2);

    // Torch flame/light travels with the hero's hand.
    expect(result.moving.torch.x - result.before.torch.x).toBeGreaterThan(2.5);
    expect(result.moving.torch.attached).toBe(true);
    expect(result.moving.torch.castsShadow).toBe(true);

    // Releasing input brakes to a full stop and returns to idle.
    expect(result.stopped.movement.speed).toBeLessThan(0.001);
    expect(result.stopped.hero.action).toBe('idle');
    expect(result.stopped.anim.action).toBe('idle');
    expect(result.stopped.hero.x).toBeGreaterThan(result.moving.hero.x);
    expect(result.stopped.hero.x).toBeLessThan(result.moving.hero.x + 0.4);

    assertClean(diag);
  });

  test('normalizes oversized input and never exceeds max speed', async ({ page }) => {
    const diag = await openTestRoom(page);
    const result = await page.evaluate(() => {
      const game = window.__game;
      game.act('testPlaceHero', { x: 0, z: -2, facing: 0 });
      game.act('move', { x: 3, z: 4 });
      const intent = game.telemetry().intent;
      game.act('advance', { seconds: 1 });
      const movement = game.telemetry().movement;
      game.act('releaseMove');
      return { intent, movement, hero: game.state().hero };
    });
    // Each axis is clamped to [-1, 1] and the diagonal is normalized to length 1.
    expect(result.intent.moveX).toBeCloseTo(Math.SQRT1_2, 6);
    expect(result.intent.moveZ).toBeCloseTo(Math.SQRT1_2, 6);
    expect(result.movement.speed).toBeLessThanOrEqual(3.8001);
    expect(result.hero.vx).toBeCloseTo(3.8 * Math.SQRT1_2, 2);
    expect(result.hero.vz).toBeCloseTo(3.8 * Math.SQRT1_2, 2);
    assertClean(diag);
  });

  test('never passes through walls, pillars, crates, or barrels and slides along walls', async ({ page }) => {
    const diag = await openTestRoom(page);
    const result = await page.evaluate(() => {
      const game = window.__game;
      const run = (place, move, seconds = 1) => {
        game.act('releaseMove');
        game.act('testPlaceHero', place);
        game.act('move', move);
        game.act('advance', { seconds });
        const out = { hero: game.state().hero, movement: game.telemetry().movement };
        game.act('releaseMove');
        return out;
      };

      return {
        wall: run({ x: 5.0, z: 0, facing: 0 }, { x: 1, z: 0 }),
        pillar: run({ x: -2.6, z: -2.5, facing: 0 }, { x: -1, z: 0 }),
        crate: run({ x: 1.55, z: 1.3, facing: 0 }, { x: 0, z: 1 }),
        barrel: run({ x: -0.95, z: 2.25, facing: 0 }, { x: 0, z: 1 }),
        slide: run({ x: 5.5, z: -1.5, facing: 0 }, { x: 1, z: 1 }),
      };
    });

    // Right wall interior is x = 6; hero radius 0.26 -> max x 5.74.
    expect(result.wall.hero.x).toBeLessThanOrEqual(5.7401);
    expect(result.wall.hero.x).toBeGreaterThan(5.7);
    expect(result.wall.movement.speed).toBeLessThan(0.01);

    // Pillar at (-3.9, -2.5), base half-extent 0.52 + hero radius 0.26.
    expect(result.pillar.hero.x).toBeGreaterThanOrEqual(-3.9 + 0.52 + 0.26 - 0.001);
    expect(result.pillar.hero.x).toBeLessThan(-3.05);

    // Crate at (1.55, 2.65), half 0.585 + hero radius 0.26.
    expect(result.crate.hero.z).toBeLessThanOrEqual(2.65 - 0.585 - 0.26 + 0.001);
    expect(result.crate.hero.z).toBeGreaterThan(1.65);

    // Barrel at (-0.95, 3.35), radius ~0.42 + hero radius 0.26.
    const barrelGap = Math.hypot(result.barrel.hero.x + 0.95, result.barrel.hero.z - 3.35);
    expect(barrelGap).toBeGreaterThanOrEqual(0.42 + 0.26 - 0.002);

    // Diagonal into the wall keeps sliding along +Z.
    expect(result.slide.hero.x).toBeLessThanOrEqual(5.7401);
    expect(result.slide.hero.z).toBeGreaterThan(0.1);
    expect(result.slide.movement.speed).toBeGreaterThan(0.5);

    assertClean(diag);
  });

  test('walks in real time with the camera following and the rig in a walk cycle', async ({ page }) => {
    const diag = await openTestRoom(page);
    await page.waitForTimeout(500);

    await page.evaluate(() => window.__game.act('move', { x: 1, z: 0.5 }));
    await page.waitForTimeout(900);
    const moving = await page.evaluate(() => ({
      hero: window.__game.state().hero,
      movement: window.__game.telemetry().movement,
      camera: window.__game.telemetry().camera,
      anim: window.__game.telemetry().hero.anim,
    }));

    expect(moving.hero.x).toBeGreaterThan(1.2);
    expect(moving.hero.z).toBeGreaterThan(0.5);
    expect(moving.movement.action).toBe('walk');
    expect(moving.movement.footsteps).toBeGreaterThanOrEqual(3);
    expect(moving.anim.action).toBe('walk');
    expect(moving.camera.follow.current[0]).toBeGreaterThan(0.5);
    expect(moving.camera.follow.current[2]).toBeGreaterThan(0.2);
    expect(moving.camera.heroScreen.x).toBeGreaterThan(0.3);
    expect(moving.camera.heroScreen.x).toBeLessThan(0.7);

    await captureScreenshot(page, 'movement-walk-1280x720.png');

    await page.evaluate(() => window.__game.act('releaseMove'));
    await page.waitForTimeout(800);
    const stopped = await page.evaluate(() => ({
      hero: window.__game.state().hero,
      movement: window.__game.telemetry().movement,
    }));
    expect(stopped.movement.speed).toBeLessThan(0.001);
    expect(stopped.hero.action).toBe('idle');
    assertClean(diag);
  });
});
