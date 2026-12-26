// The ground of Floor 13, The Glasshouse: its lamps and beds, the two ways round it, the Tool Room's
// permit, the pools, and that whatever stands on it is drawn.

import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { LIVE_MONSTERS } from '../../src/game/content/live/monsters.js';
import { GLASSHOUSE_PLACES, GLASSHOUSE_SIGNS } from '../../src/game/content/live/people/floor13.js';
import { createSim } from '../../src/game/sim.js';
import { buildDungeonWorld } from '../../src/render/dungeonRenderer.js';
import { FloorLife } from '../../src/render/floorLife.js';
import { lookOf, styleOf } from '../../src/render/floorLooks.js';
import { fixturesOf } from '../../src/render/fixtures.js';
import { FURNITURE, furnish } from '../../src/render/furniture.js';
import { BASIC_DEFINITIONS, MESH_DEFINITIONS } from '../../src/render/materials.js';
import { corridorAtWorld, roomAtWorld, tileKey } from '../../src/world/dungeon.js';
import { FLOORS } from '../../src/world/floors/index.js';
import { LEAVES, REACH } from '../../src/world/floors/theGlasshouse.js';
import { local, openPermits } from './helpers.mjs';

const floor = FLOORS[13].build({ seed: 'glass' });
const { rooms, lamps, beds, pools, doors, plans, halls } = floor;
const FIGHTS = rooms.filter(({ role }) => role === 'combat');
const [tools, last] = [rooms[floor.keyRoomId], rooms[floor.exitRoomId]];
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const INWARD = { west: [-1, 0], east: [1, 0], north: [0, -1], south: [0, 1] };
const simHere = () => createSim({ seed: 'glass', floor: 13 });

/** Every tile that can be got to from a tile, with some of them shut. */
function reachable(from, isShut) {
  const seen = new Set([tileKey(Math.floor(from.x), Math.floor(from.z))]);
  for (const key of seen) {
    const [x, z] = key.split(',').map(Number);
    for (const [dx, dz] of Object.values(INWARD)) {
      const next = tileKey(x + dx, z + dz);
      if (floor.floorMap.has(next) && !seen.has(next) && !isShut(floor.floorMap.get(next), x + dx, z + dz)) seen.add(next);
    }
  }
  return seen;
}

test('it is The Glasshouse: seven rooms to fight in, the Tool Room and the Night Garden, on less ground than Floor 12', () => {
  assert.deepEqual([FLOORS[13].name, floor.theme.look, floor.depth], ['The Glasshouse', 'glasshouse', 13]);
  assert.deepEqual([FIGHTS.length, tools.name, last.name], [7, 'The Tool Room', 'The Night Garden']);
  assert.ok(floor.floorMap.size < FLOORS[12].build({ seed: 'glass' }).floorMap.size);
  assert.ok(!floor.tidal, 'no tide: the pools are on their own');
});

test('a room to fight in has two or three lamps, the last has one to a bed, and there are some in the halls', () => {
  const of = (id) => lamps.filter(({ roomId }) => roomId === id);
  for (const { id, name } of FIGHTS) assert.ok([2, 3].includes(of(id).length), `${name} has ${of(id).length}`);
  assert.ok(of(tools.id).length >= 2);
  assert.ok(of(null).length >= 8, `${of(null).length} in the halls`);
  assert.equal(of(last.id).length, 5);
  assert.equal(new Set(lamps.map(({ id }) => id)).size, lamps.length);
  for (const { id, x, z, reach, roomId, bed } of lamps) {
    assert.equal(reach, REACH, id);
    assert.equal(roomAtWorld(floor, x, z)?.id ?? null, roomId, id);
    if (roomId === null) assert.ok(corridorAtWorld(floor, x, z), id);
    assert.equal(bed !== undefined, roomId === last.id, id);
  }
});

test('a lamp in a room is 4.5 metres from any door and the crate, and can be walked up to', () => {
  const sim = simHere();
  sim.floor.interactables.openAllDoors();
  openPermits(sim);
  for (const lamp of lamps) {
    assert.ok(sim.floor.navGrid.findPath(sim.floor.layout.start, lamp).reached, lamp.id);
    if (lamp.roomId === null) continue;
    for (const door of doors.filter(({ roomId }) => roomId === lamp.roomId)) assert.ok(gap(lamp, door) >= 4.5, `${lamp.id} is ${gap(lamp, door).toFixed(1)} from a door`);
    for (const chest of plans.get(lamp.roomId).chestSlots) assert.ok(gap(lamp, chest) >= 4.5, `${lamp.id} is ${gap(lamp, chest).toFixed(1)} from the crate`);
  }
});

