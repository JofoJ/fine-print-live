// The ground and the looks of Floor 15, Double Booked: eight places that two shows want, the ship in the Far Field, its wing and
// its stage, and that whose a place is can be told from its shape.

import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { LIVE_MONSTERS } from '../../src/game/content/live/monsters.js';
import { BILLING_TUNING, BOOKED_CREW } from '../../src/game/content/live/billing.js';
import { residentsOn } from '../../src/game/content/live/people/index.js';
import { createSim } from '../../src/game/sim.js';
import { lightShare, townAt, vanSpot } from '../../src/render/bookedState.js';
import { BookedView } from '../../src/render/bookedView.js';
import { buildingParts } from '../../src/render/countryBuildings.js';
import { lightAt } from '../../src/render/floorLooks.js';
import { FURNITURE, furnish } from '../../src/render/furniture.js';
import { roomAtWorld, tileKey } from '../../src/world/dungeon.js';
import { BOOKED_FURNITURE, SIGN_SPOTS, WHO_IS_IN } from '../../src/world/floors/doubleBooked.js';
import { FLOORS } from '../../src/world/floors/index.js';
import { BOOKED_THEME } from '../../src/world/themes.js';
import { openPermits } from './helpers.mjs';

const [twelfth, floor] = [12, 15].map((number) => FLOORS[number].build({ seed: 'fifth' }));
const roomOf = (name) => floor.rooms.find((room) => room.name === name);
const PLACES = floor.rooms.filter(({ act }) => act);
const TOWNS = floor.rooms.filter(({ kind }) => kind !== 'sealed');
const start = floor.rooms[floor.startRoomId];
const tilesOf = (dungeon, id) => [...dungeon.floorMap].filter(([, tile]) => tile.type === 'room' && tile.id === id).map(([key]) => key);

/** How many steps it is on foot from any tile of a room to every other tile, with some of them shut. */
function stepsFrom(id, isShut = () => false) {
  const seen = new Map(tilesOf(floor, id).map((key) => [key, 0]));
  for (const [key, steps] of seen) {
    const [x, z] = key.split(',').map(Number);
    for (const [nx, nz] of [[x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]]) {
      const next = tileKey(nx, nz);
      if (floor.floorMap.has(next) && !seen.has(next) && !isShut(floor.floorMap.get(next))) seen.set(next, steps + 1);
    }
  }
  return seen;
}
const isIn = (id) => (tile) => tile.type === 'room' && tile.id === id;

test('it is Lesser Haven for the fifth time: the four towns, every one of them safe, and one that is started in', () => {
  assert.deepEqual([FLOORS[15].name, FLOORS[15].place, FLOORS[15].fair, floor.depth, start.name], ['Double Booked', FLOORS[3].name, true, 15, 'Lesser Haven']);
  assert.deepEqual(TOWNS.map(({ name }) => name).sort(), ['Keepside', 'Lesser Haven', 'Makeshift', 'The Lower Town']);
  for (const { id, x, z, rows } of twelfth.world.towns) {
    const now = floor.world.towns.find((town) => town.id === id);
    assert.deepEqual([now.x, now.z, now.rows.length], [x, z, rows.length], id);
  }
  for (const { id, name } of TOWNS) {
    const kinds = floor.plans.get(id).stations.map(({ kind }) => kind);
    assert.ok(kinds.includes('cot'), name);
    assert.equal(kinds.includes('careers'), id === start.id, name);
  }
});

test('it is no more than a tenth more ground than Floor 12, as that is what it opens by', () => {
  const share = floor.floorMap.size / twelfth.floorMap.size;
  assert.ok(share < 1.1, String(share));
});

