import { test, expect } from 'playwright/test';
import { assertClean, captureScreenshot, openFile } from './helpers.js';

test.describe('traps', () => {
  test('spike plates hurt the hero, respect i-frames, can kill, and hurt monsters too', async ({ page }) => {
    test.setTimeout(60_000);
    const diag = await openFile(page, { query: '?seed=trap-test' });
    await page.waitForTimeout(500);

    const result = await page.evaluate(() => {
      const g = window.__game;
      const T = () => g.telemetry();
      const advance = (seconds) => g.act('advance', { seconds });
      g.act('testClearEnemies');
      g.act('testClearPickups');
      const traps = T().traps.traps;
      const spikeIndex = traps.findIndex((trap) => trap.kind === 'spikes');
      const spike = traps[spikeIndex];
      const room = T().world.dungeon.rooms.find((candidate) => candidate.id === spike.roomId);

      // Monster victim: a 1 HP skeleton on the plate dies when it triggers.
      g.act('testSetHeroHp', { hp: 4 });
      g.act('testPlaceHero', { x: room.cx, z: room.cz, facing: 0 });
      g.act('testSpawnEnemy', { kind: 'skeleton', x: spike.x, z: spike.z, hp: 1, attackCooldown: 99 });
      const monsterTrigger = g.act('testTriggerTrap', { index: spikeIndex }).result;
      const monsterDead = T().enemies.enemies.find((enemy) => enemy.kind === 'skeleton');

      // Hero stands on the plate and waits for the cycle to reach its active phase.
      g.act('testPlaceHero', { x: spike.x, z: spike.z, facing: 0 });
      let guard = 0;
      while (T().traps.traps[spikeIndex].heroHits < 1 && guard < 180) {
        advance(0.02);
        guard += 1;
      }
      const afterSpike = {
        hp: g.state().hero.hp,
        trap: T().traps.traps[spikeIndex],
        movement: T().movement,
      };
      // Immediately forcing another trigger during invulnerability must be blocked.
      const blockedTrigger = g.act('testTriggerTrap', { index: spikeIndex }).result;
      const afterBlocked = { hp: g.state().hero.hp, trap: T().traps.traps[spikeIndex] };
      advance(0.95);
      const secondTrigger = g.act('testTriggerTrap', { index: spikeIndex }).result;
      const afterSecond = { hp: g.state().hero.hp };

      // With 1 HP left the next hit kills the hero.
      g.act('testSetHeroHp', { hp: 1 });
      const lethal = g.act('testTriggerTrap', { index: spikeIndex }).result;
      const dead = { hp: g.state().hero.hp, movement: T().movement, traps: T().traps.eventCounts };

      return {
        spikeIndex,
        monsterTrigger,
        monsterDead,
        afterSpike,
        blockedTrigger,
        afterBlocked,
        secondTrigger,
        afterSecond,
        lethal,
        dead,
        pickups: T().pickups,
        vfx: T().vfx,
      };
    });

    expect(result.monsterTrigger.result.enemyHits).toBe(1);
    expect(result.monsterDead.alive).toBe(false);
    expect(result.monsterDead.hp).toBe(0);
    expect(result.vfx.debris.bone.active).toBeGreaterThanOrEqual(9);

    expect(result.afterSpike.hp).toBe(3);
    expect(result.afterSpike.trap.heroHits).toBe(1);
    expect(result.afterSpike.movement.invulnerable).toBe(true);

    expect(result.blockedTrigger.result.heroHit).toBe(false);
    expect(result.blockedTrigger.result.blocked).toBe(true);
    expect(result.afterBlocked.hp).toBe(3);
    expect(result.afterBlocked.trap.heroHitsBlocked).toBe(1);

    expect(result.secondTrigger.result.heroHit).toBe(true);
    expect(result.afterSecond.hp).toBe(2);

    expect(result.lethal.result.heroHit).toBe(true);
    expect(result.dead.hp).toBe(0);
    expect(result.dead.movement.dead).toBe(true);
    expect(result.dead.traps.enemyKilled).toBeGreaterThanOrEqual(1);
    expect(result.dead.traps.heroHit).toBeGreaterThanOrEqual(3);
    expect(result.dead.traps.heroBlocked).toBeGreaterThanOrEqual(1);

    assertClean(diag);
  });

  test('pendulum blades swing continuously, hit the hero, and add nav hazard cost', async ({ page }) => {
    test.setTimeout(60_000);
    const diag = await openFile(page, { query: '?seed=trap-test' });
    await page.waitForTimeout(500);

    const result = await page.evaluate(() => {
      const g = window.__game;
      const T = () => g.telemetry();
      const advance = (seconds) => g.act('advance', { seconds });
      g.act('testClearEnemies');
      const traps = T().traps.traps;
      const offsets = [[2.2, 0], [0, 2.2], [1.9, 1.4], [1.9, -1.4], [2.0, 0.9], [2.0, -0.9], [1.7, 0]];
      let chosen = null;
      for (let index = 0; index < traps.length && !chosen; index += 1) {
        const trap = traps[index];
        if (trap.kind !== 'blade') continue;
        const room = T().world.dungeon.rooms.find((candidate) => candidate.id === trap.roomId);
        const insideRoom = (point) => point.x > room.x + 0.8 && point.x < room.x + room.width - 0.8
          && point.z > room.z + 0.8 && point.z < room.z + room.depth - 0.8;
        for (const [ox, oz] of offsets) {
          const a = { x: trap.x - ox, z: trap.z - oz };
          const b = { x: trap.x + ox, z: trap.z + oz };
          if (insideRoom(a) && insideRoom(b)
            && g.act('testPointFree', { x: a.x, z: a.z, r: 0.35 }).result
            && g.act('testPointFree', { x: b.x, z: b.z, r: 0.35 }).result) {
            chosen = { index, trap, room, from: a, to: b };
            break;
          }
        }
      }
      if (!chosen) {
        const index = traps.findIndex((trap) => trap.kind === 'blade');
        const trap = traps[index];
        const room = T().world.dungeon.rooms.find((candidate) => candidate.id === trap.roomId);
        chosen = { index, trap, room, from: { x: room.cx, z: room.cz }, to: { x: trap.x, z: trap.z } };
      }
      const { index: bladeIndex, trap: blade, from, to } = chosen;

      advance(0.2);
      const angles = [];
      for (let i = 0; i < 100; i += 1) {
        advance(0.02);
        angles.push(T().traps.traps[bladeIndex].angle);
      }

      // Stand on the blade's current sweep arc so the next pass connects.
      const currentBlade = T().traps.traps[bladeIndex];
      let stand = { x: currentBlade.bladeX, z: currentBlade.bladeZ };
      if (!g.act('testPointFree', { x: stand.x, z: stand.z, r: 0.26 }).result) {
        stand = { x: blade.x + 0.9, z: blade.z };
      }
      g.act('testPlaceHero', { x: stand.x, z: stand.z, facing: 0 });
      let guard = 0;
      while (T().traps.traps[bladeIndex].heroHits < 1 && guard < 240) {
        advance(0.02);
        guard += 1;
      }
      const afterBlade = {
        hp: g.state().hero.hp,
        trap: T().traps.traps[bladeIndex],
        state: g.state(),
      };

      const avoid = g.act('testFindPath', { from, to, allowHazards: false }).result;
      const direct = g.act('testFindPath', { from, to, allowHazards: true }).result;
      const cellHazards = (path) => path.cells.map((cell) => g.act('testNavCell', { ix: cell.ix, iz: cell.iz }).result.hazard);
      return {
        bladeIndex,
        angleRange: Math.max(...angles) - Math.min(...angles),
        afterBlade,
        avoid,
        direct,
        avoidHazards: cellHazards(avoid),
        directHazards: cellHazards(direct),
        nav: T().navigation,
      };
    });

    expect(result.angleRange).toBeGreaterThan(1.0);
    expect(result.afterBlade.trap.heroHits).toBeGreaterThanOrEqual(1);
    expect(result.afterBlade.hp).toBeLessThan(4);
    expect(result.afterBlade.state.hitPause).toBeGreaterThan(0);

    expect(result.nav.hazardCells).toBeGreaterThan(0);
    expect(result.avoid.reached).toBe(true);
    expect(result.direct.reached).toBe(true);
    const avoidHazardCount = result.avoidHazards.filter(Boolean).length;
    const directHazardCount = result.directHazards.filter(Boolean).length;
    expect(avoidHazardCount).toBeLessThan(directHazardCount);
    expect(avoidHazardCount).toBeLessThanOrEqual(3);
    expect(directHazardCount).toBeGreaterThanOrEqual(3);
    expect(result.avoid.length).toBeGreaterThan(result.direct.length);

    assertClean(diag);
  });

  test('trap slots never sit in doorways and the floor stays fully reachable', async ({ page }) => {
    test.setTimeout(60_000);
    const diag = await openFile(page, { query: '?seed=trap-test' });
    await page.waitForTimeout(500);
    const result = await page.evaluate(() => {
      const g = window.__game;
      g.act('testClearEnemies');
      const t = g.telemetry();
      const doors = t.world.dungeon.doors;
      const traps = t.traps.traps;
      const minDoorGap = traps.map((trap) => Math.min(...doors.map((door) => Math.hypot(trap.x - door.x, trap.z - door.z))));
      return {
        traps,
        minDoorGap,
        audit: g.act('testAuditFloor').result,
        nav: t.navigation,
        hazardCells: t.traps.hazardCells,
      };
    });

    expect(result.traps.length).toBeGreaterThanOrEqual(2);
    expect(result.traps.some((trap) => trap.kind === 'spikes')).toBe(true);
    expect(result.traps.some((trap) => trap.kind === 'blade')).toBe(true);
    expect(Math.min(...result.minDoorGap)).toBeGreaterThan(2.6);
    expect(result.hazardCells).toBeGreaterThan(0);
    expect(result.audit.allReachable).toBe(true);

    // Visual QA: a warning spike plate and a swinging blade.
    const spikeIndex = result.traps.findIndex((trap) => trap.kind === 'spikes');
    const spike = result.traps[spikeIndex];
    const room = await page.evaluate((roomId) => window.__game.telemetry().world.dungeon.rooms.find((r) => r.id === roomId), spike.roomId);
    await page.evaluate(({ x, z }) => window.__game.act('testPlaceHero', { x, z, facing: 0 }), { x: room.cx, z: room.cz });
    await page.waitForTimeout(300);
    await captureScreenshot(page, 'trap-spikes-room-1280x720.png');

    assertClean(diag);
  });
});
