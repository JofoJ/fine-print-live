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

test.describe('UI and audio polish', () => {
  test('toast queue, low-health feedback, title timing, and death-card timing', async ({ page }) => {
    test.setTimeout(60_000);
    const diag = await openFile(page, { query: '?seed=polish-ui-test', ai: true });

    const ui = await page.evaluate(() => {
      const g = window.__game;
      const T = () => g.telemetry();
      g.act('testSetAIEnabled', { enabled: false });
      g.act('testClearEnemies');
      g.act('testClearPickups');
      g.act('advance', { seconds: 0.1 });
      const initialTitle = T().hud;
      g.act('testSetGold', { gold: 200 });
      g.act('buy', { track: 'blade' });
      const firstToast = T().hud;
      g.act('buy', { track: 'torch' });
      const queuedToast = T().hud;
      g.act('advance', { seconds: 2.7 });
      const secondToast = T().hud;
      g.act('advance', { seconds: 2.7 });
      const clearedToast = T().hud;
      g.act('testSetHeroHp', { hp: 1 });
      const low = T().hud;
      g.act('testSetHeroHp', { hp: 4 });
      const healthy = T().hud;
      g.act('advance', { seconds: 2.1 });
      const late = T().hud;
      return { initialTitle, firstToast, queuedToast, secondToast, clearedToast, low, healthy, late };
    });

    expect(ui.initialTitle.titleVisible).toBe(true);
    expect(ui.firstToast.toast).not.toBeNull();
    expect(ui.firstToast.toast.text).toBe('UPGRADED: BLADE');
    expect(ui.firstToast.toastQueue).toEqual([]);
    expect(ui.queuedToast.toast.text).toBe('UPGRADED: BLADE');
    expect(ui.queuedToast.toastQueue).toEqual(['UPGRADED: TORCH']);
    expect(ui.secondToast.toast.text).toBe('UPGRADED: TORCH');
    expect(ui.secondToast.toastQueue).toEqual([]);
    expect(ui.clearedToast.toast).toBeNull();
    expect(ui.clearedToast.toastQueue).toEqual([]);
    expect(ui.low.lowHealth.active).toBe(true);
    expect(ui.low.lowHealth.hp).toBe(1);
    expect(ui.healthy.lowHealth.active).toBe(false);
    expect(ui.late.titleVisible).toBe(false);
    for (const snapshot of [ui.initialTitle, ui.firstToast, ui.queuedToast, ui.secondToast, ui.clearedToast, ui.low, ui.healthy, ui.late]) {
      for (const text of snapshot.visibleText) {
        expect(ALLOWED_TEXT.some((pattern) => pattern.test(text)), `unexpected text: ${text}`).toBe(true);
      }
    }

    // Death card stays for about four seconds then clears on the fresh run.
    const deathDiag = await openFile(page, { query: '?seed=polish-death-test', ai: true });
    const death = await page.evaluate(() => {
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
      g.act('advance', { seconds: 0.05 });
      const shown = { state: g.state(), hud: T().hud };
      g.act('advance', { seconds: 2.0 });
      const middle = { state: g.state(), hud: T().hud };
      g.act('advance', { seconds: 2.1 });
      const after = { state: g.state(), hud: T().hud };
      return { shown, middle, after };
    });
    expect(death.shown.state.gameState).toBe('deathCard');
    expect(death.shown.hud.deathCard).not.toBeNull();
    expect(death.shown.hud.visibleText).toContain('YOU DIED');
    expect(death.middle.state.gameState).toBe('deathCard');
    expect(death.middle.hud.deathCard.timeLeft).toBeGreaterThan(1.5);
    expect(death.after.state.gameState).toBe('playing');
    expect(death.after.hud.deathCard).toBeNull();
    expect(death.after.hud.visibleText).not.toContain('YOU DIED');
    expect(death.after.hud.titleVisible).toBe(false);

    assertClean(diag);
    assertClean(deathDiag);
  });

  test('two-minute audio smoke test stays bounded and error-free during real combat', async ({ page }) => {
    test.setTimeout(120_000);
    const diag = await openFile(page, { query: '?seed=audio-smoke-test', ai: true });
    await page.locator('#sound-hint').click();
    await page.waitForTimeout(150);
    await page.evaluate(() => {
      const g = window.__game;
      g.act('releaseControl');
    });

    for (let i = 0; i < 120; i += 1) {
      await page.evaluate(() => window.__game.act('advance', { seconds: 1 }));
      await page.waitForTimeout(12);
    }
    await page.waitForTimeout(250);

    const result = await page.evaluate(() => {
      const g = window.__game;
      const t = g.telemetry();
      return {
        state: g.state(),
        audio: t.audio,
        ai: t.ai,
        hud: t.hud,
        hintHidden: document.getElementById('sound-hint').hidden,
      };
    });
    expect(result.state.time).toBeGreaterThanOrEqual(120);
    expect(result.state.audioEnabled).toBe(true);
    expect(result.audio.enabled).toBe(true);
    expect(result.audio.contextState).toBe('running');
    expect(result.audio.errors).toBe(0);
    expect(result.audio.activeVoices).toBeLessThanOrEqual(result.audio.maxVoices);
    expect(result.audio.totalVoices).toBeGreaterThan(20);
    expect(result.audio.masterGain).toBeGreaterThan(0);
    expect(result.audio.masterGain).toBeLessThanOrEqual(1);
    for (const key of ['hit', 'swingHit', 'kill', 'coinCollected', 'footstep']) {
      expect(result.audio.soundCounts[key], `missing sound ${key}`).toBeGreaterThan(0);
    }
    for (const entry of result.audio.recent) {
      expect(Number.isFinite(entry.gain)).toBe(true);
      expect(entry.gain).toBeGreaterThan(0);
      expect(entry.gain).toBeLessThan(1);
      expect(Number.isFinite(entry.duration)).toBe(true);
      expect(entry.duration).toBeGreaterThan(0);
      expect(entry.duration).toBeLessThan(2);
    }
    expect(result.state.slain).toBeGreaterThan(5);
    expect(result.ai.watchdogTriggers).toBeLessThanOrEqual(2);
    expect(result.ai.stuckEvents).toBeLessThanOrEqual(2);
    expect(result.hintHidden).toBe(true);
    expect(result.hud.soundHintVisible).toBe(false);

    assertClean(diag);
  });

  test('polished HUD, hint, and low-health feedback stay crisp at 1280x720 and 1920x1080', async ({ page }) => {
    test.setTimeout(60_000);
    const diag = await openTestRoom(page, { ai: false });
    await page.evaluate(() => {
      const g = window.__game;
      g.act('testSetGold', { gold: 987 });
      g.act('testSetHeroHp', { hp: 1 });
      g.act('testSpawnEnemy', { kind: 'bone-colossus', x: 2, z: 0, hp: 16, attackCooldown: 99 });
      g.act('advance', { seconds: 2.1 });
    });
    await page.waitForTimeout(260);

    const layouts = [];
    for (const [width, height] of [[1280, 720], [1920, 1080]]) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(260);
      const info = await page.evaluate(() => {
        const g = window.__game;
        const t = g.telemetry();
        const hint = document.getElementById('sound-hint');
        const rect = hint.getBoundingClientRect();
        return {
          hud: t.hud,
          hint: { hidden: hint.hidden, rect: rect.toJSON() },
          overlay: { width: t.render.overlayWidth, height: t.render.overlayHeight },
        };
      });
      expect(info.hud.layout.width).toBe(width);
      expect(info.hud.layout.height).toBe(height);
      expect(info.hud.layout.integerScale).toBe(true);
      expect(info.hud.layout.scale).toBe(width >= 1600 ? 3 : 2);
      expect(info.hud.titleVisible).toBe(false);
      expect(info.hud.lowHealth.active).toBe(true);
      expect(info.hud.boss).not.toBeNull();
      expect(info.hud.boss.name).toBe('Bone Colossus');
      expect(info.hud.stats).toEqual(['GOLD 987', 'DEPTH 1', 'SLAIN 0']);
      expect(info.hint.hidden).toBe(false);
      expect(info.hint.rect.left).toBeLessThanOrEqual(20);
      expect(info.hint.rect.bottom).toBeGreaterThan(height - 60);
      expect(info.hint.rect.top).toBeGreaterThan(100);
      expect(info.overlay).toEqual({ width, height });
      for (const text of info.hud.visibleText) {
        expect(ALLOWED_TEXT.some((pattern) => pattern.test(text)), `unexpected text: ${text}`).toBe(true);
      }
      layouts.push({ width, height, scale: info.hud.layout.scale, hint: info.hint });
      await captureScreenshot(page, `polish-hud-${width}x${height}.png`);
    }
    expect(layouts[0].scale).toBe(2);
    expect(layouts[1].scale).toBe(3);

    // Narrow viewport: hint tucks into the corner without covering hearts.
    await page.setViewportSize({ width: 600, height: 400 });
    await page.waitForTimeout(180);
    const narrow = await page.evaluate(() => {
      const hint = document.getElementById('sound-hint').getBoundingClientRect();
      return { rect: hint.toJSON(), hud: window.__game.telemetry().hud };
    });
    expect(narrow.hud.layout.integerScale).toBe(true);
    expect(narrow.rect.left).toBeLessThanOrEqual(14);
    expect(narrow.rect.bottom).toBeGreaterThan(360);
    expect(narrow.rect.top).toBeGreaterThan(100);
    await captureScreenshot(page, 'polish-hud-600x400.png');

    assertClean(diag);
  });
});
