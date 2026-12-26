// The mark at the bed the Perennial is to come up in: there while it is under, and nowhere else.

import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { PerennialView } from '../../src/render/perennialView.js';

const growth = { lamps: [{ id: 'a', x: 1, z: 2 }, { id: 'b', x: -5, z: 4 }] };
const boss = (more) => ({ kind: 'the_perennial', alive: true, ebbed: true, nextBed: 'b', under: 3, ...more });
const drawn = (enemy, { isHidden = () => false, floor = growth } = {}) => {
  const view = new PerennialView({ scene: new THREE.Scene(), isHidden });
  view.sync({ growth: floor, enemies: new Map([['x', enemy]]) }, 1);
  return view;
};

test('it is at the next bed while the boss is under, and grows as the time goes', () => {
  const [early, late] = [drawn(boss()), drawn(boss({ under: 0.2 }))];
  assert.deepEqual([early.group.visible, early.group.position.x, early.group.position.z], [true, -5, 4]);
  assert.ok(late.bud.scale.x > early.bud.scale.x && late.ring.scale.x < early.ring.scale.x);
});

test('it is not there for one that is up, dead, in a room nobody has seen, or on a floor with no growth', () => {
  for (const view of [drawn(boss({ ebbed: false, nextBed: null })), drawn(boss({ alive: false })), drawn(boss(), { isHidden: () => true }), drawn(boss(), { floor: null })]) {
    assert.equal(view.group.visible, false);
  }
});
