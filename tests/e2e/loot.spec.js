import { test, expect } from 'playwright/test';
import { assertClean, captureScreenshot, openFile, openTestRoom } from './helpers.js';

test.describe('loot, potions, gold, and chests', () => {
  test('a chest opens once, bursts 9-14 coins and a potion, and the hero collects them', async ({ page }) => {
    test.setTimeout(60_000);
    const diag = await openFile(page, { query: '?seed=loot-test' });
    await page.waitForTimeout(500);

    const result = await page.evaluate(() => {
      const g = window.__game;
      const T = () => g.telemetry();
      const advance = (seconds) => g.act('advance', { seconds });
      g.act('testClearEnemies');
      g.act('testClearPickups');
      const dungeon = T().world.dungeon;
      const chest = T().interactables.chests[0];
      const room = dungeon.rooms.find((candidate) => candidate.id === chest.roomId);
      let dx = room.cx - chest.x;
      let dz = room.cz - chest.z;
      const len = Math.hypot(dx, dz);
      dx /= len;
      dz /= len;
      g.act('testPlaceHero', { x: chest.x + dx * 1.25, z: chest.z + dz * 1.25, facing: 0 });
      g.act('interact');
      advance(0.12);
      const opened = {
        pickups: T().pickups,
        loot: T().loot,
        chest: T().interactables.chests.find((candidate) => candidate.id === chest.id),
        gold: g.state().gold,
        potions: g.state().hero.potions,
      };
      advance(2.5);
      const collected = {
        pickups: T().pickups,
        gold: g.state().gold,
        potions: g.state().hero.potions,
        loot: T().loot,
      };
      g.act('interact');
      advance(0.12);
      const second = { loot: T().loot, pickups: T().pickups };
      return { chest, opened, collected, second };
    });

    expect(result.opened.chest.opened).toBe(true);
    expect(result.opened.pickups.coinCount).toBeGreaterThanOrEqual(9);
    expect(result.opened.pickups.coinCount).toBeLessThanOrEqual(14);
    expect(result.opened.pickups.potionCount).toBe(1);
    expect(result.opened.loot.eventCounts.chestsLooted).toBe(1);
    expect(result.opened.loot.eventCounts.chestCoins).toBe(result.opened.pickups.coinCount);
    expect(result.opened.gold).toBe(0);

    expect(result.collected.gold).toBeGreaterThanOrEqual(9);
    expect(result.collected.gold).toBeLessThanOrEqual(14);
    expect(result.collected.potions).toBeGreaterThanOrEqual(1);
    expect(result.collected.pickups.coinCount).toBe(0);
    expect(result.collected.pickups.potionCount).toBe(0);

    // Interacting again cannot duplicate chest loot.
    expect(result.second.loot.eventCounts.chestsLooted).toBe(1);
    expect(result.second.loot.eventCounts.chestCoins).toBe(result.opened.loot.eventCounts.chestCoins);
    expect(result.second.pickups.coinCount).toBe(0);

    await captureScreenshot(page, 'loot-chest-room-1280x720.png');
    assertClean(diag);
  });

  test('potions fill to the cap, are consumed by drinking, heal after a short commitment, and are not wasted at full health', async ({ page }) => {
    test.setTimeout(60_000);
    const diag = await openTestRoom(page);
    await page.waitForTimeout(350);

    const result = await page.evaluate(() => {
      const g = window.__game;
      const T = () => g.telemetry();
      const advance = (seconds) => g.act('advance', { seconds });
      g.act('testClearPickups');
      g.act('testPlaceHero', { x: 0, z: 0, facing: 0 });
      for (let i = 0; i < 4; i += 1) g.act('testSpawnPotion', { x: 1.1 + i * 0.04, z: i * 0.06 });
      advance(2.0);
      const capped = { potions: g.state().hero.potions, pickups: T().pickups };

      g.act('testClearPickups');
      g.act('testSetHeroHp', { hp: 1 });
      g.act('potion');
      advance(0.04);
      const drinking = { movement: T().movement, hero: g.state().hero, feel: T().feel };
      advance(0.55);
      const healed = { movement: T().movement, hero: g.state().hero };

      // Refill, then try to drink at full health: nothing is consumed.
      g.act('testSpawnPotion', { x: 1.0, z: 0 });
      advance(1.5);
      g.act('testSetHeroHp', { hp: 4 });
      const beforeFull = g.state().hero.potions;
      g.act('potion');
      advance(0.1);
      const fullHealth = { movement: T().movement, hero: g.state().hero, beforePotions: beforeFull };
      advance(0.5);
      const afterFull = { movement: T().movement, hero: g.state().hero };
      return { capped, drinking, healed, fullHealth, afterFull };
    });

    expect(result.capped.potions).toBe(3);
    expect(result.capped.pickups.potionCount).toBe(1);

    expect(result.drinking.movement.drinking).toBe(true);
    expect(result.drinking.movement.action).toBe('drink');
    expect(result.drinking.movement.potions).toBe(2);
    expect(result.drinking.hero.potions).toBe(2);
    expect(result.drinking.hero.hp).toBe(1);
    expect(result.drinking.feel.potion.heal).toBe(2);
    expect(result.drinking.feel.potion.duration).toBeGreaterThan(0.2);

    expect(result.healed.movement.drinking).toBe(false);
    expect(result.healed.movement.action).toBe('idle');
    expect(result.healed.hero.hp).toBe(3);
    expect(result.healed.hero.potions).toBe(2);

    expect(result.fullHealth.beforePotions).toBe(3);
    expect(result.fullHealth.hero.potions).toBe(3);
    expect(result.fullHealth.movement.drinking).toBe(false);
    expect(result.fullHealth.hero.hp).toBe(4);
    expect(result.afterFull.hero.potions).toBe(3);

    assertClean(diag);
  });

  test('a boss kill guarantees a potion drop and a pile of coins', async ({ page }) => {
    test.setTimeout(60_000);
    const diag = await openTestRoom(page);
    await page.waitForTimeout(350);

    const result = await page.evaluate(() => {
      const g = window.__game;
      const T = () => g.telemetry();
      const advance = (seconds) => g.act('advance', { seconds });
      g.act('testClearEnemies');
      g.act('testClearPickups');
      g.act('testSetHeroHp', { hp: 4 });
      g.act('testPlaceHero', { x: -1.8, z: 0, facing: Math.PI / 2 });
      g.act('testSpawnEnemy', { kind: 'bone-colossus', x: 0, z: 0, hp: 1, attackCooldown: 99 });
      g.act('attack');
      advance(0.02);
      let guard = 0;
      while (T().combat.killCount < 1 && guard < 100) {
        advance(0.02);
        guard += 1;
      }
      const onKill = {
        loot: T().loot,
        pickups: T().pickups,
        vfx: T().vfx,
        combat: T().combat,
        gold: g.state().gold,
      };
      advance(2.5);
      const collected = { gold: g.state().gold, potions: g.state().hero.potions, pickups: T().pickups };
      return { onKill, collected };
    });

    expect(result.onKill.combat.killCount).toBe(1);
    expect(result.onKill.loot.eventCounts.killsWithPotion).toBe(1);
    expect(result.onKill.pickups.potionCount).toBeGreaterThanOrEqual(1);
    expect(result.onKill.vfx.debris.bone.active).toBeGreaterThanOrEqual(10);
    expect(result.onKill.vfx.debris.goo.active).toBeGreaterThanOrEqual(6);
    expect(result.collected.potions).toBeGreaterThanOrEqual(1);
    expect(result.collected.gold).toBeGreaterThanOrEqual(8);
    assertClean(diag);
  });
});
