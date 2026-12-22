import { test, expect } from 'playwright/test';
import { assertClean, openFile, openTestRoom } from './helpers.js';

const BOSSES = ['bone-colossus', 'flood-warden', 'forge-tyrant'];

async function runFixtureCombat(page, { enemies, seconds, potions = 0, hp = null }) {
  return page.evaluate(({ enemies, seconds, potions, hp }) => {
    const g = window.__game;
    const T = () => g.telemetry();
    g.act('testPlaceHero', { x: 0, z: 0, facing: 0 });
    if (potions > 0) {
      for (let i = 0; i < potions; i += 1) {
        const angle = (i / potions) * Math.PI * 2;
        g.act('testSpawnPotion', { x: Math.cos(angle) * 0.35, z: Math.sin(angle) * 0.35 });
      }
      g.act('advance', { seconds: 0.6 });
    }
    if (hp !== null) g.act('testSetHeroHp', { hp });
    for (const enemy of enemies) g.act('testSpawnEnemy', enemy);
    const steps = Math.round(seconds * 10);
    for (let i = 0; i < steps; i += 1) g.act('advance', { seconds: 0.1 });
    const t = T();
    const state = g.state();
    return {
      state,
      ai: t.ai,
      combat: t.combat,
      enemies: t.enemies,
      movement: t.movement,
      pickups: t.pickups,
    };
  }, { enemies, seconds, potions, hp });
}

