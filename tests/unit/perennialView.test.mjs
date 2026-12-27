// The mark at the bed the Perennial is to come up in: there while it is under, and nowhere else.

import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { PerennialView } from '../../src/render/perennialView.js';

const boss = (more) => ({ kind: 'the_perennial', alive: true, ebbed: true, x: 3, z: 4, nextAt: { x: -5, z: 4 }, under: 3, ...more });
const drawn = (enemy, { isHidden = () => false } = {}) => {
  const view = new PerennialView({ scene: new THREE.Scene(), isHidden });
  view.sync({ enemies: new Map([['x', enemy]]) }, 1);
  return view;
};

test('it is at the next bed while the boss is under, and grows as the time goes', () => {
  const [early, late] = [drawn(boss()), drawn(boss({ under: 0.2 }))];
  assert.deepEqual([early.group.visible, early.group.position.x, early.group.position.z], [true, -5, 4]);
  assert.ok(late.bud.scale.x > early.bud.scale.x && late.ring.scale.x < early.ring.scale.x);
});

test('it is not there for one that is up, dead, or in a room nobody has seen', () => {
  for (const view of [drawn(boss({ ebbed: false, nextAt: null })), drawn(boss({ alive: false })), drawn(boss(), { isHidden: () => true })]) {
    assert.equal(view.group.visible, false);
  }
});

test('a line of lights runs from where it went down to the bed, and no further', () => {
  const view = drawn(boss());
  assert.ok(view.root.count >= 10);
  const [at, matrix] = [new THREE.Vector3(), new THREE.Matrix4()];
  for (let i = 0; i < view.root.count; i += 1) {
    view.root.getMatrixAt(i, matrix);
    at.setFromMatrixPosition(matrix).add(view.group.position);
    assert.ok(at.x > -5 && at.x < 3 && Math.abs(at.z - 4) < 1e-6);
  }
});
