import { FLOORS as BUILT } from '../../src/world/floors/index.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../../src/game/sim.js';
import { fitMap, headingOnMap, mapOf, tilesOf, toMap } from '../../src/render/hud/floorMap.js';
import { NUDGE_SECONDS, Nudge, alongPath, arrowTo } from '../../src/render/hud/nudge.js';

const mapFrom = (sim) => mapOf({
  dungeon: sim.floor.dungeon, rooms: sim.rooms.rooms, doors: sim.floor.interactables.doors,
  stairs: sim.floor.interactables.stairs, hasKey: sim.game.hasKey, turf: sim.game.turf,
});
const FLOORS = [...Object.keys(BUILT).map((floor) => ({ floor: Number(floor) })), { map: 'generated' }];

test('the map is turned as the camera is: away from it is up', () => {
  const middle = toMap({ x: 0, z: 0 });
  assert.ok(toMap({ x: -1, z: -1 }).y < middle.y);
  assert.ok(toMap({ x: 1, z: -1 }).x > middle.x && Math.abs(toMap({ x: 1, z: -1 }).y) < 1e-9);
  assert.ok(Math.abs(headingOnMap(Math.atan2(-1, -1))) < 1e-9, 'facing away from the camera is up');
});

test('it shows the rooms that have been seen and no others, on every floor', () => {
  for (const where of FLOORS) {
    const sim = createSim({ seed: 'map', ...where });
    const { dungeon } = sim.floor;
    const before = mapFrom(sim);
    // Out of doors, all the ground there is can be seen from the start; what is indoors is as anywhere.
    // A street is in plain sight, and so are the signs of the gangs along it.
    const { turf } = sim.game;
    const known = dungeon.world
      ? dungeon.rooms.filter(({ indoors }) => !indoors).map(({ id }) => id)
      : dungeon.rooms.filter(({ id, role }) => id === dungeon.startRoomId || role === 'street' || turf?.blocks.some(({ roomId }) => roomId === id)).map(({ id }) => id);
    assert.deepEqual(before.rooms.map(({ id }) => id).sort(), known.sort());
    assert.ok(!before.doors.some(({ x, z }) => sim.floor.interactables.doors.some((door) => door.edge && door.x === x && door.z === z)));
    assert.ok(before.corridors.length > 0);
    assert.ok(!before.rooms.some(({ mark }) => mark === 'key' || mark === 'stairs'), 'neither is given away');
    const names = before.rooms.map(({ name }) => name);
    for (const room of dungeon.rooms) if (room.name && !names.includes(room.name)) assert.ok(!JSON.stringify(before).includes(room.name));

    for (const id of [dungeon.keyRoomId, dungeon.exitRoomId].filter((id) => id !== null)) Object.assign(sim.rooms.byId(id), { seen: true, sighted: true });
    const after = mapFrom(sim);
    if (dungeon.keyRoomId !== null) assert.equal(after.rooms.find(({ id }) => id === dungeon.keyRoomId).mark, 'key');
    assert.equal(after.rooms.find(({ id }) => id === dungeon.exitRoomId).mark, 'stairs');
    // A last room in the open has a fence round it, which is no door: its own mark is the lock.
    const isOpen = dungeon.doors.some(({ roomId, edge }) => edge && roomId === dungeon.exitRoomId);
    assert.equal(after.doors.filter(({ locked }) => locked).length, isOpen ? 0 : 1);
  }
});

test('a block is in the colour of whoever holds it, and marked while it is disputed', () => {
  const sim = createSim({ seed: 'map', floor: 7 });
  const [block] = sim.game.turf.blocks;
  const shown = () => mapFrom(sim).rooms.find(({ id }) => id === block.roomId);
  assert.equal(shown().side, block.gang);
  block.holder = 'contestants';
  assert.equal(shown().side, 'contestants');
  sim.game.turf.raid = { gang: 'choir', roomId: block.roomId, left: 10 };
  assert.deepEqual([shown().side, shown().mark], ['choir', 'raid']);
});

