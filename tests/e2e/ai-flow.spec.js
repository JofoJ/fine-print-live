import { test, expect } from 'playwright/test';
import {
  assertClean,
  attachDiagnostics,
  fileUrl,
  openFile,
} from './helpers.js';

const SHOWCASE_BEATS = [
  'fight',
  'damage',
  'combo',
  'dodge',
  'torchRecoil',
  'pickup',
  'chest',
  'potion',
  'potionDrunk',
  'key',
  'unlock',
  'purchase',
  'descend',
];

test.describe('AI floor flow, showcase beats, and floor timing', () => {
  test('fresh seeds complete the first-floor showcase beats within 60-75s without stalls', async ({ page }) => {
    test.setTimeout(150_000);
    const diag = attachDiagnostics(page);
    const seeds = ['fresh-4', 'fresh-5', 'showcase-c', 'ai-core-test'];
    const results = [];

    for (const seed of seeds) {
      await page.goto(`${fileUrl()}?seed=${seed}&ai=1`, { waitUntil: 'load' });
      const result = await page.evaluate(() => {
        const g = window.__game;
        const T = () => g.telemetry();
        let died = false;
        let maxProgressAge = 0;
        const preferredTracks = new Set();
        for (let i = 0; i < 400; i += 1) {
          g.act('advance', { seconds: 0.25 });
          const state = g.state();
          const t = T();
          if (state.gameState === 'deathCard') died = true;
          maxProgressAge = Math.max(maxProgressAge, state.progressAge);
          if (t.ai.preferredUpgrade) preferredTracks.add(t.ai.preferredUpgrade);
          if (state.depth > 1) {
            return {
              time: Number(state.time.toFixed(2)),
              depth: state.depth,
              goal: state.goal,
              beats: { ...state.beats },
              died,
              maxProgressAge,
              watchdogTriggers: t.ai.watchdogTriggers,
              stuckEvents: t.ai.stuckEvents,
              oscillationEvents: t.ai.oscillationEvents,
              purchases: t.progression.purchases,
              lastPurchase: t.progression.lastPurchase,
              levels: t.progression.levels,
              preferredTracks: [...preferredTracks],
              keysCollected: t.pickups.keysCollected,
            };
          }
        }
        const state = g.state();
        const t = T();
        return {
          time: Number(state.time.toFixed(2)),
          depth: state.depth,
          goal: state.goal,
          beats: { ...state.beats },
          died,
          maxProgressAge,
          watchdogTriggers: t.ai.watchdogTriggers,
          stuckEvents: t.ai.stuckEvents,
          oscillationEvents: t.ai.oscillationEvents,
          purchases: t.progression.purchases,
          lastPurchase: t.progression.lastPurchase,
          levels: t.progression.levels,
          preferredTracks: [...preferredTracks],
          keysCollected: t.pickups.keysCollected,
        };
      });
      results.push({ seed, ...result });
    }

    for (const result of results) {
      expect(result.died, `${result.seed} died during showcase`).toBe(false);
      expect(result.depth, `${result.seed} did not descend`).toBeGreaterThanOrEqual(2);
      expect(typeof result.goal).toBe('string');
      expect(result.watchdogTriggers, `${result.seed} watchdog`).toBeLessThanOrEqual(1);
      expect(result.stuckEvents, `${result.seed} stuck`).toBeLessThanOrEqual(2);
      expect(result.oscillationEvents, `${result.seed} oscillation`).toBeLessThanOrEqual(3);
      expect(result.maxProgressAge, `${result.seed} progress age`).toBeLessThan(6.1);
      expect(result.keysCollected, `${result.seed} key`).toBeGreaterThanOrEqual(1);
      expect(result.purchases, `${result.seed} purchases`).toBeGreaterThanOrEqual(1);
      expect(result.levels.blade + result.levels.torch + result.levels.vitality).toBeGreaterThanOrEqual(1);
      expect(['blade', 'torch', 'vitality']).toContain(result.lastPurchase.track);
      expect(result.lastPurchase.source).toBe('shrine');
      expect(result.preferredTracks.length).toBeGreaterThan(0);
      for (const track of result.preferredTracks) expect(['blade', 'torch', 'vitality']).toContain(track);

      for (const beat of SHOWCASE_BEATS) {
        expect(result.beats[beat], `${result.seed} missing beat ${beat}`).toBeDefined();
      }
      for (const beat of SHOWCASE_BEATS) {
        expect(result.beats[beat], `${result.seed} ${beat} after descend`).toBeLessThanOrEqual(result.beats.descend);
      }
      expect(result.beats.descend, `${result.seed} descend time`).toBeGreaterThanOrEqual(59.5);
      expect(result.beats.descend, `${result.seed} descend time`).toBeLessThanOrEqual(75);
    }

    assertClean(diag);
  });

  test('five floors average 60-120s and beats/goal stay in sync across the run', async ({ page }) => {
    test.setTimeout(150_000);
    const diag = await openFile(page, { query: '?seed=ai-core-test', ai: true });

    const result = await page.evaluate(() => {
      const g = window.__game;
      const T = () => g.telemetry();
      const floors = [];
      let lastDepth = g.state().depth;
      let floorStart = g.state().time;
      let deaths = 0;
      let last = g.state();
      let maxProgressAge = 0;
      for (let i = 0; i < 2400; i += 1) {
        g.act('advance', { seconds: 0.25 });
        const state = g.state();
        const t = T();
        maxProgressAge = Math.max(maxProgressAge, state.progressAge);
        if (state.gameState === 'deathCard' && last.gameState !== 'deathCard') deaths += 1;
        if (state.depth > lastDepth) {
          floors.push({
            from: lastDepth,
            to: state.depth,
            duration: Number((state.time - floorStart).toFixed(2)),
            at: Number(state.time.toFixed(2)),
          });
          floorStart = state.time;
          lastDepth = state.depth;
          if (state.depth >= 6) break;
        }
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
        maxProgressAge,
      };
    });

    expect(result.deaths).toBe(0);
    expect(result.state.gameState).toBe('playing');
    expect(result.state.depth).toBeGreaterThanOrEqual(6);
    expect(result.floors.length).toBeGreaterThanOrEqual(5);
    const durations = result.floors.slice(0, 5).map((floor) => floor.duration);
    for (const duration of durations) {
      expect(duration).toBeGreaterThanOrEqual(30);
      expect(duration).toBeLessThanOrEqual(140);
    }
    const average = durations.reduce((sum, value) => sum + value, 0) / durations.length;
    expect(average).toBeGreaterThanOrEqual(60);
    expect(average).toBeLessThanOrEqual(120);

    expect(result.progression.purchases).toBeGreaterThanOrEqual(3);
    expect(result.pickups.keysCollected).toBeGreaterThanOrEqual(3);
    expect(result.combat.killCount).toBeGreaterThan(30);
    expect(result.state.slain).toBeGreaterThan(60);
    expect(typeof result.state.goal).toBe('string');

    const beats = result.state.beats;
    for (const beat of [
      'fight', 'damage', 'combo', 'dodge', 'torchRecoil', 'kill', 'pickup',
      'chest', 'potion', 'potionDrunk', 'key', 'unlock', 'purchase', 'descend', 'boss',
    ]) {
      expect(beats[beat], `missing beat ${beat}`).toBeDefined();
    }
    expect(beats.descend).toBeLessThanOrEqual(result.floors[0].at + 1e-6);
    expect(beats.boss).toBeGreaterThan(beats.descend);

    expect(result.ai.watchdogTriggers).toBeLessThanOrEqual(2);
    expect(result.ai.stuckEvents).toBeLessThanOrEqual(2);
    expect(result.ai.oscillationEvents).toBeLessThanOrEqual(4);
    expect(result.maxProgressAge).toBeLessThan(6.1);
    expect(result.ai.dodgePresses).toBeGreaterThan(5);
    expect(result.ai.trapAvoids).toBeGreaterThanOrEqual(1);

    assertClean(diag);
  });
});
