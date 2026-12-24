import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../../src/game/sim.js';
import { hashSim } from '../../src/game/stateHash.js';
import { local } from './helpers.mjs';

/** The hash after each second of the bot's first 40 in the office, and what the monsters did in them. */
function play(seed) {
  const sim = createSim({ seed, map: 'office', ai: true });
  sim.game.mode = 'attract';
  const { body } = local(sim);
  body.maxHp *= 20;
  body.hp = body.maxHp;
  const moves = new Set();
  const hashes = [];
  for (let second = 0; second < 40; second += 1) {
    for (let step = 0; step < 60; step += 1) {
      sim.game.step();
      for (const { state, move } of sim.floor.enemies.enemies.values()) if (state === 'windup') moves.add(move);
    }
    hashes.push(hashSim(sim));
  }
  return { hashes, moves };
}

test('the office plays the same twice from the same seed, and not from another', () => {
  const first = play('office-det');
  assert.ok(first.moves.size >= 3, `only ${[...first.moves].join(', ')}`);
  assert.deepEqual(play('office-det').hashes, first.hashes);
  assert.notDeepEqual(play('office-other').hashes, first.hashes);
});
