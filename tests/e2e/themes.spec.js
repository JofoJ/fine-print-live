import { test, expect } from 'playwright/test';
import { assertClean, captureScreenshot, openFile } from './helpers.js';
import { decodePng, imageLumaStats } from './image.js';

test.describe('theme dressing', () => {
  test('flooded cells, bone crypt, ember forge, and decayed late floors change palettes, props, and light', async ({ page }) => {
    test.setTimeout(120_000);
    const diag = await openFile(page, { query: '?seed=theme-dress-test' });
    await page.waitForTimeout(300);

    const snapshots = [];
    for (const targetDepth of [1, 3, 6, 9, 12, 15]) {
      await page.evaluate((target) => {
        const g = window.__game;
        const T = () => g.telemetry();
        const advance = (seconds) => g.act('advance', { seconds });
        g.act('testClearEnemies');
        g.act('testSetTrapsEnabled', { enabled: false });
        advance(0.2);

        let guard = 0;
        while (g.state().depth < target && guard < 20) {
          const stairs = T().interactables.stairs;
          g.act('testPlaceHero', { x: stairs.x, z: stairs.z, facing: 0 });
          advance(0.06);
          const moved = g.act('descend');
          if (!moved.ok) throw new Error(`descend failed at depth ${g.state().depth}: ${JSON.stringify(moved)}`);
          advance(0.08);
          g.act('testClearEnemies');
          g.act('testSetTrapsEnabled', { enabled: false });
          advance(0.2);
          guard += 1;
        }
        if (g.state().depth !== target) throw new Error(`expected depth ${target}, got ${g.state().depth}`);

        const start = T().world.dungeon.rooms.find((room) => room.role === 'start');
        g.act('testPlaceHero', { x: start.cx, z: start.cz, facing: 0.6 });
        advance(0.05);
      }, targetDepth);

      await page.waitForTimeout(320);
      const data = await page.evaluate(() => {
        const g = window.__game;
        const t = g.telemetry();
        const plans = t.world.roomPlans;
        const propCounts = {};
        for (const plan of plans) {
          for (const [type, count] of Object.entries(plan.props)) {
            propCounts[type] = (propCounts[type] ?? 0) + count;
          }
        }
        return {
          depth: g.state().depth,
          theme: t.world.theme,
          themeData: t.world.themeData,
          dungeonTheme: t.world.dungeon.theme,
          rooms: t.world.dungeon.rooms.length,
          plans,
          propCounts,
          lighting: t.lighting,
          assets: t.assets,
          room: t.room,
        };
      });
      const shot = await captureScreenshot(page, `theme-${String(targetDepth).padStart(2, '0')}-${data.theme}.png`);
      const image = decodePng(shot.buffer);
      snapshots.push({ ...data, luma: imageLumaStats(image) });
    }

    const byDepth = Object.fromEntries(snapshots.map((snapshot) => [snapshot.depth, snapshot]));
    expect(snapshots.map((snapshot) => snapshot.theme)).toEqual([
      'oldHalls',
      'floodedCells',
      'boneCrypt',
      'emberForge',
      'oldHalls',
      'floodedCells',
    ]);

    // Ambient gets colder/darker by theme and decay, but stays readable.
    expect(byDepth[1].lighting.ambient.intensity).toBeCloseTo(0.95, 3);
    expect(byDepth[3].lighting.ambient.intensity).toBeLessThan(byDepth[1].lighting.ambient.intensity);
    expect(byDepth[6].lighting.ambient.intensity).toBeLessThan(byDepth[3].lighting.ambient.intensity);
    expect(byDepth[9].lighting.ambient.intensity).toBeLessThan(byDepth[6].lighting.ambient.intensity);
    expect(byDepth[15].lighting.ambient.intensity).toBeLessThan(byDepth[3].lighting.ambient.intensity);

    const expectedTint = {
      oldHalls: null,
      floodedCells: 0xff923e,
      boneCrypt: 0xf0b45c,
      emberForge: 0xff7a2a,
    };
    const expectedColdKind = {
      oldHalls: 'rune',
      floodedCells: 'moon',
      boneCrypt: 'rune',
      emberForge: 'forge',
    };
    const skyByTheme = new Set();
    for (const snapshot of snapshots) {
      const theme = snapshot.theme;
      expect(snapshot.lighting.ambient.intensity).toBeGreaterThan(0.5);
      expect(snapshot.lighting.ambient.scale).toBeCloseTo(snapshot.themeData.ambientScale, 4);
      expect(snapshot.lighting.ambient.mood.ambientTint).toBe(snapshot.themeData.ambientTint);
      expect(snapshot.lighting.flameTint).toBe(expectedTint[theme]);
      expect(snapshot.lighting.activeFlames).toBeGreaterThanOrEqual(2);
      expect(snapshot.lighting.coldLights).toBeGreaterThanOrEqual(1);
      expect(snapshot.lighting.activePointLights).toBeGreaterThanOrEqual(3);
      expect(snapshot.lighting.coldKinds).toContain(expectedColdKind[theme]);
      expect(snapshot.dungeonTheme.flameTint).toBe(snapshot.themeData.flameTint);
      expect(snapshot.dungeonTheme.coldTint).toBe(snapshot.themeData.coldTint);

      // Warm pools and readable, non-clipped frames for every theme.
      expect(snapshot.luma.mean).toBeGreaterThan(12);
      expect(snapshot.luma.clippedFraction).toBeLessThan(0.08);
      expect(snapshot.luma.darkFraction).toBeLessThan(0.7);
      skyByTheme.add(`${theme}:${snapshot.depth <= 11 ? 'base' : 'late'}:${snapshot.lighting.ambient.sky}`);
    }
    expect(skyByTheme.size).toBe(6, 'each theme/late pass has its own ambient sky');

    // Theme-specific dressing props.
    expect(byDepth[3].propCounts.puddle).toBeGreaterThan(byDepth[3].rooms);
    expect(byDepth[3].propCounts.grate).toBeGreaterThan(0);
    expect(byDepth[3].plans.every((plan) => plan.coldAccent || plan.themeAccents > 0)).toBe(true);

    expect(byDepth[6].propCounts.bonePile).toBeGreaterThan(0);
    expect(byDepth[6].propCounts.bones).toBeGreaterThanOrEqual(byDepth[6].rooms * 2);
    expect(byDepth[6].plans.every((plan) => plan.coldAccent || plan.themeAccents > 0)).toBe(true);

    expect(byDepth[9].propCounts.forgeBed).toBeGreaterThan(0);
    expect(byDepth[9].plans.every((plan) => plan.coldAccent || plan.themeAccents > 0)).toBe(true);

    // Old Halls stays on its original prop set, including the late cycle.
    for (const depth of [1, 12]) {
      expect(byDepth[depth].propCounts.grate ?? 0).toBe(0);
      expect(byDepth[depth].propCounts.bonePile ?? 0).toBe(0);
      expect(byDepth[depth].propCounts.forgeBed ?? 0).toBe(0);
      expect(byDepth[depth].plans.every((plan) => plan.themeAccents === 0)).toBe(true);
    }

    // Late-cycle flooded cells decay further than the first pass.
    expect(byDepth[15].themeData.cycle).toBe(1);
    expect(byDepth[15].themeData.darker).toBeGreaterThan(byDepth[3].themeData.darker);
    expect(byDepth[15].themeData.colder).toBeGreaterThan(byDepth[3].themeData.colder);
    expect(byDepth[15].themeData.dressing.puddles[1]).toBeGreaterThan(byDepth[3].themeData.dressing.puddles[1]);
    expect(byDepth[15].propCounts.puddle).toBeGreaterThanOrEqual(byDepth[3].propCounts.puddle);

    // New material palettes are cached as themes are visited.
    expect(byDepth[3].assets.materials).toBeGreaterThan(byDepth[1].assets.materials);
    expect(byDepth[6].assets.materials).toBeGreaterThan(byDepth[3].assets.materials);
    expect(byDepth[9].assets.materials).toBeGreaterThan(byDepth[6].assets.materials);

    assertClean(diag);
  });
});
