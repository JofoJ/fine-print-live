// The ground of Floor 12, the fourth visit to Lesser Haven: the same land, a town more of it, and
// three greens that any contestant can get to in the time that a notice gives.

import test from 'node:test';
import assert from 'node:assert/strict';

import { HELD_TOWNS, HOLDING_MONSTERS, HOLDING_TUNING, MACHINES } from '../../src/game/content/live/holding.js';
import { LIVE_MONSTERS } from '../../src/game/content/live/monsters.js';
import { roomAtWorld } from '../../src/world/dungeon.js';
import { FLOORS } from '../../src/world/floors/index.js';
import { GROUND } from '../../src/world/worldFloor.js';

const [ninth, floor] = [9, 12].map((number) => FLOORS[number].build({ seed: 'fourth' }));
const roomOf = (name) => floor.rooms.find((room) => room.name === name);
const groundAt = ({ world }, x, z) => world.ground[z * world.width + x];
const GREENS = floor.rooms.filter(({ holds }) => holds);
const COUNTRY = floor.rooms.filter(({ helps }) => helps);

/** How many steps it is on foot from any tile of a room to any of another. */
function walk(from, to, isShut = () => false) {
  const starts = [...floor.floorMap].filter(([, tile]) => tile.type === 'room' && tile.id === from.id).map(([key]) => key);
  const seen = new Map(starts.map((key) => [key, 0]));
  for (const key of seen.keys()) {
    const tile = floor.floorMap.get(key);
    if (tile.type === 'room' && tile.id === to.id) return seen.get(key);
    const [x, z] = key.split(',').map(Number);
    for (const [nx, nz] of [[x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]]) {
      const next = `${nx},${nz}`;
      if (floor.floorMap.has(next) && !seen.has(next) && !isShut(nx, nz)) seen.set(next, seen.get(key) + 1);
    }
  }
  return null;
}

test('it is the same place, booked as Holding Over, and no more than 1.15 times the ground of Floor 9', () => {
  assert.deepEqual([FLOORS[12].name, FLOORS[12].place, FLOORS[12].fair], ['Holding Over', FLOORS[3].name, true]);
  assert.deepEqual([floor.depth, floor.world.id, floor.rooms[floor.startRoomId].name], [12, ninth.world.id, 'Lesser Haven']);
  const share = floor.floorMap.size / ninth.floorMap.size;
  assert.ok(share > 1.05 && share <= 1.15, String(share));
});

test('nothing has moved: what was walked on Floor 9 is walked still, but for what is built on it or grown over', () => {
  assert.deepEqual(floor.world.rivers, ninth.world.rivers);
  for (const { id, x, z, rows } of ninth.world.towns) {
    const now = floor.world.towns.find((town) => town.id === id);
    assert.deepEqual([now.x, now.z, now.rows], [x, z, rows], id);
  }
  for (const key of ninth.floorMap.keys()) {
    const [x, z] = key.split(',').map(Number);
    if (!floor.floorMap.has(key)) assert.ok([GROUND.built, GROUND.wood].includes(groundAt(floor, x, z)), key);
  }
});

test('three towns can be lost, each with a green beside it and two rooms in the country that help it', () => {
  assert.deepEqual(GREENS.map(({ holds }) => holds.town).sort(), Object.keys(HELD_TOWNS).sort());
  assert.deepEqual(GREENS.map(({ holds }) => holds.machine).sort(), Object.keys(MACHINES).sort());
  assert.equal(COUNTRY.length, 6);
  for (const green of GREENS) {
    const { town, machine } = green.holds;
    const drawn = floor.world.towns.find(({ id }) => id === town);
    assert.deepEqual([drawn.name, machine, green.name.toLowerCase().replaceAll(' ', '_')], [HELD_TOWNS[town].name, HELD_TOWNS[town].machine, HELD_TOWNS[town].green]);
    assert.ok(walk(green, roomOf(drawn.name)) <= 12, `${green.name} is not beside ${drawn.name}`);
    assert.equal(COUNTRY.filter(({ helps }) => helps === town).length, 2, town);
    assert.ok(!green.indoors && green.monsters.length > 0);
  }
  assert.ok(!Object.hasOwn(HELD_TOWNS, 'lesser_haven'), 'nobody comes for Lesser Haven');
});

