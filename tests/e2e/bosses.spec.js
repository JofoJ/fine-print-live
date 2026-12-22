import { test, expect } from 'playwright/test';
import { assertClean, captureScreenshot, openTestRoom } from './helpers.js';

test.describe('bosses', () => {
  test('Bone Colossus: health data, three telegraphed attacks, phase two, and death drops', async ({ page }) => {
    test.setTimeout(90_000);
    const diag = await openTestRoom(page);
    await page.waitForTimeout(350);

    const result = await page.evaluate(() => {
      const g = window.__game;
      const T = () => g.telemetry();
      const advance = (seconds) => g.act('advance', { seconds });
      g.act('testClearEnemies');
      g.act('testSetHeroHp', { hp: 4 });
      g.act('testPlaceHero', { x: 0, z: -1.0, facing: 0 });
      const spawned = g.act('testSpawnEnemy', { kind: 'bone-colossus', x: 0, z: 1.8, hp: 16, attackCooldown: 0 }).result;
      const initialBoss = g.state().boss;
      const seenAttacks = [];
      let sawTelegraph = false;
      let maxTelegraphRadius = 0;
      let guard = 0;
      while (seenAttacks.length < 3 && guard < 1200) {
        advance(0.02);
        guard += 1;
        const boss = T().enemies.enemies.find((enemy) => enemy.boss);
        if (!boss) break;
        if (boss.attackName && !seenAttacks.includes(boss.attackName)) seenAttacks.push(boss.attackName);
        if (boss.state === 'windup' && boss.telegraph > 0.2) {
          sawTelegraph = true;
          maxTelegraphRadius = Math.max(maxTelegraphRadius, boss.telegraphRadius);
        }
        if (g.state().hero.hp <= 2) g.act('testSetHeroHp', { hp: 4 });
      }
      const beforePhase = g.state().boss;
      g.act('testSetEnemyHp', { id: spawned.id, hp: 8 });
      advance(0.4);
      const phase2 = { boss: g.state().boss, events: T().enemies.eventCounts };

      // Wait for a safe beat, drop the boss to 1 HP, and land the killing blow.
      guard = 0;
      let boss = T().enemies.enemies.find((enemy) => enemy.boss);
      while (boss && !['chase', 'recover'].includes(boss.state) && guard < 300) {
        advance(0.02);
        guard += 1;
        boss = T().enemies.enemies.find((enemy) => enemy.boss);
        if (g.state().hero.hp <= 2) g.act('testSetHeroHp', { hp: 4 });
      }
      g.act('testSetEnemyHp', { id: spawned.id, hp: 1 });
      boss = T().enemies.enemies.find((enemy) => enemy.boss);
      g.act('testSetHeroHp', { hp: 4 });
      g.act('testPlaceHero', { x: boss.x - 1.95, z: boss.z, facing: Math.PI / 2 });
      g.act('attack');
      advance(0.02);
      let swing = 0;
      while (T().combat.killCount < 1 && swing < 120) {
        advance(0.02);
        swing += 1;
      }
      advance(0.05);
      return {
        spawned,
        initialBoss,
        seenAttacks,
        sawTelegraph,
        maxTelegraphRadius,
        beforePhase,
        phase2,
        killed: {
          combat: T().combat,
          enemies: T().enemies,
          pickups: T().pickups,
          vfx: T().vfx,
          state: g.state(),
        },
      };
    });

    expect(result.spawned.boss).toBe(true);
    expect(result.spawned.bossName).toBe('Bone Colossus');
    expect(result.initialBoss.name).toBe('Bone Colossus');
    expect(result.initialBoss.maxHp).toBe(16);
    expect(result.initialBoss.hp).toBe(16);
    expect(result.initialBoss.phase).toBe(1);
    expect(result.initialBoss.enraged).toBe(false);

    expect(result.seenAttacks.sort()).toEqual(['cleave', 'quake', 'slam']);
    expect(result.sawTelegraph).toBe(true);
    expect(result.maxTelegraphRadius).toBeGreaterThanOrEqual(3.1);

    expect(result.beforePhase.phase).toBe(1);
    expect(result.phase2.boss.phase).toBe(2);
    expect(result.phase2.boss.enraged).toBe(true);
    expect(result.phase2.boss.hp).toBe(8);
    expect(result.phase2.events.bossPhase).toBe(1);

    expect(result.killed.combat.killCount).toBe(1);
    expect(result.killed.enemies.eventCounts.enemyKilled).toBe(1);
    expect(result.killed.state.boss).toBeNull();
    expect(result.killed.enemies.aliveCount).toBe(0);
    expect(result.killed.pickups.coinsCollected + result.killed.pickups.coinCount).toBeGreaterThanOrEqual(8);
    expect(result.killed.vfx.debris.bone.active).toBeGreaterThanOrEqual(10);
    expect(result.killed.vfx.debris.goo.active).toBeGreaterThanOrEqual(6);

    await captureScreenshot(page, 'boss-bone-colossus-1280x720.png');
    assertClean(diag);
  });

  test('Flood Warden: thrust, whirl, tide-slam summon, and phase two', async ({ page }) => {
    test.setTimeout(90_000);
    const diag = await openTestRoom(page);
    await page.waitForTimeout(350);

    const result = await page.evaluate(() => {
      const g = window.__game;
      const T = () => g.telemetry();
      const advance = (seconds) => g.act('advance', { seconds });
      g.act('testClearEnemies');
      g.act('testSetHeroHp', { hp: 4 });
      g.act('testPlaceHero', { x: 0, z: 0, facing: 0 });
      const spawned = g.act('testSpawnEnemy', { kind: 'flood-warden', x: 0, z: 2.2, hp: 20, attackCooldown: 0 }).result;
      const seenAttacks = [];
      let maxSmallSlimes = 0;
      let guard = 0;
      while ((seenAttacks.length < 3 || maxSmallSlimes < 1) && guard < 1800) {
        advance(0.02);
        guard += 1;
        const boss = T().enemies.enemies.find((enemy) => enemy.boss);
        if (!boss) break;
        if (boss.attackName && !seenAttacks.includes(boss.attackName)) seenAttacks.push(boss.attackName);
        const smalls = T().enemies.enemies.filter((enemy) => enemy.kind === 'slime' && enemy.size === 'small' && enemy.alive);
        maxSmallSlimes = Math.max(maxSmallSlimes, smalls.length);
        if (g.state().hero.hp <= 2) g.act('testSetHeroHp', { hp: 4 });
      }
      const beforePhase = g.state().boss;
      g.act('testSetEnemyHp', { id: spawned.id, hp: 10 });
      advance(0.4);
      const phase2 = { boss: g.state().boss, events: T().enemies.eventCounts };
      return { spawned, seenAttacks, maxSmallSlimes, beforePhase, phase2, enemies: T().enemies };
    });

    expect(result.spawned.bossName).toBe('Flood Warden');
    expect(result.beforePhase.maxHp).toBe(20);
    expect(result.seenAttacks.sort()).toEqual(['thrust', 'tide-slam', 'whirl']);
    expect(result.maxSmallSlimes).toBeGreaterThanOrEqual(1);
    expect(result.phase2.boss.phase).toBe(2);
    expect(result.phase2.boss.enraged).toBe(true);
    expect(result.phase2.events.bossPhase).toBe(1);
    expect(result.enemies.eventCounts.enemyWindup).toBeGreaterThanOrEqual(3);
    expect(result.enemies.eventCounts.enemySwing).toBeGreaterThanOrEqual(3);

    await captureScreenshot(page, 'boss-flood-warden-1280x720.png');
    assertClean(diag);
  });

  test('Forge Tyrant: hammer, charging attack, ember fan, phase two, and depth rotation', async ({ page }) => {
    test.setTimeout(90_000);
    const diag = await openTestRoom(page);
    await page.waitForTimeout(350);

    const result = await page.evaluate(() => {
      const g = window.__game;
      const T = () => g.telemetry();
      const advance = (seconds) => g.act('advance', { seconds });
      g.act('testClearEnemies');
      g.act('testSetHeroHp', { hp: 4 });
      g.act('testPlaceHero', { x: 0, z: -0.8, facing: 0 });
      const spawned = g.act('testSpawnEnemy', { kind: 'forge-tyrant', x: 0, z: 2.6, hp: 24, attackCooldown: 0 }).result;
      const seenAttacks = [];
      let maxChargeMove = 0;
      let chargeStart = null;
      let guard = 0;
      while ((seenAttacks.length < 3 || maxChargeMove < 0.8) && guard < 2000) {
        advance(0.02);
        guard += 1;
        const boss = T().enemies.enemies.find((enemy) => enemy.boss);
        if (!boss) break;
        if (boss.attackName && !seenAttacks.includes(boss.attackName)) seenAttacks.push(boss.attackName);
        if (boss.attackName === 'charge' && boss.state === 'swing') {
          if (!chargeStart) chargeStart = { x: boss.x, z: boss.z };
          maxChargeMove = Math.max(maxChargeMove, Math.hypot(boss.x - chargeStart.x, boss.z - chargeStart.z));
        } else {
          chargeStart = null;
        }
        if (g.state().hero.hp <= 2) g.act('testSetHeroHp', { hp: 4 });
      }
      const beforePhase = g.state().boss;
      g.act('testSetEnemyHp', { id: spawned.id, hp: 12 });
      advance(0.4);
      const phase2 = { boss: g.state().boss, events: T().enemies.eventCounts };
      const rotation = [1, 2, 3, 6, 9, 12, 15, 18].map((depth) => g.act('testBossForDepth', { depth }).result);
      return { spawned, seenAttacks, maxChargeMove, beforePhase, phase2, rotation, enemies: T().enemies };
    });

    expect(result.spawned.bossName).toBe('Forge Tyrant');
    expect(result.beforePhase.maxHp).toBe(24);
    expect(result.seenAttacks.sort()).toEqual(['charge', 'ember-fan', 'hammer']);
    expect(result.maxChargeMove).toBeGreaterThan(0.6);
    expect(result.phase2.boss.phase).toBe(2);
    expect(result.phase2.boss.enraged).toBe(true);
    expect(result.phase2.events.bossPhase).toBe(1);
    expect(result.enemies.eventCounts.enemyWindup).toBeGreaterThanOrEqual(3);
    expect(result.enemies.eventCounts.enemySwing).toBeGreaterThanOrEqual(3);

    const expectedKinds = [null, null, 'bone-colossus', 'flood-warden', 'forge-tyrant', 'bone-colossus', 'flood-warden', 'forge-tyrant'];
    expect(result.rotation.map((entry) => entry.kind)).toEqual(expectedKinds);

    await captureScreenshot(page, 'boss-forge-tyrant-1280x720.png');
    assertClean(diag);
  });
});
