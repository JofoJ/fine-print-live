// Growth and light as far as they can be drawn without a browser, on Low Orbit given lamps (growthHelpers.mjs). The
// rules of it have tests of their own: here their state is written by hand.

import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { SOUNDS } from '../../src/audio/sounds.js';
import { CREEP_SECONDS, CUT, LAMP_REACH, newGrowth } from '../../src/game/growth.js';
import { GrowthView, grownTiles } from '../../src/render/growthView.js';
import { FLOOR_MARK_ORDER } from '../../src/render/tideView.js';
import { CLAUSE_LINES } from '../../src/shell/clauseLines.js';
import { buildLowOrbit } from '../../src/world/floors/lowOrbit.js';
import { plant } from './growthHelpers.mjs';

const dungeon = plant(buildLowOrbit({ seed: 'growth' }));
const viewOf = (more = {}) => {
  const scene = new THREE.Scene();
  return { scene, view: new GrowthView({ scene, dungeon, isHidden: () => false, ...more }) };
};

test('it is four draws, with no light of its own, and on a floor with no lamps it is none', () => {
  const { view, scene } = viewOf();
  view.sync({ game: { growth: newGrowth(dungeon) } }, 1);
  assert.deepEqual(view.group.children.map(({ name }) => name), ['GrowthLight', 'GrowthMat', 'GrowthTufts', 'GrowthLamps']);
  assert.equal(scene.getObjectByProperty('isLight', true), undefined);
  const triangles = view.meshes.reduce((sum, { geometry }) => sum + (geometry.index.count / 3) * (geometry.instanceCount && Number.isFinite(geometry.instanceCount) ? geometry.instanceCount : 1), 0);
  assert.ok(triangles < 60000, `${triangles} triangles`);
  view.dispose();
  assert.equal(scene.children.length, 0);
  const plain = new GrowthView({ scene, dungeon: buildLowOrbit({ seed: 'growth' }), isHidden: () => false });
  plain.sync({ game: { growth: null } }, 1);
  assert.equal(plain.group.children.length, 0);
  assert.deepEqual(plain.getInfo(), { lamps: 0, lit: 0, grown: 0 });
  plain.dispose();
});

test('all of it on the floor is over the rugs and under every warning', () => {
  const { view } = viewOf();
  for (const { name, renderOrder, material } of view.meshes.slice(0, 3)) {
    assert.ok(renderOrder <= FLOOR_MARK_ORDER && material.transparent && material.depthWrite === false, name);
    for (const lies of [material.defines.LYING, material.defines.POOL].map(Number)) assert.ok(lies > 0.008 && lies < 0.045);
  }
  view.dispose();
});

test('every tile of a room that is fought in and of the halls can grow, once, and none that is no floor', () => {
  const tiles = grownTiles(newGrowth(dungeon), dungeon);
  const keys = tiles.map(({ x, z }) => `${x},${z}`);
  assert.equal(new Set(keys).size, keys.length);
  const wanted = [...dungeon.floorMap].filter(([, { type, id }]) => type !== 'room' || (dungeon.rooms[id].kind === 'sealed' && dungeon.lamps.some(({ roomId }) => roomId === id)));
  assert.equal(keys.length, wanted.length);
});

test('it is drawn as far as the rule has it: how far in, how far each lamp reaches, and what is cut', () => {
  const { view } = viewOf();
  const growth = newGrowth(dungeon);
  growth.rooms[0].crept = CREEP_SECONDS / 2;
  growth.lamps[1].lit = true;
  growth.halls[2].left = 0;
  growth.cut.push({ roomId: growth.rooms[0].id, x: 3, z: 4, left: 5 }, { roomId: null, x: 5, z: 6, left: 5 });
  view.sync({ game: { growth } }, 1);
  const { width, depth } = growth.rooms[0];
  assert.ok(Math.abs(view.in[0] - Math.min(width, depth) / 4) < 1e-5);
  assert.equal(view.in[1], -1, 'nobody is fighting there');
  const hall = growth.rooms.length;
  assert.equal(view.in[hall], -1);
  assert.ok(view.in[hall + 2] >= Math.min(growth.halls[2].width, growth.halls[2].depth) / 2);
  assert.deepEqual([view.reaches[2], view.reaches[5]], [0, LAMP_REACH]);
  assert.deepEqual([...view.cuts.slice(0, 8)], [3, 4, CUT.radius, growth.rooms[0].id, 5, 6, CUT.radius, -1]);
  assert.deepEqual(view.getInfo(), { lamps: dungeon.lamps.length, lit: 1, grown: 2 });
  // One that goes out closes in over a moment, and not at once.
  growth.lamps[1].lit = false;
  view.sync({ game: { growth } }, 1.05);
  assert.ok(view.reaches[5] > 0 && view.reaches[5] < LAMP_REACH);
  for (let i = 0; i < 10; i += 1) view.sync({ game: { growth } }, 1.1 + i * 0.05);
  assert.equal(view.reaches[5], 0);
  view.dispose();
});

test('a room that nobody has seen shows neither its lamps nor what grows there', () => {
  const [first] = newGrowth(dungeon).rooms;
  const inFirst = ({ x, z }) => x > first.x && x < first.x + first.width && z > first.z && z < first.z + first.depth;
  const { view } = viewOf({ isHidden: inFirst });
  const growth = newGrowth(dungeon);
  growth.rooms[0].crept = 6;
  view.sync({ game: { growth } }, 1);
  assert.equal(view.in[0], -1);
  growth.lamps.forEach(({ roomId }, i) => assert.equal(view.state.getW(i) === 0, roomId === first.id));
  view.dispose();
});

test('what happens to it has a sound, and Clause has a line for the first of each', () => {
  for (const name of ['lampLit', 'lampOut', 'growthCut', 'hallGrown']) assert.ok(SOUNDS[name]({}).length > 0, name);
  for (const name of ['lampLit', 'lampOut', 'hallGrown']) assert.equal(CLAUSE_LINES[name].length, 1);
});
