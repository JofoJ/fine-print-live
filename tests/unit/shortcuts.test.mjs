// The ways back: gates that open as a floor is won, and the halls they join up.

import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../../src/game/sim.js';
import { snapshotSim } from '../../src/game/stateHash.js';
import { FLOORS } from '../../src/world/floors/index.js';

const STEP = 1 / 60;
const WORTH = 10; // metres a way back has to save to be one
/** Each floor, its shortcuts, and for each: what it waits for, and two rooms it brings nearer once those in `won` are. */
const WAYS = {
  1: [
    { id: 'fire_stairs', after: ['Copy Room'], from: 'Entrance Lobby', to: 'Break Room' },
    { id: 'service_corridor', after: ['The Performance Review'], from: 'The Corner Office', to: 'Break Room' },
  ],
  2: [
    { id: 'crew_gates', after: ['Deck 1, Cabins'], from: 'Guest Services', to: 'Interior Stateroom' },
    { id: 'crew_stairs', won: ['Deck 1, Cabins'], after: ['Adult Swim'], from: 'The Bridge', to: 'Guest Services' },
  ],
  8: [
    { id: 'pass_door', after: ['The Rehearsal Room'], from: 'The Rehearsal Room', to: 'The Wardrobe' },
  ],
  10: [
    { id: 'the_sluice', after: ["The Oracle's Pool"], from: 'The Dry Chapel', to: 'The Sea Door' },
  ],
};

const simOn = (floor) => createSim({ seed: 'ways', floor });
const roomNamed = (sim, name) => sim.floor.dungeon.rooms.find((room) => room.name === name);
const shortcutOf = (sim, id) => sim.shortcuts.shortcuts.find((shortcut) => shortcut.id === id);

/** Clear a room by hand, as `updateClears` does. */
function clear(sim, name) {
  sim.rooms.byId(roomNamed(sim, name).id).state = 'cleared';
  sim.shortcuts.update(STEP);
}

/** How far it is to walk from one room's door to another's, with every door open and what gates there are as they are. */
function walk(sim, from, to) {
  const doorOf = (name) => {
    const { id } = roomNamed(sim, name);
    const at = sim.floor.dungeon.doors.find(({ roomId }) => roomId === id);
    return { x: at.x, z: at.z };
  };
  const { reached, points = [] } = sim.floor.navGrid.findPath(doorOf(from), doorOf(to));
  assert.ok(reached, `${from} to ${to}`);
  let far = 0;
  for (let i = 1; i < points.length; i += 1) far += Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z);
  return far;
}

test('every floor drawn with ways back has the ones it is said to', () => {
  for (const [floor, ways] of Object.entries(WAYS)) {
    const { shortcuts, rooms } = FLOORS[floor].build({ seed: 'ways' });
    assert.deepEqual(shortcuts.map(({ id }) => id).sort(), ways.map(({ id }) => id).sort());
    for (const { id, after } of ways) {
      const shortcut = shortcuts.find((one) => one.id === id);
      assert.deepEqual(shortcut.opensWith.map((room) => rooms[room].name), after);
      assert.ok(shortcut.name.length <= 26);
    }
  }
});

test('a floor can be walked from its start to every room with every gate shut', () => {
  for (const floor of Object.keys(WAYS).map(Number)) {
    const sim = simOn(floor);
    sim.floor.interactables.openAllDoors();
    for (const { name } of sim.floor.dungeon.rooms) walk(sim, sim.floor.dungeon.rooms[sim.floor.dungeon.startRoomId].name, name);
    assert.ok(sim.shortcuts.shortcuts.every(({ open }) => !open));
  }
});

for (const [floor, ways] of Object.entries(WAYS)) {
  for (const { id, won = [], after, from, to } of ways) {
    test(`Floor ${floor}: ${id} is solid until its rooms are cleared, then far shorter`, () => {
      const sim = simOn(Number(floor));
      const shortcut = shortcutOf(sim, id);
      for (const name of won) clear(sim, name);
      const said = [];
      sim.game.events.on('shortcutOpened', (event) => said.push(event));
      const free = () => shortcut.doors.map(({ x, z }) => [
        sim.collision.isFree(x, z, 0.35), !sim.floor.navGrid.isBlocked(...Object.values(sim.floor.navGrid.worldToCell(x, z))),
      ]);
      sim.shortcuts.update(STEP);
      const long = walk(sim, from, to);
      sim.shortcuts.update(STEP);
      assert.ok(free().flat().every((one) => !one), 'shut');
      for (const name of after) clear(sim, name);
      assert.equal(shortcut.open, true);
      assert.ok(free().flat().every(Boolean), 'open');
      assert.ok(walk(sim, from, to) < long - WORTH, `${walk(sim, from, to)} against ${long}`);
      assert.deepEqual(said.map(({ shortcutId }) => shortcutId), [id]);
      sim.shortcuts.update(STEP);
      assert.equal(said.length, 1);
    });
  }
}

test('a shut gate joins no rooms, so nothing that plans a way goes through one', () => {
  for (const floor of Object.keys(WAYS).map(Number)) {
    const { corridors, rooms, shortcuts, doors } = FLOORS[floor].build({ seed: 'ways' });
    const gates = corridors.filter(({ gate }) => gate);
    assert.equal(gates.length, shortcuts.flatMap(({ doors }) => doors).length);
    // Tile by tile, from each room's own doors: another hall may well lead to where a gate does.
    const open = corridors.filter(({ gate }) => !gate);
    const tiles = new Set(open.flatMap(({ x, z, width, depth }) => Array.from({ length: width * depth }, (_, i) => `${x + (i % width)},${z + Math.floor(i / width)}`)));
    for (const room of rooms) {
      const mine = doors.filter(({ roomId }) => roomId === room.id).map(({ corridorId }) => corridors[corridorId]).filter(({ gate }) => !gate);
      const seen = new Set(mine.map(({ x, z }) => `${x},${z}`));
      for (const at of seen) {
        const [x, z] = at.split(',').map(Number);
        for (const next of [`${x + 1},${z}`, `${x - 1},${z}`, `${x},${z + 1}`, `${x},${z - 1}`]) if (tiles.has(next)) seen.add(next);
      }
      const reached = doors.filter(({ corridorId }) => seen.has(`${corridors[corridorId].x},${corridors[corridorId].z}`)).map(({ roomId }) => roomId);
      assert.deepEqual([...room.connections].sort((a, b) => a - b), [...new Set(reached)].filter((id) => id !== room.id).sort((a, b) => a - b), room.name);
    }
    for (const { rooms: beyond } of gates) assert.ok(beyond.length >= 2, 'a gate leads to what is on both sides of it');
  }
});

test('the state of the gates is plain data, and part of what is compared', () => {
  const sim = simOn(1);
  const { shortcuts } = snapshotSim(sim);
  assert.deepEqual(structuredClone(shortcuts), shortcuts);
  assert.equal(shortcuts.length, 2);
});

test('what was won before a floor was loaded has its gates open from the first step, and nothing is said', () => {
  const sim = simOn(1);
  const said = [];
  sim.game.events.on('shortcutOpened', (event) => said.push(event));
  clear(sim, 'Copy Room');
  assert.deepEqual([shortcutOf(sim, 'fire_stairs').open, shortcutOf(sim, 'fire_stairs').swing, said.length], [true, 1, 0]);
});

test('a floor drawn without gates has none, and loses nothing for it', () => {
  const sim = simOn(4);
  assert.deepEqual(sim.shortcuts.shortcuts, []);
  sim.shortcuts.update(STEP);
});
