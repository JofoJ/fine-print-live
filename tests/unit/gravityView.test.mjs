// The gravity of Low Orbit, as far as it can be drawn without a browser, on the map as it is drawn.
// The rules of it have tests of their own: here their state is written by hand.

import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { EventBus } from '../../src/core/events.js';
import { newGravity } from '../../src/game/gravity.js';
import { comfort } from '../../src/render/comfort.js';
import { GravityView, hungBoards } from '../../src/render/gravityView.js';
import { COUNT_FROM, countNow, counterOf, lightness } from '../../src/render/stationState.js';
import { FLOOR_MARK_ORDER } from '../../src/render/tideView.js';
import { buildLowOrbit } from '../../src/world/floors/lowOrbit.js';

const dungeon = buildLowOrbit({ seed: 'gravity' });
const rooms = dungeon.rooms.map(({ id }) => ({ id, state: 'live' }));
const none = new Map();
const viewOf = (more = {}) => {
  const scene = new THREE.Scene();
  return { scene, view: new GravityView({ scene, dungeon, isHidden: () => false, ...more }) };
};
const gameWith = (change = {}) => {
  const gravity = newGravity(dungeon);
  Object.assign(gravity.switches[0], change);
  return { gravity, time: 0, localId: 'me', contestants: [{ id: 'me' }, { id: 'you' }] };
};
const stateOf = (view, i = 0) => [...view.state.array.slice(i * 3, i * 3 + 3)].map((value) => Number(value.toFixed(3)));

test('all the rooms are one draw and all the switches another, with no light of their own', () => {
  const { view, scene } = viewOf();
  view.sync({ game: gameWith(), enemies: none, rooms }, 1);
  assert.deepEqual(view.group.children.map(({ name }) => name), ['GravityRooms', 'GravityLevers', 'CountInHalls', 'CountInRoom', 'CountOverhead']);
  assert.equal(view.overhead.visible, false, 'nobody is counting');
  assert.equal(view.levers.geometry.instanceCount, dungeon.switches.length);
  assert.ok(view.rooms.geometry.index.count / 3 < 12000, `${view.rooms.geometry.index.count / 3} triangles`);
  assert.equal(scene.getObjectByProperty('isLight', true), undefined);
  view.dispose();
  assert.equal(scene.children.length, 0);
});

test('what is on the floor of a room is over it and under every warning', () => {
  const { view } = viewOf();
  const { material, renderOrder, geometry } = view.rooms;
  assert.ok(renderOrder <= FLOOR_MARK_ORDER && material.depthWrite === false && material.transparent);
  const { array } = geometry.getAttribute('position');
  for (let i = 1; i < array.length; i += 3) assert.ok(array[i] > 0.008 && array[i] < 0.045, `it lies at ${array[i]}`);
  view.dispose();
});

test('a room goes over in the half second of the change, and no sooner', () => {
  assert.deepEqual([{ light: false, turning: 0 }, { light: true, turning: 0 }].map(lightness), [0, 1]);
  assert.deepEqual([0.5, 0.25, 0].map((turning) => lightness({ light: false, turning })), [0, 0.5, 0]);
  assert.deepEqual([0.5, 0.25].map((turning) => lightness({ light: true, turning })), [1, 0.5]);
});

test('the lever says which way the room is, and the ring how long it is held and by whom', () => {
  const { view } = viewOf();
  const at = (change) => { view.sync({ game: gameWith(change), enemies: none, rooms }, 0); return stateOf(view); };
  assert.deepEqual(at({ light: false }), [0, 0, 0]);
  assert.deepEqual(at({ light: false, turning: 0.25, lock: 3.75, by: 'me' }), [0.5, 0.938, 1]);
  assert.deepEqual(at({ light: true, lock: 2, by: 'you' }), [1, 0.5, 2]);
  assert.deepEqual(at({ light: true, lock: 1, by: 'unoccupied_suit-4' }), [1, 0.25, 3]);
  view.dispose();
});

test('a room that is hidden shows nothing of its gravity, and a door is a wall only while it is shut', () => {
  const [first] = dungeon.switches;
  const { view } = viewOf({ isHidden: ({ x, z }) => x === first.x && z === first.z });
  view.sync({ game: gameWith(), enemies: none, rooms, doors: dungeon.doors.map(({ id }) => ({ id, collider: id % 2 ? {} : null })) }, 0);
  assert.equal(view.levels[0], -1);
  assert.equal(view.at.array[2], 0);
  for (const [i, { of, door }] of view.doors.entries()) assert.equal(view.levels[dungeon.switches.length + i], door.id % 2 ? view.levels[of] : -1, `door ${door.id}`);
  assert.ok(view.doors.some(({ of, door }) => door.id % 2 && view.levels[of] === 1), 'one of a light room');
  view.dispose();
});

