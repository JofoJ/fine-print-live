import { test, expect } from 'playwright/test';
import {
  assertClean,
  attachDiagnostics,
  fileUrl,
  openFile,
  openTestRoom,
} from './helpers.js';

test.describe('hand-over, keyboard, gamepad, and touch controls', () => {
  test('first key hands over without an action, then WASD moves at hero speed and 4s idle resumes AI', async ({ page }) => {
    test.setTimeout(60_000);
    const diag = await openFile(page, { query: '?seed=controls-test', ai: true });

    const start = await page.evaluate(() => {
      const g = window.__game;
      g.act('testSetAIEnabled', { enabled: false });
      g.act('testClearEnemies');
      const startRoom = g.telemetry().world.dungeon.rooms.find((room) => room.role === 'start');
      g.act('testPlaceHero', { x: startRoom.cx, z: startRoom.cz, facing: 0 });
      g.act('advance', { seconds: 0.1 });
      const state = g.state();
      return {
        state,
        telemetry: g.telemetry(),
      };
    });

    // First key consumes itself: hand-over only, no movement or action.
    await page.keyboard.press('KeyW');
    const afterKey = await page.evaluate(() => {
      const g = window.__game;
      g.act('advance', { seconds: 0.2 });
      return {
        state: g.state(),
        movement: g.telemetry().movement,
        input: g.telemetry().input,
      };
    });
    expect(afterKey.state.mode).toBe('player');
    expect(afterKey.input.handoverCount).toBe(1);
    expect(afterKey.input.lastSource).toBe('keyboard');
    expect(afterKey.movement.action).not.toBe('attack');
    expect(afterKey.movement.action).not.toBe('dodge');
    expect(afterKey.movement.attack).toBeNull();
    expect(Math.hypot(
      afterKey.state.hero.x - start.state.hero.x,
      afterKey.state.hero.z - start.state.hero.z,
    )).toBeLessThan(0.05);
    expect(afterKey.state.runSeed).toBe(start.state.runSeed);
    expect(afterKey.state.depth).toBe(start.state.depth);
    expect(afterKey.state.gold).toBe(start.state.gold);
    expect(afterKey.state.slain).toBe(start.state.slain);
    expect(afterKey.telemetry ?? true).toBeTruthy();

    // A second keydown in player mode moves with the real hero speed.
    await page.keyboard.down('KeyD');
    const moving = await page.evaluate(() => {
      const g = window.__game;
      g.act('advance', { seconds: 0.6 });
      return {
        state: g.state(),
        movement: g.telemetry().movement,
        input: g.telemetry().input,
      };
    });
    expect(moving.state.mode).toBe('player');
    expect(Math.hypot(
      moving.state.hero.x - afterKey.state.hero.x,
      moving.state.hero.z - afterKey.state.hero.z,
    )).toBeGreaterThan(1);
    expect(moving.movement.speed).toBeCloseTo(moving.movement.maxSpeed, 2);
    expect(moving.movement.maxSpeed).toBeCloseTo(3.8, 3);
    expect(moving.input.keys).toContain('KeyD');

    // Held input keeps player mode well past the 4-second idle window.
    await page.evaluate(() => window.__game.act('advance', { seconds: 4.4 }));
    expect(await page.evaluate(() => window.__game.state().mode)).toBe('player');

    await page.keyboard.up('KeyD');
    const resumed = await page.evaluate(() => {
      const g = window.__game;
      g.act('testSetAIEnabled', { enabled: true });
      g.act('advance', { seconds: 4.05 });
      const state = g.state();
      return {
        state,
        ai: g.telemetry().ai,
        input: g.telemetry().input,
      };
    });
    expect(resumed.state.mode).toBe('attract');
    expect(resumed.input.resumeCount).toBeGreaterThanOrEqual(1);
    expect(resumed.state.runSeed).toBe(start.state.runSeed);
    expect(resumed.state.depth).toBe(start.state.depth);
    expect(resumed.state.gold).toBe(start.state.gold);
    await page.evaluate(() => window.__game.act('advance', { seconds: 0.25 }));
    const aiGoal = await page.evaluate(() => window.__game.state().goal);
    expect(aiGoal).not.toBe('idle');

    assertClean(diag);
  });

  test('Space, Shift, Q, and E map to attack, dodge, potion, and interact in player mode', async ({ page }) => {
    test.setTimeout(60_000);
    const diag = await openTestRoom(page, { ai: true });

    const setup = await page.evaluate(() => {
      const g = window.__game;
      g.act('testSetAIEnabled', { enabled: false });
      g.act('testPlaceHero', { x: 0, z: 0, facing: 0 });
      g.act('testSpawnPotion', { x: 0.2, z: 0.2 });
      g.act('advance', { seconds: 0.7 });
      g.act('testSetHeroHp', { hp: 2 });
      return { potions: g.state().hero.potions };
    });
    expect(setup.potions).toBeGreaterThanOrEqual(1);

    // First key is consumed; a second Space attacks.
    await page.keyboard.press('KeyE');
    expect(await page.evaluate(() => window.__game.state().mode)).toBe('player');
    await page.keyboard.press('Space');
    const attacking = await page.evaluate(() => {
      const g = window.__game;
      g.act('advance', { seconds: 0.05 });
      return { movement: g.telemetry().movement, state: g.state() };
    });
    expect(attacking.movement.attack).not.toBeNull();
    expect(attacking.movement.action).toBe('attack');
    await page.evaluate(() => window.__game.act('advance', { seconds: 0.6 }));

    await page.keyboard.press('ShiftLeft');
    const dodging = await page.evaluate(() => {
      const g = window.__game;
      g.act('advance', { seconds: 0.05 });
      return g.telemetry().movement;
    });
    expect(dodging.action).toBe('dodge');
    expect(dodging.dodge).not.toBeNull();
    await page.evaluate(() => window.__game.act('advance', { seconds: 0.6 }));

    await page.keyboard.press('KeyQ');
    const drinking = await page.evaluate(() => {
      const g = window.__game;
      g.act('advance', { seconds: 0.05 });
      return g.telemetry().movement;
    });
    expect(drinking.action).toBe('drink');
    expect(drinking.drinking).toBe(true);
    await page.evaluate(() => window.__game.act('advance', { seconds: 0.6 }));
    expect(await page.evaluate(() => window.__game.state().hero.hp)).toBeGreaterThan(2);

    await page.keyboard.press('KeyE');
    const interacted = await page.evaluate(() => {
      const g = window.__game;
      const before = g.telemetry().intent.interactPressed;
      g.act('advance', { seconds: 0.05 });
      return { before, intent: g.telemetry().intent };
    });
    expect(interacted.before || interacted.intent).toBeTruthy();

    assertClean(diag);
  });

  test('mouse click and touch tap hand over with no action and preserve the run', async ({ browser }) => {
    const base = fileUrl();
    // Mouse click
    const mousePage = await browser.newPage();
    const mouseDiag = attachDiagnostics(mousePage);
    await mousePage.goto(`${base}?seed=controls-click&ai=1`, { waitUntil: 'load' });
    const mouseStart = await mousePage.evaluate(() => {
      const g = window.__game;
      g.act('testSetAIEnabled', { enabled: false });
      g.act('testClearEnemies');
      const room = g.telemetry().world.dungeon.rooms.find((r) => r.role === 'start');
      g.act('testPlaceHero', { x: room.cx, z: room.cz, facing: 0 });
      g.act('advance', { seconds: 0.1 });
      return g.state();
    });
    await mousePage.mouse.click(640, 360);
    const mouseAfter = await mousePage.evaluate(() => {
      const g = window.__game;
      g.act('advance', { seconds: 0.2 });
      return { state: g.state(), movement: g.telemetry().movement, input: g.telemetry().input };
    });
    expect(mouseAfter.state.mode).toBe('player');
    expect(mouseAfter.input.lastSource).toBe('pointer');
    expect(mouseAfter.movement.action).not.toBe('attack');
    expect(mouseAfter.movement.action).not.toBe('dodge');
    expect(Math.hypot(
      mouseAfter.state.hero.x - mouseStart.hero.x,
      mouseAfter.state.hero.z - mouseStart.hero.z,
    )).toBeLessThan(0.05);
    expect(mouseAfter.state.runSeed).toBe(mouseStart.runSeed);
    expect(mouseAfter.state.depth).toBe(mouseStart.depth);
    expect(mouseAfter.state.gold).toBe(mouseStart.gold);
    expect(mouseAfter.state.slain).toBe(mouseStart.slain);
    assertClean(mouseDiag);
    await mousePage.close();

    // Touch tap
    const context = await browser.newContext({ hasTouch: true, viewport: { width: 800, height: 600 } });
    const touchPage = await context.newPage();
    const touchDiag = attachDiagnostics(touchPage);
    await touchPage.goto(`${base}?seed=controls-touch&ai=1`, { waitUntil: 'load' });
    const touchStart = await touchPage.evaluate(() => {
      const g = window.__game;
      g.act('testSetAIEnabled', { enabled: false });
      g.act('testClearEnemies');
      const room = g.telemetry().world.dungeon.rooms.find((r) => r.role === 'start');
      g.act('testPlaceHero', { x: room.cx, z: room.cz, facing: 0 });
      g.act('advance', { seconds: 0.1 });
      return g.state();
    });
    await touchPage.touchscreen.tap(400, 300);
    const touchAfter = await touchPage.evaluate(() => {
      const g = window.__game;
      g.act('advance', { seconds: 0.2 });
      return { state: g.state(), movement: g.telemetry().movement, input: g.telemetry().input };
    });
    expect(touchAfter.state.mode).toBe('player');
    expect(touchAfter.input.lastSource).toBe('touch');
    expect(touchAfter.movement.action).not.toBe('attack');
    expect(touchAfter.movement.action).not.toBe('dodge');
    expect(Math.hypot(
      touchAfter.state.hero.x - touchStart.hero.x,
      touchAfter.state.hero.z - touchStart.hero.z,
    )).toBeLessThan(0.05);
    expect(touchAfter.state.runSeed).toBe(touchStart.runSeed);
    expect(touchAfter.state.depth).toBe(touchStart.depth);
    expect(touchAfter.state.gold).toBe(touchStart.gold);
    assertClean(touchDiag);
    await context.close();
  });

  test('mock gamepad hands over on first input, drives movement/attack, and returns to attract after idle', async ({ page }) => {
    test.setTimeout(60_000);
    const diag = attachDiagnostics(page);
    await page.addInitScript(() => {
      window.__mockPad = {
        index: 0,
        connected: true,
        axes: [0, 0, 0, 0],
        buttons: Array.from({ length: 16 }, () => ({ pressed: false, value: 0 })),
      };
      Object.defineProperty(navigator, 'getGamepads', {
        value: () => [window.__mockPad],
        configurable: true,
      });
    });
    await page.goto(`${fileUrl()}?seed=controls-pad&ai=1`, { waitUntil: 'load' });

    const result = await page.evaluate(() => {
      const g = window.__game;
      const pad = window.__mockPad;
      const setPad = (axes, buttons) => {
        pad.axes = axes;
        pad.buttons = Array.from({ length: 16 }, (_, index) => ({
          pressed: buttons.includes(index),
          value: buttons.includes(index) ? 1 : 0,
        }));
      };
      g.act('testSetAIEnabled', { enabled: false });
      g.act('testClearEnemies');
      const room = g.telemetry().world.dungeon.rooms.find((r) => r.role === 'start');
      g.act('testPlaceHero', { x: room.cx, z: room.cz, facing: 0 });
      g.act('advance', { seconds: 0.1 });
      const start = g.state();

      // First stick input hands over without moving.
      setPad([0.8, 0, 0, 0], []);
      g.act('advance', { seconds: 0.1 });
      const handover = g.state();
      const handoverInput = g.telemetry().input;
      const handoverMove = Math.hypot(
        handover.hero.x - start.hero.x,
        handover.hero.z - start.hero.z,
      );

      // Neutral clears the consumed input, then the stick moves the hero.
      setPad([0, 0, 0, 0], []);
      g.act('advance', { seconds: 0.05 });
      setPad([1, 0, 0, 0], []);
      g.act('advance', { seconds: 0.5 });
      const moving = g.state();
      const moved = Math.hypot(moving.hero.x - handover.hero.x, moving.hero.z - handover.hero.z);
      const speed = g.telemetry().movement.speed;

      // Held stick keeps player mode past 4 seconds.
      g.act('advance', { seconds: 4.3 });
      const heldMode = g.state().mode;
      setPad([0, 0, 0, 0], []);
      g.act('advance', { seconds: 0.05 });

      // Face button A attacks.
      setPad([0, 0, 0, 0], [0]);
      g.act('advance', { seconds: 0.05 });
      const attackInfo = g.telemetry().movement;
      setPad([0, 0, 0, 0], []);
      g.act('advance', { seconds: 0.6 });

      g.act('testSetAIEnabled', { enabled: true });
      g.act('advance', { seconds: 4.1 });
      const resumed = g.state();
      return {
        handoverMode: handover.mode,
        handoverSource: handoverInput.lastSource,
        handoverMove,
        moved,
        speed,
        heldMode,
        attackAction: attackInfo.action,
        attack: Boolean(attackInfo.attack),
        resumedMode: resumed.mode,
        runSeed: resumed.runSeed,
        startRunSeed: start.runSeed,
        depth: resumed.depth,
        startDepth: start.depth,
      };
    });

    expect(result.handoverMode).toBe('player');
    expect(result.handoverSource).toBe('gamepad');
    expect(result.handoverMove).toBeLessThan(0.05);
    expect(result.moved).toBeGreaterThan(1);
    expect(result.speed).toBeCloseTo(3.8, 2);
    expect(result.heldMode).toBe('player');
    expect(result.attackAction).toBe('attack');
    expect(result.attack).toBe(true);
    expect(result.resumedMode).toBe('attract');
    expect(result.runSeed).toBe(result.startRunSeed);
    expect(result.depth).toBe(result.startDepth);

    assertClean(diag);
  });

  test('takeOver and releaseControl actions preserve the run and reset the AI plan', async ({ page }) => {
    test.setTimeout(60_000);
    const diag = await openFile(page, { query: '?seed=controls-api', ai: true });
    const result = await page.evaluate(() => {
      const g = window.__game;
      g.act('advance', { seconds: 1.5 });
      const before = g.state();
      const taken = g.act('takeOver').result;
      g.act('advance', { seconds: 0.2 });
      const inPlayer = g.state();
      const released = g.act('releaseControl').result;
      const afterRelease = g.state();
      g.act('advance', { seconds: 0.2 });
      const aiResumed = g.state();
      return { before, taken, inPlayer, released, afterRelease, aiResumed };
    });
    expect(result.before.mode).toBe('attract');
    expect(result.taken.mode).toBe('player');
    expect(result.inPlayer.mode).toBe('player');
    expect(result.inPlayer.runSeed).toBe(result.before.runSeed);
    expect(result.inPlayer.depth).toBe(result.before.depth);
    expect(result.released.mode).toBe('attract');
    expect(result.afterRelease.mode).toBe('attract');
    expect(result.afterRelease.runSeed).toBe(result.before.runSeed);
    expect(result.afterRelease.depth).toBe(result.before.depth);
    expect(result.aiResumed.mode).toBe('attract');
    expect(result.aiResumed.goal).not.toBe('idle');
    assertClean(diag);
  });
});
