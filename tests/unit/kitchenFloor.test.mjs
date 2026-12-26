// The ground of Floor 14, The Giant's Kitchen: its covers and boards, the two ways round it, the Dresser's
// permit, the rings of the Hob, the puddles, and that whatever stands on it is drawn.

import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { monstersOfFloor } from '../../src/game/content/live/monsters.js';
import { RINGS } from '../../src/game/hobRings.js';
import { createSim } from '../../src/game/sim.js';
import { buildDungeonWorld } from '../../src/render/dungeonRenderer.js';
import { FloorLife } from '../../src/render/floorLife.js';
import { lookOf, styleOf } from '../../src/render/floorLooks.js';
import { fixturesOf } from '../../src/render/fixtures.js';
import { FURNITURE, furnish } from '../../src/render/furniture.js';
import { COVER_TYPES, buildCovers, coverShape } from '../../src/render/kitchenCovers.js';
import { BASIC_DEFINITIONS, MESH_DEFINITIONS } from '../../src/render/materials.js';
import { RingView } from '../../src/render/ringView.js';
import { corridorAtWorld, roomAtWorld, tileKey } from '../../src/world/dungeon.js';
import { FLOORS } from '../../src/world/floors/index.js';
import { LIDS } from '../../src/world/floors/theGiantsKitchen.js';
import { local, openPermits } from './helpers.mjs';

const floor = FLOORS[14].build({ seed: 'kitchen' });
const { rooms, covers, boards, rings, pools, doors, plans, halls } = floor;
const FIGHTS = rooms.filter(({ role }) => role === 'combat');
const [dresser, table] = [rooms[floor.keyRoomId], rooms[floor.exitRoomId]];
const hob = rooms.find(({ name }) => name === 'The Hob');
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const WAYS = { west: [-1, 0], east: [1, 0], north: [0, -1], south: [0, 1] };
const DT = 1 / 60;

function simHere() {
  const sim = createSim({ seed: 'kitchen', floor: 14 });
  sim.floor.interactables.openAllDoors();
  return sim;
}

/** Of the Dinner Table, and taller than whoever fights there: only ever along its north edge. */
const ON_THE_FAR_SIDE = ['tableCandle', 'waterGlass'];

/** The tiles of the floor that a prop hides. The camera looks from 16 up and 12 back each way: what is this high hides the ground so far north-west of it. */
function hiddenBy(prop) {
  const hidden = new Set();
  for (const geometry of Object.values(furnish([prop])).filter(Boolean)) {
    const at = geometry.getAttribute('position');
    for (let i = 0; i < at.count; i += 1) {
      const key = tileKey(Math.floor(at.getX(i) - at.getY(i) * 0.75), Math.floor(at.getZ(i) - at.getY(i) * 0.75));
      if (at.getY(i) > 0.3 && floor.floorMap.has(key)) hidden.add(key);
    }
  }
  return hidden;
}

/** Every tile that can be got to from a tile, with some of them shut. */
function reachable(from, isShut) {
  const seen = new Set([tileKey(Math.floor(from.x), Math.floor(from.z))]);
  for (const key of seen) {
    const [x, z] = key.split(',').map(Number);
    for (const [dx, dz] of Object.values(WAYS)) {
      const next = tileKey(x + dx, z + dz);
      if (floor.floorMap.has(next) && !seen.has(next) && !isShut(x + dx, z + dz)) seen.add(next);
    }
  }
  return seen;
}

test('it is The Giant\'s Kitchen: seven rooms to fight in, the Dresser and the Dinner Table, on half the ground of Floor 12', () => {
  assert.deepEqual([FLOORS[14].name, floor.theme.look, floor.depth], ['The Giant\'s Kitchen', 'kitchen', 14]);
  assert.deepEqual([FIGHTS.length, dresser.name, table.name], [7, 'The Dresser, Top Shelf', 'The Dinner Table']);
  assert.ok(floor.floorMap.size < FLOORS[12].build({ seed: 'kitchen' }).floorMap.size * 0.55);
});