test('every wall that a body can be thrown against has the line along its foot, and nothing in the middle of the floor has', () => {
  const { view } = viewOf();
  const { position, aSlot, aKind, aGo } = view.rooms.geometry.attributes;
  for (const [slot, { roomId }] of dungeon.switches.entries()) {
    const room = dungeon.rooms[roomId];
    const props = dungeon.plans.get(roomId).props.filter(({ solid }) => solid);
    const near = props.map(() => 0);
    let walls = 0;
    for (let i = 0; i < position.count; i += 1) {
      if (aSlot.getX(i) !== slot || aKind.getX(i) !== 0 || aGo.getX(i) > 0) continue;
      const [x, z] = [position.getX(i), position.getZ(i)];
      const edge = Math.min(x - room.x, room.x + room.width - x, z - room.z, room.z + room.depth - z);
      if (Math.abs(edge) < 0.01) { walls += 1; continue; }
      const by = props.findIndex(({ x: px, z: pz, solid }) => Math.abs(x - px) <= (solid.halfX ?? solid.radius) + 0.06 && Math.abs(z - pz) <= (solid.halfZ ?? solid.radius) + 0.06);
      // A room need not be a plain box: what is by nothing that stands in it is by a tile that is no floor.
      if (by >= 0) near[by] += 1;
      else assert.ok([[0.2, 0.2], [-0.2, 0.2], [0.2, -0.2], [-0.2, -0.2]].some(([dx, dz]) => !dungeon.floorMap.has(`${Math.floor(x + dx)},${Math.floor(z + dz)}`)), `${room.name} at ${x}, ${z}`);
    }
    assert.ok(walls > (room.width + room.depth) * 1.6 && near.every((count) => count > 0), room.name);
  }
  view.dispose();
});

test('a throw, a refusal and a slam are each seen, with fewer flashes less, and not in a room that is hidden', () => {
  const seen = [];
  const recipes = new Proxy({ floor: { add: (sprite) => seen.push(['floor', sprite.opacity]) } }, { get: (target, key) => target[key] ?? ((...args) => seen.push([key, args.at(-1)?.opacity])) });
  let hidden = false;
  const events = new EventBus();
  const { view } = viewOf({ events, recipes, isHidden: () => hidden });
  const all = () => {
    seen.length = 0;
    events.emit('switchThrown', { x: 1, z: 1, light: true });
    events.emit('switchHeld', { x: 1, z: 1 });
    events.emit('slammed', { x: 1, z: 1, into: 5, contestant: false });
    return seen.map(([, opacity]) => opacity ?? 0).reduce((sum, opacity) => sum + opacity, 0);
  };
  const full = all();
  assert.ok(seen.length >= 6);
  comfort.flash = 0.4;
  assert.ok(all() < full);
  comfort.flash = 1;
  hidden = true;
  all();
  assert.deepEqual(seen, []);
  view.dispose();
  hidden = false;
  all();
  assert.deepEqual(seen, [], 'it has stopped listening');
});

test('the count goes round by itself until it is fought, is the boss\'s own while it is, and stops with it', () => {
  const boss = { kind: 'mission_control', alive: true };
  assert.equal(counterOf(new Map([['a', { kind: 'the_vacuum' }], ['b', boss]])), boss);
  assert.deepEqual([0, 0.5, 13.5, 14.2, 15.6].map((time) => countNow(boss, time, false)), [COUNT_FROM, 14, 1, 0, 14]);
  assert.equal(countNow({ ...boss, count: 6.2 }, 3, true), 7);
  assert.equal(countNow({ ...boss, alive: false }, 3, true), null);
  assert.equal(countNow(null, 3, false), null);
  const { view } = viewOf();
  view.sync({ game: { ...gameWith(), time: 4.5 }, enemies: new Map([['b', { ...boss, x: 47, z: 25, count: 3.1 }]]), rooms }, 0);
  assert.equal(view.getInfo().count, 4);
  assert.deepEqual([view.overhead.visible, view.overhead.position.x, view.overhead.position.z], [true, 47, 25]);
  view.sync({ game: gameWith(), enemies: new Map([['b', { ...boss, alive: false, count: 3.1 }]]), rooms }, 0);
  assert.deepEqual([view.overhead.visible, view.getInfo().count], [false, null]);
  view.dispose();
});

test('there is a board to read in more than one hall, clear of doors and people', () => {
  const boards = hungBoards(dungeon);
  assert.ok(boards.length >= 4, `${boards.length} boards`);
  for (const { x, z } of boards) for (const door of dungeon.doors) assert.ok(Math.hypot(door.x - x, door.z - z) >= 2);
});

test('a floor with no switches has none of it, and the view has to be told what is hidden', () => {
  const scene = new THREE.Scene();
  const view = new GravityView({ scene, dungeon: { rooms: [], switches: undefined }, isHidden: () => false });
  view.sync({ game: { time: 0 }, enemies: none }, 0);
  assert.equal(view.group.children.length, 0);
  view.dispose();
  assert.throws(() => new GravityView({ scene, dungeon, isHidden: undefined }));
});
