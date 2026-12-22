import { test, expect } from 'playwright/test';
import { assertClean, captureScreenshot, fileUrl, openFile } from './helpers.js';

const HELPERS = `
  const g = window.__game;
  const T = () => g.telemetry();
  const advance = (seconds) => g.act('advance', { seconds });
  const comboKill = (targetId) => {
    g.act('testSetTrapsEnabled', { enabled: false });
    const target = T().enemies.enemies.find((enemy) => enemy.id === targetId);
    if (!target) return;
    g.act('testSetEnemyCooldown', { id: targetId, cooldown: 99 });
    g.act('testSetHeroHp', { hp: 4 });
    g.act('testPlaceHero', { x: target.x - 1.9, z: target.z, facing: Math.PI / 2 });
    for (let step = 0; step < 3; step += 1) {
      const current = T().enemies.enemies.find((enemy) => enemy.id === targetId);
      if (!current || !current.alive) break;
      g.act('attack');
      advance(0.02);
      let guard = 0;
      while (T().movement.attack && guard < 200) {
        advance(0.02);
        guard += 1;
      }
    }
  };
  const goToStairsAndDescend = () => {
    const stairs = T().interactables.stairs;
    g.act('testPlaceHero', { x: stairs.x, z: stairs.z, facing: 0 });
    advance(0.15);
    return g.act('descend').result;
  };
  const unlockExitDoor = () => {
    const door = T().interactables.doors.find((candidate) => candidate.locked);
    const corridor = T().world.dungeon.corridors.find((candidate) => candidate.id === door.corridorId);
    const cx = corridor.x + corridor.width / 2;
    const cz = corridor.z + corridor.depth / 2;
    let dx = cx - door.x;
    let dz = cz - door.z;
    const len = Math.hypot(dx, dz);
    dx /= len;
    dz /= len;
    g.act('testPlaceHero', { x: door.x + dx * 1.1, z: door.z + dz * 1.1, facing: 0 });
    advance(0.25);
    return T().interactables.doors.find((candidate) => candidate.id === door.id);
  };
  const collectKey = () => {
    if (T().pickups.key) {
      const key = T().pickups.key;
      g.act('testPlaceHero', { x: key.x, z: key.z, facing: 0 });
      advance(0.06);
    }
  };
`;