test('there are three or four things to be under in every room to fight in, a way from its doors, its crate and its board', () => {
  assert.equal(new Set(covers.map(({ id }) => id)).size, covers.length);
  for (const { id, name } of [...FIGHTS, table]) assert.ok([3, 4].includes(covers.filter(({ roomId }) => roomId === id).length), name);
  assert.ok(covers.filter(({ roomId }) => roomId === dresser.id).length >= 2);
  const sim = simHere();
  openPermits(sim);
  for (const cover of covers) {
    const { id, roomId, x, z, radius } = cover;
    assert.equal(roomAtWorld(floor, x, z)?.id, roomId, id);
    for (const door of doors.filter((each) => each.roomId === roomId)) assert.ok(gap(cover, door) - radius >= 3, `${id}: ${(gap(cover, door) - radius).toFixed(1)} from a door`);
    for (const chest of plans.get(roomId).chestSlots) assert.ok(gap(cover, chest) - radius >= 3, `${id}: ${(gap(cover, chest) - radius).toFixed(1)} from the crate`);
    for (const other of covers) if (other !== cover) assert.ok(gap(cover, other) > radius + other.radius + 1.2, `${id} and ${other.id}`);
    // It is no wall: one walks in, and stands in the middle of it.
    assert.ok(sim.collision.isFree(x, z, 0.4, { as: 'contestant' }), id);
    assert.ok(sim.floor.navGrid.findPath(sim.floor.layout.start, cover).reached, id);
  }
});

test('every such room has one board, in the middle, with clear floor for eight monsters and two contestants, and its covers 3 metres off', () => {
  assert.deepEqual(boards.map(({ roomId }) => roomId).sort((a, b) => a - b), [...FIGHTS, dresser, table].map(({ id }) => id).sort((a, b) => a - b));
  const { collision } = simHere();
  for (const board of boards) {
    const { cx, cz, name, id } = rooms[board.roomId];
    assert.ok(gap(board, { x: cx, z: cz }) <= 1.5, `${name}: ${gap(board, { x: cx, z: cz }).toFixed(1)} from the middle`);
    for (let i = 0; i < 24; i += 1) {
      const angle = (i / 24) * Math.PI * 2;
      for (const far of [0, 1.2, board.radius, board.radius + 0.5]) assert.ok(collision.isFree(board.x + Math.sin(angle) * far, board.z + Math.cos(angle) * far, 0.5, { as: 'contestant' }), `${name}, ${far} m out`);
    }
    assert.ok(Math.PI * board.radius ** 2 > 10 * 1.2 ** 2, 'ten bodies');
    for (const cover of covers.filter(({ roomId }) => roomId === id)) assert.ok(gap(cover, board) - cover.radius - board.radius >= 1.5 && gap(cover, board) - board.radius >= 2.8, `${cover.id}: ${gap(cover, board).toFixed(1)}`);
  }
});

test('the nearest cover is about 6 metres from the board, and at most one in a room is further than 7, so that one can hide and still hit', () => {
  for (const board of boards) {
    const { name, id } = rooms[board.roomId];
    const far = covers.filter(({ roomId }) => roomId === id).map((cover) => gap(cover, board)).sort((a, b) => a - b);
    assert.ok(far[0] >= 5.8 && far[0] <= 6.6, `${name}: ${far[0].toFixed(1)}`);
    assert.ok(far.filter((each) => each > 7).length <= 1, `${name}: ${far.map((each) => each.toFixed(1))}`);
    for (const ring of rings.filter(({ roomId }) => roomId === id)) for (const cover of covers) assert.ok(gap(cover, ring) > cover.radius + ring.radius + 0.5, `${cover.id} by a ring`);
    for (const pool of pools.filter(({ roomId }) => roomId === id)) for (const cover of covers) assert.ok(gap(cover, pool) > cover.radius + 1.5, `${cover.id} by a puddle`);
  }
});

test('there are two ways round to every room but the last two', () => {
  const start = rooms[floor.startRoomId];
  for (const room of rooms.filter(({ id }) => ![start.id, dresser.id, table.id].includes(id))) {
    const ways = doors.filter(({ roomId }) => roomId === room.id);
    assert.ok(ways.length >= 2, `${room.name} has ${ways.length} doors`);
    for (const shut of ways) {
      const seen = reachable({ x: start.cx, z: start.cz }, (x, z) => Math.hypot(x + 0.5 - shut.x, z + 0.5 - shut.z) < 1.2);
      assert.ok([...seen].some((key) => { const tile = floor.floorMap.get(key); return tile.type === 'room' && tile.id === room.id; }), `${room.name} by one door`);
    }
  }
});

