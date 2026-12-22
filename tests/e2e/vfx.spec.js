import { test, expect } from 'playwright/test';
import { assertClean, captureScreenshot, openTestRoom } from './helpers.js';

test.describe('combat VFX, debris, and pickups', () => {
  test('sword arcs, hit sparks, kill debris, and coin spill/magnet all fire from real hits', async ({ page }) => {
    test.setTimeout(60_000);
    const diag = await openTestRoom(page);
    await page.waitForTimeout(350);

    const result = await page.evaluate(() => {
      const g = window.__game;
      const T = () => g.telemetry();
      const advance = (seconds) => g.act('advance', { seconds });

      g.act('testClearDummies');
      g.act('testClearPickups');
      g.act('testPlaceHero', { x: -1.8, z: 0, facing: Math.PI / 2 });
      g.act('testSpawnDummy', { x: 0, z: 0, hp: 1 });

      g.act('attack');
      advance(0.02);
      advance(0.1);
      const duringActive = { vfx: T().vfx, movement: T().movement };

      let guard = 0;
      while (T().combat.killCount < 1 && guard < 60) {
        advance(0.02);
        guard += 1;
      }
      const onKill = {
        combat: T().combat,
        vfx: T().vfx,
        pickups: T().pickups,
        gold: g.state().gold,
      };
      return { duringActive, onKill };
    });

    expect(result.duringActive.movement.attack).not.toBeNull();
    expect(result.duringActive.vfx.arcVisible).toBe(true);

    expect(result.onKill.combat.killCount).toBe(1);
    expect(result.onKill.combat.targets[0].alive).toBe(false);
    expect(result.onKill.vfx.sparks.active).toBeGreaterThan(0);
    expect(result.onKill.vfx.debris.wood.active).toBe(7);
    expect(result.onKill.vfx.activeDebris).toBe(7);
    expect(result.onKill.pickups.coinCount).toBe(4);
    expect(result.onKill.gold).toBe(0);

    await page.waitForTimeout(50);
    await captureScreenshot(page, 'vfx-kill-burst-1280x720.png');

    const after = await page.evaluate(() => {
      const g = window.__game;
      g.act('advance', { seconds: 2.5 });
      const collected = {
        state: g.state(),
        pickups: g.telemetry().pickups,
        vfx: g.telemetry().vfx,
      };
      g.act('advance', { seconds: 10 });
      const midLife = g.telemetry().vfx;
      g.act('advance', { seconds: 22 });
      const expired = g.telemetry().vfx;
      return { collected, midLife, expired };
    });

    // Coins magnetize in and add gold; sparks are gone; debris persists then expires.
    expect(after.collected.state.gold).toBeGreaterThanOrEqual(4);
    expect(after.collected.pickups.coinCount).toBe(0);
    expect(after.collected.vfx.sparks.active).toBe(0);
    expect(after.collected.vfx.activeDebris).toBe(7);
    expect(after.midLife.activeDebris).toBe(7);
    expect(after.expired.activeDebris).toBe(0);

    assertClean(diag);
  });

  test('potions magnetize to the hero, fill to the cap, and leave extras on the floor', async ({ page }) => {
    const diag = await openTestRoom(page);
    await page.waitForTimeout(350);

    const result = await page.evaluate(() => {
      const g = window.__game;
      g.act('testClearPickups');
      g.act('testPlaceHero', { x: 0, z: 0, facing: 0 });
      for (let i = 0; i < 4; i += 1) g.act('testSpawnPotion', { x: 1.15 + i * 0.05, z: i * 0.08 });
      const spawned = g.telemetry().pickups;
      g.act('advance', { seconds: 0.15 });
      const early = g.telemetry().pickups;
      g.act('advance', { seconds: 2.0 });
      return {
        spawned,
        early,
        after: g.telemetry().pickups,
        state: g.state(),
      };
    });

    expect(result.spawned.potionCount).toBe(4);
    expect(result.early.potionCount).toBe(4);
    expect(result.after.potionCount).toBe(1);
    expect(result.after.potionsCollected).toBe(3);
    expect(result.state.hero.potions).toBe(3);
    await captureScreenshot(page, 'vfx-potions-1280x720.png');
    assertClean(diag);
  });

  test('particle and debris pools stay bounded across many kills and reuse slots', async ({ page }) => {
    test.setTimeout(60_000);
    const diag = await openTestRoom(page);
    await page.waitForTimeout(300);

    const result = await page.evaluate(() => {
      const g = window.__game;
      g.act('testClearDummies');
      g.act('testClearPickups');
      for (let i = 0; i < 25; i += 1) {
        g.act('testPlaceHero', { x: -1.8, z: 0, facing: Math.PI / 2 });
        g.act('testSpawnDummy', { x: 0, z: 0, hp: 1 });
        g.act('attack');
        g.act('advance', { seconds: 0.55 });
      }
      const afterKills = {
        combat: g.telemetry().combat,
        vfx: g.telemetry().vfx,
        pickups: g.telemetry().pickups,
        state: g.state(),
      };
      g.act('advance', { seconds: 30 });
      const cleaned = { vfx: g.telemetry().vfx, pickups: g.telemetry().pickups };
      return { afterKills, cleaned };
    });

    const vfx = result.afterKills.vfx;
    expect(result.afterKills.combat.killCount).toBe(25);
    expect(vfx.debris.wood.capacity).toBe(64);
    expect(vfx.debris.wood.active).toBeLessThanOrEqual(64);
    expect(vfx.debris.wood.active).toBeGreaterThan(20);
    expect(vfx.activeDebris).toBeLessThanOrEqual(vfx.debrisCapacity);
    expect(vfx.debrisCapacity).toBe(184);
    expect(vfx.sparks.active).toBeLessThanOrEqual(vfx.sparks.capacity);
    expect(result.afterKills.pickups.coinCount).toBeLessThanOrEqual(48);
    expect(result.afterKills.state.gold).toBeGreaterThan(0);

    expect(result.cleaned.vfx.activeDebris).toBe(0);
    expect(result.cleaned.vfx.sparks.active).toBe(0);
    assertClean(diag);
  });
});
