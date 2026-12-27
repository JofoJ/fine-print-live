// The ground of The Blocks: whatever falls on it can be fetched, and whoever starts part of the way in can walk back.

import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../../src/game/sim.js';
import { local } from './helpers.mjs';

const STEP = 0.25;
const BODY = 0.3; // as much room as a contestant needs
const SLACK = 0.2; // how much nearer than its pull a thing on the floor has to be

/** Every spot that can be walked to from one, on a grid of a quarter metre, as a function of a point that says how near the nearest is. */
function walkFrom(sim, from) {
  const free = new Map();
  const isFree = (i, j) => {
    const key = `${i},${j}`;
    if (!free.has(key)) free.set(key, sim.collision.isFree(i * STEP, j * STEP, BODY, { as: 'contestant' }));
    return free.get(key);
  };
  const start = [Math.round(from.x / STEP), Math.round(from.z / STEP)];
  const seen = new Set([start.join()]);
  const queue = [start];
  for (const [i, j] of queue) {
    for (const [ni, nj] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
      if (seen.has(`${ni},${nj}`) || !isFree(ni, nj)) continue;
      seen.add(`${ni},${nj}`);
      queue.push([ni, nj]);
    }
  }
  return (x, z) => queue.reduce((best, [i, j]) => Math.min(best, Math.hypot(i * STEP - x, j * STEP - z)), Infinity);
}

test('no two rooms share a name', () => {
  const names = createSim({ seed: 'ground', floor: 7 }).floor.dungeon.rooms.map(({ name }) => name);
  assert.equal(new Set(names).size, names.length);
});

/** Every spot of a room's floor, half a metre apart, as [x, z]. */
function spotsOf({ x, z, width, depth }) {
  const spots = [];
  for (let px = x + 0.25; px < x + width; px += 0.5) for (let pz = z + 0.25; pz < z + depth; pz += 0.5) spots.push([px, pz]);
  return spots;
}

test('nothing can fall where nobody can fetch it, and nobody can be put where there is no way out', () => {
  const sim = createSim({ seed: 'ground', floor: 7 });
  sim.floor.interactables.openAllDoors();
  const gapTo = walkFrom(sim, local(sim).body);
  for (const room of sim.floor.dungeon.rooms) {
    const lost = spotsOf(room).filter(([x, z]) => gapTo(x, z) > sim.pickups.itemMagnetRadius - SLACK);
    assert.deepEqual(lost, [], `loot in ${room.name}`);
    const shutIn = spotsOf(room).filter(([x, z]) => sim.collision.isFree(x, z, BODY, { as: 'contestant' }) && gapTo(x, z) > STEP * 2);
    assert.deepEqual(shutIn, [], `a pocket in ${room.name}`);
  }
});

for (const startAt of ['keeper', 'boss']) {
  test(`whoever starts at the ${startAt}'s door can walk back to the entrance`, () => {
    const sim = createSim({ seed: 'ground', floor: 7, startAt });
    const { x, z } = sim.floor.layout.start;
    assert.ok(walkFrom(sim, local(sim).body)(x, z) < 0.5);
  });
}
