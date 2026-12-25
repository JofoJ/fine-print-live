// Floor 6, the second visit to Lesser Haven: the same land, more of it, the estate on the hill
// with everything it had, and what the record says of Floor 3.

import test from 'node:test';
import assert from 'node:assert/strict';

import { ITEMS } from '../../src/game/content/index.js';
import { createSim } from '../../src/game/sim.js';
import { floorAtWorld, roomAtWorld } from '../../src/world/dungeon.js';
import { buildGatedCommunity } from '../../src/world/floors/gatedCommunity.js';
import { FLOORS } from '../../src/world/floors/index.js';
import { buildLesserHavenAgain } from '../../src/world/floors/lesserHavenAgain.js';
import { GROUND } from '../../src/world/worldFloor.js';

const LEFT = [
  'f3:beat:ride_operator', 'f3:beat:ringmaster', 'f3:cleared:the_carousel', 'f3:cleared:the_livestock_barn', 'f3:favour:haven_oats:done',
];
const haven = buildLesserHavenAgain({ seed: 'again' });
const first = FLOORS[3].build({ seed: 'again' });
const drawn = buildGatedCommunity({ seed: 'again' });
const roomOf = (name, dungeon = haven) => dungeon.rooms.find((room) => room.name === name);
const saidBy = (dungeon, id) => dungeon.speakers.find((speaker) => speaker.id === id);
const postsIn = ({ plans }, { id, x, z }) => plans.get(id).spawnSlots.map((at) => `${at.x - x},${at.z - z}`).sort().join(' ');
const typesIn = ({ plans, props }) => [...plans.values()].flatMap((plan) => plan.props).concat(props).map(({ type }) => type);

test('it is booked as one thing and is another place, and the place is Floor 3\'s', () => {
  assert.deepEqual([FLOORS[6].name, FLOORS[6].place], ['The Gated Community', FLOORS[3].name]);
  assert.deepEqual([haven.depth, haven.world.id], [6, first.world.id]);
  assert.equal(haven.rooms[haven.startRoomId].name, 'Lesser Haven');
});

test('all ten rooms of the Gated Community are there by name, with the monsters, crate and place in the story they had', () => {
  const plain = ({ name, monsters, rank, dark, style }) => ({ name, monsters, rank, dark, style });
  for (const room of drawn.rooms) {
    const here = roomOf(room.name);
    assert.deepEqual(plain(here), plain(room));
    assert.deepEqual([here.width, here.depth], [room.width, room.depth], room.name);
    const lootOf = ({ plans }, { id }) => plans.get(id).chestSlots.map(({ loot }) => loot);
    assert.deepEqual(lootOf(haven, here), lootOf(drawn, room), room.name);
    const things = ({ plans }, { id, x, z }) => plans.get(id).props.map((prop) => [prop.type, prop.x - x, prop.z - z]).sort();
    assert.deepEqual(things(haven, here), things(drawn, room), room.name);
    assert.equal(postsIn(haven, here), postsIn(drawn, room), room.name);
  }
  assert.equal(haven.rooms[haven.keyRoomId].name, drawn.rooms[drawn.keyRoomId].name);
  assert.equal(haven.rooms[haven.exitRoomId].name, drawn.rooms[drawn.exitRoomId].name);
  for (const { id, lines } of drawn.speakers) assert.deepEqual(saidBy(haven, id)?.lines, lines, id);
  assert.deepEqual(haven.rooms.filter(({ indoors }) => indoors).map(({ name }) => name), ['The Show Castle', 'The Shared Crypt', 'The Great Hall']);
});
test('there is well over half as much ground again as Floor 3 had, and not twice as much', () => {
  const share = haven.floorMap.size / first.floorMap.size;
  assert.ok(share > 1.5 && share < 2, String(share));
});

test('what was walked on Floor 3 is where it was, but for what has been built since', () => {
  for (const [key, { type }] of first.floorMap) {
    if (type !== 'corridor' || haven.floorMap.has(key)) continue;
    const [x, z] = key.split(',').map(Number);
    assert.equal(haven.world.ground[z * haven.world.width + x], GROUND.built, key);
  }
  assert.deepEqual(haven.world.rivers, first.world.rivers);
});

test('the estate is walled, and the gate is the one way in on foot', () => {
  const inside = ({ x, z }) => x > 40 && x < 106 && z > 120 && z < 175;
  const ways = [];
  for (const key of haven.floorMap.keys()) {
    const [x, z] = key.split(',').map(Number);
    if (!inside({ x, z })) continue;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const to = { x: x + dx, z: z + dz };
      if (!inside(to) && haven.floorMap.has(`${to.x},${to.z}`)) ways.push(to);
    }
  }
  assert.deepEqual(ways.map(({ x, z }) => [x, z]).sort((a, b) => a[1] - b[1]), [[106, 121], [106, 122], [106, 123], [106, 124]]);
  assert.equal(roomAtWorld(haven, 105.5, 123.5).name, 'The Gatehouse');
});

