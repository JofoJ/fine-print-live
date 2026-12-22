import { test, expect } from 'playwright/test';
import {
  assertClean,
  attachDiagnostics,
  fileUrl,
  openFile,
} from './helpers.js';

test.describe('attract-mode AI core', () => {
  test('default boot runs AI on attract mode through real hero physics without teleporting', async ({ page }) => {
    test.setTimeout(90_000);
    const diag = attachDiagnostics(page);
    await page.goto(`${fileUrl()}?seed=ai-core-test`, { waitUntil: 'load' });

    const result = await page.evaluate(() => {
      const g = window.__game;
      const T = () => g.telemetry();
      const initial = { state: g.state(), ai: T().ai };
      let last = g.state();
      let maxStep = 0;
      let moved = 0;
      let offFloor = 0;
      let maxProgressAge = 0;
      for (let i = 0; i < 400; i += 1) {
        g.act('advance', { seconds: 0.05 });
        const state = g.state();
        const hero = state.hero;
        if (state.depth === last.depth) {
          const step = Math.hypot(hero.x - last.hero.x, hero.z - last.hero.z);
          maxStep = Math.max(maxStep, step);
          moved += step;
        }
        if (i % 4 === 0) {
          const at = g.act('testWorldAt', { x: hero.x, z: hero.z }).result;
          if (!at.floor) offFloor += 1;
        }
        maxProgressAge = Math.max(maxProgressAge, state.progressAge);
        last = state;
      }
      const t = T();
      return {
        initial,
        final: {
          state: g.state(),
          ai: t.ai,
          combat: t.combat,
          enemiesAlive: t.enemies.aliveCount,
        },
        maxStep,
        moved,
        offFloor,
        maxProgressAge,
      };
    });

    expect(result.initial.state.mode).toBe('attract');
    expect(result.initial.ai.enabled).toBe(true);
    expect(result.initial.ai.active).toBe(true);

    expect(result.moved).toBeGreaterThan(2);
    expect(result.maxStep).toBeLessThan(0.42);
    expect(result.offFloor).toBe(0);

    expect(result.final.state.mode).toBe('attract');
    expect(result.final.state.goal).not.toBe('idle');
    expect(result.final.ai.active).toBe(true);
    expect(result.final.ai.attackPresses).toBeGreaterThan(0);
    expect(result.final.ai.repaths).toBeGreaterThan(0);
    expect(result.final.ai.visitedRooms.length).toBeGreaterThanOrEqual(1);
    expect(result.final.ai.watchdogTriggers).toBe(0);
    expect(result.final.ai.stuckEvents).toBe(0);
    expect(result.final.ai.maxProgressAge).toBeLessThan(6);
    expect(result.final.combat.hitCount).toBeGreaterThan(0);
    expect(result.final.combat.killCount).toBeGreaterThan(0);
    expect(result.final.enemiesAlive).toBeLessThan(result.initial.state.enemiesAlive);

    assertClean(diag);
  });

  test('a two-minute unattended run keeps making progress across floors without stalls', async ({ page }) => {
    test.setTimeout(120_000);
    const diag = await openFile(page, { query: '?seed=ai-core-test', ai: true });

    const result = await page.evaluate(() => {
      const g = window.__game;
      const T = () => g.telemetry();
      let last = g.state();
      let maxStep = 0;
      let offFloor = 0;
      let descents = 0;
      let maxGoalRun = 0;
      let currentGoal = last.goal;
      let currentGoalTime = 0;
      let sawChest = false;
      let sawDoor = false;
      let sawKey = false;
      let sawPurchase = false;
      for (let i = 0; i < 480; i += 1) {
        g.act('advance', { seconds: 0.25 });
        const state = g.state();
        const hero = state.hero;
        if (state.depth === last.depth) {
          const step = Math.hypot(hero.x - last.hero.x, hero.z - last.hero.z);
          maxStep = Math.max(maxStep, step);
        } else if (state.depth > last.depth) {
          descents += 1;
        }
        if (i % 2 === 0) {
          const at = g.act('testWorldAt', { x: hero.x, z: hero.z }).result;
          if (!at.floor) offFloor += 1;
        }
        if (state.goal === currentGoal) currentGoalTime += 0.25;
        else {
          maxGoalRun = Math.max(maxGoalRun, currentGoalTime);
          currentGoal = state.goal;
          currentGoalTime = 0;
        }
        const snap = T();
        if (snap.interactables.chests.some((chest) => chest.opened)) sawChest = true;
        if (snap.interactables.doors.some((door) => !door.locked && door.state !== 'closed')) sawDoor = true;
        if (snap.pickups.keysCollected > 0) sawKey = true;
        if (snap.progression.purchases > 0) sawPurchase = true;
        last = state;
      }
      const t = T();
      return {
        state: g.state(),
        ai: t.ai,
        combat: t.combat,
        pickups: t.pickups,
        progression: t.progression,
        interactables: t.interactables,
        world: t.world,
        enemiesAlive: t.enemies.aliveCount,
        maxStep,
        offFloor,
        descents,
        maxGoalRun,
        sawChest,
        sawDoor,
        sawKey,
        sawPurchase,
      };
    });

    expect(result.state.mode).toBe('attract');
    expect(result.state.time).toBeGreaterThanOrEqual(120);
    expect(result.maxStep).toBeLessThan(2.0);
    expect(result.offFloor).toBe(0);

    // The AI made real progress on its own: kills, loot, key, chests, upgrades, and a descent.
    expect(result.combat.killCount).toBeGreaterThan(10);
    expect(result.combat.hitCount).toBeGreaterThan(20);
    expect(result.sawKey).toBe(true);
    expect(result.sawPurchase).toBe(true);
    expect(result.sawChest).toBe(true);
    expect(result.sawDoor).toBe(true);
    expect(result.descents).toBeGreaterThanOrEqual(1);
    expect(result.state.depth).toBeGreaterThanOrEqual(2);
    expect(result.state.slain).toBeGreaterThan(10);
    expect(result.state.gold).toBeGreaterThan(0);

    // No 6-second no-progress stalls or repeated stuck/oscillation churn.
    expect(result.ai.watchdogTriggers).toBeLessThanOrEqual(1);
    expect(result.ai.maxProgressAge).toBeLessThan(6.1);
    expect(result.ai.stuckEvents).toBeLessThanOrEqual(2);
    expect(result.ai.oscillationEvents).toBeLessThanOrEqual(2);
    expect(result.ai.goalSwitches).toBeLessThan(800);
    expect(result.maxGoalRun).toBeLessThan(60);

    assertClean(diag);
  });
});
