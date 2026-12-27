// `getInfo()` is for the console and the tests. On a large floor it counts tens of thousands of cells, so no step may ask for it.
import test from 'node:test';
import assert from 'node:assert/strict';

import { createSim } from '../../src/game/sim.js';

test('no step describes the floor to nobody', () => {
  const sim = createSim({ seed: 'quiet', floor: 1 });
  const { floor, game, pickups } = sim;
  const asked = [];
  const parts = {
    enemies: floor.enemies, traps: floor.traps, navGrid: floor.navGrid, interactables: floor.interactables, pickups, body: game.local().body,
  };
  for (const [name, part] of Object.entries(parts)) part.getInfo = () => { asked.push(name); };
  for (let i = 0; i < 60; i += 1) game.step();
  assert.deepEqual([...new Set(asked)], []);
});