test('the Dresser is shut until any four of the seven are won, and nobody can reach its door past the shutter', () => {
  const [permit, ...more] = floor.shortcuts;
  assert.deepEqual([permit.name, permit.roomId, permit.needs, more.length], [dresser.name, dresser.id, 4, 0]);
  assert.deepEqual([...permit.opensWith].sort(), FIGHTS.map(({ id }) => id).sort());
  const door = doors.find(({ roomId }) => roomId === dresser.id);
  assert.ok(gap(permit.doors[0], door) > 2.2, String(gap(permit.doors[0], door)));
  const sim = simHere();
  const { layout, navGrid } = sim.floor;
  const inside = { x: door.x, z: door.z - 1.5 };
  assert.ok(!navGrid.findPath(layout.start, inside).reached, 'shut at the start');
  FIGHTS.slice(0, 3).forEach(({ id }) => { sim.rooms.byId(id).state = 'cleared'; });
  sim.shortcuts.update(DT);
  assert.ok(!navGrid.findPath(layout.start, inside).reached, 'shut after three');
  sim.rooms.byId(FIGHTS[5].id).state = 'cleared';
  sim.shortcuts.update(DT);
  assert.ok(navGrid.findPath(layout.start, inside).reached, 'open after four, whichever they are');
});

test('every door can be walked through, and every way in is free of furniture on all its tiles', () => {
  const sim = simHere();
  openPermits(sim);
  for (const door of doors) {
    const [x, z] = WAYS[door.side];
    const name = `${rooms[door.roomId].name}, by the door at ${door.x}, ${door.z}`;
    for (let i = 0; i < door.width; i += 1) {
      const along = i + 0.5 - door.width / 2;
      for (const deep of [-1.5, -0.5, 0.5, 1.5]) {
        const at = { x: door.x + x * deep + Math.abs(z) * along, z: door.z + z * deep + Math.abs(x) * along };
        assert.ok(sim.collision.isFree(at.x, at.z, 0.3, { as: 'contestant' }), `${name}: ${at.x}, ${at.z}`);
      }
    }
    // Through it, from the one side to the other, in a line.
    const [from, to] = [-1.5, 1.5].map((deep) => ({ x: door.x + x * deep, z: door.z + z * deep }));
    const { points, reached } = sim.floor.navGrid.findPath(from, to);
    const walked = [from, ...points].reduce((sum, at, i, all) => sum + (i ? gap(at, all[i - 1]) : 0), 0);
    assert.ok(reached && walked < 5, `${name}: ${walked.toFixed(1)} m`);
  }
});

test('no hall is long and empty: there is something within 7 metres of every tile of one that is no mere way through', () => {
  const things = halls.props.filter(({ giant, halo, type }) => !giant && !(halo && type === 'sunPatch'));
  for (const [key, { type }] of floor.floorMap) {
    if (type !== 'corridor') continue;
    const [x, z] = key.split(',').map(Number);
    const { width, depth } = corridorAtWorld(floor, x + 0.5, z + 0.5);
    if (Math.max(width, depth) < 8) continue;
    assert.ok(things.some((thing) => gap(thing, { x: x + 0.5, z: z + 0.5 }) <= 7), `nothing by ${key}`);
  }
});

// ---- The rings of the Hob ----------------------------------------------------------------

