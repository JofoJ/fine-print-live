// What the Receiver and its removers have hold of, as far as it can be drawn without a browser.

import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { PossessionView } from '../../src/render/possessionView.js';
import { FLOOR_MARK_ORDER } from '../../src/render/tideView.js';

const lot = (x, held) => ({ x, z: 0, width: 8, depth: 6, held, since: 1 });
const at = (x, more) => [`m${x}`, { id: `m${x}`, alive: true, held: false, x, z: 0, ...more }];
const ana = { id: 'c1', body: { x: 1, z: 1, dead: false } };
const ben = { id: 'c2', body: { x: 2, z: 2, dead: false } };
const drawn = (enemies, isHidden = () => false) => {
  const scene = new THREE.Scene();
  const view = new PossessionView({ scene, isHidden });
  view.sync({ contestants: [ana, ben], enemies: new Map(enemies) }, 1);
  return { scene, view, counts: Object.fromEntries(Object.entries(view.getInfo()).filter(([, count]) => count > 0)) };
};

test('each lot that is held has ribbon on all four sides and its floor hatched, and no other has', () => {
  const { counts, view, scene } = drawn([at(0, { lots: [lot(0, true), lot(8, false), lot(16, true)] })]);
  assert.deepEqual(counts, { floors: 2, tapes: 8, posts: 8 });
  assert.ok(view.parts.floors.renderOrder <= FLOOR_MARK_ORDER);
  view.dispose();
  assert.equal(scene.children.length, 0);
});

test('a tag is over whoever has it, once however many have tagged them', () => {
  const { counts, view } = drawn([at(0, { tagged: { id: 'c2', left: 3 } }), at(1, { tagged: { id: 'c2', left: 1 } }), at(2, { tagged: null })]);
  assert.deepEqual(counts, { tags: 1 });
  const matrix = new THREE.Matrix4();
  view.parts.tags.getMatrixAt(0, matrix);
  assert.deepEqual([matrix.elements[12], matrix.elements[14]], [2, 2]);
});

test('what is carried, who waits and what is turned are each shown, but not of one that is hidden or dead', () => {
  const all = (more) => [at(0, { load: { itemId: 'shirt_cannon' }, ...more }), at(1, { load: { zone: {} }, ...more }), at(2, { waiting: true, ...more }), at(3, { turned: 2, ...more })];
  assert.deepEqual(drawn(all()).counts, { tickets: 1, parcels: 1, fields: 1, rings: 1 });
  assert.deepEqual(drawn(all(), () => true).counts, {});
  assert.deepEqual(drawn(all({ alive: false })).counts, {});
});
