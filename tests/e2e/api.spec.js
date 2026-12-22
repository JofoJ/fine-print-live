import { test, expect } from 'playwright/test';
import { assertClean, fileUrl, openFile } from './helpers.js';

test.describe('window.__game skeleton', () => {
  test('exposes state() and act() before the first frame settles', async ({ page }) => {
    const diag = await openFile(page);

    const api = await page.evaluate(() => ({
      hasGame: Boolean(window.__game),
      keys: Object.keys(window.__game || {}).sort(),
      state: window.__game?.state(),
    }));

    expect(api.hasGame).toBe(true);
    expect(api.keys).toEqual(['act', 'state', 'telemetry']);

    const state = api.state;
    expect(state.mode).toBe('attract');
    expect(state.gameState).toBe('playing');
    expect(state.depth).toBe(1);
    expect(state.gold).toBe(0);
    expect(state.slain).toBe(0);
    expect(typeof state.goal).toBe('string');
    expect(typeof state.hero.x).toBe('number');
    expect(typeof state.hero.z).toBe('number');
    expect(typeof state.hero.hp).toBe('number');
    expect(state.hero.hp).toBeGreaterThan(0);
    expect(typeof state.runSeed).toBe('number');
    expect(state.time).toBeGreaterThanOrEqual(0);

    assertClean(diag);
  });

  test('act("advance") runs exact fixed steps and unknown actions fail cleanly', async ({ page }) => {
    const diag = await openFile(page);
    const result = await page.evaluate(() => {
      const before = window.__game.state();
      const advance = window.__game.act('advance', { seconds: 1 });
      const after = window.__game.state();
      const unknown = window.__game.act('does-not-exist');
      const invalid = window.__game.act('advance', { seconds: -2 });
      return { before, advance, after, unknown, invalid };
    });

    expect(result.advance.ok).toBe(true);
    expect(result.advance.result.steps).toBe(60);
    expect(result.after.tick - result.before.tick).toBe(60);
    expect(result.after.time - result.before.time).toBeCloseTo(1, 5);
    expect(result.unknown).toEqual({ ok: false, error: 'unknown action: does-not-exist' });
    expect(result.invalid.ok).toBe(false);
    assertClean(diag);
  });

  test('the loop runs on its own without input', async ({ page }) => {
    const diag = await openFile(page);
    const before = await page.evaluate(() => window.__game.state().tick);
    await page.waitForTimeout(350);
    const after = await page.evaluate(() => window.__game.state().tick);
    expect(after).toBeGreaterThan(before + 5);
    assertClean(diag);
  });

  test('?seed= makes runs repeatable and distinct seeds differ', async ({ page }) => {
    const diag = await openFile(page);
    await page.goto(`${fileUrl()}?seed=alpha`);
    const alpha1 = await page.evaluate(() => window.__game.state());
    await page.goto(`${fileUrl()}?seed=alpha`);
    const alpha2 = await page.evaluate(() => window.__game.state());
    await page.goto(`${fileUrl()}?seed=beta`);
    const beta = await page.evaluate(() => window.__game.state());

    expect(alpha1.runSeed).toBe(alpha2.runSeed);
    expect(alpha1.runSeed).not.toBe(beta.runSeed);
    assertClean(diag);
  });
});