test('a ring glows, is hot, and is out before the next: always in the same order, and only while the Hob is fought in', () => {
  assert.equal(rings.length, 4);
  assert.ok(rings.every(({ roomId, id, x, z }) => roomId === hob.id && id && roomAtWorld(floor, x, z)?.id === hob.id));
  const [board] = boards.filter(({ roomId }) => roomId === hob.id);
  for (const ring of rings) {
    assert.ok(gap(ring, board) >= ring.radius + board.radius, 'nobody is put back on one');
    for (const other of rings) if (other !== ring) assert.ok(gap(ring, other) > ring.radius * 2 + 1, 'there is a way between them');
  }
  const sim = simHere();
  const { game, fields } = sim;
  assert.ok(!('rings' in game.snapshot()));
  const step = () => { sim.hobRings.update(DT); fields.update(DT, sim.hobRings.ctx); };
  step();
  assert.ok(!game.rings && fields.zones.length === 0, 'cold');
  sim.rooms.byId(hob.id).state = 'live';
  const turns = [];
  for (let i = 0; i < 60 * 40; i += 1) {
    step();
    const { id, phase } = game.rings;
    const last = turns.at(-1);
    if (id && (last?.id !== id || last.phase !== phase)) turns.push({ id, phase, seconds: 0 });
    if (id) turns.at(-1).seconds += DT;
    const lit = fields.zones.filter(({ skillId }) => skillId === 'hob_ring');
    assert.ok(new Set(lit.map(({ x, z }) => `${x},${z}`)).size <= 1, 'one at a time');
  }
  assert.deepEqual(turns.slice(0, 10).map(({ id, phase }) => `${id} ${phase}`), [0, 1, 2, 3, 0].flatMap((i) => [`${rings[i].id} glow`, `${rings[i].id} hot`]));
  for (const { phase, seconds } of turns.slice(0, 10)) assert.ok(Math.abs(seconds - RINGS[phase]) < 0.05, `${phase}: ${seconds}`);
  sim.rooms.byId(hob.id).state = 'cleared';
  step();
  assert.ok(!game.rings && fields.zones.every(({ skillId, harmless }) => skillId !== 'hob_ring' || harmless), 'the gas is off');
});

test('a ring burns whoever is on it, contestant or monster, and only once it has glowed for three seconds', () => {
  const sim = simHere();
  const { body } = local(sim);
  const [ring] = rings;
  sim.rooms.byId(hob.id).state = 'live';
  Object.assign(body, { x: ring.x, z: ring.z });
  const full = body.hp;
  const step = () => { sim.hobRings.update(DT); sim.fields.update(DT, sim.hobRings.ctx); };
  while (sim.game.rings?.phase !== 'glow') step();
  for (let i = 0; i < 60 * (RINGS.glow - 0.1); i += 1) step();
  assert.equal(body.hp, full, 'seen well before it burns');
  for (let i = 0; i < 60; i += 1) step();
  assert.ok(body.hp < full && body.statuses.burning);
  const { zones } = sim.fields;
  assert.deepEqual(zones.map(({ hits }) => hits).sort(), ['allies', 'foes']);
  // Beside it nothing happens.
  const other = simHere();
  const { body: beside } = local(other);
  other.rooms.byId(hob.id).state = 'live';
  Object.assign(beside, { x: ring.x + ring.radius + 0.6, z: ring.z });
  const before = beside.hp;
  for (let i = 0; i < 60 * 9; i += 1) { other.hobRings.update(DT); other.fields.update(DT, other.hobRings.ctx); }
  assert.equal(beside.hp, before);
});

test('no other floor has a ring, and its state says nothing of one', () => {
  for (const number of [1, 12, 13]) assert.ok(!FLOORS[number].build({ seed: 'kitchen' }).rings, number);
  const sim = createSim({ seed: 'kitchen', floor: 13 });
  for (let i = 0; i < 60; i += 1) sim.hobRings.update(DT);
  assert.ok(!('rings' in sim.game));
});

test('the puddles of the Draining Board soak whoever is in them, and not on a lid', () => {
  const sink = rooms.find(({ name }) => name === 'The Draining Board');
  assert.ok(pools.length >= 3 && pools.every(({ roomId }) => roomId === sink.id));
  const sim = simHere();
  const { body } = local(sim);
  const isSoaked = (at) => {
    Object.assign(body, { x: at.x, z: at.z, statuses: {} });
    sim.tide.update(DT);
    return Boolean(body.statuses.soaked);
  };
  for (const pool of pools) {
    assert.equal(pool.leaves.length, LIDS.length);
    assert.ok(isSoaked({ x: pool.x, z: pool.z + 1 }), 'in it');
    for (const lid of pool.leaves) assert.ok(!isSoaked(lid), 'on a lid');
  }
});

// ---- Who is there --------------------------------------------------------------------

test('its monsters are its own, and all its kinds are met before the last room', () => {
  const kinds = monstersOfFloor(14).map(({ id }) => id);
  for (const { monsters, role, name } of rooms) {
    for (const kind of monsters) assert.ok(kinds.includes(kind), `${name}: ${kind}`);
    if (role === 'combat') assert.equal(monsters.length, 4, name); // Floor 13 had five or six, and its rooms went on for half as long again as Floor 12's.
  }
  assert.deepEqual([...new Set(rooms.flatMap(({ monsters }) => monsters))].sort(), kinds.sort());
});

