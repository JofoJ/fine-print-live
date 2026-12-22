import { test, expect } from 'playwright/test';
import { assertClean, captureScreenshot, openFile, openTestRoom } from './helpers.js';

test.describe('shrine upgrades', () => {
  test('buys Vitality, Blade, and Torch upgrades with escalating costs, visible stat growth, and no bypass', async ({ page }) => {
    test.setTimeout(60_000);
    const diag = await openTestRoom(page);
    await page.waitForTimeout(400);

    await page.evaluate(() => {
      const g = window.__game;
      g.act('testClearEnemies');
      g.act('testClearPickups');
      g.act('testPlaceHero', { x: -1.6, z: 0, facing: Math.PI / 2 });
      g.act('testSetHeroHp', { hp: 2 });
      g.act('testSetGold', { gold: 200 });
    });
    await captureScreenshot(page, 'progression-before-1280x720.png');

    const result = await page.evaluate(() => {
      const g = window.__game;
      const T = () => g.telemetry();
      const initial = {
        progression: T().progression,
        movement: T().movement,
        hero: g.state().hero,
        lighting: T().lighting.torch,
      };

      const vitality = g.act('buy', { track: 'vitality' }).result;
      const afterVitality = {
        result: vitality,
        hero: g.state().hero,
        progression: T().progression,
      };

      const blade = g.act('buy', { track: 'blade' }).result;
      const afterBlade = {
        result: blade,
        movement: T().movement,
        anim: T().hero.anim,
        progression: T().progression,
      };

      // The stronger blade really deals more damage: first hit on a dummy is 2.
      g.act('testClearDummies');
      g.act('testSpawnDummy', { x: 0, z: 0, hp: 10 });
      g.act('testPlaceHero', { x: -1.8, z: 0, facing: Math.PI / 2 });
      g.act('attack');
      g.act('advance', { seconds: 0.02 });
      let guard = 0;
      while (T().combat.hitCount < 1 && guard < 80) {
        g.act('advance', { seconds: 0.02 });
        guard += 1;
      }
      const bladeHit = T().combat.lastHit;
      let swingGuard = 0;
      while (T().movement.attack && swingGuard < 120) {
        g.act('advance', { seconds: 0.02 });
        swingGuard += 1;
      }

      const torch = g.act('buy', { track: 'torch' }).result;
      const afterTorch = {
        result: torch,
        movement: T().movement,
        lighting: T().lighting.torch,
        feel: T().feel,
        progression: T().progression,
        hero: g.state().hero,
      };

      // Insufficient gold changes nothing.
      g.act('testSetGold', { gold: 5 });
      const denied = g.act('buy', { track: 'blade' }).result;
      const afterDenied = { gold: g.state().gold, level: T().progression.levels.blade };

      // Max level cannot be exceeded.
      g.act('testSetGold', { gold: 999 });
      const blade2 = g.act('buy', { track: 'blade' }).result;
      const blade3 = g.act('buy', { track: 'blade' }).result;
      const goldAtMax = g.state().gold;
      const maxed = g.act('buy', { track: 'blade' }).result;
      const afterMax = {
        blade2,
        blade3,
        maxed,
        goldAtMax,
        goldAfter: g.state().gold,
        progression: T().progression,
        movement: T().movement,
      };

      return {
        initial,
        afterVitality,
        afterBlade,
        bladeHit,
        afterTorch,
        denied,
        afterDenied,
        afterMax,
      };
    });

    expect(result.initial.progression.levels).toEqual({ vitality: 0, blade: 0, torch: 0 });
    expect(result.initial.progression.nextCosts).toEqual({ vitality: 25, blade: 20, torch: 20 });
    expect(result.initial.hero.maxHp).toBe(4);
    expect(result.initial.movement.comboDamage).toEqual([1, 1, 2]);
    expect(result.initial.lighting.tier).toBe(0);
    expect(result.initial.lighting.power).toBe(1);

    // Vitality: cost 25, +1 max heart, heal 1.
    expect(result.afterVitality.result.ok).toBe(true);
    expect(result.afterVitality.result.cost).toBe(25);
    expect(result.afterVitality.hero.maxHp).toBe(5);
    expect(result.afterVitality.hero.hp).toBe(3);
    expect(result.afterVitality.progression.gold).toBe(175);
    expect(result.afterVitality.progression.nextCosts.vitality).toBe(45);

    // Blade: cost 20, stronger combo, visible sword tier on the rig.
    expect(result.afterBlade.result.ok).toBe(true);
    expect(result.afterBlade.result.cost).toBe(20);
    expect(result.afterBlade.progression.gold).toBe(155);
    expect(result.afterBlade.movement.swordTier).toBe(1);
    expect(result.afterBlade.movement.comboDamage).toEqual([2, 2, 3]);
    expect(result.afterBlade.anim.swordTier).toBe(1);
    expect(result.afterBlade.progression.nextCosts.blade).toBe(40);
    expect(result.bladeHit.damage).toBe(2);

    // Torch: cost 20, brighter/wider light, larger recoil radius.
    expect(result.afterTorch.result.ok).toBe(true);
    expect(result.afterTorch.result.cost).toBe(20);
    expect(result.afterTorch.progression.gold).toBe(135);
    expect(result.afterTorch.movement.torchTier).toBe(1);
    expect(result.afterTorch.movement.torchRecoilRadius).toBeCloseTo(1.9, 5);
    expect(result.afterTorch.lighting.tier).toBe(1);
    expect(result.afterTorch.lighting.power).toBeCloseTo(1.16, 3);
    expect(result.afterTorch.feel.torchRecoil.currentRadius).toBeCloseTo(1.9, 5);
    expect(result.afterTorch.hero.torchTier).toBe(1);
    expect(result.afterTorch.progression.nextCosts).toEqual({ vitality: 45, blade: 40, torch: 35 });
    expect(result.afterTorch.progression.totalSpent).toBe(65);
    expect(result.afterTorch.progression.purchases).toBe(3);

    // No purchase bypass with insufficient gold.
    expect(result.denied.ok).toBe(false);
    expect(result.denied.reason).toBe('insufficient-gold');
    expect(result.afterDenied).toEqual({ gold: 5, level: 1 });

    // Blade caps at level 3.
    expect(result.afterMax.blade2.cost).toBe(40);
    expect(result.afterMax.blade3.cost).toBe(65);
    expect(result.afterMax.blade3.level).toBe(3);
    expect(result.afterMax.goldAtMax).toBe(999 - 40 - 65);
    expect(result.afterMax.maxed.ok).toBe(false);
    expect(result.afterMax.maxed.reason).toBe('max-level');
    expect(result.afterMax.goldAfter).toBe(result.afterMax.goldAtMax);
    expect(result.afterMax.progression.levels.blade).toBe(3);
    expect(result.afterMax.progression.nextCosts.blade).toBeNull();
    expect(result.afterMax.movement.swordTier).toBe(3);
    expect(result.afterMax.movement.comboDamage).toEqual([4, 4, 6]);

    await page.waitForTimeout(300);
    await captureScreenshot(page, 'progression-after-1280x720.png');
    assertClean(diag);
  });

  test('interacting with the shrine in the stair antechamber buys the first affordable upgrade', async ({ page }) => {
    test.setTimeout(60_000);
    const diag = await openFile(page, { query: '?seed=progression-test' });
    await page.waitForTimeout(500);

    const result = await page.evaluate(() => {
      const g = window.__game;
      const T = () => g.telemetry();
      g.act('testClearEnemies');
      g.act('testClearPickups');
      g.act('testSetGold', { gold: 100 });
      const shrine = T().interactables.shrine;
      g.act('testPlaceHero', { x: shrine.x + 0.95, z: shrine.z, facing: 0 });
      g.act('interact');
      g.act('advance', { seconds: 0.12 });
      return {
        progression: T().progression,
        movement: T().movement,
        state: g.state(),
        interactables: T().interactables,
      };
    });

    expect(result.interactables.shrine.inside).toBe(true);
    expect(result.progression.purchases).toBe(1);
    expect(result.progression.levels).toEqual({ vitality: 0, blade: 1, torch: 0 });
    expect(result.progression.gold).toBe(80);
    expect(result.movement.swordTier).toBe(1);
    expect(result.movement.comboDamage).toEqual([2, 2, 3]);
    expect(result.state.gold).toBe(80);

    assertClean(diag);
  });
});
