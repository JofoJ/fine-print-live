import { test, expect } from 'playwright/test';
import {
  assertClean,
  attachDiagnostics,
  fileUrl,
  openFile,
  openTestRoom,
} from './helpers.js';

function expectFiniteVoices(audio) {
  expect(audio.errors).toBe(0);
  expect(audio.activeVoices).toBeLessThanOrEqual(audio.maxVoices);
  expect(Number.isFinite(audio.masterGain)).toBe(true);
  expect(audio.masterGain).toBeGreaterThan(0);
  expect(audio.masterGain).toBeLessThanOrEqual(1);
  expect(audio.compressor).toBe(true);
  for (const entry of audio.recent) {
    expect(Number.isFinite(entry.gain), `gain for ${entry.key}`).toBe(true);
    expect(entry.gain).toBeGreaterThan(0);
    expect(entry.gain).toBeLessThan(1);
    expect(Number.isFinite(entry.duration), `duration for ${entry.key}`).toBe(true);
    expect(entry.duration).toBeGreaterThan(0);
    expect(entry.duration).toBeLessThan(2);
  }
}

test.describe('Web Audio synthesis and gesture gating', () => {
  test('no AudioContext exists before a gesture; clicking the sound hint enables audio and hides the hint', async ({ page }) => {
    test.setTimeout(60_000);
    await page.addInitScript(() => {
      window.__audioContextCount = 0;
      const Real = window.AudioContext || window.webkitAudioContext;
      if (Real) {
        window.AudioContext = new Proxy(Real, {
          construct(target, args) {
            window.__audioContextCount += 1;
            return new target(...args);
          },
        });
      }
    });
    const diag = await openFile(page, { query: '?seed=audio-gate-test', ai: true });
    await page.waitForTimeout(150);

    const before = await page.evaluate(() => {
      const g = window.__game;
      const t = g.telemetry();
      return {
        audio: t.audio,
        state: g.state(),
        hud: t.hud,
        hint: {
          hidden: document.getElementById('sound-hint').hidden,
          text: document.getElementById('sound-hint').textContent,
        },
        contextCount: window.__audioContextCount,
      };
    });
    expect(before.audio.created).toBe(false);
    expect(before.audio.enabled).toBe(false);
    expect(before.audio.contextState).toBe('none');
    expect(before.audio.totalVoices).toBe(0);
    expect(before.state.audioEnabled).toBe(false);
    expect(before.hint).toEqual({ hidden: false, text: 'click for sound' });
    expect(before.hud.soundHintVisible).toBe(true);
    expect(before.contextCount).toBe(0);

    await page.locator('#sound-hint').click();
    await page.waitForTimeout(180);
    const after = await page.evaluate(() => {
      const g = window.__game;
      const t = g.telemetry();
      return {
        audio: t.audio,
        state: g.state(),
        hud: t.hud,
        hint: { hidden: document.getElementById('sound-hint').hidden },
        contextCount: window.__audioContextCount,
      };
    });
    expect(after.contextCount).toBe(1);
    expect(after.audio.created).toBe(true);
    expect(after.audio.enabled).toBe(true);
    expect(after.audio.contextState).toBe('running');
    expect(after.audio.supported).toBe(true);
    expect(after.audio.compressor).toBe(true);
    expect(after.audio.loops).toEqual(expect.arrayContaining(['dungeonDrone', 'torchCrackle']));
    expect(after.state.audioEnabled).toBe(true);
    expect(after.state.mode).toBe('player');
    expect(after.hint.hidden).toBe(true);
    expect(after.hud.soundHintVisible).toBe(false);
    expect(after.hud.visibleText).not.toContain('click for sound');
    expectFiniteVoices(after.audio);

    assertClean(diag);
  });

  test('first keyboard gesture enables audio and hides the hint without firing an action', async ({ page }) => {
    test.setTimeout(60_000);
    const diag = await openFile(page, { query: '?seed=audio-key-test', ai: true });
    const before = await page.evaluate(() => {
      const g = window.__game;
      g.act('testSetAIEnabled', { enabled: false });
      g.act('testClearEnemies');
      const room = g.telemetry().world.dungeon.rooms.find((r) => r.role === 'start');
      g.act('testPlaceHero', { x: room.cx, z: room.cz, facing: 0 });
      g.act('advance', { seconds: 0.1 });
      return { state: g.state(), audio: g.telemetry().audio };
    });
    expect(before.audio.created).toBe(false);
    expect(before.state.audioEnabled).toBe(false);

    await page.keyboard.press('KeyW');
    await page.waitForTimeout(180);
    const after = await page.evaluate(() => {
      const g = window.__game;
      g.act('advance', { seconds: 0.15 });
      const t = g.telemetry();
      return { state: g.state(), audio: t.audio, movement: t.movement, hud: t.hud };
    });
    expect(after.state.mode).toBe('player');
    expect(after.state.audioEnabled).toBe(true);
    expect(after.audio.enabled).toBe(true);
    expect(after.audio.created).toBe(true);
    expect(['running', 'suspended']).toContain(after.audio.contextState);
    expect(after.movement.action).not.toBe('attack');
    expect(after.movement.action).not.toBe('dodge');
    expect(Math.hypot(
      after.state.hero.x - before.state.hero.x,
      after.state.hero.z - before.state.hero.z,
    )).toBeLessThan(0.05);
    expect(after.hud.soundHintVisible).toBe(false);
    expect(after.hud.visibleText).not.toContain('click for sound');
    expectFiniteVoices(after.audio);

    assertClean(diag);
  });

  test('gameplay events synthesize finite-gain sounds and repeated combat stays bounded', async ({ page }) => {
    test.setTimeout(60_000);
    const diag = await openTestRoom(page, { ai: false });
    await page.locator('#sound-hint').click();
    await page.waitForTimeout(120);
    expect(await page.evaluate(() => window.__game.telemetry().audio.contextState)).toBe('running');

    await page.keyboard.down('KeyD');
    await page.evaluate(() => window.__game.act('advance', { seconds: 0.8 }));
    await page.keyboard.up('KeyD');

    const result = await page.evaluate(() => {
      const g = window.__game;
      const T = () => g.telemetry();
      g.act('testSetAIEnabled', { enabled: false });
      g.act('testPlaceHero', { x: 0, z: 0, facing: 0 });

      // Hit, swing, and miss
      g.act('testSpawnDummy', { x: 1, z: 0, hp: 20 });
      g.act('testPlaceHero', { x: -0.2, z: 0, facing: Math.PI / 2 });
      g.act('attack');
      g.act('advance', { seconds: 0.45 });
      g.act('testPlaceHero', { x: 0, z: 0, facing: 0 });
      g.act('attack');
      g.act('advance', { seconds: 0.45 });

      // Skeleton block + enemy wind-up/swing
      g.act('testSpawnEnemy', { kind: 'skeleton', x: 1, z: 0, hp: 3, attackCooldown: 0 });
      g.act('testPlaceHero', { x: 0, z: 0, facing: Math.PI / 2 });
      g.act('attack');
      g.act('advance', { seconds: 1.1 });

      // Hero hurt and guard break (heavy finisher)
      g.act('testDamageHero', { amount: 1 });
      g.act('testSpawnEnemy', { kind: 'skeleton', x: 1, z: 0, hp: 6, attackCooldown: 99 });
      g.act('testPlaceHero', { x: 0, z: 0, facing: Math.PI / 2 });
      for (let i = 0; i < 12; i += 1) {
        g.act('attack');
        g.act('advance', { seconds: 0.14 });
      }

      // Slime hop and split
      g.act('testSpawnEnemy', { kind: 'slime', x: 1.2, z: 0, hp: 3, attackCooldown: 99 });
      g.act('testPlaceHero', { x: 0, z: 0, facing: Math.PI / 2 });
      g.act('advance', { seconds: 1.0 });
      g.act('attack');
      g.act('advance', { seconds: 0.45 });

      // Kill, coin, potion pickup/drink/heal, dodge
      g.act('testSpawnEnemy', { kind: 'rat', x: 0.6, z: 0, hp: 1, attackCooldown: 99 });
      g.act('attack');
      g.act('advance', { seconds: 0.4 });
      g.act('testSpawnCoins', { x: 0.2, z: 0.2, count: 4 });
      g.act('testSpawnPotion', { x: -0.2, z: 0.2 });
      g.act('advance', { seconds: 0.7 });
      g.act('testSetHeroHp', { hp: 2 });
      g.act('potion');
      g.act('advance', { seconds: 0.6 });
      g.act('dodge');
      g.act('advance', { seconds: 0.5 });

      // Boss telegraph and phase change
      g.act('testSpawnEnemy', { kind: 'bone-colossus', x: 2, z: 0, hp: 4, attackCooldown: 0 });
      g.act('testSetEnemyHp', { id: T().enemies.enemies.find((e) => e.kind === 'bone-colossus').id, hp: 1 });
      g.act('testPlaceHero', { x: 0, z: 0, facing: Math.PI / 2 });
      g.act('advance', { seconds: 1.2 });

      return T().audio;
    });

    const required = [
      'footstep', 'swingHit', 'swingMiss', 'hit', 'blocked', 'guardBroken',
      'heroHit', 'enemyWindup', 'enemySwing', 'slimeHop', 'slimeSplit', 'kill',
      'coinCollected', 'potionCollected', 'potionDrunk', 'potionHealed',
      'dodge', 'torchSweep', 'bossWindup', 'bossPhase',
    ];
    for (const key of required) {
      expect(result.soundCounts[key], `missing synthesized sound ${key}`).toBeGreaterThan(0);
    }
    expect(result.totalVoices).toBeGreaterThanOrEqual(required.length);
    expectFiniteVoices(result);

    // Stress repeated swings/events; voice pool must stay bounded and error-free.
    const beforeStress = await page.evaluate(() => {
      const g = window.__game;
      g.act('testClearEnemies');
      g.act('testSpawnDummy', { x: 1, z: 0, hp: 500 });
      g.act('testPlaceHero', { x: 0, z: 0, facing: Math.PI / 2 });
      return g.telemetry().audio.totalVoices;
    });
    for (let i = 0; i < 24; i += 1) {
      await page.evaluate(() => {
        const g = window.__game;
        g.act('attack');
        g.act('advance', { seconds: 0.1 });
      });
      await page.waitForTimeout(18);
    }
    await page.waitForTimeout(250);
    const afterStress = await page.evaluate(() => window.__game.telemetry().audio);
    expect(afterStress.totalVoices).toBeGreaterThan(beforeStress);
    expect(afterStress.errors).toBe(0);
    expect(afterStress.activeVoices).toBeLessThanOrEqual(afterStress.maxVoices);
    expect(afterStress.throttled).toBeGreaterThan(0);
    expectFiniteVoices(afterStress);

    assertClean(diag);
  });

  test('chest, key, unlock, purchase, stairs, and death events all synthesize sounds', async ({ page }) => {
    test.setTimeout(90_000);
    const diag = await openFile(page, { query: '?seed=audio-floor-test', ai: true });
    await page.locator('#sound-hint').click();
    await page.waitForTimeout(120);

    const result = await page.evaluate(() => {
      const g = window.__game;
      const T = () => g.telemetry();
      g.act('testSetAIEnabled', { enabled: false });

      // Chest
      const chest = T().interactables.chests.find((candidate) => !candidate.opened);
      if (chest) {
        for (const [dx, dz] of [[1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]]) {
          const px = chest.x + dx;
          const pz = chest.z + dz;
          if (!g.act('testPointFree', { x: px, z: pz, r: 0.26 }).result) continue;
          g.act('testPlaceHero', { x: px, z: pz, facing: Math.atan2(-dx, -dz) });
          break;
        }
        g.act('interact');
        g.act('advance', { seconds: 0.2 });
      }

      // Key guardian -> key drop/collect -> unlock
      const enemies = T().enemies.enemies;
      const guardian = enemies.find((enemy) => enemy.keyGuardian);
      for (const enemy of enemies) {
        if (enemy.id !== guardian.id) g.act('testRemoveEnemy', { id: enemy.id });
      }
      g.act('testSetEnemyHp', { id: guardian.id, hp: 1 });
      g.act('testSetEnemyCooldown', { id: guardian.id, cooldown: 99 });
      const forward = { x: Math.sin(guardian.facing), z: Math.cos(guardian.facing) };
      for (const [ox, oz] of [[-forward.x, -forward.z], [forward.z, -forward.x], [forward.x, forward.z]]) {
        const px = guardian.x + ox * 1.0;
        const pz = guardian.z + oz * 1.0;
        if (!g.act('testPointFree', { x: px, z: pz, r: 0.26 }).result) continue;
        g.act('testPlaceHero', { x: px, z: pz, facing: Math.atan2(-ox, -oz) });
        break;
      }
      for (let i = 0; i < 80 && !T().pickups.keyPresent && !g.state().hasKey; i += 1) {
        if (!T().movement.attack) g.act('attack');
        g.act('advance', { seconds: 0.05 });
      }
      const key = T().pickups.key;
      if (key && !g.state().hasKey) {
        g.act('testPlaceHero', { x: key.x, z: key.z, facing: 0 });
        g.act('advance', { seconds: 0.1 });
      }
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

      // Purchase
      g.act('testSetGold', { gold: 100 });
      g.act('buy', { track: 'blade' });

      // Stairs descent
      const stairs = T().interactables.stairs;
      g.act('testPlaceHero', { x: stairs.x, z: stairs.z, facing: 0 });
      g.act('advance', { seconds: 0.7 });
      const depthAfterStairs = g.state().depth;

      // Trap and death on the new floor
      const trapIndex = T().traps.traps.findIndex((trap) => trap.kind === 'spikes');
      const trap = T().traps.traps[trapIndex];
      g.act('testSetHeroHp', { hp: 1 });
      g.act('testPlaceHero', { x: trap.x, z: trap.z, facing: 0 });
      g.act('testTriggerTrap', { index: trapIndex });
      g.act('advance', { seconds: 0.1 });

      return { audio: T().audio, depthAfterStairs, gameState: g.state().gameState };
    });

    const counts = result.audio.soundCounts;
    for (const key of [
      'chestOpened', 'keySpawned', 'keyCollected', 'doorUnlocked',
      'upgradePurchased', 'stairsReached', 'floorChanged', 'trapTriggered', 'heroDied',
    ]) {
      expect(counts[key], `missing sound ${key}`).toBeGreaterThan(0);
    }
    expect(result.depthAfterStairs).toBe(2);
    expect(result.gameState).toBe('deathCard');
    expectFiniteVoices(result.audio);

    assertClean(diag);
  });

  test('audio stays safe when AudioContext is unavailable', async ({ page }) => {
    test.setTimeout(60_000);
    await page.addInitScript(() => {
      Object.defineProperty(window, 'AudioContext', { value: undefined, configurable: true });
      Object.defineProperty(window, 'webkitAudioContext', { value: undefined, configurable: true });
    });
    const diag = await openFile(page, { query: '?seed=audio-none-test', ai: true });
    await page.locator('#sound-hint').click();
    await page.waitForTimeout(120);
    const result = await page.evaluate(() => {
      const g = window.__game;
      g.act('advance', { seconds: 0.2 });
      const t = g.telemetry();
      return { audio: t.audio, state: g.state(), hud: t.hud, hintHidden: document.getElementById('sound-hint').hidden };
    });
    expect(result.audio.supported).toBe(false);
    expect(result.audio.created).toBe(false);
    expect(result.audio.enabled).toBe(false);
    expect(result.audio.contextState).toBe('none');
    expect(result.audio.errors).toBe(0);
    expect(result.state.audioEnabled).toBe(false);
    expect(result.state.mode).toBe('player');
    expect(result.hintHidden).toBe(false);
    expect(result.hud.soundHintVisible).toBe(true);

    assertClean(diag);
  });
});