test('eight people and the signs have places of their own that one can walk up to', () => {
  const people = floor.speakers.filter(({ kind }) => kind === 'person');
  const signs = floor.speakers.filter(({ kind }) => kind === 'sign');
  assert.equal(people.length, 8);
  assert.ok(signs.length >= 8 && signs.some(({ id }) => id === 'f14_sign_menu'));
  const sim = simHere();
  openPermits(sim);
  for (const { id, x, z } of floor.speakers) {
    assert.match(id, /^f14_/);
    assert.ok(roomAtWorld(floor, x, z) ?? corridorAtWorld(floor, x, z), id);
    const { points } = sim.floor.navGrid.findPath(sim.floor.layout.start, { x, z });
    assert.ok(points.length > 0 && gap(points.at(-1), { x, z }) < 1.5, id);
  }
});

// ---- What is seen --------------------------------------------------------------

const PROPS = new Map([...halls.props, ...[...plans.values()].flatMap(({ props }) => props)].filter(({ type }) => type !== 'sunPatch').map((prop) => [prop.type, prop]));
const boxOf = (geometries) => geometries.filter(Boolean).reduce((all, geometry) => {
  geometry.computeBoundingBox();
  return all.union(geometry.boundingBox);
}, new THREE.Box3());

test('its furniture is drawn on the tiles it covers, and a cover is nobody\'s furniture', () => {
  assert.ok(PROPS.size >= 35, `${PROPS.size} kinds`);
  for (const [type, prop] of PROPS) {
    assert.ok(FURNITURE.includes(type) && !COVER_TYPES.includes(type), type);
    if (prop.giant) continue;
    const [width, depth] = prop.runs === 'z' ? [prop.depth, prop.width] : [prop.width, prop.depth];
    if (type === 'birthdayCandle') continue; // Dressing, a tile of its own.
    const { min, max } = boxOf(Object.values(furnish([{ ...prop, width, depth, x: 0, z: 0, runs: 'x' }])));
    const [halfX, halfZ] = [width / 2 + 0.35, depth / 2 + 0.35];
    assert.ok(min.x >= -halfX && max.x <= halfX && min.z >= -halfZ && max.z <= halfZ, `${type} is too big: ${[min.x, max.x, min.z, max.z].map((each) => each.toFixed(2))}`);
    assert.ok(min.y >= -0.1 && max.y < (ON_THE_FAR_SIDE.includes(type) ? 5.4 : 3.4), `${type} height ${min.y} to ${max.y}`);
  }
});

test('nothing of a giant\'s own size comes between the camera and the floor', () => {
  for (const prop of halls.props.filter(({ giant }) => giant)) assert.deepEqual([...hiddenBy(prop)], [], prop.type);
});

test('the Dinner Table is laid round its edge, with its middle open and nothing on it between the camera and the fight', () => {
  const { props } = plans.get(table.id);
  const [board] = props.filter((prop) => prop.board);
  const laid = ['tableFork', 'tableKnife', 'soupSpoon', 'waterGlass', 'tableCandle', 'rolledNapkin', 'saltCellar'];
  for (const type of laid) {
    const prop = props.find((each) => each.type === type);
    assert.ok(prop, `there is no ${type}`);
    // Seen from the board, and out of the way of it.
    const { radius = 0, halfX = radius, halfZ = radius } = prop.solid;
    const nearest = Math.hypot(Math.max(0, Math.abs(prop.x - board.x) - halfX), Math.max(0, Math.abs(prop.z - board.z) - halfZ));
    assert.ok(nearest > 6 && nearest < 14, `${type}: ${nearest.toFixed(1)}`);
    for (const key of hiddenBy(prop)) {
      const [x, z] = key.split(',').map(Number);
      assert.ok(floor.floorMap.get(key).type === 'room' && gap({ x: x + 0.5, z: z + 0.5 }, board) > 6, `${type} hides ${key}`);
    }
  }
  for (const type of ON_THE_FAR_SIDE) for (const prop of props.filter((each) => each.type === type)) assert.ok(prop.z < table.z + 4, `${type} at ${prop.z}`);
});

