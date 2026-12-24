// A sandbox on a generated floor always loads. In a file of its own, to run beside the
// others: nearly all of its time goes on building 200 floors.

import test from 'node:test';
import assert from 'node:assert/strict';

import { floorSim } from './helpers.mjs';

test('a sandbox loads on any floor, with five dummies on free floor and none in another', () => {
  for (let i = 0; i < 200; i += 1) {
    const seed = `box-${i}`;
    const sim = floorSim({ seed, sandbox: true });
    const dummies = [...sim.combat.targets.values()].filter(({ kind }) => kind === 'dummy');
    assert.equal(dummies.length, 5, seed);
    for (const dummy of dummies) {
      assert.ok(sim.collision.isFree(dummy.x, dummy.z, dummy.radius), `${seed}: ${dummy.name} is in something`);
      for (const other of dummies) {
        const gap = Math.hypot(dummy.x - other.x, dummy.z - other.z);
        assert.ok(dummy === other || gap >= dummy.radius * 2, `${seed}: ${dummy.name} is in ${other.name}`);
      }
    }
  }
});