test('eight places are wanted by two shows, three of them headliners, with a post for whoever settles in', () => {
  assert.deepEqual(PLACES.map(({ act }) => act.id).sort(), ['armour', 'band', 'bean', 'crier', 'flock', 'hedge', 'mill', 'troll']);
  assert.deepEqual(PLACES.filter(({ act }) => act.headliner).map(({ act }) => act.id).sort(), ['bean', 'flock', 'mill']);
  for (const room of PLACES) {
    assert.ok(room.monsters.length === 4 && !room.indoors, room.name);
    assert.ok(floor.plans.get(room.id).spawnSlots.length >= 8, `${room.name}: ${floor.plans.get(room.id).spawnSlots.length}`);
  }
  for (const [name, kinds] of Object.entries(WHO_IS_IN)) {
    assert.ok(roomOf(name), name);
    for (const kind of kinds) assert.ok(LIVE_MONSTERS[kind], kind);
  }
});

test('none of the eight has the ground, or the shape, that a room of Floor 12 had', () => {
  const before = twelfth.rooms.filter(({ kind }) => kind === 'sealed').map(({ id, x, z }) => {
    const keys = tilesOf(twelfth, id);
    return { all: new Set(keys), shape: keys.map((key) => key.split(',').map(Number)).map(([a, b]) => tileKey(a - x, b - z)).sort().join(' ') };
  });
  for (const { id, x, z, name } of PLACES) {
    const keys = tilesOf(floor, id);
    const shape = keys.map((key) => key.split(',').map(Number)).map(([a, b]) => tileKey(a - x, b - z)).sort().join(' ');
    for (const old of before) {
      assert.notEqual(shape, old.shape, name);
      const same = keys.filter((key) => old.all.has(key)).length;
      assert.ok(same < Math.max(keys.length, old.all.size) * 0.85, `${name}: ${same} of ${keys.length}`);
    }
  }
  assert.equal(new Set(PLACES.map(({ id }) => tilesOf(floor, id).length)).size, PLACES.length, 'and no two are of a size');
});

test('each can be walked to and gone round, and the headliners are not all at one end', () => {
  const from = stepsFrom(start.id);
  for (const room of PLACES) {
    const steps = Math.min(...tilesOf(floor, room.id).map((key) => from.get(key) ?? Infinity));
    assert.ok(steps <= 150, `${room.name}: ${steps}`);
    const round = stepsFrom(start.id, isIn(room.id));
    for (const other of floor.rooms) if (other !== room) assert.ok(tilesOf(floor, other.id).some((key) => round.has(key)), `${other.name}, round ${room.name}`);
  }
  const [a, b, c] = PLACES.filter(({ act }) => act.headliner);
  for (const [one, two] of [[a, b], [b, c], [a, c]]) assert.ok(Math.hypot(one.cx - two.cx, one.cz - two.cz) > 40, `${one.name} and ${two.name}`);
});

test('the wing is shut until five of the eight are won, and the stage until the wing is; neither is on the way to anywhere', () => {
  const [backstage, stage] = floor.shortcuts;
  assert.deepEqual([backstage.roomId, backstage.needs, [...backstage.opensWith].sort((a, b) => a - b)], [floor.keyRoomId, 5, PLACES.map(({ id }) => id).sort((a, b) => a - b)]);
  assert.deepEqual([stage.roomId, stage.needs, stage.opensWith], [floor.exitRoomId, 1, [floor.keyRoomId]]);
  const round = stepsFrom(start.id, (tile) => tile.type === 'room' && [floor.keyRoomId, floor.exitRoomId].includes(tile.id));
  for (const room of [...PLACES, ...TOWNS]) assert.ok(tilesOf(floor, room.id).some((key) => round.has(key)), room.name);
});

test('two contestants can walk to the middle of every room once it is open', () => {
  const sim = createSim({ seed: 'fifth', floor: 15 });
  sim.floor.interactables.openAllDoors();
  openPermits(sim);
  const { navGrid, layout } = sim.floor;
  for (const room of floor.rooms) {
    const [slot] = floor.plans.get(room.id).spawnSlots.length > 0 ? floor.plans.get(room.id).spawnSlots : [{ x: room.cx, z: room.cz }];
    assert.ok(navGrid.findPath(layout.start, slot).reached, room.name);
    for (const each of floor.plans.get(room.id).spawnSlots) assert.ok(sim.collision.isFree(each.x, each.z, 0.45, { as: 'contestant' }), `${room.name}: ${each.x}, ${each.z}`);
  }
});