test('each cover is drawn by itself, over all of its circle, and fades without the rest', () => {
  const drawn = buildCovers(floor);
  assert.deepEqual([...drawn.keys()].sort(), covers.map(({ id }) => id).sort());
  for (const type of COVER_TYPES) {
    const { min, max } = boxOf([coverShape(type)]);
    assert.ok(Math.max(max.x, -min.x) >= 1.35 && Math.max(max.z, -min.z) >= 1.35, `${type} is smaller than its circle`);
    assert.ok(Math.max(max.x, -min.x, max.z, -min.z) <= 2.05 && max.y < 3.4 && max.y > 2, `${type}: ${max.y}`);
  }
  const [one, other] = [...drawn.values()];
  one.fade(0.3);
  assert.deepEqual([one.material.opacity, one.material.transparent, one.mesh.visible], [0.3, true, true]);
  assert.deepEqual([other.material.opacity, other.material.transparent], [1, false]);
  one.fade(1);
  assert.deepEqual([one.material.opacity, one.material.transparent, one.material.depthWrite], [1, false, true]);
  assert.equal(buildCovers(FLOORS[1].build({ seed: 'x' })).size, 0);
});

test('a ring is seen to glow, and to be dark again when it is done', () => {
  const view = new RingView({ scene: new THREE.Scene(), dungeon: floor, glowSeconds: RINGS.glow });
  const [ring] = rings;
  view.sync(null, 0, DT);
  assert.ok(view.meshes.every(({ visible }) => !visible));
  view.sync({ id: ring.id, phase: 'glow', clock: 1 }, 1, DT);
  const glowing = view.meshes[0].material.opacity;
  assert.deepEqual(view.meshes.map(({ visible }) => visible), [true, false, false, false]);
  view.sync({ id: ring.id, phase: 'hot', clock: 1 }, 1, DT);
  assert.ok(view.meshes[0].material.opacity > glowing);
  for (let i = 0; i < 180; i += 1) view.sync(null, i, DT);
  assert.ok(!view.meshes[0].visible);
  view.dispose();
  new RingView({ scene: new THREE.Scene(), dungeon: FLOORS[1].build({ seed: 'x' }), glowSeconds: 1 }).sync(undefined, 0, DT);
});

test('its rooms, doors and stairs are drawn, and something lives in it', () => {
  const look = lookOf(floor.theme);
  for (const { style, name } of rooms) {
    assert.ok(look.styles[style], name);
    const { wall, upper, cap, floor: ground } = styleOf(look, { style });
    for (const material of [wall, upper, cap, ground]) assert.ok(MESH_DEFINITIONS[material] ?? BASIC_DEFINITIONS[material], `${style}: ${material}`);
  }
  const { door, stairs } = fixturesOf('kitchen');
  assert.ok(door(2).solid && stairs().solid);
  assert.ok(new FloorLife({ scene: new THREE.Scene(), dungeon: floor }).kinds.length > 0);
});

test('by the lantern alone, only what is in the Cutlery Drawer and its own walls cast a shadow, and afterwards all of it does again', () => {
  const { dungeon, layout } = simHere().floor;
  const plain = (Material) => () => new Material({ map: new THREE.Texture() });
  const materials = { get: plain(THREE.MeshStandardMaterial), getBasic: plain(THREE.MeshBasicMaterial), getSprite: plain(THREE.SpriteMaterial) };
  const world = buildDungeonWorld({ dungeon, layout, materials });
  const casting = () => {
    const meshes = [];
    world.group.traverse((mesh) => { if (mesh.castShadow) meshes.push(mesh); });
    return meshes;
  };
  const before = casting();
  const dark = dungeon.rooms.find((room) => room.dark);
  world.setDarkRoom(dark.id);
  const its = casting();
  // The furniture, the walls in one mesh and what stands on them in another, and three covers.
  assert.ok(its.length >= 5 && its.length <= 8 && before.length > 60, `${its.length} of ${before.length}`);
  for (const { parent } of its) assert.ok(parent === world.group || parent.name.includes(dark.name) || parent.name.split(':')[1].split(',').includes(String(dark.id)), parent.name);
  world.setDarkRoom(null);
  assert.deepEqual(casting().map(({ id }) => id), before.map(({ id }) => id));
  world.dispose();
});