test.describe('attract-mode AI combat policy', () => {
  test('skeleton: baits, dodges, flanks, and kills without trading into the guard', async ({ page }) => {
    test.setTimeout(60_000);
    const diag = await openTestRoom(page, { ai: true });
    const result = await runFixtureCombat(page, {
      enemies: [{ kind: 'skeleton', x: 1.5, z: 0, hp: 8, attackCooldown: 0 }],
      seconds: 14,
    });

    expect(result.state.gameState).toBe('playing');
    expect(result.state.slain).toBe(1);
    expect(result.enemies.aliveCount).toBe(0);
    expect(result.state.hero.hp).toBe(result.state.hero.maxHp);
    expect(result.combat.killCount).toBe(1);
    expect(result.combat.hitCount).toBeGreaterThanOrEqual(6);
    expect(result.combat.blockedCount).toBeGreaterThan(0);
    expect(result.enemies.eventCounts.enemyAttackHit).toBe(0);
    expect(result.ai.dodgePresses).toBeGreaterThanOrEqual(3);
    expect(result.ai.lastDodgeReason).toBe('skeleton-windup');
    expect(result.ai.attackStarts).toBeGreaterThan(0);
    expect(result.ai.watchdogTriggers).toBe(0);
    expect(result.ai.stuckEvents).toBe(0);

    assertClean(diag);
  });

  test('rat pack: spaces the pack, dodges dashes, and sweeps them with the torch', async ({ page }) => {
    test.setTimeout(60_000);
    const diag = await openTestRoom(page, { ai: true });
    const result = await runFixtureCombat(page, {
      enemies: [
        { kind: 'rat', x: 2, z: 0, hp: 2, attackCooldown: 0 },
        { kind: 'rat', x: -1.5, z: 1.2, hp: 2, attackCooldown: 0 },
        { kind: 'rat', x: 0.5, z: -1.8, hp: 2, attackCooldown: 0 },
        { kind: 'rat', x: -0.6, z: -1.6, hp: 2, attackCooldown: 0 },
      ],
      seconds: 15,
    });

    expect(result.state.gameState).toBe('playing');
    expect(result.state.slain).toBe(4);
    expect(result.enemies.aliveCount).toBe(0);
    expect(result.state.hero.hp).toBeGreaterThanOrEqual(result.state.hero.maxHp - 1);
    expect(result.enemies.eventCounts.torchRecoil).toBeGreaterThan(0);
    expect(result.enemies.eventCounts.enemyAttackHit).toBeLessThanOrEqual(1);
    expect(result.ai.dodgePresses).toBeGreaterThanOrEqual(1);
    expect(result.ai.lastDodgeReason).toMatch(/rat/);
    expect(result.ai.stuckEvents).toBe(0);

    assertClean(diag);
  });

  test('slime: kills the big slime, cleans up both splitlings, and stops cleanly', async ({ page }) => {
    test.setTimeout(60_000);
    const diag = await openTestRoom(page, { ai: true });
    const result = await runFixtureCombat(page, {
      enemies: [{ kind: 'slime', x: 1.5, z: 0, attackCooldown: 0 }],
      seconds: 8,
    });

    expect(result.state.gameState).toBe('playing');
    expect(result.state.slain).toBe(3);
    expect(result.enemies.aliveCount).toBe(0);
    expect(result.enemies.count).toBe(3);
    expect(result.enemies.eventCounts.slimeSplit).toBe(1);
    expect(result.state.hero.hp).toBe(result.state.hero.maxHp);
    expect(result.combat.killCount).toBe(3);
    expect(result.combat.hitCount).toBeGreaterThanOrEqual(3);
    expect(result.ai.watchdogTriggers).toBe(0);
    expect(result.ai.stuckEvents).toBe(0);

    assertClean(diag);
  });

  for (const boss of BOSSES) {
    test(`${boss}: reads telegraphs, dodges, survives, and kills the boss`, async ({ page }) => {
      test.setTimeout(60_000);
      const diag = await openTestRoom(page, { ai: true });
      const result = await runFixtureCombat(page, {
        enemies: [{ kind: boss, x: 2, z: 0, hp: 12, attackCooldown: 0 }],
        seconds: 25,
      });

      expect(result.state.gameState).toBe('playing');
      expect(result.state.hero.hp).toBe(result.state.hero.maxHp);
      expect(result.enemies.aliveCount).toBe(0);
      expect(result.enemies.eventCounts.bossPhase).toBeGreaterThanOrEqual(1);
      expect(result.enemies.eventCounts.enemyAttackHit).toBe(0);
      expect(result.combat.killCount).toBeGreaterThanOrEqual(1);
      expect(result.ai.dodgePresses).toBeGreaterThanOrEqual(2);
      expect(result.ai.lastDodgeReason).toBe('boss-attack');
      expect(result.ai.stuckEvents).toBe(0);
      expect(result.ai.watchdogTriggers).toBe(0);

      assertClean(diag);
    });
  }

  test('low health: retreats from threats, drinks a potion, and returns to the fight', async ({ page }) => {
    test.setTimeout(60_000);
    const diag = await openTestRoom(page, { ai: true });
    const result = await runFixtureCombat(page, {
      enemies: [
        { kind: 'rat', x: 2, z: 0, attackCooldown: 0 },
        { kind: 'rat', x: -2, z: 0, attackCooldown: 0 },
      ],
      potions: 2,
      hp: 1,
      seconds: 6,
    });

    expect(result.state.gameState).toBe('playing');
    expect(result.pickups.potionsCollected).toBe(2);
    expect(result.ai.potionPresses).toBeGreaterThanOrEqual(1);
    expect(result.ai.potionsRetreats).toBeGreaterThanOrEqual(1);
    expect(result.ai.lastHealReason).toBe('drink');
    expect(result.state.hero.hp).toBeGreaterThan(1);
    expect(result.state.hero.potions).toBeLessThan(2);
    expect(result.state.hero.hp).toBeLessThanOrEqual(result.state.hero.maxHp);

    assertClean(diag);
  });

  test('five-minute unattended run survives, uses combat tactics, kills a boss, and progresses', async ({ page }) => {
    test.setTimeout(150_000);
    const diag = await openFile(page, { query: '?seed=ai-core-test', ai: true });

    const result = await page.evaluate(() => {
      const g = window.__game;
      const T = () => g.telemetry();
      let last = g.state();
      let lastDepth = last.depth;
      let maxDepth = last.depth;
      let deaths = 0;
      let sawBoss = false;
      let sawBossKill = false;
      let sawTorchRecoil = false;
      let sawCombo = false;
      let maxStep = 0;
      for (let i = 0; i < 1200; i += 1) {
        g.act('advance', { seconds: 0.25 });
        const state = g.state();
        const t = T();
        maxDepth = Math.max(maxDepth, state.depth);
        if (state.depth > lastDepth) lastDepth = state.depth;
        if (state.gameState === 'deathCard' && last.gameState !== 'deathCard') deaths += 1;
        if (state.boss) sawBoss = true;
        else if (sawBoss) {
          sawBossKill = true;
          sawBoss = false;
        }
        if (t.enemies.eventCounts.torchRecoil > 0) sawTorchRecoil = true;
        if (t.combat.comboCounts[1] > 0 || t.combat.comboCounts[2] > 0) sawCombo = true;
        if (state.depth === last.depth) {
          const step = Math.hypot(state.hero.x - last.hero.x, state.hero.z - last.hero.z);
          maxStep = Math.max(maxStep, step);
        }
        last = state;
      }
      const t = T();
      return {
        state: g.state(),
        ai: t.ai,
        combat: t.combat,
        progression: t.progression,
        pickups: t.pickups,
        maxDepth,
        deaths,
        sawBossKill,
        sawTorchRecoil,
        sawCombo,
        maxStep,
      };
    });

    expect(result.state.time).toBeGreaterThanOrEqual(300);
    expect(result.state.gameState).toBe('playing');
    expect(result.deaths).toBe(0);
    expect(result.maxDepth).toBeGreaterThanOrEqual(3);
    expect(result.sawBossKill).toBe(true);
    expect(result.state.slain).toBeGreaterThan(80);
    expect(result.state.gold).toBeGreaterThan(0);
    expect(result.progression.purchases).toBeGreaterThanOrEqual(3);
    expect(result.pickups.keysCollected).toBeGreaterThanOrEqual(3);
    expect(result.combat.killCount).toBeGreaterThan(50);
    expect(result.combat.hitCount).toBeGreaterThan(60);
    expect(result.sawCombo).toBe(true);
    expect(result.sawTorchRecoil).toBe(true);
    expect(result.ai.dodgePresses).toBeGreaterThanOrEqual(10);
    expect(result.ai.guardBrokenSeen).toBeGreaterThanOrEqual(1);
    expect(result.ai.trapAvoids).toBeGreaterThanOrEqual(1);
    expect(result.ai.maxProgressAge).toBeLessThan(6.1);
    expect(result.ai.watchdogTriggers).toBeLessThanOrEqual(2);
    expect(result.ai.stuckEvents).toBeLessThanOrEqual(2);
    expect(result.ai.oscillationEvents).toBeLessThanOrEqual(3);
    expect(result.maxStep).toBeLessThan(2.0);

    assertClean(diag);
  });
});
