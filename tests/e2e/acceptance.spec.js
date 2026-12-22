import { readFileSync } from 'node:fs';
import path from 'node:path';
import { test, expect } from 'playwright/test';
import {
  assertClean,
  attachDiagnostics,
  BUILT_FILE,
  captureScreenshot,
  fileUrl,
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

test.describe('acceptance audit coverage', () => {
  test('the deliverable is one self-contained HTML file with no external assets', () => {
    const html = readFileSync(BUILT_FILE, 'utf8');
    expect(html.startsWith('<!doctype html>')).toBe(true);
    expect(html.length).toBeGreaterThan(500_000);
    expect(html).toContain('id="game"');
    expect(html).toContain('id="hud"');
    expect(html).toContain('id="sound-hint"');
    expect(html).not.toMatch(/<script[^>]+\bsrc\s*=/i);
    expect(html).not.toMatch(/<link[^>]+\bhref\s*=/i);
    expect(html).not.toMatch(/@import\s+(url\()?['"]?https?:/i);
    const urls = html.match(/https?:\/\/[^\s"'<>)]+/g) ?? [];
    const external = urls.filter((url) => !url.startsWith('http://www.w3.org/'));
    expect(external).toEqual([]);
  });

  test('default boot with no query runs the attract AI with HUD, hint, and allowed text only', async ({ page }) => {
    test.setTimeout(60_000);
    const diag = attachDiagnostics(page);
    await page.goto(fileUrl(), { waitUntil: 'load' });
    await page.waitForTimeout(400);

    const initial = await page.evaluate(() => {
      const g = window.__game;
      const t = g.telemetry();
      return {
        state: g.state(),
        ai: t.ai,
        hud: t.hud,
        audio: t.audio,
        input: t.input,
        hint: {
          text: document.getElementById('sound-hint').textContent,
          hidden: document.getElementById('sound-hint').hidden,
        },
      };
    });
    expect(initial.state.mode).toBe('attract');
    expect(initial.state.gameState).toBe('playing');
    expect(initial.state.depth).toBe(1);
    expect(initial.ai.enabled).toBe(true);
    expect(initial.ai.active).toBe(true);
    expect(initial.audio.enabled).toBe(false);
    expect(initial.audio.created).toBe(false);
    expect(initial.input.mode).toBe('attract');
    expect(initial.hint).toEqual({ text: 'click for sound', hidden: false });
    expect(initial.hud.soundHintVisible).toBe(true);
    expect(initial.hud.font).toBe('pixel-5x7');
    for (const text of initial.hud.visibleText) {
      expect(ALLOWED_TEXT.some((pattern) => pattern.test(text)), `unexpected text: ${text}`).toBe(true);
    }

    const later = await page.evaluate(() => {
      const g = window.__game;
      g.act('advance', { seconds: 2.4 });
      const t = g.telemetry();
      return { state: g.state(), ai: t.ai, hud: t.hud, combat: t.combat };
    });
    expect(later.state.mode).toBe('attract');
    expect(later.ai.active).toBe(true);
    expect(later.hud.titleVisible).toBe(false);
    expect(later.combat.hitCount + later.combat.killCount).toBeGreaterThan(0);
    expect(later.ai.watchdogTriggers).toBe(0);
    for (const text of later.hud.visibleText) {
      expect(ALLOWED_TEXT.some((pattern) => pattern.test(text)), `unexpected text: ${text}`).toBe(true);
    }

    await page.setViewportSize({ width: 900, height: 600 });
    await page.waitForTimeout(150);
    const resized = await page.evaluate(() => {
      const t = window.__game.telemetry();
      return {
        render: t.render,
        hud: t.hud,
        canvas: {
          game: document.getElementById('game').getBoundingClientRect().toJSON(),
          hud: document.getElementById('hud').getBoundingClientRect().toJSON(),
        },
      };
    });
    expect(resized.render.cssWidth).toBe(900);
    expect(resized.render.cssHeight).toBe(600);
    expect(resized.render.targetWidth).toBe(450);
    expect(resized.render.targetHeight).toBe(300);
    expect(resized.hud.layout.width).toBe(900);
    expect(resized.hud.layout.integerScale).toBe(true);
    expect(resized.canvas.game).toMatchObject({ x: 0, y: 0, width: 900, height: 600 });
    expect(resized.canvas.hud).toMatchObject({ x: 0, y: 0, width: 900, height: 600 });

    await page.setViewportSize({ width: 1280, height: 720 });
    await page.waitForTimeout(150);
    await captureScreenshot(page, 'acceptance-default-1280x720.png');
    expect(diag.requests.every((url) => url.startsWith('file:'))).toBe(true);
    expect(diag.externalRequests).toEqual([]);
    assertClean(diag);
  });
});
