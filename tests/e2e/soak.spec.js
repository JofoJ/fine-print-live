import { test, expect } from 'playwright/test';
import {
  assertClean,
  attachDiagnostics,
  fileUrl,
  openFile,
} from './helpers.js';

test.describe('attract-mode hardening and soak', () => {
  test('ten-minute unattended soak completes with depths, bosses, purchases, and natural death/restart', async ({ page }) => {
    test.setTimeout(180_000);
    const diag = await openFile(page, { query: '?seed=soak-b', ai: true });

    const result = await page.evaluate(() => {
      const g = window.__game;
      const T = () => g.telemetry();
      let last = g.state();
      let lastRunSeed = last.runSeed;
      let lastDepth = last.depth;
      let deaths = 0;
      let restarts = 0;
      let maxDepth = last.depth;
      let sawBoss = false;
      let sawBossKill = false;
      let maxEnemies = 0;
      let maxPickups = 0;
      let maxCombatTargets = 0;
      let maxDebris = 0;
      let maxProgressAge = 0;
      let offFloor = 0;
      const floors = [];
      let floorStart = 0;
      const beatsSeen = new Set();
      for (let i = 0; i < 2400; i += 1) {
        g.act('advance', { seconds: 0.25 });
        const state = g.state();
        const t = T();
        if (state.gameState === 'deathCard' && last.gameState !== 'deathCard') deaths += 1;
        if (state.runSeed !== lastRunSeed) {
          restarts += 1;
          lastRunSeed = state.runSeed;
        }
        if (state.depth > lastDepth) {
          floors.push({ from: lastDepth, to: state.depth, duration: Number((state.time - floorStart).toFixed(2)) });
          floorStart = state.time;
          lastDepth = state.depth;
        }
        if (state.depth > maxDepth) maxDepth = state.depth;
        if (state.boss) {
          sawBoss = true;
        } else if (sawBoss) {
          sawBossKill = true;
          sawBoss = false;
        }
        if (i % 4 === 0) {
          const at = g.act('testWorldAt', { x: state.hero.x, z: state.hero.z }).result;
          if (!at.floor) offFloor += 1;
        }
        for (const beat of Object.keys(state.beats ?? {})) beatsSeen.add(beat);
        if (t.enemies.count > maxEnemies) maxEnemies = t.enemies.count;
        const pickups = t.pickups.coinCount + t.pickups.potionCount + (t.pickups.keyPresent ? 1 : 0);
        if (pickups > maxPickups) maxPickups = pickups;
        if (t.combat.targetCount > maxCombatTargets) maxCombatTargets = t.combat.targetCount;
        if (t.vfx.activeDebris > maxDebris) maxDebris = t.vfx.activeDebris;
        if (t.ai.maxProgressAge > maxProgressAge) maxProgressAge = t.ai.maxProgressAge;
        last = state;
      }
      const state = g.state();
      const t = T();
      return {
        state,
        ai: t.ai,
        progression: t.progression,
        pickups: t.pickups,
        combat: t.combat,
        floors,
        deaths,
        restarts,
        maxDepth,
        sawBossKill,
        maxEnemies,
        maxPickups,
        maxCombatTargets,
        maxDebris,
        maxProgressAge,
        offFloor,
        beatsSeen: [...beatsSeen],
      };
    });

    expect(result.state.time).toBeGreaterThanOrEqual(600);
    expect(result.offFloor).toBe(0);
    expect(result.maxDepth).toBeGreaterThanOrEqual(2);
    expect(result.sawBossKill).toBe(true);
    expect(result.progression.purchases).toBeGreaterThanOrEqual(1);
    expect(result.deaths).toBeGreaterThanOrEqual(1);
    expect(result.restarts).toBeGreaterThanOrEqual(1);
    expect(result.state.gameState).toBe('playing');
    expect(typeof result.state.goal).toBe('string');
    for (const beat of ['descend', 'boss', 'purchase', 'chest', 'key', 'unlock', 'potion']) {
      expect(result.beatsSeen, `missing soak beat ${beat}`).toContain(beat);
    }
    expect(result.ai.watchdogTriggers).toBeLessThanOrEqual(2);
    expect(result.ai.stuckEvents).toBeLessThanOrEqual(2);
    expect(result.ai.oscillationEvents).toBeLessThanOrEqual(6);
    expect(result.maxProgressAge).toBeLessThan(6.1);
    expect(result.maxEnemies).toBeLessThanOrEqual(80);
    expect(result.maxPickups).toBeLessThanOrEqual(64);
    expect(result.maxCombatTargets).toBeLessThanOrEqual(90);
    expect(result.maxDebris).toBeLessThanOrEqual(200);
    expect(result.floors.length).toBeGreaterThanOrEqual(2);

    assertClean(diag);
  });

  test('different seeds produce different attract trajectories while both stay healthy', async ({ page }) => {
    test.setTimeout(90_000);
    const diag = attachDiagnostics(page);
    const seeds = ['fresh-4', 'fresh-5', 'showcase-c'];
    const snapshots = [];
    const base = fileUrl().split('?')[0];
    for (const seed of seeds) {
      await page.goto(`${base}?seed=${seed}&ai=1`, { waitUntil: 'load' });
      const snap = await page.evaluate(() => {
        const g = window.__game;
        const T = () => g.telemetry();
        let maxProgressAge = 0;
        for (let i = 0; i < 160; i += 1) {
          g.act('advance', { seconds: 0.25 });
          maxProgressAge = Math.max(maxProgressAge, g.state().progressAge);
        }
        const state = g.state();
        const t = T();
        return {
          time: Number(state.time.toFixed(2)),
          x: Number(state.hero.x.toFixed(2)),
          z: Number(state.hero.z.toFixed(2)),
          depth: state.depth,
          gold: state.gold,
          slain: state.slain,
          goal: state.goal,
          beats: { ...state.beats },
          visitedRooms: t.ai.visitedRooms,
          watchdogTriggers: t.ai.watchdogTriggers,
          stuckEvents: t.ai.stuckEvents,
          oscillationEvents: t.ai.oscillationEvents,
          maxProgressAge,
          maxEnemies: t.enemies.count,
          maxPickups: t.pickups.coinCount + t.pickups.potionCount,
        };
      });
      snapshots.push({ seed, ...snap });
    }

    for (const snap of snapshots) {
      expect(snap.depth).toBeGreaterThanOrEqual(1);
      expect(snap.slain + snap.gold).toBeGreaterThan(0);
      expect(snap.watchdogTriggers).toBeLessThanOrEqual(1);
      expect(snap.stuckEvents).toBeLessThanOrEqual(2);
      expect(snap.oscillationEvents).toBeLessThanOrEqual(3);
      expect(snap.maxProgressAge).toBeLessThan(6.1);
      expect(snap.maxEnemies).toBeLessThanOrEqual(80);
      expect(snap.maxPickups).toBeLessThanOrEqual(64);
      expect(typeof snap.goal).toBe('string');
      expect(Object.keys(snap.beats).length).toBeGreaterThanOrEqual(2);
    }

    // Not the same deterministic route/behaviour across seeds.
    const positions = new Set(snapshots.map((snap) => `${snap.x.toFixed(1)},${snap.z.toFixed(1)}`));
    const beatSignatures = new Set(snapshots.map((snap) => JSON.stringify(snap.beats)));
    expect(positions.size).toBeGreaterThanOrEqual(2);
    expect(beatSignatures.size).toBeGreaterThanOrEqual(2);

    assertClean(diag);
  });
});