test('five beds, each lit by a room of its own, spread evenly with clear floor between', () => {
  const names = beds.map(({ bed }) => bed);
  assert.deepEqual([...names].sort(), FIGHTS.map(({ bed }) => bed).filter(Boolean).sort());
  assert.deepEqual(lamps.filter(({ bed }) => bed).map(({ bed }) => bed).sort(), [...names].sort());
  const near = beds.map((bed) => Math.min(...beds.filter((other) => other !== bed).map((other) => gap(bed, other))));
  assert.ok(Math.min(...near) >= 8 && Math.max(...near) <= Math.min(...near) * 1.4, near.map((each) => each.toFixed(1)).join());
  const away = beds.map((bed) => gap(bed, { x: last.cx, z: last.cz }));
  assert.ok(Math.max(...away) - Math.min(...away) <= 3, away.map((each) => each.toFixed(1)).join());
  // The light of a lamp covers its own bed, and no other.
  for (const { bed, x, z, id } of lamps.filter((lamp) => lamp.bed)) {
    for (const each of beds) assert.equal(gap(each, { x, z }) < REACH, each.bed === bed, `${id} and ${each.bed}`);
  }
  // Nothing solid stands in the middle.
  for (const { type, solid, x, z } of plans.get(last.id).props) if (solid) assert.ok(gap({ x, z }, { x: last.cx, z: last.cz }) > 9, type);
});

test('there are two ways round to every room but the last two', () => {
  const start = rooms[floor.startRoomId];
  for (const room of rooms.filter(({ id }) => ![start.id, tools.id, last.id].includes(id))) {
    const ways = doors.filter(({ roomId }) => roomId === room.id);
    assert.ok(ways.length >= 2, `${room.name} has ${ways.length} doors`);
    for (const shut of ways) {
      const isShut = (_, x, z) => Math.hypot(x + 0.5 - shut.x, z + 0.5 - shut.z) < 1.2;
      const seen = reachable({ x: start.cx, z: start.cz }, isShut);
      assert.ok([...seen].some((key) => { const tile = floor.floorMap.get(key); return tile.type === 'room' && tile.id === room.id; }), `${room.name} by one door`);
    }
  }
});

test('the Tool Room is shut until any four of the seven are won, and nobody can reach its door past the shutter', () => {
  const [permit, ...more] = floor.shortcuts;
  assert.deepEqual([permit.name, permit.roomId, permit.needs, more.length], [tools.name, tools.id, 4, 0]);
  assert.deepEqual([...permit.opensWith].sort(), FIGHTS.map(({ id }) => id).sort());
  const door = doors.find(({ roomId }) => roomId === tools.id);
  assert.ok(gap(permit.doors[0], door) > 2.2, String(gap(permit.doors[0], door)));

  const sim = simHere();
  const { layout, navGrid, interactables } = sim.floor;
  const inside = { x: door.x, z: door.z - 1.5 };
  interactables.openAllDoors();
  assert.ok(!navGrid.findPath(layout.start, inside).reached, 'shut at the start');
  FIGHTS.slice(0, 3).forEach(({ id }) => { sim.rooms.byId(id).state = 'cleared'; });
  sim.shortcuts.update(1 / 60);
  assert.ok(!navGrid.findPath(layout.start, inside).reached, 'shut after three');
  sim.rooms.byId(FIGHTS[5].id).state = 'cleared';
  sim.shortcuts.update(1 / 60);
  assert.ok(navGrid.findPath(layout.start, inside).reached, 'open after four, whichever they are');
});

test('every way in is free of furniture on all its tiles', () => {
  const sim = simHere();
  const { collision, floor: { interactables } } = sim;
  openPermits(sim);
  interactables.openAllDoors();
  for (const door of doors) {
    const [x, z] = INWARD[door.side];
    for (let i = 0; i < door.width; i += 1) {
      const along = i + 0.5 - door.width / 2;
      for (const deep of [-1.5, -0.5, 0.5, 1.5]) {
        const at = { x: door.x + x * deep + Math.abs(z) * along, z: door.z + z * deep + Math.abs(x) * along };
        assert.ok(collision.isFree(at.x, at.z, 0.3, { as: 'contestant' }), `${rooms[door.roomId].name}, by the door at ${door.x}, ${door.z}: ${at.x}, ${at.z}`);
      }
    }
  }
});

test('its pools soak whoever is in them, and not on a leaf, and there is dry floor all round', () => {
  const tanks = rooms.find(({ name }) => name === 'The Lily Tanks');
  assert.ok(pools.length >= 3 && pools.every(({ roomId }) => roomId === tanks.id));
  const sim = simHere();
  const { body } = local(sim);
  const isSoaked = (at) => {
    Object.assign(body, { x: at.x, z: at.z, statuses: {} });
    sim.tide.update(1 / 60);
    return Boolean(body.statuses.soaked);
  };
  for (const pool of pools) {
    assert.equal(pool.leaves.length, LEAVES.length);
    assert.ok(isSoaked({ x: pool.x - 1.6, z: pool.z + 1.2 }), 'in it');
    for (const leaf of pool.leaves) assert.ok(!isSoaked(leaf), 'on a leaf');
    for (const side of [-1, 1]) assert.ok(!isSoaked({ x: pool.x + side * (pool.width / 2 + 0.5), z: pool.z }), 'beside it');
  }
  assert.equal(sim.game.tide, null);
});

