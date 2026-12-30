// What holds for every one of the show's floors. What is the office's alone is in office.test.mjs.

import test from 'node:test';
import assert from 'node:assert/strict';
import { ITEMS, GEAR, MONSTERS } from '../../src/game/content/index.js';
import { createSim } from '../../src/game/sim.js';
import { corridorAtWorld, roomAtWorld, summarizeDungeon } from '../../src/world/dungeon.js';
import { FLOORS } from '../../src/world/floors/index.js';
import { openPermits } from './helpers.mjs';

const floors = Object.values(FLOORS);
const EVERYWHERE = ['cot', 'bank', 'shop', 'locker', 'mail'];
const INWARD = { west: [-1, 0], east: [1, 0], north: [0, -1], south: [0, 1] };

/** The same check on each floor, as a test of its own. */
function eachFloor(what, check) {
  for (const floor of floors) {
    test(`${floor.name}: ${what}`, () => check(floor, floor.build({ seed: 'floors' })));
  }
}

test('the floors are numbered from 1, each with a name, a theme and a shop', () => {
  assert.deepEqual(floors.map(({ number }) => number), floors.map((_, i) => i + 1));
  assert.deepEqual(Object.keys(FLOORS).map(Number), floors.map(({ number }) => number));
  assert.equal(new Set(floors.map(({ theme }) => theme.look)).size, floors.length);
  for (const { name, place = name, shop, gearFloor, number } of floors) {
    assert.ok(name.length <= 26 && place.length <= 26, name);
    assert.deepEqual([shop, gearFloor], [number, number]);
  }
});

eachFloor('it is sound, and names only monsters, items and gear that exist', ({ number }, dungeon) => {
  assert.deepEqual(summarizeDungeon(dungeon).validation.errors, []);
  assert.equal(dungeon.depth, number);
  const names = dungeon.rooms.map(({ name }) => name);
  assert.equal(new Set(names).size, names.length);
  for (const { name, kind, monsters } of dungeon.rooms) {
    assert.ok(name.length <= 26, name);
    assert.equal(monsters.length > 0, kind === 'sealed', name);
    for (const id of monsters) assert.ok(MONSTERS[id], id);
  }
  for (const { chestSlots } of dungeon.plans.values()) {
    for (const { loot } of chestSlots) {
      assert.ok(loot.gold > 0);
      for (const id of Object.keys(loot.items)) assert.ok(ITEMS[id], id);
      for (const id of loot.gear ?? []) assert.ok(GEAR[id], id);
    }
  }
});

eachFloor('its safe rooms have every station, and a class is signed for from Floor 3 on', ({ number, fair }, dungeon) => {
  // The coach and the crane are between towns, and no part of what a safe room has to have.
  const stationsOf = (id) => dungeon.plans.get(id).stations.map(({ kind }) => kind).filter((kind) => kind !== 'coach' && kind !== 'crane').sort();
  assert.equal(fair, number >= 3);
  const entrance = fair ? [...EVERYWHERE, 'careers'] : EVERYWHERE;
  assert.deepEqual(stationsOf(dungeon.startRoomId), [...entrance].sort());
  const others = dungeon.rooms.filter(({ kind, id }) => kind === 'safe' && id !== dungeon.startRoomId).map(({ id }) => id);
  assert.equal(others[0], dungeon.safeRoomId);
  for (const id of others) assert.deepEqual(stationsOf(id), [...EVERYWHERE].sort(), dungeon.rooms[id].name);
  assert.equal(others.length, { 6: 4, 9: 4, 12: 3, 15: 3 }[number] ?? 1); // In the towns and by the roads of Lesser Haven.
});

eachFloor('every door is two tiles wide, or the edge of open ground, and joins a corridor to its own room, and the last room has one', (_, dungeon) => {
  for (const door of dungeon.doors) {
    const [x, z] = INWARD[door.side];
    assert.equal(roomAtWorld(dungeon, door.x + x * 0.5, door.z + z * 0.5)?.id, door.roomId);
    assert.ok(corridorAtWorld(dungeon, door.x - x * 0.5, door.z - z * 0.5));
    const name = `${dungeon.rooms[door.roomId].name} at ${door.x}, ${door.z}`;
    if (door.edge) assert.ok(door.width >= 1 && !dungeon.rooms[door.roomId].indoors, name);
    else assert.equal(door.width, 2, name);
  }
  // A last room on open ground has edges, and a permit in place of a lock.
  const last = dungeon.doors.filter(({ roomId }) => roomId === dungeon.exitRoomId);
  if (last[0].edge) assert.ok(dungeon.shortcuts.some(({ roomId }) => roomId === dungeon.exitRoomId));
  else assert.equal(last.length, 1);
});