test.describe('key, locked stair door, and descent', () => {
  test('key guardian drops the key, the locked door opens, and descending builds a fresh floor while upgrades persist', async ({ page }) => {
    test.setTimeout(90_000);
    const diag = await openFile(page, { query: '?seed=descent-test' });
    await page.waitForTimeout(500);

    const result = await page.evaluate(`(() => {
      ${HELPERS}
      g.act('testClearPickups');
      const before = {
        depth: g.state().depth,
        floorSeed: T().world.floorSeed,
        rooms: T().world.dungeon.rooms,
        guardian: T().enemies.enemies.find((enemy) => enemy.keyGuardian),
        hasKey: g.state().hasKey,
        keyPresent: T().pickups.keyPresent,
        enemies: T().enemies.enemies.length,
      };
      for (const enemy of T().enemies.enemies) {
        if (enemy.id !== before.guardian.id) g.act('testRemoveEnemy', { id: enemy.id });
      }
      g.act('testSetEnemyHp', { id: before.guardian.id, hp: 1 });
      comboKill(before.guardian.id);
      advance(0.1);
      const dropped = {
        keyPresent: T().pickups.keyPresent,
        key: T().pickups.key,
        hasKey: g.state().hasKey,
        enemyKilled: T().enemies.eventCounts.enemyKilled,
        slain: g.state().slain,
        guardianAlive: T().enemies.enemies.find((enemy) => enemy.id === before.guardian.id)?.alive,
      };
      collectKey();
      const withKey = { hasKey: g.state().hasKey, keyPresent: T().pickups.keyPresent };

      // Buy two upgrades before descending; they must survive the floor change.
      g.act('testSetGold', { gold: 100 });
      const vitality = g.act('buy', { track: 'vitality' }).result;
      const blade = g.act('buy', { track: 'blade' }).result;
      g.act('testSetHeroHp', { hp: 2 });
      const door = unlockExitDoor();
      const stairs = goToStairsAndDescend();
      advance(0.1);
      const after = {
        depth: g.state().depth,
        floorSeed: T().world.floorSeed,
        rooms: T().world.dungeon.rooms,
        hero: g.state().hero,
        gold: g.state().gold,
        slain: g.state().slain,
        hasKey: g.state().hasKey,
        keyPresent: T().pickups.keyPresent,
        coins: T().pickups.coinCount,
        potions: T().pickups.potionCount,
        doors: T().interactables.doors.map((d) => ({ state: d.state, locked: d.locked, blocking: d.blocking })),
        enemies: T().enemies.aliveCount,
        traps: T().traps.count,
        progression: T().progression,
        movement: T().movement,
        lightingRooms: T().lighting.activeRooms,
        currentRoom: T().world.currentRoom,
        boss: g.state().boss,
        guardian: T().enemies.enemies.find((enemy) => enemy.keyGuardian) ?? null,
      };
      return { before, dropped, withKey, vitality, blade, door, stairs, after };
    })()`);

    expect(result.before.depth).toBe(1);
    expect(result.before.guardian).toBeTruthy();
    expect(result.before.guardian.kind).toBe('skeleton');
    expect(result.before.guardian.roomId).toBe(result.before.rooms.find((room) => room.role === 'key').id);
    expect(result.before.guardian.maxHp).toBe(5);
    expect(result.before.hasKey).toBe(false);
    expect(result.before.keyPresent).toBe(false);

    // Only the guardian holds the key; it drops where the guardian falls.
    expect(result.dropped.guardianAlive).toBe(false);
    expect(result.dropped.keyPresent || result.dropped.hasKey).toBe(true);
    expect(result.dropped.enemyKilled).toBe(1);
    expect(result.dropped.slain).toBe(1);
    expect(result.withKey.hasKey).toBe(true);
    expect(result.withKey.keyPresent).toBe(false);

    expect(result.vitality.ok).toBe(true);
    expect(result.blade.ok).toBe(true);
    expect(result.door.locked).toBe(false);
    expect(['opening', 'open']).toContain(result.door.state);
    expect(result.door.blocking).toBe(false);

    expect(result.stairs.ok).toBe(true);
    expect(result.stairs.depth).toBe(2);
    expect(result.after.depth).toBe(2);
    expect(result.after.floorSeed).not.toBe(result.before.floorSeed);
    expect(result.after.rooms).not.toEqual(result.before.rooms);
    const newStart = result.after.rooms.find((room) => room.id === result.after.rooms.find((r) => r.role === 'start').id);
    expect(result.after.hero.x).toBeCloseTo(newStart.cx, 2);
    expect(result.after.hero.z).toBeCloseTo(newStart.cz, 2);

    // Hero resources reset for the new floor; upgrades and gold persist.
    expect(result.after.hero.hp).toBe(5);
    expect(result.after.hero.maxHp).toBe(5);
    expect(result.after.hero.torchTier).toBe(0);
    expect(result.after.movement.swordTier).toBe(1);
    expect(result.after.movement.comboDamage).toEqual([2, 2, 3]);
    expect(result.after.gold).toBe(55);
    expect(result.after.progression.levels).toEqual({ vitality: 1, blade: 1, torch: 0 });
    expect(result.after.progression.purchases).toBe(2);
    expect(result.after.slain).toBe(1);

    // Floor state is fresh: no key, no loose pickups, doors re-locked/closed, new enemies/traps.
    expect(result.after.hasKey).toBe(false);
    expect(result.after.keyPresent).toBe(false);
    expect(result.after.coins).toBe(0);
    expect(result.after.potions).toBe(0);
    expect(result.after.doors.every((door) => door.blocking)).toBe(true);
    expect(result.after.doors.filter((door) => door.locked)).toHaveLength(1);
    expect(result.after.enemies).toBeGreaterThan(0);
    expect(result.after.traps).toBeGreaterThanOrEqual(2);
    expect(result.after.lightingRooms[0]).toBe(result.after.currentRoom);
    expect(result.after.boss).toBeNull();
    expect(result.after.guardian).toBeTruthy();

    await captureScreenshot(page, 'descent-depth2-1280x720.png');
    assertClean(diag);
  });

  test('standing on the stairs descends automatically after a short beat', async ({ page }) => {
    test.setTimeout(60_000);
    const diag = await openFile(page, { query: '?seed=auto-descent' });
    await page.waitForTimeout(500);

    const result = await page.evaluate(`(() => {
      ${HELPERS}
      g.act('testClearEnemies');
      const before = { depth: g.state().depth, floorSeed: T().world.floorSeed };
      const stairs = T().interactables.stairs;
      g.act('testPlaceHero', { x: stairs.x, z: stairs.z, facing: 0 });
      advance(0.3);
      const waiting = { depth: g.state().depth, inside: T().interactables.stairs?.inside };
      advance(0.4);
      return { before, waiting, after: { depth: g.state().depth, floorSeed: T().world.floorSeed, hero: g.state().hero } };
    })()`);

    expect(result.waiting.depth).toBe(1);
    expect(result.waiting.inside).toBe(true);
    expect(result.after.depth).toBe(2);
    expect(result.after.floorSeed).not.toBe(result.before.floorSeed);
    expect(result.after.hero.hp).toBe(result.after.hero.maxHp);
    assertClean(diag);
  });

  test('depth 3 spawns the Bone Colossus as the key holder and depth 4 clears the boss', async ({ page }) => {
    test.setTimeout(90_000);
    const diag = await openFile(page, { query: '?seed=boss-floor' });
    await page.waitForTimeout(500);

    const bossResult = await page.evaluate(`(() => {
      ${HELPERS}
      // Move to depth 3, removing only the rooms we pass so the depth-3 boss stays.
      g.act('testSetTrapsEnabled', { enabled: false });
      for (let depth = 1; depth < 3; depth += 1) {
        g.act('testClearEnemies');
        g.act('testSetTrapsEnabled', { enabled: false });
        const stairs = T().interactables.stairs;
        g.act('testPlaceHero', { x: stairs.x, z: stairs.z, facing: 0 });
        advance(0.15);
        const moved = g.act('descend').result;
        if (!moved.ok) return { error: 'descend failed', moved };
        advance(0.05);
      }
      const dungeon = T().world.dungeon;
      const keyRoom = dungeon.rooms.find((room) => room.role === 'key');
      const exitRoom = dungeon.rooms.find((room) => room.role === 'exit');
      const boss = T().enemies.enemies.find((enemy) => enemy.boss);
      const initial = { depth: g.state().depth, boss, stateBoss: g.state().boss, keyRoom, exitRoom };
      if (!boss) return { initial };
      for (const enemy of T().enemies.enemies) {
        if (enemy.id !== boss.id) g.act('testRemoveEnemy', { id: enemy.id });
      }
      g.act('testSetEnemyHp', { id: boss.id, hp: 1 });
      comboKill(boss.id);
      advance(0.1);
      const dropped = {
        keyPresent: T().pickups.keyPresent,
        hasKey: g.state().hasKey,
        enemyKilled: T().enemies.eventCounts.enemyKilled,
        slain: g.state().slain,
      };
      collectKey();
      const withKey = { hasKey: g.state().hasKey };
      const door = unlockExitDoor();
      const stairs = goToStairsAndDescend();
      advance(0.1);
      const next = {
        depth: g.state().depth,
        boss: g.state().boss,
        enemiesWithBoss: T().enemies.enemies.filter((enemy) => enemy.boss).length,
        keyPresent: T().pickups.keyPresent,
        hasKey: g.state().hasKey,
      };
      return { initial, dropped, withKey, door, stairs, next };
    })()`);

    expect(bossResult.initial.depth).toBe(3);
    expect(bossResult.initial.boss).toBeTruthy();
    expect(bossResult.initial.boss.kind).toBe('bone-colossus');
    expect(bossResult.initial.boss.roomId).toBe(bossResult.initial.keyRoom.id);
    expect(bossResult.initial.boss.roomId).not.toBe(bossResult.initial.exitRoom.id);
    expect(bossResult.initial.stateBoss.name).toBe('Bone Colossus');
    expect(bossResult.dropped.keyPresent || bossResult.dropped.hasKey).toBe(true);
    expect(bossResult.dropped.enemyKilled).toBeGreaterThanOrEqual(1);
    expect(bossResult.withKey.hasKey).toBe(true);
    expect(bossResult.door.locked).toBe(false);
    expect(bossResult.stairs.ok).toBe(true);
    expect(bossResult.next.depth).toBe(4);
    expect(bossResult.next.boss).toBeNull();
    expect(bossResult.next.enemiesWithBoss).toBe(0);
    expect(bossResult.next.hasKey).toBe(false);

    await captureScreenshot(page, 'descent-depth4-1280x720.png');
    assertClean(diag);
  });
});
