import { test, expect } from 'playwright/test';
import {
  assertClean,
  captureScreenshot,
  openFile,
  openTestRoom,
} from './helpers.js';

const ALLOWED_TEXT = [
  /^TORCHLIGHT DEPTHS$/,
  /^GOLD \d+$/,
  /^DEPTH \d+$/,
  /^SLAIN \d+$/,
  /^BONE COLOSSUS$/,
  /^FLOOD WARDEN$/,
  /^FORGE TYRANT$/,
  /^KEY FOUND$/,
  /^DOOR UNLOCKED$/,
  /^UPGRADED: (BLADE|TORCH|VITALITY)$/,
  /^YOU DIED$/,
  /^click for sound$/,
];

function expectAllowedText(hud) {
  for (const text of hud.visibleText) {
    expect(ALLOWED_TEXT.some((pattern) => pattern.test(text)), `unexpected overlay text: ${text}`).toBe(true);
  }
}

test.describe('pixel-font HUD, boss bar, toasts, title, death card, and sound hint', () => {
  test('HUD tracks hearts, gold, depth, slain, boss bar, and hides the title after ~2s', async ({ page }) => {
    test.setTimeout(60_000);
    const diag = await openTestRoom(page, { ai: false });
    const initial = await page.evaluate(() => window.__game.telemetry().hud);
    expect(initial.font).toBe('pixel-5x7');
    expect(initial.titleVisible).toBe(true);
    expect(initial.titleTimeLeft).toBeGreaterThan(0);
    expect(initial.hearts).toEqual({ hp: 4, maxHp: 4, shown: 4 });
    expect(initial.stats).toEqual(['GOLD 0', 'DEPTH 1', 'SLAIN 0']);
    expect(initial.boss).toBeNull();
    expect(initial.soundHintVisible).toBe(true);
    expectAllowedText(initial);
    expect(initial.visibleText).toContain('TORCHLIGHT DEPTHS');
    expect(initial.visibleText).toContain('click for sound');

    const changed = await page.evaluate(() => {
      const g = window.__game;
      g.act('testSetGold', { gold: 137 });
      g.act('testSetHeroHp', { hp: 2 });
      g.act('testSpawnEnemy', { kind: 'bone-colossus', x: 2, z: 0 });
      g.act('advance', { seconds: 0.1 });
      return g.telemetry().hud;
    });
    expect(changed.hearts.hp).toBe(2);
    expect(changed.stats).toEqual(['GOLD 137', 'DEPTH 1', 'SLAIN 0']);
    expect(changed.boss).not.toBeNull();
    expect(changed.boss.name).toBe('Bone Colossus');
    expect(changed.boss.hp).toBe(16);
    expect(changed.boss.maxHp).toBe(16);
    expect(changed.visibleText).toContain('BONE COLOSSUS');
    expectAllowedText(changed);

    const hidden = await page.evaluate(() => {
      const g = window.__game;
      g.act('testClearEnemies');
      g.act('advance', { seconds: 2.2 });
      return g.telemetry().hud;
    });
    expect(hidden.titleVisible).toBe(false);
    expect(hidden.titleTimeLeft).toBe(0);
    expect(hidden.boss).toBeNull();
    expect(hidden.visibleText).not.toContain('TORCHLIGHT DEPTHS');
    expect(hidden.visibleText).not.toContain('BONE COLOSSUS');
    expectAllowedText(hidden);
    await captureScreenshot(page, 'hud-fixture-1280x720.png');

    assertClean(diag);
  });

  test('key, unlock, and upgrade toasts appear and clear', async ({ page }) => {
    test.setTimeout(60_000);
    const diag = await openFile(page, { query: '?seed=hud-toast-test', ai: true });

    const result = await page.evaluate(() => {
      const g = window.__game;
      const T = () => g.telemetry();
      g.act('testSetAIEnabled', { enabled: false });
      const enemies = T().enemies.enemies;
      const guardian = enemies.find((enemy) => enemy.keyGuardian);
      for (const enemy of enemies) {
        if (enemy.id !== guardian.id) g.act('testRemoveEnemy', { id: enemy.id });
      }
      g.act('testSetEnemyHp', { id: guardian.id, hp: 1 });
      g.act('testSetEnemyCooldown', { id: guardian.id, cooldown: 99 });
      const forward = { x: Math.sin(guardian.facing), z: Math.cos(guardian.facing) };
      const offsets = [
        [-forward.x, -forward.z],
        [forward.z, -forward.x],
        [-forward.z, forward.x],
        [forward.x, forward.z],
      ];
      for (const [ox, oz] of offsets) {
        const px = guardian.x + ox * 1.0;
        const pz = guardian.z + oz * 1.0;
        if (!g.act('testPointFree', { x: px, z: pz, r: 0.26 }).result) continue;
        g.act('testPlaceHero', { x: px, z: pz, facing: Math.atan2(-ox, -oz) });
        break;
      }
      for (let i = 0; i < 80 && !T().pickups.keyPresent && !g.state().hasKey; i += 1) {
        const movement = T().movement;
        if (!movement.attack) g.act('attack');
        g.act('advance', { seconds: 0.05 });
      }
      const key = T().pickups.key;
      if (key && !g.state().hasKey) {
        g.act('testPlaceHero', { x: key.x, z: key.z, facing: 0 });
        g.act('advance', { seconds: 0.1 });
      }
      const keyToast = { ...T().hud, lastToast: g.state().lastToast };
      g.act('advance', { seconds: 2.7 });

      const lockedDoor = T().interactables.doors.find((door) => door.locked);
      if (lockedDoor) {
        for (const [dx, dz] of [[0, 1.2], [0, -1.2], [1.2, 0], [-1.2, 0]]) {
          const px = lockedDoor.x + dx;
          const pz = lockedDoor.z + dz;
          if (!g.act('testPointFree', { x: px, z: pz, r: 0.26 }).result) continue;
          g.act('testPlaceHero', { x: px, z: pz, facing: 0 });
          break;
        }
        g.act('advance', { seconds: 0.2 });
      }
      const unlockToast = { ...T().hud, lastToast: g.state().lastToast };
      g.act('advance', { seconds: 2.7 });

      g.act('testSetGold', { gold: 100 });
      const bought = g.act('buy', { track: 'blade' }).result;
      const upgradeToast = { ...T().hud, lastToast: g.state().lastToast };

      g.act('advance', { seconds: 3.0 });
      const cleared = { ...T().hud, lastToast: g.state().lastToast };
      return {
        keyPresent: Boolean(key) || g.state().hasKey,
        keyToast,
        unlockToast,
        upgradeToast,
        bought,
        cleared,
        door: lockedDoor ? { id: lockedDoor.id } : null,
      };
    });

    expect(result.keyPresent).toBe(true);
    expect(result.keyToast.toast).not.toBeNull();
    expect(result.keyToast.toast.text).toBe('KEY FOUND');
    expect(result.keyToast.lastToast).toBe('KEY FOUND');
    expectAllowedText(result.keyToast);

    expect(result.unlockToast.toast).not.toBeNull();
    expect(result.unlockToast.toast.text).toBe('DOOR UNLOCKED');
    expect(result.unlockToast.lastToast).toBe('DOOR UNLOCKED');
    expectAllowedText(result.unlockToast);

    expect(result.bought.ok).toBe(true);
    expect(result.upgradeToast.toast).not.toBeNull();
    expect(result.upgradeToast.toast.text).toBe('UPGRADED: BLADE');
    expect(result.upgradeToast.lastToast).toBe('UPGRADED: BLADE');
    expectAllowedText(result.upgradeToast);

    expect(result.cleared.toast).toBeNull();
    expect(result.cleared.lastToast).toBeNull();
    expectAllowedText(result.cleared);

    assertClean(diag);
  });

  test('death card shows depth and slain, then clears when the fresh run starts', async ({ page }) => {
    test.setTimeout(60_000);
    const diag = await openFile(page, { query: '?seed=hud-death-test', ai: true });

    const result = await page.evaluate(() => {
      const g = window.__game;
      const T = () => g.telemetry();
      g.act('testSetAIEnabled', { enabled: false });
      g.act('testClearEnemies');
      g.act('testClearPickups');
      g.act('advance', { seconds: 0.2 });
      g.act('testSetHeroHp', { hp: 1 });
      const trapIndex = T().traps.traps.findIndex((trap) => trap.kind === 'spikes');
      const trap = T().traps.traps[trapIndex];
      g.act('testPlaceHero', { x: trap.x, z: trap.z, facing: 0 });
      g.act('testTriggerTrap', { index: trapIndex });
      g.act('advance', { seconds: 0.1 });
      const during = {
        state: g.state(),
        hud: T().hud,
      };
      g.act('advance', { seconds: 4.2 });
      const after = {
        state: g.state(),
        hud: T().hud,
      };
      return { during, after };
    });

    expect(result.during.state.gameState).toBe('deathCard');
    expect(result.during.hud.deathCard).not.toBeNull();
    expect(result.during.hud.deathCard.depth).toBe(1);
    expect(result.during.hud.deathCard.slain).toBe(0);
    expect(result.during.hud.visibleText).toContain('YOU DIED');
    expect(result.during.hud.visibleText).toContain('DEPTH 1');
    expect(result.during.hud.visibleText).toContain('SLAIN 0');
    expectAllowedText(result.during.hud);

    expect(result.after.state.gameState).toBe('playing');
    expect(result.after.hud.deathCard).toBeNull();
    expect(result.after.hud.visibleText).not.toContain('YOU DIED');
    expectAllowedText(result.after.hud);

    assertClean(diag);
  });

  test('sound hint click hands over without an action and is visible in the corner', async ({ page }) => {
    test.setTimeout(60_000);
    const diag = await openFile(page, { query: '?seed=hud-hint-test', ai: true });

    const before = await page.evaluate(() => {
      const g = window.__game;
      g.act('testSetAIEnabled', { enabled: false });
      g.act('testClearEnemies');
      const room = g.telemetry().world.dungeon.rooms.find((r) => r.role === 'start');
      g.act('testPlaceHero', { x: room.cx, z: room.cz, facing: 0 });
      g.act('advance', { seconds: 0.1 });
      const hint = document.getElementById('sound-hint');
      const rect = hint.getBoundingClientRect();
      return {
        state: g.state(),
        hint: { text: hint.textContent, hidden: hint.hidden, rect: rect.toJSON() },
        hud: g.telemetry().hud,
      };
    });
    expect(before.hint.text).toBe('click for sound');
    expect(before.hint.hidden).toBe(false);
    expect(before.hint.rect.right).toBeGreaterThan(0);
    expect(before.hint.rect.bottom).toBeGreaterThan(0);
    expect(before.hud.soundHintVisible).toBe(true);
    expect(before.hud.visibleText).toContain('click for sound');

    await page.locator('#sound-hint').click();
    const after = await page.evaluate(() => {
      const g = window.__game;
      g.act('advance', { seconds: 0.2 });
      return { state: g.state(), movement: g.telemetry().movement, input: g.telemetry().input };
    });
    expect(after.state.mode).toBe('player');
    expect(after.input.handoverCount).toBe(1);
    expect(after.movement.action).not.toBe('attack');
    expect(after.movement.action).not.toBe('dodge');
    expect(after.movement.attack).toBeNull();
    expect(Math.hypot(
      after.state.hero.x - before.state.hero.x,
      after.state.hero.z - before.state.hero.z,
    )).toBeLessThan(0.05);
    expect(after.state.runSeed).toBe(before.state.runSeed);
    expect(after.state.depth).toBe(before.state.depth);

    assertClean(diag);
  });

  test('HUD scales crisply at 1280x720, 1920x1080, and 900x600 with integer pixel scales', async ({ page }) => {
    test.setTimeout(60_000);
    const diag = await openTestRoom(page, { ai: false });
    await page.evaluate(() => {
      const g = window.__game;
      g.act('testSetGold', { gold: 245 });
      g.act('testSetHeroHp', { hp: 3 });
      g.act('advance', { seconds: 2.1 });
    });

    for (const [width, height] of [[1280, 720], [1920, 1080], [900, 600]]) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(120);
      const info = await page.evaluate(() => {
        const g = window.__game;
        const hud = g.telemetry().hud;
        const canvas = document.getElementById('hud');
        const ctx = canvas.getContext('2d');
        const image = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        let opaque = 0;
        for (let i = 3; i < image.length; i += 4) if (image[i] > 32) opaque += 1;
        return {
          hud,
          overlay: g.telemetry().render.overlayWidth,
          overlayHeight: g.telemetry().render.overlayHeight,
          opaque,
        };
      });
      expect(info.hud.layout.width).toBe(width);
      expect(info.hud.layout.height).toBe(height);
      expect(info.hud.layout.integerScale).toBe(true);
      expect(info.hud.layout.scale).toBeGreaterThanOrEqual(2);
      expect(info.hud.layout.titleScale).toBeGreaterThanOrEqual(3);
      expect(info.overlay).toBe(width);
      expect(info.overlayHeight).toBe(height);
      expect(info.opaque).toBeGreaterThan(1000);
      expect(info.hud.titleVisible).toBe(false);
      expect(info.hud.stats).toEqual(['GOLD 245', 'DEPTH 1', 'SLAIN 0']);
      expectAllowedText(info.hud);
      await captureScreenshot(page, `hud-${width}x${height}.png`);
    }

    assertClean(diag);
  });
});
