import { test, expect } from 'playwright/test';
import { assertClean, captureScreenshot, openTestRoom } from './helpers.js';

test.describe('torch recoil and combat feel', () => {
  test('sword swings sweep the torch: rats and slimes recoil while skeletons are unaffected', async ({ page }) => {
    test.setTimeout(60_000);
    const diag = await openTestRoom(page);
    await page.waitForTimeout(350);

    const result = await page.evaluate(() => {
      const g = window.__game;
      const T = () => g.telemetry();
      const advance = (seconds) => g.act('advance', { seconds });
      g.act('testClearEnemies');
      g.act('testClearDummies');
      g.act('testClearPickups');
      g.act('testPlaceHero', { x: 0, z: 0, facing: 0 });
      g.act('testSpawnEnemy', { kind: 'rat', x: 0.85, z: -0.2, hp: 5, attackCooldown: 99 });
      g.act('testSpawnEnemy', { kind: 'slime', size: 'big', x: -0.85, z: -0.2, hp: 5, attackCooldown: 99 });
      g.act('testSpawnEnemy', { kind: 'skeleton', x: 0, z: -1.05, hp: 5, attackCooldown: 99 });
      const before = T().enemies.enemies.map((enemy) => ({
        id: enemy.id,
        kind: enemy.kind,
        distance: Math.hypot(enemy.x, enemy.z),
        hp: enemy.hp,
        state: enemy.state,
      }));

      g.act('attack');
      advance(0.02);
      let guard = 0;
      while (T().enemies.eventCounts.torchRecoil < 2 && guard < 40) {
        advance(0.02);
        guard += 1;
      }
      const mid = {
        enemies: T().enemies.enemies,
        events: T().enemies.eventCounts,
        vfx: T().vfx,
        combat: T().combat,
        feel: T().feel,
      };
      advance(0.12);
      const after = {
        enemies: T().enemies.enemies,
        events: T().enemies.eventCounts,
        vfx: T().vfx,
        combat: T().combat,
      };
      return { before, mid, after };
    });

    expect(result.mid.events.torchRecoil).toBe(2);
    expect(result.mid.combat.hitCount).toBe(0);
    expect(result.mid.vfx.torchTrail.active).toBe(true);
    expect(result.mid.vfx.sparks.active).toBeGreaterThan(0);

    const byKind = (list, kind) => list.find((enemy) => enemy.kind === kind);
    const ratBefore = byKind(result.before, 'rat');
    const slimeBefore = byKind(result.before, 'slime');
    const skeletonBefore = byKind(result.before, 'skeleton');
    const ratMid = byKind(result.mid.enemies, 'rat');
    const slimeMid = byKind(result.mid.enemies, 'slime');
    const skeletonMid = byKind(result.mid.enemies, 'skeleton');

    // No sword damage (they are behind the hero); only the torch pushed them.
    expect(ratMid.hp).toBe(5);
    expect(slimeMid.hp).toBe(5);
    expect(ratMid.cowerTimer).toBeGreaterThan(0);
    expect(slimeMid.cowerTimer).toBeGreaterThan(0);
    expect(ratMid.stagger).toBeGreaterThan(0);
    expect(slimeMid.stagger).toBeGreaterThan(0);
    expect(['stagger', 'circle', 'chase']).toContain(ratMid.state);
    expect(['stagger', 'chase', 'recover']).toContain(slimeMid.state);

    const ratAfter = byKind(result.after.enemies, 'rat');
    const slimeAfter = byKind(result.after.enemies, 'slime');
    const skeletonAfter = byKind(result.after.enemies, 'skeleton');
    expect(Math.hypot(ratAfter.x, ratAfter.z)).toBeGreaterThan(ratBefore.distance + 0.2);
    expect(Math.hypot(slimeAfter.x, slimeAfter.z)).toBeGreaterThan(slimeBefore.distance + 0.2);

    // The skeleton was inside the torch radius too, but recoil ignores it.
    expect(skeletonMid.hp).toBe(5);
    expect(skeletonMid.state).not.toBe('stagger');
    expect(skeletonMid.cowerTimer).toBe(0);
    expect(Math.hypot(skeletonAfter.x, skeletonAfter.z)).toBeLessThanOrEqual(skeletonBefore.distance + 0.1);
    expect(result.after.events.torchRecoil).toBe(2);

    // Timing telemetry is exposed for tuning.
    expect(result.mid.feel.combo).toHaveLength(3);
    expect(result.mid.feel.combo[2].damage).toBe(2);
    expect(result.mid.feel.combo[2].hitPause).toBeGreaterThanOrEqual(0.08);
    expect(result.mid.feel.dodge.duration).toBeLessThan(0.5);
    expect(result.mid.feel.torchRecoil.currentRadius).toBeCloseTo(1.55, 3);

    await captureScreenshot(page, 'torch-recoil-1280x720.png');
    assertClean(diag);
  });

  test('dodge sweeps also repel, and torch upgrades widen the recoil radius', async ({ page }) => {
    test.setTimeout(60_000);
    const diag = await openTestRoom(page);
    await page.waitForTimeout(350);

    const result = await page.evaluate(() => {
      const g = window.__game;
      const T = () => g.telemetry();
      const advance = (seconds) => g.act('advance', { seconds });

      // Tier 0: dodge sweep radius is 1.55 * 0.92 = 1.426, so a rat at 2.0 is outside.
      g.act('testClearEnemies');
      g.act('testPlaceHero', { x: 0, z: 0, facing: 0 });
      g.act('testSpawnEnemy', { kind: 'rat', x: 2.0, z: 0.1, hp: 5, attackCooldown: 99 });
      g.act('dodge');
      advance(0.06);
      const tier0 = {
        events: T().enemies.eventCounts,
        rat: T().enemies.enemies[0],
        movement: T().movement,
        feel: T().feel,
        vfx: T().vfx,
      };

      // Tier 3: radius becomes 1.55 + 3 * 0.35 = 2.6 (dodge sweep 2.392) -> recoils.
      g.act('testClearEnemies');
      const upgrade = g.act('testSetTorchTier', { tier: 3 }).result;
      g.act('testPlaceHero', { x: 0, z: 0, facing: 0 });
      g.act('testSpawnEnemy', { kind: 'rat', x: 2.0, z: 0.1, hp: 5, attackCooldown: 99 });
      g.act('dodge');
      advance(0.06);
      const tier3 = {
        upgrade,
        events: T().enemies.eventCounts,
        rat: T().enemies.enemies[0],
        movement: T().movement,
        feel: T().feel,
        state: g.state(),
        vfx: T().vfx,
      };
      advance(0.5);
      return { tier0, tier3, after: { events: T().enemies.eventCounts, rat: T().enemies.enemies[0] } };
    });

    expect(result.tier0.events.torchRecoil).toBe(0);
    expect(result.tier0.rat.cowerTimer).toBe(0);
    expect(result.tier0.rat.state).not.toBe('stagger');
    expect(result.tier0.feel.torchRecoil.currentRadius).toBeCloseTo(1.55, 3);
    expect(result.tier0.movement.torchRecoilRadius).toBeCloseTo(1.55, 3);

    expect(result.tier3.upgrade.tier).toBe(3);
    expect(result.tier3.upgrade.radius).toBeCloseTo(2.6, 6);
    expect(result.tier3.events.torchRecoil).toBe(1);
    expect(result.tier3.rat.cowerTimer).toBeGreaterThan(0);
    expect(result.tier3.rat.stagger).toBeGreaterThan(0);
    expect(['stagger', 'circle']).toContain(result.tier3.rat.state);
    expect(result.tier3.movement.torchTier).toBe(3);
    expect(result.tier3.movement.torchRecoilRadius).toBeCloseTo(2.6, 4);
    expect(result.tier3.feel.torchRecoil.currentRadius).toBeCloseTo(2.6, 4);
    expect(result.tier3.state.hero.torchRadius).toBeCloseTo(2.6, 4);
    expect(result.tier3.state.hero.torchTier).toBe(3);
    expect(result.tier3.vfx.torchTrail.active).toBe(true);

    expect(result.after.events.torchRecoil).toBe(1);
    assertClean(diag);
  });
});