test('people and signs have somewhere to stand, clear of what is built and of every door', () => {
  const sim = createSim({ seed: 'fifth', floor: 15 });
  const spots = floor.world.spots.filter(({ id }) => ['landing_light', 'field_gate', 'ship_foot', 'stage_side'].includes(id));
  assert.equal(spots.length, 4);
  assert.equal(SIGN_SPOTS.length, 8);
  // Whoever lives there on every visit is at theirs already.
  const taken = new Set(residentsOn(15).map(({ spot }) => spot));
  const free = floor.world.spots.filter(({ id }) => !taken.has(id));
  for (const { x, z, id = 'a sign' } of [...free, ...SIGN_SPOTS.map((tile) => ({ x: tile.x + 0.5, z: tile.z + 0.5 }))]) {
    assert.ok(sim.collision.isFree(x, z, 0.4, { as: 'contestant' }), `${id}: ${x}, ${z}`);
    for (const door of floor.doors) assert.ok(Math.hypot(door.x - x, door.z - z) > 2, `${id} by a door`);
  }
  for (const { x, z } of SIGN_SPOTS) assert.equal(roomAtWorld(floor, x, z)?.act, undefined, 'nobody reads in a fight');
  assert.ok(free.length >= 8, `${free.length} for people of its own`);
});

test('its furniture is drawn on the tiles that it covers, and blocks no more than those', () => {
  for (const { type, width = 1, depth = 1, solid: blocks } of Object.values(BOOKED_FURNITURE)) {
    assert.ok(FURNITURE.includes(type), type);
    const all = new THREE.Box3();
    for (const geometry of Object.values(furnish([{ type, width, depth, x: 0, z: 0, runs: 'x' }])).filter(Boolean)) {
      geometry.computeBoundingBox();
      all.union(geometry.boundingBox);
    }
    const [halfX, halfZ] = [width / 2 + 0.4, depth / 2 + 0.4];
    assert.ok(all.min.x >= -halfX && all.max.x <= halfX && all.min.z >= -halfZ && all.max.z <= halfZ, `${type} is too big: ${JSON.stringify(all)}`);
    assert.ok(all.min.y >= -0.1 && all.max.y < 3.6, `${type} height ${all.max.y}`);
    assert.ok((blocks.radius ?? blocks.halfX) <= width / 2 && (blocks.radius ?? blocks.halfZ) <= depth / 2, `${type} blocks its own tiles`);
  }
});

test('the ship stands on its own ground, behind the stage as the camera looks, and is the biggest thing on the floor', () => {
  const ship = floor.world.buildings.find(({ style }) => style === 'softShip');
  const stage = floor.rooms[floor.exitRoomId];
  assert.ok(ship.x + ship.width / 2 < stage.cx + 3 && ship.z + ship.depth <= stage.z);
  assert.ok(floor.world.buildings.every((each) => each === ship || (each.height ?? 0) < ship.height / 2));
  const { solid } = buildingParts({ ...ship, x: 0, z: 0 }, 1);
  const all = new THREE.Box3();
  for (const part of solid.flat()) { part.computeBoundingBox(); all.union(part.boundingBox); }
  assert.ok(all.max.x - all.min.x <= ship.width + 2.4 && all.max.z - all.min.z <= ship.depth + 2.4 && all.max.y > 8, JSON.stringify(all));
});

// ---- Whose it is ---------------------------------------------------------------

const [OURS, THEIRS] = ['band', 'bean'];
const BILLING = createSim({ seed: 'fifth', floor: 15 }).game.billing;
const roomIdOf = (act) => PLACES.find((room) => room.act.id === act).id;
const billed = (states, van = {}) => {
  const now = structuredClone(BILLING);
  for (const place of now.places) place.by = states[place.act] ?? 'open';
  return { ...now, van: { at: null, to: van.to ?? now.van.to }, out: van.out ?? 0 };
};

