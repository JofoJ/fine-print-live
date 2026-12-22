import { test, expect } from 'playwright/test';
import { assertClean, captureScreenshot, openTestRoom } from './helpers.js';

test.describe('giant rats', () => {
  test('a rat pack circles, darts in, bites, retreats, and never overlaps or clips', async ({ page }) => {
    test.setTimeout(60_000);
    const diag = await openTestRoom(page);
    await page.waitForTimeout(350);

    const result = await page.evaluate(() => {
      const g = window.__game;
      const T = () => g.telemetry();
      const advance = (seconds) => g.act('advance', { seconds });
      g.act('testClearEnemies');
      g.act('testPlaceHero', { x: 0, z: 0, facing: 0 });
      const starts = [
        { x: 2.2, z: 0.2, attackCooldown: 0.15, circleDir: 1 },
        { x: -1.9, z: 1.2, attackCooldown: 0.25, circleDir: -1 },
        { x: -0.4, z: -2.2, attackCooldown: 0.35, circleDir: 1 },
      ];
      for (const rat of starts) {
        g.act('testSpawnEnemy', { kind: 'rat', x: rat.x, z: rat.z, hp: 1, attackCooldown: rat.attackCooldown, circleDir: rat.circleDir });
      }
      const seenStates = new Set();
      let minGap = Infinity;
      let maxPairGap = Infinity;
      let moved = [0, 0, 0];
      let free = true;
      for (let i = 0; i < 140; i += 1) {
        advance(0.02);
        const info = T().enemies;
        if (info.count < 3) continue;
        const hero = g.state().hero;
        for (const enemy of info.enemies) seenStates.add(enemy.state);
        for (let a = 0; a < 3; a += 1) {
          const ea = info.enemies[a];
          moved[a] = Math.max(moved[a], Math.hypot(ea.x - starts[a].x, ea.z - starts[a].z));
          minGap = Math.min(minGap, Math.hypot(ea.x - hero.x, ea.z - hero.z) - (ea.radius + 0.26));
          if (!g.act('testPointFree', { x: ea.x, z: ea.z, r: 0.27 }).result) free = false;
          for (let b = a + 1; b < 3; b += 1) {
            const eb = info.enemies[b];
            maxPairGap = Math.min(maxPairGap, Math.hypot(ea.x - eb.x, ea.z - eb.z) - 0.54);
          }
        }
      }
      const info = T().enemies;
      return {
        seenStates: [...seenStates],
        events: info.eventCounts,
        hero: g.state().hero,
        moved,
        minGap,
        maxPairGap,
        free,
        enemies: info.enemies,
      };
    });

    for (const state of ['windup', 'swing', 'retreat', 'circle']) {
      expect(result.seenStates, `missing state ${state}`).toContain(state);
    }
    expect(result.events.enemyWindup).toBeGreaterThanOrEqual(3);
    expect(result.events.enemySwing).toBeGreaterThanOrEqual(2);
    expect(result.events.enemyAttackHit).toBeGreaterThanOrEqual(1);
    expect(result.hero.hp).toBeLessThan(4);
    expect(result.hero.hp).toBeGreaterThan(0);
    expect(result.free).toBe(true);
    expect(result.minGap).toBeGreaterThan(-0.03);
    expect(result.maxPairGap).toBeGreaterThan(-0.04);
    for (const distance of result.moved) expect(distance).toBeGreaterThan(0.6);

    assertClean(diag);
  });

  test('a single rat darts in and then retreats before circling again', async ({ page }) => {
    test.setTimeout(60_000);
    const diag = await openTestRoom(page);
    await page.waitForTimeout(300);

    const result = await page.evaluate(() => {
      const g = window.__game;
      const T = () => g.telemetry();
      const advance = (seconds) => g.act('advance', { seconds });
      const rat = () => T().enemies.enemies[0];
      g.act('testClearEnemies');
      g.act('testPlaceHero', { x: 0, z: 0, facing: 0 });
      g.act('testSpawnEnemy', { kind: 'rat', x: 2.1, z: 0.2, hp: 1, attackCooldown: 0, circleDir: 1 });

      let guard = 0;
      while (rat()?.state !== 'windup' && guard < 120) {
        advance(0.02);
        guard += 1;
      }
      const windupStart = { ...rat() };
      advance(0.14);
      const windupMid = { ...rat() };
      guard = 0;
      while (rat()?.state !== 'retreat' && guard < 120) {
        advance(0.02);
        guard += 1;
      }
      const retreatStart = { ...rat(), hero: { ...g.state().hero } };
      guard = 0;
      while (rat()?.state === 'retreat' && guard < 120) {
        advance(0.02);
        guard += 1;
      }
      const afterRetreat = { ...rat(), hero: { ...g.state().hero } };
      return { windupStart, windupMid, retreatStart, afterRetreat, events: T().enemies.eventCounts };
    });

    expect(result.windupStart.state).toBe('windup');
    expect(result.windupMid.state).toBe('windup');
    expect(result.windupMid.telegraph).toBeGreaterThan(result.windupStart.telegraph);
    expect(result.windupMid.telegraph).toBeLessThan(1);
    expect(result.events.enemySwing).toBe(1);
    expect(result.events.enemyAttackHit).toBe(1);

    const distanceAtRetreat = Math.hypot(
      result.retreatStart.x - result.retreatStart.hero.x,
      result.retreatStart.z - result.retreatStart.hero.z,
    );
    const distanceAfterRetreat = Math.hypot(
      result.afterRetreat.x - result.afterRetreat.hero.x,
      result.afterRetreat.z - result.afterRetreat.hero.z,
    );
    expect(distanceAfterRetreat).toBeGreaterThan(distanceAtRetreat + 0.35);
    expect(['circle', 'windup', 'chase']).toContain(result.afterRetreat.state);
    assertClean(diag);
  });

  test('renders a rat pack with readable eyes and a telegraphed dash', async ({ page }) => {
    test.setTimeout(60_000);
    const diag = await openTestRoom(page);
    await page.waitForTimeout(350);
    const windup = await page.evaluate(() => {
      const g = window.__game;
      g.act('testClearEnemies');
      g.act('testPlaceHero', { x: -1.4, z: 0, facing: Math.PI / 2 });
      g.act('testSpawnEnemy', { kind: 'rat', x: 0.2, z: 0.4, hp: 1, attackCooldown: 0, circleDir: 1 });
      g.act('testSpawnEnemy', { kind: 'rat', x: 0.1, z: -0.7, hp: 1, attackCooldown: 0.2, circleDir: -1 });
      let guard = 0;
      while (!g.telemetry().enemies.enemies.some((enemy) => enemy.state === 'windup') && guard < 120) {
        g.act('advance', { seconds: 0.02 });
        guard += 1;
      }
      g.act('advance', { seconds: 0.1 });
      return g.telemetry().enemies;
    });
    expect(windup.enemies.some((enemy) => enemy.state === 'windup' && enemy.telegraph > 0)).toBe(true);
    await captureScreenshot(page, 'enemies-rats-1280x720.png');
    assertClean(diag);
  });
});