test('what it says changes with a room or a door, and not with a step', () => {
  const sim = createSim({ seed: 'same', floor: 1 });
  const before = JSON.stringify(mapFrom(sim));
  sim.game.local().body.setPosition(5, 5, 0);
  sim.game.step();
  assert.equal(JSON.stringify(mapFrom(sim)), before);
  sim.rooms.byId(1).seen = true;
  assert.notEqual(JSON.stringify(mapFrom(sim)), before);
});

test('everything shown is inside the box', () => {
  for (const where of FLOORS) {
    const sim = createSim({ seed: 'fit', ...where });
    for (const room of sim.rooms.rooms) room.seen = true;
    const [map, tiles, box] = [mapFrom(sim), tilesOf(sim.floor.dungeon), { width: 280, height: 168, most: 6 }];
    const fit = fitMap(map, tiles, box);
    for (const { x, z } of [...tiles.room.values(), ...tiles.corridor.values()].flat()) {
      const at = toMap({ x: x + 0.5, z: z + 0.5 });
      const [px, py] = [at.x * fit.scale + fit.x, at.y * fit.scale + fit.y];
      assert.ok(px > 0 && px < box.width && py > 0 && py < box.height);
    }
  }
});

test('with the land under it, all there is of the floor is inside the box before any of it is known', () => {
  const box = { width: 280, height: 168, most: 6, whole: true };
  for (const { build } of Object.values(BUILT).filter((floor) => floor.build({ seed: 'fit' }).world)) {
    const dungeon = build({ seed: 'fit' });
    const fit = fitMap({ rooms: [], corridors: [] }, tilesOf(dungeon), box);
    for (const { name, x, z, width, depth } of dungeon.rooms) {
      for (const corner of [{ x, z }, { x: x + width, z }, { x, z: z + depth }, { x: x + width, z: z + depth }]) {
        const at = toMap(corner);
        const [px, py] = [at.x * fit.scale + fit.x, at.y * fit.scale + fit.y];
        assert.ok(px > 0 && px < box.width && py > 0 && py < box.height, name);
      }
    }
  }
});

test('the arrow comes after 20 seconds with nothing done, and goes when something is', () => {
  const nudge = new Nudge();
  assert.equal(nudge.due(0, 'a'), false);
  assert.equal(nudge.due(NUDGE_SECONDS - 0.1, 'a'), false);
  assert.equal(nudge.due(NUDGE_SECONDS, 'a'), true);
  assert.equal(nudge.due(NUDGE_SECONDS + 1, 'b'), false, 'a room was cleared');
  assert.equal(nudge.due(NUDGE_SECONDS * 2 + 1, 'b'), true);
  assert.equal(nudge.due(NUDGE_SECONDS * 2 + 2, null), false, 'a fight');
  assert.equal(nudge.due(NUDGE_SECONDS * 2 + 3, 'b'), false, 'the wait starts again');
  assert.equal(nudge.due(1, 'b'), false, 'and so it does when the clock does');
});

test('the arrow follows the way round, and stays on the screen', () => {
  const corner = [{ x: 4, z: 0 }, { x: 4, z: 10 }];
  assert.deepEqual(alongPath({ x: 0, z: 0 }, corner, 7), { x: 4, z: 3 });
  assert.deepEqual(alongPath({ x: 0, z: 0 }, corner, 99), { x: 4, z: 10 });
  const box = { width: 1000, height: 600, margin: { side: 200, top: 100, bottom: 150, over: 40 } };
  const way = { x: 900, y: 300 };
  assert.deepEqual(arrowTo({ x: 520, y: 320 }, way, box), { x: 520, y: 280, angle: Math.PI }, 'over what is in view');
  assert.deepEqual(arrowTo({ x: 5000, y: 5000 }, way, box), { x: 800, y: 300, angle: Math.PI / 2 }, 'the way there, not straight at it');
  assert.equal(arrowTo({ x: 500, y: 9000 }, { x: 500, y: 700 }, box).y, 450);
  assert.ok(Object.values(arrowTo({ x: 5000, y: 5000 }, { x: 500, y: 300 }, box)).every(Number.isFinite));
});
