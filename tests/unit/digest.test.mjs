import test from 'node:test';
import assert from 'node:assert/strict';

import { createSim } from '../../src/game/sim.js';
import { snapshotSim } from '../../src/game/stateHash.js';
import { sharedState } from '../../src/net/digest.js';

const FLOOR = 6; // open ground, and so one of the largest grids

function playedFloor() {
  const sim = createSim({ seed: 'digest', floor: FLOOR, ai: true });
  for (let tick = 0; tick < 300; tick += 1) sim.game.step();
  return sim;
}

test('one cell of the ground that differs is another hash, wherever it is, and the same again once it is put back', () => {
  const sim = playedFloor();
  const { blocked } = sim.floor.navGrid;
  const { hash } = sharedState(sim);
  for (const cell of [0, 1, Math.floor(blocked.length / 2), blocked.length - 1]) {
    blocked[cell] ^= 1;
    assert.notEqual(sharedState(sim).hash, hash, `cell ${cell}`);
    blocked[cell] ^= 1;
  }
  assert.equal(sharedState(sim).hash, hash);
});

test('a wall that is gone, a monster that is hurt and a door that has moved are other hashes', () => {
  const sim = playedFloor();
  const { hash } = sharedState(sim);
  const wall = sim.collision.colliders.pop();
  assert.notEqual(sharedState(sim).hash, hash);
  sim.collision.colliders.push(wall);
  const [monster] = sim.floor.enemies.enemies.values();
  monster.hp -= 1;
  assert.notEqual(sharedState(sim).hash, hash);
  monster.hp += 1;
  const [door] = sim.floor.interactables.doors;
  door.openProgress += 0.5;
  assert.notEqual(sharedState(sim).hash, hash);
  door.openProgress -= 0.5;
  assert.equal(sharedState(sim).hash, hash);
});

test('a snapshot without the walls is the whole one less the walls', () => {
  const sim = playedFloor();
  const { colliders, navGrid, ...floor } = snapshotSim(sim).floor;
  assert.ok(colliders.length > 0 && navGrid.blocked.length > 0);
  assert.deepEqual(snapshotSim(sim, { walls: false }), { ...snapshotSim(sim), floor });
});
