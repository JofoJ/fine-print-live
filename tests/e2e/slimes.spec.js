import { test, expect } from 'playwright/test';
import { assertClean, captureScreenshot, openFile, openTestRoom } from './helpers.js';

test.describe('slimes', () => {
  test('the generated dungeon includes full slimes in the deeper rooms', async ({ page }) => {
    const diag = await openFile(page, { query: '?seed=slime-test' });
    await page.waitForTimeout(500);
    const result = await page.evaluate(() => {
      const t = window.__game.telemetry();
      return { enemies: t.enemies.enemies, rooms: t.world.dungeon.rooms };
    });
    const slimes = result.enemies.filter((enemy) => enemy.kind === 'slime');
    expect(slimes.length).toBeGreaterThanOrEqual(3);
    expect(slimes.every((slime) => slime.size === 'big' && slime.canSplit && slime.alive)).toBe(true);
    const roomById = new Map(result.rooms.map((room) => [room.id, room]));
    expect(slimes.every((slime) => roomById.get(slime.roomId)?.role !== 'start')).toBe(true);
    assertClean(diag);
  });

  test('a full slime splits into two small slimes when struck; small slimes do not split again', async ({ page }) => {
    test.setTimeout(60_000);
    const diag = await openTestRoom(page);
    await page.waitForTimeout(350);

    const first = await page.evaluate(() => {
      const g = window.__game;
      const T = () => g.telemetry();
      const advance = (seconds) => g.act('advance', { seconds });
      g.act('testClearEnemies');
      g.act('testClearDummies');
      g.act('testClearPickups');
      g.act('testPlaceHero', { x: -1.8, z: 0, facing: Math.PI / 2 });
      g.act('testSpawnEnemy', { kind: 'slime', size: 'big', x: 0, z: 0, hp: 3, attackCooldown: 99 });
      advance(0.35);
      g.act('attack');
      advance(0.02);
      let guard = 0;
      while (T().combat.killCount < 1 && guard < 100) {
        advance(0.02);
        guard += 1;
      }
      let recovery = 0;
      while (T().movement.attack && recovery < 100) {
        advance(0.02);
        recovery += 1;
      }
      return { enemies: T().enemies, combat: T().combat, vfx: T().vfx, pickups: T().pickups };
    });

    expect(first.enemies.eventCounts.slimeSplit).toBe(1);
    expect(first.combat.killCount).toBe(1);
    const parent = first.enemies.enemies.find((enemy) => enemy.size === 'big');
    const smalls = first.enemies.enemies.filter((enemy) => enemy.kind === 'slime' && enemy.size === 'small');
    expect(parent.alive).toBe(false);
    expect(parent.splitDone).toBe(true);
    expect(smalls).toHaveLength(2);
    expect(smalls.every((slime) => slime.alive && slime.hp === 1 && slime.canSplit === false)).toBe(true);
    expect(smalls.every((slime) => slime.aggro)).toBe(true);
    expect(first.vfx.debris.goo.active).toBe(9);
    expect(first.pickups.coinsCollected + first.pickups.coinCount).toBeGreaterThanOrEqual(2);

    await captureScreenshot(page, 'enemies-slime-split-1280x720.png');

    const second = await page.evaluate(() => {
      const g = window.__game;
      const T = () => g.telemetry();
      const advance = (seconds) => g.act('advance', { seconds });
      const target = T().enemies.enemies.find((enemy) => enemy.kind === 'slime' && enemy.size === 'small' && enemy.alive);
      g.act('testPlaceHero', { x: target.x - 1.25, z: target.z, facing: Math.PI / 2 });
      g.act('attack');
      advance(0.02);
      let guard = 0;
      while (T().combat.killCount < 2 && guard < 100) {
        advance(0.02);
        guard += 1;
      }
      const enemies = T().enemies;
      const aliveSmalls = enemies.enemies.filter((enemy) => enemy.kind === 'slime' && enemy.size === 'small' && enemy.alive);
      return { enemies, combat: T().combat, aliveSmalls };
    });

    // One swing can cleave both splitlings; either way no new slimes appear.
    expect(second.combat.killCount).toBeGreaterThanOrEqual(2);
    expect(second.combat.killCount).toBeLessThanOrEqual(3);
    expect(second.enemies.eventCounts.slimeSplit).toBe(1);
    expect(second.aliveSmalls.length).toBeLessThanOrEqual(1);
    expect(second.enemies.enemies.filter((enemy) => enemy.kind === 'slime')).toHaveLength(3);

    assertClean(diag);
  });

  test('a slime hops slowly toward the hero, squashes a telegraphed slam, hits, and never overlaps', async ({ page }) => {
    test.setTimeout(60_000);
    const diag = await openTestRoom(page);
    await page.waitForTimeout(350);

    const result = await page.evaluate(() => {
      const g = window.__game;
      const T = () => g.telemetry();
      const advance = (seconds) => g.act('advance', { seconds });
      g.act('testClearEnemies');
      g.act('testPlaceHero', { x: 0, z: 0, facing: 0 });
      g.act('testSpawnEnemy', { kind: 'slime', size: 'big', x: 0, z: 2.6, hp: 3, attackCooldown: 0 });
      const startDistance = Math.hypot(T().enemies.enemies[0].x, T().enemies.enemies[0].z);
      const seenStates = new Set();
      let minDistance = Infinity;
      let sawHop = false;
      let minGap = Infinity;
      let free = true;
      for (let i = 0; i < 220; i += 1) {
        advance(0.02);
        const enemy = T().enemies.enemies[0];
        if (!enemy) continue;
        seenStates.add(enemy.state);
        if (enemy.hopTime > 0) sawHop = true;
        const hero = g.state().hero;
        const distance = Math.hypot(enemy.x - hero.x, enemy.z - hero.z);
        minDistance = Math.min(minDistance, distance);
        minGap = Math.min(minGap, distance - (enemy.radius + 0.26));
        if (!g.act('testPointFree', { x: enemy.x, z: enemy.z, r: 0.4 }).result) free = false;
      }
      return {
        startDistance,
        minDistance,
        sawHop,
        seenStates: [...seenStates],
        minGap,
        free,
        hero: g.state().hero,
        events: T().enemies.eventCounts,
        enemy: T().enemies.enemies[0],
      };
    });

    expect(result.sawHop).toBe(true);
    expect(result.minDistance).toBeLessThan(result.startDistance - 1.0);
    for (const state of ['windup', 'swing', 'recover']) {
      expect(result.seenStates, `missing state ${state}`).toContain(state);
    }
    expect(result.events.enemyWindup).toBeGreaterThanOrEqual(2);
    expect(result.events.enemySwing).toBeGreaterThanOrEqual(2);
    expect(result.events.enemyAttackHit).toBeGreaterThanOrEqual(1);
    expect(result.hero.hp).toBeLessThan(4);
    expect(result.hero.hp).toBeGreaterThan(0);
    expect(result.free).toBe(true);
    expect(result.minGap).toBeGreaterThan(-0.03);
    expect(result.enemy.alive).toBe(true);
    assertClean(diag);
  });

  test('renders a big slime and its splitlings with glowing cores and telegraph rings', async ({ page }) => {
    test.setTimeout(60_000);
    const diag = await openTestRoom(page);
    await page.waitForTimeout(350);
    const info = await page.evaluate(() => {
      const g = window.__game;
      g.act('testClearEnemies');
      g.act('testPlaceHero', { x: -1.6, z: 0, facing: Math.PI / 2 });
      g.act('testSpawnEnemy', { kind: 'slime', size: 'big', x: 0.4, z: 0.5, hp: 3, attackCooldown: 0 });
      g.act('testSpawnEnemy', { kind: 'slime', size: 'small', x: 0.6, z: -0.8, hp: 1, attackCooldown: 99 });
      let guard = 0;
      while (!g.telemetry().enemies.enemies.some((enemy) => enemy.state === 'windup') && guard < 120) {
        g.act('advance', { seconds: 0.02 });
        guard += 1;
      }
      g.act('advance', { seconds: 0.12 });
      return g.telemetry().enemies;
    });
    await captureScreenshot(page, 'enemies-slimes-1280x720.png');
    expect(info.enemies.some((enemy) => enemy.kind === 'slime' && enemy.state === 'windup')).toBe(true);
    assertClean(diag);
  });
});
