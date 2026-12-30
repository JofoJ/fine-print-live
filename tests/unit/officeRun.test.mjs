// The bot plays the whole drawn floor. In a file of its own, as it is the slowest of the office tests.

import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../../src/game/sim.js';
import { local } from './helpers.mjs';

test('a contestant with Health to spare gets from the lobby to the stairs', () => {
  const sim = createSim({ seed: 'office-run', map: 'office', ai: true });
  sim.game.mode = 'attract';
  const { body } = local(sim);
  // Not a bigger maximum: that is the sheet's, and the first coin picked up would put it back.
  sim.onBeforeStep(() => { body.hp = body.maxHp; });
  const cleared = [];
  let arrived = false;
  sim.game.events.on('roomCleared', ({ roomId }) => cleared.push(sim.floor.dungeon.rooms[roomId].name));
  sim.game.events.on('stairsReached', () => { arrived = true; });
  for (let step = 0; step < 60 * 400 && !arrived; step += 1) sim.game.step();
  assert.ok(arrived, `it stopped at ${body.x.toFixed(1)}, ${body.z.toFixed(1)}, after ${cleared.join(', ')}`);
  assert.ok(cleared.includes('The Performance Review') && cleared.includes('The Corner Office'));
});
