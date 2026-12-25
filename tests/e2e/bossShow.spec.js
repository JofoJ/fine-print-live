// A boss's moments are only shown: its name comes up as its room goes live, takes no
// click and no key, and is gone again, and its end is told once it is beaten.

import { test, expect } from 'playwright/test';
import { assertClean, openFile } from './helpers.js';

test.use({ viewport: { width: 640, height: 360 } });

test('a boss is named as its room goes live, and nothing is held up for it', async ({ page }) => {
  const diag = await openFile(page, { query: '?seed=rooms', map: 'office' });
  await page.waitForTimeout(300);
  const at = await page.evaluate(() => {
    const { act, telemetry } = window.__game;
    act('testSetAIEnabled', { enabled: false });
    act('testOpenAllDoors');
    const boss = telemetry().enemies.enemies.find((enemy) => enemy.boss);
    const roomOf = (point) => act('testWorldAt', point).result.room;
    // On the free floor of its room, out of its reach.
    for (let i = 0; i < 16; i += 1) {
      const turn = (i / 16) * Math.PI * 2;
      const spot = { x: boss.x + Math.sin(turn) * 3, z: boss.z + Math.cos(turn) * 3 };
      if (roomOf(spot) !== roomOf(boss) || !act('testPointFree', spot).result) continue;
      act('testPlaceHero', spot);
      return { boss: boss.id, spot };
    }
    return null;
  });
  const card = page.locator('#boss-card');
  await expect(card).toBeVisible();
  await expect(card.locator('strong')).not.toBeEmpty();
  expect(await card.evaluate((node) => getComputedStyle(node).pointerEvents)).toBe('none');
  // The boss is at it, and so is the clock, with the name still up.
  const first = await page.evaluate(() => window.__game.state().time);
  await page.waitForTimeout(400);
  await expect(card).toBeVisible();
  expect(await page.evaluate(() => window.__game.state().time)).toBeGreaterThan(first);
  await expect(card).toBeHidden();
  expect(at).not.toBeNull();
  assertClean(diag);
});

test('its end is told by itself, and what the room pays is told after it', async ({ page }) => {
  const diag = await openFile(page, { query: '?seed=rooms', map: 'office' });
  await page.evaluate(() => {
    const { act, telemetry } = window.__game;
    act('testSetAIEnabled', { enabled: false });
    act('testOpenAllDoors');
    const { x, z } = telemetry().enemies.enemies.find((enemy) => enemy.boss);
    act('testPlaceHero', { x: x + 1.2, z, facing: -Math.PI / 2 });
  });
  const card = page.locator('#boss-card');
  await expect(card).toHaveClass(/enters/);
  /** Beside it and swinging at it, until it is down. */
  await expect(async () => {
    await page.evaluate(() => {
      const { act, telemetry } = window.__game;
      const { id, x, z, alive } = telemetry().enemies.enemies.find((enemy) => enemy.boss);
      if (!alive) return;
      act('testSetHeroHp', { hp: 50 });
      act('testSetEnemyHp', { id, hp: 1 });
      act('testPlaceHero', { x: x + 1.2, z, facing: -Math.PI / 2 });
    });
    await page.keyboard.press('KeyJ', { delay: 60 });
    await expect(card).toHaveClass(/defeated/, { timeout: 300 });
  }).toPass({ timeout: 20_000 });
  const notice = page.locator('#notice');
  expect(await notice.isVisible()).toBe(false);
  await expect(card).toBeHidden({ timeout: 10_000 });
  await expect(notice).toBeVisible();
  assertClean(diag);
});
