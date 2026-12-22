import { test, expect } from 'playwright/test';
import { assertClean, captureScreenshot, openTestRoom } from './helpers.js';

test.describe('combat core', () => {
  test('three-hit combo hits a dummy, pauses on impact, knocks it back, and kills on the finisher', async ({ page }) => {
    test.setTimeout(60_000);
    const diag = await openTestRoom(page);
    await page.waitForTimeout(350);

    const result = await page.evaluate(() => {
      const g = window.__game;
      const telemetry = () => g.telemetry();
      const advance = (seconds) => g.act('advance', { seconds });

      g.act('testClearDummies');
      g.act('testPlaceHero', { x: -1.8, z: 0, facing: Math.PI / 2 });
      const dummy = g.act('testSpawnDummy', { x: 0, z: 0, hp: 4 }).result;

      g.act('attack');
      advance(0.02);
      let guard = 0;
      while (telemetry().combat.hitCount < 1 && guard < 60) {
        advance(0.02);
        guard += 1;
      }
      const afterFirst = {
        combat: telemetry().combat,
        movement: telemetry().movement,
        state: g.state(),
      };
      const frozenBefore = {
        hero: { x: g.state().hero.x, z: g.state().hero.z },
        dummy: { x: telemetry().combat.targets[0].x, z: telemetry().combat.targets[0].z },
        hitPause: g.state().hitPause,
      };
      advance(0.034);
      const frozenAfter = {
        hero: { x: g.state().hero.x, z: g.state().hero.z },
        dummy: { x: telemetry().combat.targets[0].x, z: telemetry().combat.targets[0].z },
        hitPause: g.state().hitPause,
      };

      guard = 0;
      while (telemetry().movement.attack && guard < 120) {
        advance(0.02);
        guard += 1;
      }

      g.act('attack');
      advance(0.02);
      const secondStart = telemetry().movement.attack;
      guard = 0;
      while (telemetry().movement.attack && telemetry().movement.attack.step === 1
        && telemetry().movement.attack.phase !== 'recovery' && guard < 120) {
        advance(0.02);
        guard += 1;
      }
      g.act('attack');
      advance(0.02);
      guard = 0;
      while (telemetry().movement.attack?.step !== 2 && guard < 120) {
        advance(0.02);
        guard += 1;
      }
      const thirdStart = telemetry().movement.attack;
      guard = 0;
      while (telemetry().combat.killCount < 1 && guard < 180) {
        advance(0.02);
        guard += 1;
      }
      const final = {
        combat: telemetry().combat,
        movement: telemetry().movement,
        state: g.state(),
      };
      return {
        dummy,
        afterFirst,
        frozenBefore,
        frozenAfter,
        secondStart,
        thirdStart,
        final,
      };
    });

    expect(result.afterFirst.combat.hitCount).toBe(1);
    expect(result.afterFirst.combat.targets[0].hp).toBe(3);
    expect(result.afterFirst.combat.lastHit.comboStep).toBe(0);
    expect(result.afterFirst.combat.lastHit.damage).toBe(1);
    expect(result.afterFirst.combat.shake).toBeGreaterThan(0.1);
    expect(result.afterFirst.state.hitPause).toBeGreaterThan(0);
    expect(result.afterFirst.movement.attack.step).toBe(0);
    expect(result.afterFirst.movement.attack.hitDone).toBe(true);

    // Hit-stop freezes hero and dummy while the pause counts down.
    expect(result.frozenAfter.hero).toEqual(result.frozenBefore.hero);
    expect(result.frozenAfter.dummy).toEqual(result.frozenBefore.dummy);
    expect(result.frozenAfter.hitPause).toBeLessThan(result.frozenBefore.hitPause);
    expect(result.frozenAfter.hitPause).toBeGreaterThan(0);

    expect(result.secondStart.step).toBe(1);
    expect(result.thirdStart.step).toBe(2);
    expect(result.thirdStart.name).toBe('finisher');

    const final = result.final;
    expect(final.combat.hitCount).toBe(3);
    expect(final.combat.killCount).toBe(1);
    expect(final.combat.targets[0].alive).toBe(false);
    expect(final.combat.targets[0].hp).toBe(0);
    expect(final.combat.lastHit.comboStep).toBe(2);
    expect(final.combat.lastHit.heavy).toBe(true);
    expect(final.combat.lastHit.damage).toBe(2);
    expect(final.combat.lastHit.killed).toBe(true);
    expect(final.combat.shake).toBeGreaterThan(0.2);
    expect(final.state.hero.x).toBeGreaterThan(-1.8);
    expect(final.combat.targets[0].x).toBeGreaterThan(0.15);
    expect(final.combat.targets[0].z).toBeLessThan(0.2);

    assertClean(diag);
  });

  test('a swing that misses causes no damage and no hit-pause', async ({ page }) => {
    const diag = await openTestRoom(page);
    await page.waitForTimeout(300);
    const result = await page.evaluate(() => {
      const g = window.__game;
      g.act('testClearDummies');
      g.act('testPlaceHero', { x: -1.8, z: 0, facing: Math.PI / 2 });
      g.act('testSpawnDummy', { x: 0, z: 0, hp: 4 });
      g.act('testPlaceHero', { x: -1.8, z: 0, facing: -Math.PI / 2 });
      g.act('attack');
      g.act('advance', { seconds: 0.6 });
      return { combat: g.telemetry().combat, state: g.state() };
    });
    expect(result.combat.hitCount).toBe(0);
    expect(result.combat.targets[0].hp).toBe(4);
    expect(result.state.hitPause).toBe(0);
    assertClean(diag);
  });

  test('dodge grants i-frames, travels a real distance, then flinch and invulnerability protect the hero', async ({ page }) => {
    test.setTimeout(60_000);
    const diag = await openTestRoom(page);
    await page.waitForTimeout(350);

    const result = await page.evaluate(() => {
      const g = window.__game;
      const advance = (seconds) => g.act('advance', { seconds });
      g.act('testClearDummies');
      g.act('testPlaceHero', { x: 0, z: 0, facing: 0 });

      g.act('dodge');
      advance(0.02);
      advance(0.06);
      const midDodge = {
        movement: g.telemetry().movement,
        hero: g.state().hero,
        hit: g.act('testDamageHero', { amount: 1, fromX: 0, fromZ: -1 }).result,
      };

      advance(0.45);
      const afterDodge = {
        movement: g.telemetry().movement,
        hero: g.state().hero,
        hit: g.act('testDamageHero', { amount: 1, fromX: 0, fromZ: -1 }).result,
      };
      const secondImmediate = g.act('testDamageHero', { amount: 1, fromX: 0, fromZ: -1 }).result;

      advance(0.05);
      const flinching = {
        movement: g.telemetry().movement,
        hero: g.state().hero,
      };

      advance(1.0);
      const recovered = {
        movement: g.telemetry().movement,
        hero: g.state().hero,
        hit: g.act('testDamageHero', { amount: 1, fromX: 0, fromZ: -1 }).result,
      };
      return { midDodge, afterDodge, secondImmediate, flinching, recovered };
    });

    expect(result.midDodge.movement.dodge).not.toBeNull();
    expect(result.midDodge.movement.action).toBe('dodge');
    expect(result.midDodge.movement.invulnerable).toBe(true);
    expect(result.midDodge.hit.applied).toBe(false);
    expect(result.midDodge.hit.hp).toBe(4);

    expect(result.afterDodge.movement.dodge).toBeNull();
    expect(result.afterDodge.hero.z).toBeGreaterThan(2.0);
    expect(result.afterDodge.hit.applied).toBe(true);
    expect(result.afterDodge.hit.hp).toBe(3);
    expect(result.afterDodge.hit.invulnerable).toBe(true);
    expect(result.secondImmediate.applied).toBe(false);
    expect(result.secondImmediate.hp).toBe(3);

    expect(result.flinching.movement.action).toBe('flinch');
    expect(result.flinching.hero.hp).toBe(3);
    expect(result.recovered.movement.invulnerable).toBe(false);
    expect(result.recovered.movement.action).toBe('idle');
    expect(result.recovered.hit.applied).toBe(true);
    expect(result.recovered.hit.hp).toBe(2);

    assertClean(diag);
  });

  test('renders a training dummy and its hit flash in the torchlit room', async ({ page }) => {
    const diag = await openTestRoom(page);
    await page.waitForTimeout(350);
    await page.evaluate(() => {
      const g = window.__game;
      g.act('testClearDummies');
      g.act('testPlaceHero', { x: -1.8, z: 0, facing: Math.PI / 2 });
      g.act('testSpawnDummy', { x: 0.2, z: 0, hp: 6 });
      g.act('attack');
      g.act('advance', { seconds: 0.14 });
    });
    await page.waitForTimeout(60);
    await captureScreenshot(page, 'combat-dummy-hit-1280x720.png');
    const info = await page.evaluate(() => window.__game.telemetry().combat);
    expect(info.targets).toHaveLength(1);
    expect(info.hitCount).toBe(1);
    assertClean(diag);
  });
});