function viewOf(billing, more = {}) {
  const scene = new THREE.Scene();
  const view = new BookedView({ scene, dungeon: floor, billing, materials: { getBasic: () => new THREE.MeshBasicMaterial() }, isHidden: () => false, ...more });
  let time = 0;
  /** Let this state stand for a while. */
  const stand = (state, seconds = 4, at = { x: 153, z: 108 }) => { for (let i = 0; i < seconds * 30; i += 1) view.sync(state, { at }, time += 1 / 30, 1 / 30); return view.getInfo(); };
  return { view, scene, stand };
}
const heightOf = (group) => new THREE.Box3().setFromObject(group).max.y;

test('the running order has all eight, open, and the van goes first to the nearest to their stage', () => {
  assert.deepEqual(BILLING.places.map(({ roomId, by }) => [roomId, by]), PLACES.map(({ id }) => [id, 'open']));
  const exit = floor.rooms[floor.exitRoomId];
  const far = ({ cx, cz }) => Math.hypot(cx - exit.cx, cz - exit.cz);
  assert.equal(BILLING.van.to, PLACES.reduce((best, room) => (far(room) < far(best) ? room : best)).id);
  assert.equal(floor.shortcuts[0].needs, BILLING_TUNING.needed);
  assert.equal(createSim({ seed: 'fifth', floor: 12 }).game.billing, null);
  // Whoever is there, a star, and those who settle in with one, are never more than there are posts.
  for (const { id, monsters } of PLACES) assert.ok(floor.plans.get(id).spawnSlots.length >= Math.max(monsters.length + 1, BOOKED_CREW.crew.length + 1));
});

test('open, ours and theirs differ in shape: bare posts, lanterns with pennants, or a balloon over every post', () => {
  const state = billed({ [OURS]: 'ours', [THEIRS]: 'theirs' });
  const { view, stand } = viewOf(billed({}));
  const shown = () => Object.fromEntries(view.places.map(({ act, ours, theirs }) => [act, [ours.each.visible, theirs.each.visible]]));
  stand(billed({}), 0.2);
  assert.ok(Object.values(shown()).every(([ours, theirs]) => !ours && !theirs));
  stand(state);
  assert.deepEqual([shown()[OURS], shown()[THEIRS], shown().hedge], [[true, false], [false, true], [false, false]]);
  const [ours, theirs] = [OURS, THEIRS].map((act) => view.places.find((place) => place.act === act));
  assert.ok(heightOf(theirs.theirs.each) > heightOf(ours.ours.each) + 0.5, 'theirs stand higher');
  // A headliner has a star on every post whoever has it, which is one more mesh.
  const meshes = (place) => place.group.children.filter(({ isMesh }) => isMesh).length;
  for (const place of view.places) assert.equal(meshes(place), roomIdOf(place.act) && floor.rooms[place.roomId].act.headliner ? 2 : 1, place.act);
  stand(billed({ [OURS]: 'theirs' }));
  assert.deepEqual([shown()[OURS], shown()[THEIRS]], [[false, true], [false, false]], 'and each can change hands');
  view.dispose();
});

test('a floor that is come back to is drawn as it stands, at once', () => {
  const state = billed({ [OURS]: 'ours', [THEIRS]: 'theirs' }, { to: roomIdOf('troll') });
  const { view } = viewOf(state);
  view.sync(state, { at: { x: 153, z: 108 } }, 0, 1 / 60);
  const info = view.getInfo();
  const by = Object.fromEntries(info.places.map((place) => [place.act, place]));
  assert.deepEqual([by[OURS].ours, by[THEIRS].theirs, by.hedge.ours + by.hedge.theirs, info.van.isFlying], [1, 1, 0, false]);
  assert.deepEqual([info.van.x, info.van.z], [by.troll.van.x, by.troll.van.z]);
  view.dispose();
});

