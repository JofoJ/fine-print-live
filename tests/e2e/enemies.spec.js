import { test, expect } from 'playwright/test';
import { assertClean, captureScreenshot, openFile, openTestRoom } from './helpers.js';

test.describe('enemy framework and skeletons', () => {
  test('populates every room with active skeletons that notice, approach, telegraph, and attack the hero', async ({ page }) => {
    test.setTimeout(60_000);
    const diag = await openFile(page, { query: '?seed=enemy-test' });
    await page.waitForTimeout(600);

    const result = await page.evaluate(() => {
      const g = window.__game;
      const before = g.telemetry();
      g.act('advance', { seconds: 1.8 });
      const after = g.telemetry();
      const alive = after.enemies.enemies.filter((enemy) => enemy.alive);
      const free = alive.map((enemy) => g.act('testPointFree', { x: enemy.x, z: enemy.z, r: 0.42 }).result);
      const hero = g.state().hero;
      const gaps = alive.map((enemy) => Math.hypot(enemy.x - hero.x, enemy.z - hero.z) - (enemy.radius + 0.26));
      return {
        rooms: before.world.dungeon.rooms.map((room) => room.id),
        beforeEnemies: before.enemies,
        afterEnemies: after.enemies,
        afterHero: hero,
        afterCombat: after.combat,
        free,
        minGap: Math.min(...gaps),
      };
    });

    expect(result.beforeEnemies.count).toBeGreaterThanOrEqual(result.rooms.length * 2);
    for (const roomId of result.rooms) {
      const inRoom = result.beforeEnemies.enemies.filter((enemy) => enemy.roomId === roomId);
      expect(inRoom.some((enemy) => enemy.kind === 'skeleton')).toBe(true);
      expect(inRoom.some((enemy) => enemy.kind === 'rat')).toBe(true);
    }
    expect(result.beforeEnemies.enemies.every((enemy) => ['skeleton', 'rat', 'slime'].includes(enemy.kind) && enemy.alive)).toBe(true);

    expect(result.afterEnemies.eventCounts.enemyAggro).toBeGreaterThan(0);
    expect(result.afterEnemies.eventCounts.enemyWindup).toBeGreaterThan(0);
    expect(result.afterEnemies.eventCounts.enemySwing).toBeGreaterThan(0);
    expect(result.afterEnemies.eventCounts.enemyAttackHit).toBeGreaterThan(0);
    expect(result.afterEnemies.aggroCount).toBeGreaterThanOrEqual(2);
    expect(result.afterHero.hp).toBeLessThan(4);
    expect(result.afterEnemies.enemies.some((enemy) => ['chase', 'windup', 'swing', 'recover'].includes(enemy.state))).toBe(true);

    // Every enemy stays out of solid props and never overlaps the hero.
    expect(result.free.every(Boolean)).toBe(true);
    expect(result.minGap).toBeGreaterThan(-0.02);

    await captureScreenshot(page, 'enemies-dungeon-1280x720.png');
    assertClean(diag);
  });

  test('skeleton blocks frontal light hits, is hurt from the flank and by the heavy finisher, and dies with drops', async ({ page }) => {
    test.setTimeout(60_000);
    const diag = await openTestRoom(page);
    await page.waitForTimeout(350);

    const result = await page.evaluate(() => {
      const g = window.__game;
      const T = () => g.telemetry();
      const advance = (seconds) => g.act('advance', { seconds });
      const swingOnce = () => {
        g.act('attack');
        advance(0.02);
        let guard = 0;
        while (T().movement.attack && guard < 160) {
          advance(0.02);
          guard += 1;
        }
      };
      const enemyInfo = () => T().enemies.enemies[0];

      g.act('testClearEnemies');
      g.act('testClearDummies');
      g.act('testClearPickups');
      g.act('testPlaceHero', { x: -1.8, z: 0, facing: Math.PI / 2 });
      g.act('testSpawnEnemy', { kind: 'skeleton', x: 0, z: 0, hp: 6, attackCooldown: 99 });
      advance(0.5);
      const facingHero = enemyInfo();

      // Frontal light hit -> blocked, no damage.
      swingOnce();
      const afterBlock = { enemy: enemyInfo(), combat: T().combat, events: T().enemies.eventCounts };

      // Flank light hit -> damages. The skeleton walked toward the old hero
      // position, so place the hero 1.8 units to its east.
      const flankStart = enemyInfo();
      g.act('testPlaceHero', { x: flankStart.x + 1.8, z: flankStart.z, facing: -Math.PI / 2 });
      g.act('attack');
      advance(0.02);
      let guard = 0;
      while (T().combat.hitCount < 1 && guard < 80) {
        advance(0.02);
        guard += 1;
      }
      const afterFlank = { enemy: enemyInfo(), combat: T().combat, events: T().enemies.eventCounts };
      guard = 0;
      while (T().movement.attack && guard < 120) {
        advance(0.02);
        guard += 1;
      }

      // Face the skeleton from the front again, then land the full three-hit combo.
      const flanked = enemyInfo();
      g.act('testPlaceHero', { x: flanked.x - 1.8, z: flanked.z, facing: Math.PI / 2 });
      advance(0.7);
      const beforeCombo = enemyInfo();
      swingOnce();
      const afterBlock2 = { combat: T().combat, events: T().enemies.eventCounts, enemy: enemyInfo() };
      swingOnce();
      const afterBlock3 = { combat: T().combat, events: T().enemies.eventCounts, enemy: enemyInfo() };
      swingOnce();
      const afterHeavy = { combat: T().combat, events: T().enemies.eventCounts, enemy: enemyInfo() };

      // Guard is broken: three more swings (two lights + finisher) kill it.
      swingOnce();
      const afterKillCombo1 = { combat: T().combat, enemy: enemyInfo() };
      swingOnce();
      const afterKillCombo2 = { combat: T().combat, enemy: enemyInfo() };
      swingOnce();
      const afterKill = {
        combat: T().combat,
        events: T().enemies.eventCounts,
        enemy: enemyInfo(),
        pickups: T().pickups,
        vfx: T().vfx,
        gold: g.state().gold,
      };
      advance(2.0);
      const collected = { gold: g.state().gold, pickups: T().pickups };

      return {
        facingHero,
        afterBlock,
        afterFlank,
        beforeCombo,
        afterBlock2,
        afterBlock3,
        afterHeavy,
        afterKillCombo1,
        afterKillCombo2,
        afterKill,
        collected,
      };
    });

    expect(result.facingHero.aggro).toBe(true);
    expect(result.facingHero.guarding).toBe(true);

    // Frontal light hits are blocked.
    expect(result.afterBlock.enemy.hp).toBe(6);
    expect(result.afterBlock.combat.hitCount).toBe(0);
    expect(result.afterBlock.combat.blockedCount).toBe(1);
    expect(result.afterBlock.events.blocked).toBe(1);
    expect(result.afterBlock.enemy.alive).toBe(true);

    // Flank hit lands.
    expect(result.afterFlank.combat.hitCount).toBe(1);
    expect(result.afterFlank.enemy.hp).toBe(5);
    expect(result.afterFlank.enemy.state).toBe('stagger');
    expect(result.afterFlank.events.blocked).toBe(1);

    expect(result.beforeCombo.guarding).toBe(true);
    expect(result.afterBlock2.combat.blockedCount).toBe(2);
    expect(result.afterBlock2.enemy.hp).toBe(5);
    expect(result.afterBlock3.combat.blockedCount).toBe(3);
    expect(result.afterBlock3.enemy.hp).toBe(5);

    // Heavy finisher breaks the guard and deals 2 damage.
    expect(result.afterHeavy.events.guardBroken).toBe(1);
    expect(result.afterHeavy.combat.blockedCount).toBe(3);
    expect(result.afterHeavy.combat.hitCount).toBe(2);
    expect(result.afterHeavy.enemy.hp).toBe(3);
    expect(result.afterHeavy.enemy.guarding).toBe(false);
    expect(result.afterHeavy.enemy.guardBrokenTimer).toBeGreaterThan(0);
    expect(result.afterHeavy.enemy.state).toBe('stagger');
    expect(result.afterHeavy.combat.lastHit.heavy).toBe(true);
    expect(result.afterHeavy.combat.lastHit.guardBroken).toBe(true);

    // Broken guard stays open long enough to finish the kill.
    expect(result.afterKillCombo1.enemy.hp).toBe(2);
    expect(result.afterKillCombo2.enemy.hp).toBe(1);
    expect(result.afterKill.enemy.alive).toBe(false);
    expect(result.afterKill.enemy.hp).toBe(0);
    expect(result.afterKill.events.enemyKilled).toBe(1);
    expect(result.afterKill.combat.killCount).toBe(1);
    // Four coins spill on death; some may already have magnetized in during recovery.
    expect(result.afterKill.pickups.coinsCollected + result.afterKill.pickups.coinCount).toBeGreaterThanOrEqual(4);
    expect(result.afterKill.vfx.debris.bone.active).toBe(9);
    expect(result.collected.gold).toBeGreaterThanOrEqual(4);

    assertClean(diag);
  });

  test('skeleton telegraphs its wind-up, swings, and hits a stationary hero', async ({ page }) => {
    test.setTimeout(60_000);
    const diag = await openTestRoom(page);
    await page.waitForTimeout(350);

    const windup = await page.evaluate(() => {
      const g = window.__game;
      const advance = (seconds) => g.act('advance', { seconds });
      g.act('testClearEnemies');
      g.act('testPlaceHero', { x: 0, z: 0, facing: 0 });
      g.act('testSpawnEnemy', { kind: 'skeleton', x: 0, z: 1.15, hp: 3, attackCooldown: 0 });
      let guard = 0;
      while (g.telemetry().enemies.enemies[0]?.state !== 'windup' && guard < 80) {
        advance(0.02);
        guard += 1;
      }
      advance(0.2);
      return { enemy: g.telemetry().enemies.enemies[0], events: g.telemetry().enemies.eventCounts };
    });

    expect(windup.enemy.state).toBe('windup');
    expect(windup.enemy.telegraph).toBeGreaterThan(0.2);
    expect(windup.enemy.telegraph).toBeLessThan(1);
    expect(windup.enemy.guarding).toBe(false);
    expect(windup.events.enemyWindup).toBe(1);
    await captureScreenshot(page, 'enemy-skeleton-windup-1280x720.png');

    const result = await page.evaluate(() => {
      const g = window.__game;
      let guard = 0;
      while (g.telemetry().enemies.eventCounts.enemySwing < 1 && guard < 80) {
        g.act('advance', { seconds: 0.02 });
        guard += 1;
      }
      const swung = {
        enemy: g.telemetry().enemies.enemies[0],
        events: g.telemetry().enemies.eventCounts,
        hero: g.state().hero,
        hitPause: g.state().hitPause,
      };
      g.act('advance', { seconds: 1.2 });
      return {
        swung,
        recovered: {
          enemy: g.telemetry().enemies.enemies[0],
          hero: g.state().hero,
          combat: g.telemetry().combat,
        },
      };
    });

    expect(result.swung.events.enemySwing).toBeGreaterThanOrEqual(1);
    expect(result.swung.events.enemyAttackHit).toBeGreaterThanOrEqual(1);
    expect(result.swung.hero.hp).toBeLessThan(4);
    expect(['swing', 'recover', 'chase', 'windup']).toContain(result.swung.enemy.state);
    expect(result.recovered.enemy.alive).toBe(true);
    expect(result.recovered.hero.hp).toBeLessThan(4);

    assertClean(diag);
  });

  test('skeletons steer around props, stay collision-free, and never overlap each other or the hero', async ({ page }) => {
    test.setTimeout(60_000);
    const diag = await openTestRoom(page);
    await page.waitForTimeout(350);

    const result = await page.evaluate(() => {
      const g = window.__game;
      g.act('testClearEnemies');
      const startHero = { x: 1.0, z: -1.0 };
      g.act('testPlaceHero', { x: startHero.x, z: startHero.z, facing: 0 });
      g.act('testSpawnEnemy', { kind: 'skeleton', x: 5.0, z: 3.2, hp: 3, attackCooldown: 99 });
      g.act('testSpawnEnemy', { kind: 'skeleton', x: 5.05, z: 3.2, hp: 3, attackCooldown: 99 });
      const startDistances = g.telemetry().enemies.enemies.map((enemy) => Math.hypot(enemy.x - startHero.x, enemy.z - startHero.z));
      g.act('advance', { seconds: 4.0 });
      const enemies = g.telemetry().enemies.enemies;
      const hero = g.state().hero;
      const free = enemies.map((enemy) => g.act('testPointFree', { x: enemy.x, z: enemy.z, r: 0.42 }).result);
      const pairGap = Math.hypot(enemies[0].x - enemies[1].x, enemies[0].z - enemies[1].z) - 0.84;
      const heroGaps = enemies.map((enemy) => Math.hypot(enemy.x - hero.x, enemy.z - hero.z) - (enemy.radius + 0.26));
      const endDistances = enemies.map((enemy) => Math.hypot(enemy.x - startHero.x, enemy.z - startHero.z));
      return { startDistances, endDistances, enemies, free, pairGap, heroGaps, hero };
    });

    expect(result.enemies).toHaveLength(2);
    expect(result.free.every(Boolean)).toBe(true);
    expect(result.pairGap).toBeGreaterThan(-0.03);
    expect(Math.min(...result.heroGaps)).toBeGreaterThan(-0.03);
    for (let i = 0; i < 2; i += 1) {
      expect(result.endDistances[i]).toBeLessThan(result.startDistances[i] - 2.5);
    }
    assertClean(diag);
  });
});