test('the river is crossed twice: by the bridge into the troll, and by the stones round him', () => {
  for (const x of [154.5, 156.5]) for (let z = 59.5; z < 68; z += 1) assert.ok(floorAtWorld(haven, x, z), `${x}, ${z}`);
  for (const x of [126.5, 127.5]) for (let z = 61.5; z < 69; z += 1) assert.ok(floorAtWorld(haven, x, z), `${x}, ${z}`);
  assert.equal(floorAtWorld(haven, 125.5, 64.5), null);
  // Without the Drawbridge's ground the lower town can still be walked to.
  const { floorMap, keyRoomId } = haven;
  const open = (x, z) => floorMap.has(`${x},${z}`) && !(floorMap.get(`${x},${z}`).type === 'room' && floorMap.get(`${x},${z}`).id === keyRoomId);
  const reached = new Set(['155,112']);
  const queue = [[155, 112]];
  while (queue.length > 0) {
    const [x, z] = queue.pop();
    for (const [nx, nz] of [[x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]]) {
      if (reached.has(`${nx},${nz}`) || !open(nx, nz)) continue;
      reached.add(`${nx},${nz}`);
      queue.push([nx, nz]);
    }
  }
  const { cx, cz } = roomOf('The Lower Town');
  assert.ok(reached.has(`${Math.floor(cx)},${Math.floor(cz) - 3}`));
});

test('there is a cot and a shop on the town\'s side of the bridge, for whoever the troll sends back', () => {
  const { id, x, z, width, kind } = roomOf('The Toll House');
  assert.equal(kind, 'safe');
  assert.equal(haven.rooms[haven.safeRoomId].name, 'The Gatehouse', 'where people of the floor go is not moved by it');
  const kinds = haven.plans.get(id).stations.map((station) => station.kind);
  assert.ok(kinds.includes('cot') && kinds.includes('shop'), kinds.join());
  const { decks: [deck] } = haven.world.bridges.find((bridge) => bridge.id === 'north_bridge');
  assert.ok(Math.hypot(x + width / 2 - deck.x, z - (deck.z + deck.depth)) < 12);
});

test('the town has had a year of the association', () => {
  assert.ok(!typesIn(haven).some((type) => ['careerBooth', 'gameStall', 'foodCart', 'ticketBooth'].includes(type)), 'the fair is gone');
  assert.ok(typesIn(haven).filter((type) => type === 'measuringStick').length >= 4);
  const houses = haven.world.towns.find(({ id }) => id === 'lesser_haven').buildings;
  assert.ok(houses.every(({ letter }) => letter));
  assert.ok(first.world.towns[0].buildings.every(({ letter }) => !letter));
  assert.deepEqual(houses.map(({ id, x, z }) => [id, x, z]), first.world.towns[0].buildings.map(({ id, x, z }) => [id, x, z]));
});

test('each thing the record says of Floor 3 shows, and an empty record is a floor of its own', () => {
  const left = buildLesserHavenAgain({ seed: 'again', record: LEFT });
  const has = (dungeon, type) => typesIn(dungeon).includes(type);
  assert.deepEqual([has(left, 'circusRing'), has(haven, 'circusRing')], [true, false]);
  assert.deepEqual([has(left, 'carousel'), has(haven, 'carousel')], [true, false]);
  const horses = (dungeon) => typesIn(dungeon).filter((type) => type === 'horse').length;
  assert.deepEqual([horses(left), horses(haven), horses(first)], [3, 2, 3], 'one was sold to pay the fine');
  assert.ok(floorAtWorld(left, 125.5, 64.5), 'planks are wider than stones');
  for (const id of ['tent', 'carousel', 'barn', 'stones']) {
    const [with3, without] = [left, haven].map((dungeon) => saidBy(dungeon, `f6_sign_${id}`));
    assert.notDeepEqual(with3.lines, without.lines, id);
  }
  assert.deepEqual(left.rooms.map(({ name }) => name), haven.rooms.map(({ name }) => name), 'saves go by the names of rooms');
  // One at a time as well, as nobody has to have done all of it.
  for (const id of LEFT) assert.equal(buildLesserHavenAgain({ seed: 'again', record: [id] }).rooms.length, haven.rooms.length);
});

test('old ground has something new on it, and the far bank\'s crate can be opened', () => {
  for (const name of ['The Old Midway', 'The Allotments', 'The Far Bank']) {
    const { id, monsters } = roomOf(name);
    assert.ok(monsters.length > 1);
    const [{ loot }] = haven.plans.get(id).chestSlots;
    for (const item of Object.keys(loot.items)) assert.ok(ITEMS[item], item);
  }
  const { x, z } = haven.plans.get(roomOf('The Far Bank').id).chestSlots[0];
  const { x: sx, z: sz } = first.world.sights.find(({ id }) => id === 'far_bank_crate');
  assert.ok(Math.hypot(x - sx, z - sz) < 1);
  assert.ok(!haven.world.sights.some(({ id }) => id === 'far_bank_crate'));
});

test('it is made of the seed, the floor and the record alone, and the sim starts in the town', () => {
  assert.deepEqual(buildLesserHavenAgain({ seed: 'again' }), haven);
  assert.deepEqual(structuredClone(haven), haven);
  const sim = createSim({ seed: 'again', floor: 6 });
  const { x, z } = sim.game.local().body;
  assert.equal(roomAtWorld(sim.floor.dungeon, x, z).id, sim.floor.dungeon.startRoomId);
});