eachFloor('every room, crate, person, sign and station can be walked to, and stood beside', ({ number }) => {
  const sim = createSim({ seed: 'floors', floor: number });
  const { floor, collision } = sim;
  const { interactables, navGrid, layout, dungeon } = floor;
  interactables.openAllDoors();
  openPermits(sim);
  const reach = (spot) => collision.isFree(spot.x, spot.z, 0.3, { as: 'contestant' }) && navGrid.findPath(layout.start, spot).reached;
  const { chests, stations, speakers, stairs } = interactables;
  for (const thing of [...chests, ...stations, ...speakers, stairs]) {
    const off = Math.max(1.1, (thing.girth ?? 0) + 0.4); // The Cat, Off Duty is a wide one, and E still reaches from here.
    assert.ok(off < 1.6, `${thing.kind} at ${thing.x}, ${thing.z} is too wide to talk to`);
    const beside = [0, 1, 2, 3, 4, 5, 6, 7]
      .map((i) => ({ x: thing.x + Math.sin(i * Math.PI / 4) * off, z: thing.z + Math.cos(i * Math.PI / 4) * off }));
    assert.ok(beside.some(reach), `${thing.kind} at ${thing.x}, ${thing.z}`);
  }
  for (const door of dungeon.doors) {
    const [x, z] = INWARD[door.side];
    // A stall may stand at the middle of an edge, so long as there is a way in beside it.
    const along = door.edge ? Array.from({ length: door.width }, (__, i) => i + 0.5 - door.width / 2) : [0];
    const ways = along.map((a) => ({ x: door.x + x * 0.8 + Math.abs(z) * a, z: door.z + z * 0.8 + Math.abs(x) * a }));
    assert.ok(ways.some(reach), `${dungeon.rooms[door.roomId].name}, inside its door`);
  }
});

eachFloor('monsters stand clear of doors, hazards and furniture, at posts the seed picks', ({ number }) => {
  const posts = (seed) => {
    const sim = createSim({ seed, floor: number });
    const { dungeon, layout, enemies } = sim.floor;
    for (const { id, name, monsters } of dungeon.rooms) {
      assert.ok(layout.plans.get(id).spawnSlots.length >= monsters.length, `${name} has too few posts`);
    }
    for (const enemy of enemies.enemies.values()) {
      const room = dungeon.rooms[enemy.roomId].name;
      for (const door of dungeon.doors.filter(({ roomId }) => roomId === enemy.roomId)) {
        const half = door.edge ? door.width / 2 : 0;
        const [across, along] = door.orientation === 'vertical' ? [enemy.x - door.x, enemy.z - door.z] : [enemy.z - door.z, enemy.x - door.x];
        assert.ok(Math.hypot(across, Math.max(0, Math.abs(along) - half)) >= 2, `${enemy.id} by a door of ${room}`);
      }
      const { x, z } = layout.plans.get(enemy.roomId).spawnSlots
        .reduce((a, b) => (Math.hypot(a.x - enemy.x, a.z - enemy.z) <= Math.hypot(b.x - enemy.x, b.z - enemy.z) ? a : b));
      assert.ok(Math.hypot(x - enemy.x, z - enemy.z) < 0.05, `${enemy.id} pushed off its post in ${room}`);
    }
    return [...enemies.enemies.values()].map(({ kind, x, z }) => [kind, x, z]);
  };
  assert.deepEqual(posts('a'), posts('a'));
  assert.notDeepEqual(posts('a'), posts('b'));
});

eachFloor('one monster has the key, in the room of the mini-boss, and it is to the last room; or nobody has one, and the floor has another way in', ({ number }) => {
  const sim = createSim({ seed: 'floors', floor: number });
  const { dungeon, enemies, interactables } = sim.floor;
  const keepers = [...enemies.enemies.values()].filter(({ keyGuardian }) => keyGuardian);
  assert.deepEqual(interactables.doors.filter(({ locked }) => locked).map(({ roomId }) => roomId), dungeon.doors.some(({ roomId, edge }) => edge && roomId === dungeon.exitRoomId) ? [] : [dungeon.exitRoomId]);
  if (dungeon.keyRoomId === null) {
    assert.equal(keepers.length, 0);
    assert.ok(sim.game.turf, 'the tower of a turf war: see turf.test.mjs');
    return;
  }
  assert.deepEqual(keepers.map(({ roomId }) => roomId), [dungeon.keyRoomId]);
  if (keepers[0].mic) keepers[0].mic.at = 'floor'; // Nothing touches one of the Warm-Up Act while it has the microphone.
  sim.combat.hurt(Object.assign(keepers[0], { held: false }), {
    amount: 99999, type: 'toxic', x: 0, z: 0, bypassGuard: true,
  });
  assert.ok(sim.pickups.key);
});

eachFloor('no line is long, none speaks of turns, and nobody shares an id', (_, { speakers }) => {
  assert.equal(new Set(speakers.map(({ id }) => id)).size, speakers.length);
  assert.ok(speakers.some(({ kind }) => kind === 'person') && speakers.some(({ kind }) => kind === 'sign'));
  for (const { name, lines } of speakers) {
    assert.ok(name.length <= 26, name);
    for (const line of lines) {
      assert.ok(line.length <= 120, `${line.length}: ${line}`);
      assert.doesNotMatch(line, /\bturns?\b|gauge|\brow\b/i);
    }
  }
});
