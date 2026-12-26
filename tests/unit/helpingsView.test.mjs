// The pieces of the pie on the cloth: each is drawn where it lies, goes back to the pie, or is gone.

import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { HelpingsView } from '../../src/render/helpingsView.js';

const pie = (more) => ({ id: 7, kind: 'second_helping', alive: true, ebbed: false, again: false, x: 0, z: 0, under: 0, off: 2, cloth: [{ id: 1, x: 3, z: 0 }, { id: 2, x: 0, z: 4 }], ...more });
const placeOf = (view, i) => {
  const matrix = new THREE.Matrix4();
  view.pieces.getMatrixAt(i, matrix);
  return new THREE.Vector3().setFromMatrixPosition(matrix);
};
function drawn(enemy, { isHidden = () => false } = {}) {
  const crumbs = [];
  const recipes = { drops: (x, y, z) => crumbs.push([x, z]), puffs() {} };
  const view = new HelpingsView({ scene: new THREE.Scene(), isHidden, recipes });
  const sync = (next, time) => view.sync({ enemies: new Map([[7, next]]) }, time);
  sync(enemy, 0);
  sync(enemy, 1);
  return { view, crumbs, sync };
}

test('each lies where the rules have it, with a mark, once it has flown there', () => {
  const { view } = drawn(pie());
  assert.deepEqual([view.pieces.count, view.marks.count], [2, 2]);
  assert.deepEqual([placeOf(view, 0).x, placeOf(view, 1).z], [3, 4]);
});

test('one that is cleared is crumbs, and those that go back do not leave any', () => {
  const cleared = drawn(pie());
  cleared.sync(pie({ cloth: [{ id: 2, x: 0, z: 4 }] }), 1.1);
  assert.deepEqual([cleared.view.pieces.count, cleared.crumbs], [1, [[3, 0]]]);
  const back = drawn(pie());
  back.sync(pie({ cloth: [], off: 0 }), 1.1);
  back.sync(pie({ cloth: [], off: 0 }), 1.4);
  assert.equal(back.view.pieces.count, 2);
  assert.ok(placeOf(back.view, 0).x < 2);
  back.sync(pie({ cloth: [], off: 0 }), 2);
  assert.deepEqual([back.view.pieces.count, back.crumbs], [0, []]);
});

test('nothing is drawn in a room nobody has seen, nor once the pie is gone', () => {
  assert.equal(drawn(pie(), { isHidden: () => true }).view.pieces.count, 0);
  const { view, crumbs } = drawn(pie());
  view.sync({ enemies: new Map() }, 2);
  assert.deepEqual([view.pieces.count, crumbs], [0, []]);
});