test('its monsters are its own, and all seven kinds are met before the Night Garden', () => {
  const met = new Set(rooms.flatMap(({ monsters }) => monsters));
  assert.deepEqual([...met].sort(), ['delayed_bulb', 'full_snapdragon', 'head_gardener', 'heavy_can', 'nodding_poppy', 'the_climber', 'the_dimmer', 'the_perennial', 'the_pruner']);
  for (const kind of met) assert.ok(LIVE_MONSTERS[kind], kind);
});

test('everybody and every sign that people/floor13.js has for it stands where it says', () => {
  const placed = new Map(floor.speakers.map((each) => [each.id, each]));
  for (const [id, { room }] of Object.entries(GLASSHOUSE_PLACES)) assert.equal(rooms[placed.get(id)?.roomId]?.name, room, id);
  for (const { id, lines } of GLASSHOUSE_SIGNS) assert.deepEqual(placed.get(id)?.lines, lines, id);
});

// ---- What is seen --------------------------------------------------------------

const PROPS = new Map([...halls.props, ...[...plans.values()].flatMap(({ props }) => props)].map((prop) => [prop.type, prop]));
const OVERHEAD = ['naveRib', 'gardenDome'];

test('its furniture is drawn on the tiles it covers, and a lamp is nobody\'s furniture', () => {
  assert.ok(PROPS.size >= 25 && !PROPS.has('lamp'), `${PROPS.size} kinds`);
  for (const [type, { width = 1, depth = 1 }] of PROPS) {
    assert.ok(FURNITURE.includes(type), type);
    if (OVERHEAD.includes(type)) continue;
    const all = new THREE.Box3();
    for (const geometry of Object.values(furnish([{ type, width, depth, x: 0, z: 0, runs: 'x' }])).filter(Boolean)) {
      geometry.computeBoundingBox();
      all.union(geometry.boundingBox);
    }
    const [halfX, halfZ] = [width / 2 + 0.35, depth / 2 + 0.35];
    const box = [all.min.x, all.max.x, all.min.z, all.max.z].map((each) => each.toFixed(2)).join();
    // A sideways tree leans over the floor beside it, higher than anybody's head.
    if (type !== 'sidewaysTree') assert.ok(all.min.x >= -halfX && all.max.x <= halfX && all.min.z >= -halfZ && all.max.z <= halfZ, `${type} is too big: ${box}`);
    assert.ok(all.min.y >= -0.1 && all.max.y < 3.4, `${type} height ${all.min.y} to ${all.max.y}`);
  }
});

test('its rooms, doors and stairs are drawn, and something lives in it', () => {
  const look = lookOf(floor.theme);
  for (const { style, name } of rooms) {
    assert.ok(look.styles[style], name);
    const { wall, upper, cap, floor: ground } = styleOf(look, { style });
    for (const material of [wall, upper, cap, ground]) assert.ok(MESH_DEFINITIONS[material] ?? BASIC_DEFINITIONS[material], `${style}: ${material}`);
  }
  for (const material of [look.around.material, look.skirt, look.glow, ...look.rubble]) assert.ok(MESH_DEFINITIONS[material] ?? BASIC_DEFINITIONS[material], material);
  const { door, stairs } = fixturesOf('glasshouse');
  assert.ok(door(2).solid && stairs().solid);
  assert.ok(new FloorLife({ scene: new THREE.Scene(), dungeon: floor }).kinds.length > 0);
});

test('by the lantern alone, only what stands in that room casts a shadow, and afterwards all of it does again', () => {
  const { dungeon, layout } = simHere().floor;
  const plain = (Material) => () => new Material({ map: new THREE.Texture() });
  const materials = { get: plain(THREE.MeshStandardMaterial), getBasic: plain(THREE.MeshBasicMaterial), getSprite: plain(THREE.SpriteMaterial) };
  const world = buildDungeonWorld({ dungeon, layout, materials });
  const casting = () => {
    const names = new Set();
    world.group.traverse((mesh) => { if (mesh.castShadow && mesh.parent.name.startsWith('Furniture:')) names.add(mesh.parent.name); });
    return names;
  };
  const before = casting();
  const dark = dungeon.rooms.find((room) => room.dark);
  assert.ok(before.size > 5);
  world.setDarkRoom(dark.id);
  assert.deepEqual([...casting()], [`Furniture:${dark.id}`]);
  world.setDarkRoom(null);
  assert.deepEqual(casting(), before);
  world.dispose();
});
