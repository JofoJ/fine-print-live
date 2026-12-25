// Floor 9, the third visit to Lesser Haven: the same land, more of it to the north, some of the
// hill gone out of the lease, and three ways from the town to the keep.

import test from 'node:test';
import assert from 'node:assert/strict';

import { roomAtWorld } from '../../src/world/dungeon.js';
import { FLOORS } from '../../src/world/floors/index.js';
import { GROUND } from '../../src/world/worldFloor.js';

const [first, second, third] = [3, 6, 9].map((floor) => FLOORS[floor].build({ seed: 'thrice' }));
const roomOf = (name, dungeon = third) => dungeon.rooms.find((room) => room.name === name);
const groundAt = ({ world }, x, z) => world.ground[Math.floor(z) * world.width + Math.floor(x)];

/** How many steps it is on foot between two rooms, by no tile that `isShut`; null if there is no way. */
function walk(dungeon, from, to, isShut = () => false) {
  const starts = [...dungeon.floorMap].filter(([, tile]) => tile.type === 'room' && tile.id === from.id).map(([key]) => key);
  const seen = new Map(starts.map((key) => [key, 0]));
  for (const key of seen.keys()) {
    const tile = dungeon.floorMap.get(key);
    if (tile.type === 'room' && tile.id === to.id) return seen.get(key);
    const [x, z] = key.split(',').map(Number);
    for (const next of [`${x + 1},${z}`, `${x - 1},${z}`, `${x},${z + 1}`, `${x},${z - 1}`]) {
      const there = dungeon.floorMap.get(next);
      if (there && !seen.has(next) && !isShut(...next.split(',').map(Number))) seen.set(next, seen.get(key) + 1);
    }
  }
  return null;
}

test('it is the same place, booked as the Eviction, and a little larger than Floor 6', () => {
  assert.deepEqual([FLOORS[9].name, FLOORS[9].place], ['The Eviction', FLOORS[3].name]);
  assert.deepEqual([third.depth, third.world.id, third.rooms[third.startRoomId].name], [9, first.world.id, 'Lesser Haven']);
  const share = third.floorMap.size / second.floorMap.size;
  assert.ok(share > 1.02 && share < 1.3, String(share));
});

test('what was walked before is where it was, but for what has been built and what is out of the lease', () => {
  assert.deepEqual(third.world.rivers, first.world.rivers);
  let gone = 0;
  for (const dungeon of [first, second]) {
    for (const [key, { type }] of dungeon.floorMap) {
      if (type !== 'corridor' || third.floorMap.has(key)) continue;
      const [x, z] = key.split(',').map(Number);
      const lapsed = z >= 144 && x < 112;
      if (lapsed) gone += 1;
      else assert.notEqual(groundAt(third, x, z), GROUND.open, key);
    }
  }
  assert.ok(gone > 100, 'the south of the hill has lapsed');
});

test('there are three towns, and three ways to the third, of which any two can be left alone', () => {
  const towns = third.world.towns.map(({ name }) => name);
  assert.equal(towns.length, 3);
  const [from, to] = [third.rooms[third.startRoomId], third.rooms[third.safeRoomId]];
  assert.ok(towns.includes(to.name) && to.name !== from.name);
  // Where each is at its narrowest: the hole in the estate's wall, the line of the Lookout, and the river.
  const ways = {
    hill: (x, z) => z === 120 && x < 106,
    wood: (x, z) => x === 94 && z > 64 && z < 119,
    bridge: (x, z) => z === 64 && x > 100,
  };
  for (const way of Object.keys(ways)) {
    const steps = walk(third, from, to, (x, z) => Object.entries(ways).some(([other, isShut]) => other !== way && isShut(x, z)));
    assert.ok(steps !== null, `the ${way} is no way through`);
    assert.ok(steps < 260, `it is ${steps} steps by the ${way}`);
  }
  assert.equal(walk(third, from, to, (x, z) => Object.values(ways).some((isShut) => isShut(x, z))), null, 'there is a fourth way');
});

test('the Keep Road is shut until five of the others are free, and the keep is behind it', () => {
  const [gate, ...more] = third.shortcuts;
  assert.deepEqual([gate.name, gate.roomId, more.length], ['The Keep Road', third.keyRoomId, 0]);
  assert.equal(third.rooms[third.exitRoomId].name, 'The Deed Hall');
  assert.ok(gate.needs === 5 && gate.opensWith.length === 9, `${gate.needs} of ${gate.opensWith.length}`);
});

test('it has every safe room\'s cot within a short walk of the key and of the keep', () => {
  const { x, z } = third.plans.get(third.safeRoomId).stations.find(({ kind }) => kind === 'cot');
  assert.equal(roomAtWorld(third, x, z).id, third.safeRoomId);
  assert.ok(walk(third, third.rooms[third.safeRoomId], third.rooms[third.keyRoomId]) < 20);
});

test('every tile there is to stand on is inside the edges of the world, on every visit', () => {
  for (const { floorMap, bounds, depth } of [first, second, third]) {
    for (const key of floorMap.keys()) {
      const [x, z] = key.split(',').map(Number);
      const inside = x >= bounds.minX && x + 1 <= bounds.maxX && z >= bounds.minZ && z + 1 <= bounds.maxZ;
      assert.ok(inside, `floor ${depth}: ${key}`);
    }
  }
});

const LEFT = ['f3:beat:ringmaster', 'f3:favour:haven_oats:done', 'f6:beat:chairdragon', 'f6:favour:haven_petition:done', 'f6:favour:haven_toll:done'];
const typesIn = ({ plans, props }) => [...plans.values()].flatMap((plan) => plan.props).concat(props).map(({ type }) => type);

test('each thing the record says of the other two visits shows, and an empty record is a floor of its own', () => {
  const left = FLOORS[9].build({ seed: 'thrice', record: LEFT });
  const count = (dungeon, type) => typesIn(dungeon).filter((each) => each === type).length;
  assert.deepEqual([count(left, 'horse'), count(third, 'horse')], [3, 2], 'one was sold to pay the fine');
  assert.ok(count(left, 'oldHedge') > 6 && count(left, 'cutHedge') === 0);
  assert.deepEqual([count(third, 'oldHedge'), count(third, 'cutHedge')], [0, 6]);
  for (const id of ['bridge', 'association', 'hedge', 'midway']) {
    const [then, now] = [left, third].map(({ speakers }) => speakers.find((speaker) => speaker.id === `f9_sign_${id}`));
    assert.notDeepEqual(then.lines, now.lines, id);
  }
  for (const name of ['The Far Tollgate', 'The Allotments']) {
    assert.equal(roomOf(name, left).monsters.length, roomOf(name).monsters.length - 1, `nobody holds the way to ${name}`);
  }
  assert.deepEqual(left.rooms.map(({ name }) => name), third.rooms.map(({ name }) => name), 'saves go by the names of rooms');
  for (const id of LEFT) assert.equal(FLOORS[9].build({ seed: 'thrice', record: [id] }).rooms.length, third.rooms.length);
});
