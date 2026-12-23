import test from 'node:test';
import assert from 'node:assert/strict';

import { BeatTracker, installBeatTracker } from '../../src/game/beats.js';
import { Game } from '../../src/game/game.js';

test('beat tracker records first occurrences once, resets on a new run, and ignores dummy kills', () => {
  const game = new Game({ seed: 'beats' });
  const tracker = installBeatTracker(game);
  assert.ok(tracker instanceof BeatTracker);
  assert.deepEqual(game.beats, {});

  game.time = 1.25;
  game.events.emit('hit', { source: 'contestant', comboStep: 0 });
  assert.equal(game.beats.fight, 1.25);
  assert.equal(game.beats.combo, undefined);

  game.time = 2;
  game.events.emit('hit', { source: 'contestant', comboStep: 1 });
  assert.equal(game.beats.combo, 2);
  game.time = 3;
  game.events.emit('hit', { source: 'contestant', comboStep: 0 });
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
  game.events.emit('bossPhase');
  game.events.emit('contestantDied');
  for (const beat of [
    'dodge', 'torchRecoil', 'pickup', 'coin', 'chest', 'potion', 'potionDrunk',
    'key', 'unlock', 'boss', 'death',
  ]) {
    assert.equal(game.beats[beat], 3, `beat ${beat}`);
  }

  game.time = 10;
  game.events.emit('runStarted', { seed: game.runSeed });
  assert.equal(game.beats.fight, undefined);
  assert.equal(game.beats.restart, 10);
  tracker.dispose();
});
