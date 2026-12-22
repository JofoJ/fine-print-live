import { test, expect } from 'playwright/test';
import { assertClean, openFile } from './helpers.js';

test.describe('depth scaling, death, and restart', () => {
  test('every room and most corridors are populated, with pacing estimates in the 1-2 minute band', async ({ page }) => {
    test.setTimeout(60_000);
    const diag = await openFile(page, { query: '?seed=run-test' });
    await page.waitForTimeout(450);

    const result = await page.evaluate(() => {
      const g = window.__game;
      const t = g.telemetry();
      const rooms = t.world.dungeon.rooms;
      const corridors = t.world.dungeon.corridors;
      const enemies = t.enemies.enemies;
      const roomCounts = rooms.map((room) => ({
        id: room.id,
        role: room.role,
        count: enemies.filter((enemy) => enemy.roomId === room.id).length,
      }));
      const corridorEnemies = enemies.filter((enemy) => enemy.roomId === null);
      const guardian = enemies.find((enemy) => enemy.keyGuardian);
      const plainSkeleton = enemies.find((enemy) => enemy.kind === 'skeleton' && !enemy.keyGuardian);
      const slime = enemies.find((enemy) => enemy.kind === 'slime');
      return {
        depth: g.state().depth,
        rooms: rooms.length,
        corridors: corridors.length,
        enemies: enemies.length,
        kinds: [...new Set(enemies.map((enemy) => enemy.kind))].sort(),
        roomCounts,
        corridorEnemies: corridorEnemies.length,
        guardian,
        plainSkeleton,
        slime,
        pacing: g.act('testFloorPacing').result,
        ambient: t.lighting.ambient,
        enemiesAlive: t.enemies.aliveCount,
      };
    });

    expect(result.depth).toBe(1);
    expect(result.rooms).toBeGreaterThanOrEqual(5);
    expect(result.corridors).toBe(result.rooms - 1);
    for (const room of result.roomCounts) expect(room.count, `room ${room.id} (${room.role})`).toBeGreaterThanOrEqual(2);
    expect(result.corridorEnemies).toBeGreaterThanOrEqual(Math.ceil(result.corridors * 0.6));
    expect(result.kinds).toEqual(['rat', 'skeleton', 'slime']);
    expect(result.plainSkeleton.maxHp).toBe(3);
    expect(result.guardian.maxHp).toBe(5);
    expect(result.slime.hp).toBe(3);
    expect(result.slime.maxHp).toBe(3);

    expect(result.pacing.fixture).toBe(false);
    expect(result.pacing.routeLength).toBeGreaterThan(10);
    expect(result.pacing.enemiesAlive).toBe(result.enemies);
    expect(result.pacing.estimatedSeconds).toBeGreaterThanOrEqual(60);
    expect(result.pacing.estimatedSeconds).toBeLessThanOrEqual(130);
    expect(result.ambient.intensity).toBeCloseTo(0.95, 3);

    assertClean(diag);
  });

  test('deeper floors are more crowded, tougher, and slightly darker and colder', async ({ page }) => {
    test.setTimeout(90_000);
    const diag = await openFile(page, { query: '?seed=deep-scale-test' });
    await page.waitForTimeout(450);

    const result = await page.evaluate(() => {
      const g = window.__game;
      const T = () => g.telemetry();
      const advance = (seconds) => g.act('advance', { seconds });
      const depthOne = {
        enemies: T().enemies.aliveCount,
        ambient: T().lighting.ambient,
        pacing: g.act('testFloorPacing').result,
      };
      for (let depth = 1; depth < 4; depth += 1) {
        g.act('testClearEnemies');
        const stairs = T().interactables.stairs;
        g.act('testPlaceHero', { x: stairs.x, z: stairs.z, facing: 0 });
        advance(0.04);
        const moved = g.act('descend').result;
        if (!moved.ok) return { error: moved };
        advance(0.06);
      }
      const t = T();
      const enemies = t.enemies.enemies;
      const plainSkeleton = enemies.find((enemy) => enemy.kind === 'skeleton' && !enemy.keyGuardian);
      const rat = enemies.find((enemy) => enemy.kind === 'rat');
      const corridorEnemies = enemies.filter((enemy) => enemy.roomId === null);
      return {
        depthOne,
        depth: g.state().depth,
        enemies: t.enemies.aliveCount,
        corridorEnemies: corridorEnemies.length,
        corridors: t.world.dungeon.corridors.length,
        plainSkeleton,
        rat,
        ambient: t.lighting.ambient,
        pacing: g.act('testFloorPacing').result,
        boss: g.state().boss,
      };
    });

    expect(result.depth).toBe(4);
    expect(result.boss).toBeNull();
    expect(result.enemies).toBeGreaterThan(result.depthOne.enemies);
    expect(result.corridorEnemies).toBeGreaterThanOrEqual(Math.ceil(result.corridors * 0.6));
    expect(result.plainSkeleton.maxHp).toBe(4);
    expect(result.plainSkeleton.hp).toBe(4);
    expect(result.rat.maxHp).toBe(1);
    expect(result.ambient.intensity).toBeLessThan(result.depthOne.ambient.intensity);
    expect(result.ambient.sky).not.toBe(result.depthOne.ambient.sky);
    expect(result.ambient.mood.darker).toBeGreaterThan(0);
    expect(result.ambient.mood.colder).toBeGreaterThan(0);
    expect(result.pacing.estimatedSeconds).toBeGreaterThanOrEqual(result.depthOne.pacing.estimatedSeconds - 5);
    expect(result.pacing.estimatedSeconds).toBeLessThanOrEqual(140);

    assertClean(diag);
  });

  test('death shows a death card with depth and slain, then a fresh run starts automatically with a new seed', async ({ page }) => {
    test.setTimeout(90_000);
    const diag = await openFile(page, { query: '?seed=death-test' });
    await page.waitForTimeout(500);

    const result = await page.evaluate(() => {
      const g = window.__game;
      const T = () => g.telemetry();
      const advance = (seconds) => g.act('advance', { seconds });
      g.act('testClearEnemies');
      g.act('testClearPickups');
      advance(0.2);
      g.act('testSetHeroHp', { hp: 4 });
      const startRoom = T().world.dungeon.rooms.find((room) => room.role === 'start');
      g.act('testPlaceHero', { x: startRoom.cx, z: startRoom.cz, facing: 0 });
      // Kill one skeleton so the death card has a non-zero slain count.
      const killBaseline = T().combat.killCount;
      g.act('testSpawnEnemy', { kind: 'skeleton', x: startRoom.cx + 1.6, z: startRoom.cz, hp: 1, attackCooldown: 99 });
      g.act('testPlaceHero', { x: startRoom.cx - 0.3, z: startRoom.cz, facing: Math.PI / 2 });
      for (let step = 0; step < 3 && T().combat.killCount <= killBaseline; step += 1) {
        g.act('attack');
        advance(0.02);
        let guard = 0;
        while (T().movement.attack && guard < 200) {
          advance(0.02);
          guard += 1;
        }
      }
      g.act('testClearEnemies');
      g.act('testClearPickups');
      g.act('testSetGold', { gold: 100 });
      const blade = g.act('buy', { track: 'blade' }).result;
      const beforeDeath = {
        runSeed: g.state().runSeed,
        floorSeed: g.state().floorSeed,
        gold: g.state().gold,
        slain: g.state().slain,
        swordTier: T().movement.swordTier,
        blade,
      };

      const trapIndex = T().traps.traps.findIndex((trap) => trap.kind === 'spikes');
      const trap = T().traps.traps[trapIndex];
      g.act('testSetHeroHp', { hp: 1 });
      g.act('testPlaceHero', { x: trap.x, z: trap.z, facing: 0 });
      const killed = g.act('testTriggerTrap', { index: trapIndex }).result;
      advance(0.1);
      const death = {
        state: g.state(),
        telemetryMovement: T().movement,
      };
      advance(2.0);
      const midCard = { state: g.state() };
      advance(2.2);
      const after = {
        state: g.state(),
        movement: T().movement,
        progression: T().progression,
        enemiesAlive: T().enemies.aliveCount,
        pickups: T().pickups,
        interactables: T().interactables,
        world: T().world,
      };
      return { beforeDeath, killed, death, midCard, after };
    });

    expect(result.beforeDeath.slain).toBe(1);
    expect(result.beforeDeath.gold).toBe(80);
    expect(result.beforeDeath.swordTier).toBe(1);
    expect(result.killed.result.heroHit).toBe(true);

    // Death card appears immediately and persists for about four seconds.
    const death = result.death.state;
    expect(death.gameState).toBe('deathCard');
    expect(death.mode).toBe('attract');
    expect(death.hero.hp).toBe(0);
    expect(death.deathCard).not.toBeNull();
    expect(death.deathCard.depth).toBe(1);
    expect(death.deathCard.slain).toBe(1);
    expect(death.deathCard.total).toBe(4);
    expect(death.deathCard.timeLeft).toBeGreaterThan(3.7);
    expect(death.deathCard.timeLeft).toBeLessThanOrEqual(4);
    expect(result.death.telemetryMovement.dead).toBe(true);

    expect(result.midCard.state.gameState).toBe('deathCard');
    expect(result.midCard.state.deathCard.timeLeft).toBeGreaterThan(1.5);
    expect(result.midCard.state.deathCard.timeLeft).toBeLessThan(2.2);

    // Fresh run: new seed, reset resources and upgrades, full health, new floor.
    const after = result.after;
    expect(after.state.gameState).toBe('playing');
    expect(after.state.mode).toBe('attract');
    expect(after.state.deathCard).toBeNull();
    expect(after.state.depth).toBe(1);
    expect(after.state.runSeed).not.toBe(result.beforeDeath.runSeed);
    expect(after.state.floorSeed).not.toBe(result.beforeDeath.floorSeed);
    expect(after.state.gold).toBe(0);
    expect(after.state.slain).toBe(0);
    expect(after.state.hasKey).toBe(false);
    expect(after.state.hero.hp).toBe(4);
    expect(after.state.hero.maxHp).toBe(4);
    expect(after.movement.dead).toBe(false);
    expect(after.movement.swordTier).toBe(0);
    expect(after.movement.comboDamage).toEqual([1, 1, 2]);
    expect(after.progression.levels).toEqual({ vitality: 0, blade: 0, torch: 0 });
    expect(after.progression.purchases).toBe(0);
    expect(after.enemiesAlive).toBeGreaterThan(0);
    expect(after.pickups.coinCount).toBe(0);
    expect(after.pickups.potionCount).toBe(0);
    expect(after.pickups.keyPresent).toBe(false);
    expect(after.interactables.doors.every((door) => door.blocking)).toBe(true);
    const start = after.world.dungeon.rooms.find((room) => room.role === 'start');
    expect(after.state.hero.x).toBeCloseTo(start.cx, 2);
    expect(after.state.hero.z).toBeCloseTo(start.cz, 2);

    assertClean(diag);
  });
});