test('the van waits just outside the place that it goes to next, over open ground, and flies there', () => {
  for (const room of PLACES) {
    const { x, z } = vanSpot(floor, room.id);
    assert.equal(floor.floorMap.get(tileKey(Math.floor(x), Math.floor(z)))?.type, 'corridor', room.name);
    const gap = Math.hypot(Math.max(room.x - x, 0, x - room.x - room.width), Math.max(room.z - z, 0, z - room.z - room.depth));
    assert.ok(gap <= 5, `${room.name}: ${gap}`);
  }
  const { view, stand } = viewOf(billed({}, { to: roomIdOf('hedge') }));
  stand(billed({}, { to: roomIdOf('hedge') }), 0.1);
  assert.ok(stand(billed({}, { to: roomIdOf('band') }), 0.5).van.isFlying);
  const { van, places } = stand(billed({}, { to: roomIdOf('band') }), 5);
  const spot = places.find(({ act }) => act === 'band').van;
  assert.deepEqual([van.x, van.z, van.isFlying], [spot.x, spot.z, false]);
  const lit = view.lamps.material.color.r;
  stand(billed({}, { to: roomIdOf('band'), out: 1 }), 0.1);
  assert.ok(view.lamps.material.color.r < lit / 2, 'its lamps are out while the crew misses a turn');
  view.dispose();
});

test('the light is the ship\'s beside it and the lanterns\' far off, and a place has that of whoever holds it', () => {
  const none = billed({});
  const stage = floor.rooms[floor.exitRoomId];
  assert.ok(lightShare(floor, none, { x: stage.cx, z: stage.cz }) > 0.8);
  const keepside = roomOf('Keepside');
  assert.equal(lightShare(floor, none, { x: keepside.cx, z: keepside.cz }), 0);
  const [mine, yours] = [OURS, THEIRS].map((act) => floor.rooms[roomIdOf(act)]);
  const held = billed({ [OURS]: 'ours', [THEIRS]: 'theirs' });
  assert.deepEqual([mine, yours].map(({ cx, cz }) => lightShare(floor, held, { x: cx, z: cz })), [0, 1]);
  const [lanterns, ship] = [0, 1].map((hour) => lightAt(BOOKED_THEME, hour));
  assert.ok(lanterns.key !== ship.key && lanterns.tint !== ship.tint);
});

test('the ship is over the roofs of every town, and nowhere else', () => {
  for (const { name, cx, cz } of TOWNS) {
    assert.ok(townAt(floor, { x: cx, z: cz }), name);
    const { view, stand } = viewOf(billed({}));
    assert.equal(stand(billed({}), 3, { x: cx, z: cz }).vista, 1, name);
    assert.equal(stand(billed({}), 3, { x: 153, z: 87 }).vista, 0, `out of ${name}`);
    view.dispose();
  }
});

test('a place that nobody has found shows nothing, until somebody has it', () => {
  const { view, stand } = viewOf(billed({}), { isHidden: () => true });
  stand(billed({}), 0.1);
  assert.ok(view.places.every(({ group }) => !group.visible));
  stand(billed({ [THEIRS]: 'theirs' }), 0.1);
  assert.deepEqual(view.places.filter(({ group }) => group.visible).map(({ act }) => act), [THEIRS]);
  view.dispose();
});

test('it is few meshes, throws no light of its own, changes no state and leaves nothing behind', () => {
  const state = billed({ [OURS]: 'ours', [THEIRS]: 'theirs' });
  const before = JSON.stringify(state);
  const { view, scene, stand } = viewOf(state);
  stand(state);
  assert.equal(JSON.stringify(state), before);
  let [meshes, lights] = [0, 0];
  scene.traverse((each) => { meshes += Number(Boolean(each.isMesh || each.isPoints)); lights += Number(Boolean(each.isLight)); });
  assert.ok(meshes < 45, `${meshes} meshes on the whole map`);
  assert.equal(lights, 0);
  view.dispose();
  assert.equal(scene.children.length, 0);
});

test('on a floor that one show has to itself there is none of it', () => {
  const scene = new THREE.Scene();
  const view = new BookedView({ scene, dungeon: twelfth, billing: null, materials: { getBasic: () => new THREE.MeshBasicMaterial() }, isHidden: () => false });
  view.sync(null, { at: { x: 153, z: 108 } }, 0, 1 / 60);
  assert.deepEqual([view.places.length, view.group.children.length, view.hour], [0, 0, 0]);
  view.dispose();
});
