// The Cook as far as she can be drawn without a browser, on Low Orbit given things to be under (cookHelpers.mjs): the
// marks on the floor, the plate at the top of the screen, and her two sounds. What the rule does has tests of its own.

import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { SOUNDS } from '../../src/audio/sounds.js';
import { DOOR_SECONDS, STEPS, newCook } from '../../src/game/cook.js';
import { EventBus } from '../../src/core/events.js';
import { CookView, STATES, isInTheWay } from '../../src/render/cookView.js';
import { cookSight, cookText } from '../../src/render/hud/cookMark.js';
import { FLOOR_MARK_ORDER } from '../../src/render/tideView.js';
import { buildLowOrbit } from '../../src/world/floors/lowOrbit.js';
import { lay } from './cookHelpers.mjs';

const dungeon = lay(buildLowOrbit({ seed: 'cook' }), { isFree: () => true });
const { covers: spots } = dungeon;
const { roomId } = spots[0];
const viewOf = (more = {}) => {
  const scene = new THREE.Scene();
  return { scene, view: new CookView({ scene, dungeon, isHidden: () => false, ...more }) };
};
/** The Cook so many seconds before she looks into the first room, or with the door open. */
const cookAt = (left, open = null) => ({ ...newCook(dungeon), fight: { roomId, left, looks: 0, runs: {}, served: [] }, open });
const body = (x, z, more = {}) => ({ x, z, dead: false, ...more });
const show = (view, cook, { at = [], monsters = [] } = {}, seconds = 1) => view.sync({ game: { cook, contestants: at.map((each) => ({ body: each })) }, enemies: new Map(monsters.map((each, i) => [i, { alive: true, ...each }])) }, seconds);

test('it is three draws with no light of its own, and on a floor with nothing to be under it is none', () => {
  const { view, scene } = viewOf();
  show(view, cookAt(0.5));
  assert.deepEqual(view.meshes.map(({ name }) => name), ['CookLight', 'CookRings', 'CookCrumbs']);
  assert.equal(scene.getObjectByProperty('isLight', true), undefined);
  const triangles = view.meshes.reduce((sum, { geometry }) => sum + (Math.min(geometry.drawRange.count, (geometry.index ?? geometry.getAttribute('position')).count) / 3) * (Number.isFinite(geometry.instanceCount) ? geometry.instanceCount : 1), 0);
  assert.ok(triangles < 5000, `${triangles} triangles`);
  view.dispose();
  assert.equal(scene.children.length, 0);
  const plain = new CookView({ scene, dungeon: buildLowOrbit({ seed: 'cook' }), isHidden: () => false });
  show(plain, null);
  assert.equal(plain.group.children.length, 0);
  assert.deepEqual(plain.getInfo(), { covers: 0, light: false, states: [] });
  plain.dispose();
});

test('all of it on the floor is under every warning', () => {
  const { view } = viewOf();
  for (const { name, renderOrder, material } of view.meshes.slice(0, 2)) assert.ok(renderOrder <= FLOOR_MARK_ORDER && material.transparent && !material.depthWrite, name);
  const { position } = view.light.geometry.attributes;
  assert.ok(position.getY(0) > 0.008 && position.getY(0) < 0.045);
  view.dispose();
});

test('a ring says whether what it is round is free, and who is under it, and the board has one while she comes', () => {
  const { view } = viewOf();
  const [first, second, third, fourth] = spots;
  const states = () => view.getInfo().states.slice(0, 4);
  const board = () => view.states.getX(spots.length + dungeon.boards.findIndex((each) => each.roomId === roomId));
  show(view, cookAt(9), { at: [body(first.x, first.z)] });
  assert.deepEqual([...states(), board()], [STATES.ours, STATES.calm, STATES.calm, STATES.calm, -1]);
  show(view, cookAt(3), { at: [body(first.x, first.z), body(third.x, third.z, { dead: true })], monsters: [{ x: second.x, z: second.z }, { x: fourth.x, z: fourth.z, alive: false }] });
  assert.deepEqual([...states(), board()], [STATES.ours, STATES.theirs, STATES.free, STATES.free, STATES.board]);
  assert.ok(view.getInfo().states.slice(4).every((state) => state === STATES.calm), 'nobody is told of the other rooms');
  view.dispose();
});