test('there is a post for each who is in a room, and for each who may come to a green', () => {
  const { movers, more, holdouts, rooms } = HOLDING_MONSTERS;
  for (const [name, kinds] of Object.entries(rooms)) {
    assert.ok(roomOf(name), name);
    for (const kind of kinds) assert.ok(LIVE_MONSTERS[kind], kind);
  }
  for (const kind of [...movers, more, ...holdouts]) assert.ok(LIVE_MONSTERS[kind], kind);
  for (const room of floor.rooms.filter(({ kind }) => kind === 'sealed')) {
    const most = room.holds ? Math.max(movers.length + 1, holdouts.length, room.monsters.length) : room.monsters.length;
    assert.ok(floor.plans.get(room.id).spawnSlots.length >= most, room.name);
  }
});

test('a notice can be answered from anywhere: no room is further from two of the greens than its time allows', () => {
  const steps = HOLDING_TUNING.seconds * 3.8;
  for (const room of floor.rooms.filter(({ id }) => id !== floor.exitRoomId)) {
    const far = GREENS.map((green) => walk(room, green)).sort((a, b) => a - b);
    // A corner is walked across and not round, so this counts more steps than there are.
    assert.ok(far.every((each) => each !== null && each < steps * 0.8), `${room.name}: ${far}`);
  }
});

test('Makeshift stands in the hollow, with two ways in that go round each other', () => {
  const town = roomOf('Makeshift');
  assert.ok(town.z >= 144, 'south of the drive');
  const start = floor.rooms[floor.startRoomId];
  assert.ok(walk(start, town, (x, z) => z === 144 && x > 104) !== null, 'by the estate');
  assert.ok(walk(start, town, (x, z) => z === 144 && x <= 104) !== null, 'by the washing');
});

test('the Toll House is shut until five of the others are won, two of them greens, and lies across nobody\'s way', () => {
  const [gate, ...more] = floor.shortcuts;
  assert.deepEqual([gate.name, gate.roomId, gate.needs, gate.opensWith.length, more.length], ['The Toll House', floor.keyRoomId, 5, 9, 0]);
  assert.deepEqual([gate.among.needs, gate.among.rooms.map((id) => floor.rooms[id].name)], [2, ['The Lower Green', 'Keepside Green', 'Makeshift Green']]);
  assert.equal(floor.rooms[floor.exitRoomId].name, 'The Deed Hall');
  const isGate = (x, z) => floor.floorMap.get(`${x},${z}`)?.id === floor.keyRoomId && floor.floorMap.get(`${x},${z}`).type === 'room';
  for (const room of floor.rooms) if (room.id !== floor.keyRoomId) assert.ok(walk(floor.rooms[0], room, isGate) !== null, room.name);
});

test('each of the four towns has a cot, a hook of the crane\'s and places for people; the Career Fair is in the first', () => {
  const towns = floor.rooms.filter(({ kind }) => kind !== 'sealed');
  assert.equal(towns.length, 4);
  for (const { id, name } of towns) {
    const kinds = floor.plans.get(id).stations.map(({ kind }) => kind);
    assert.ok(kinds.includes('cot') && kinds.includes('crane') && !kinds.includes('coach'), name);
    assert.equal(kinds.includes('careers'), id === floor.startRoomId, name);
    assert.ok(floor.world.spots.filter(({ x, z }) => roomAtWorld(floor, x, z)?.id === id).length >= 4, name);
  }
});

test('something new is in sight and out of reach', () => {
  const light = floor.world.sights.find(({ id }) => id === 'landing_light');
  assert.ok(light && !ninth.world.sights.some(({ id }) => id === 'landing_light'));
  assert.ok(!floor.floorMap.has(`${Math.floor(light.x)},${Math.floor(light.z)}`));
});
