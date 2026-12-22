import test from 'node:test';
import assert from 'node:assert/strict';

import { BeatTracker, installBeatTracker } from '../../src/game/beats.js';
import { Game } from '../../src/game/game.js';
import { ProgressionSystem } from '../../src/game/progression.js';

test('beat tracker records first occurrences once, resets on a new run, and ignores dummy kills', () => {
  const game = new Game({ seed: 'beats' });
  const tracker = installBeatTracker(game);
  assert.ok(tracker instanceof BeatTracker);
  assert.deepEqual(game.beats, {});

  game.time = 1.25;
  game.events.emit('hit', { source: 'hero', comboStep: 0 });
  assert.equal(game.beats.fight, 1.25);
  assert.equal(game.beats.combo, undefined);

  game.time = 2;
  game.events.emit('hit', { source: 'hero', comboStep: 1 });
  assert.equal(game.beats.combo, 2);
  game.time = 3;
  game.events.emit('hit', { source: 'hero', comboStep: 0 });
  assert.equal(game.beats.fight, 1.25, 'first occurrence is kept');

  game.events.emit('kill', { kind: 'dummy' });
  assert.equal(game.beats.kill, undefined);
  game.events.emit('kill', { kind: 'skeleton' });
  assert.equal(game.beats.kill, 3);

  game.events.emit('dodge');
  game.events.emit('torchRecoil');
  game.events.emit('coinCollected');
  game.events.emit('chestOpened');
  game.events.emit('potionCollected');
  game.events.emit('potionDrunk');
  game.events.emit('keyCollected');
  game.events.emit('doorUnlocked');
  game.events.emit('upgradePurchased');
  game.events.emit('bossPhase');
  game.events.emit('floorChanged', { depth: 1 });
  game.events.emit('floorChanged', { depth: 2 });
  game.events.emit('heroDied');
  for (const beat of [
    'dodge', 'torchRecoil', 'pickup', 'coin', 'chest', 'potion', 'potionDrunk',
    'key', 'unlock', 'purchase', 'descend', 'boss', 'death',
  ]) {
    assert.equal(game.beats[beat], 3, `beat ${beat}`);
  }

  game.time = 10;
  game.events.emit('runStarted', { seed: game.runSeed });
  assert.equal(game.beats.fight, undefined);
  assert.equal(game.beats.descend, undefined);
  assert.equal(game.beats.restart, 10);
  tracker.dispose();
});

test('preferred shrine upgrade is honoured when affordable and falls back to priority', () => {
  const game = new Game({ seed: 'preferred' });
  game.gold = 200;
  const hero = {
    maxHp: 4,
    hp: 4,
    swordTier: 0,
    torchTier: 0,
    setSwordTier(tier) { this.swordTier = tier; },
    setTorchTier(tier) { this.torchTier = tier; },
    getTorchRecoilRadius() { return 1.55 + this.torchTier * 0.35; },
    getComboDamages() { return [1, 1, 2]; },
  };
  const progression = new ProgressionSystem({
    heroController: hero,
    game,
    events: game.events,
  });

  const torch = progression.autoBuy('shrine', 'torch');
  assert.equal(torch.ok, true);
  assert.equal(torch.track, 'torch');
  assert.equal(progression.levels.torch, 1);
  assert.equal(progression.levels.blade, 0);

  game.events.emit('shrineInteract', { preferredUpgrade: 'vitality' });
  assert.equal(progression.levels.vitality, 1);
  assert.equal(progression.lastPurchase.track, 'vitality');

  // Unknown/unaffordable preference falls back to the normal priority order.
  game.gold = 20;
  const fallback = progression.autoBuy('shrine', 'vitality');
  assert.equal(fallback.ok, true);
  assert.equal(fallback.track, 'blade');
  assert.equal(progression.levels.blade, 1);
});