test('the crumbs jump with each step, higher each time, and the light has crossed the floor as she looks in', () => {
  const { view } = viewOf();
  const { uniforms } = view;
  const highs = STEPS.map((at) => {
    show(view, cookAt(at - 0.1));
    assert.ok(Math.abs(uniforms.uAge.value - 0.1) < 1e-6);
    return uniforms.uHigh.value;
  });
  assert.deepEqual(highs, highs.toSorted((a, b) => a - b));
  assert.equal(new Set(highs).size, STEPS.length);
  show(view, cookAt(1.5));
  assert.equal(view.getInfo().light, false);
  const fronts = [1, 0.5, 0.01].map((left) => { show(view, cookAt(left)); assert.ok(view.getInfo().light); return uniforms.uFront.value; });
  const { from, to } = view.spans[view.slots.get(roomId)];
  assert.ok(Math.abs(fronts[0] - from) < 1e-6 && fronts[1] > fronts[0] && Math.abs(fronts[2] - to) < 0.3);
  assert.deepEqual([...uniforms.uCovers.value.slice(0, 2)], [Math.fround(spots[0].x), Math.fround(spots[0].z)]);
  show(view, cookAt(16, { roomId, left: DOOR_SECONDS }));
  assert.ok(view.getInfo().light && uniforms.uHigh.value > highs.at(-1));
  show(view, cookAt(15));
  assert.equal(view.getInfo().light, false);
  view.dispose();
});

test('a room that nobody has seen shows none of it', () => {
  const { view } = viewOf({ isHidden: () => true });
  show(view, cookAt(9));
  assert.ok(view.getInfo().states.every((state) => state === -1) && view.seen.every((seen) => seen === 0));
  view.dispose();
});

test('a cover is see-through while somebody is under it or behind it, and it comes back', () => {
  const shares = new Map();
  const covers = new Map(spots.map(({ id }) => [id, { fade: (share) => shares.set(id, share) }]));
  const { view } = viewOf({ covers });
  const [{ id, x, z }] = spots;
  show(view, cookAt(9), { at: [body(x, z)] });
  assert.deepEqual([...shares.keys()], [id]);
  assert.ok(shares.get(id) < 0.5);
  for (let i = 1; i < 20; i += 1) show(view, cookAt(9), {}, 1 + i * 0.05);
  assert.equal(shares.get(id), 1);
  show(view, cookAt(9), { monsters: [{ x: x - 1.6, z: z - 1.6 }] }, 3);
  assert.ok(shares.get(id) < 1, 'it is between that one and the camera');
  const cover = { x: 0, z: 0, radius: 1.2 };
  assert.deepEqual([[0, 0], [-1.7, -1.7], [1.7, 1.7], [1.7, -1.7], [-4, -4]].map(([bx, bz]) => isInTheWay(cover, { x: bx, z: bz })), [true, true, false, false, false]);
  view.dispose();
});

test('whoever is put back is seen to go and to land, but not in a room that is hidden', () => {
  const seen = [];
  const recipes = { puffs: (x, y, z) => seen.push([x, z]), ring: () => {} };
  const events = new EventBus();
  const { view } = viewOf({ events, recipes, isHidden: ({ x }) => x > 50 });
  events.emit('cookLooks', { roomId, caught: ['a', 'b'], moved: [{ id: 'a', fromX: 1, fromZ: 2, x: 3, z: 4 }, { id: 'b', fromX: 1, fromZ: 2, x: 60, z: 4 }] });
  assert.deepEqual(seen, [[1, 2], [3, 4]]);
  view.dispose();
  events.emit('cookLooks', { roomId, caught: ['a'], moved: [{ id: 'a', fromX: 1, fromZ: 2, x: 3, z: 4 }] });
  assert.equal(seen.length, 2);
});

test('the plate says how long there is and how one stands, to whoever is in that fight', () => {
  const [{ x, z }] = spots;
  const at = (cook, place, fight = { id: roomId }) => cookText(cookSight({ cook, gameState: 'playing' }, { body: place }, () => fight));
  assert.deepEqual(at(cookAt(3.2), body(x, z)), ['THE COOK IN 4', 'UNDER COVER']);
  assert.deepEqual(at(cookAt(0.2), body(x + 3, z)), ['THE COOK IN 1', 'IN THE OPEN']);
  assert.deepEqual(at(cookAt(16, { roomId, left: 0.5 }), body(x, z)), ['THE COOK LOOKS IN', 'NOT SEEN']);
  assert.deepEqual(at(cookAt(16, { roomId, left: 0.5 }), body(x + 3, z)), ['THE COOK LOOKS IN', 'BACK ON THE BOARD']);
  for (const none of [at(cookAt(5), body(x, z)), at(cookAt(3), body(x, z), null), at(cookAt(3), body(x, z, { dead: true })), at(null, body(x, z)), at(newCook(dungeon), body(x, z))]) assert.equal(none, null);
});

test('each of her steps is louder than the last, and the door is a sound of its own', () => {
  const loud = STEPS.map((_, i) => SOUNDS.cookSteps({ step: i + 1, of: STEPS.length }).reduce((sum, { gain }) => sum + gain, 0));
  assert.deepEqual(loud, loud.toSorted((a, b) => a - b));
  assert.ok(loud.at(-1) > loud[0] * 2);
  assert.ok(SOUNDS.cookLooks().length > 3 && SOUNDS.cookSteps().length > 0);
});
