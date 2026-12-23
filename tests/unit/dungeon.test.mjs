import test from 'node:test';
import assert from 'node:assert/strict';

import {
  activeRoomsAt,
  corridorAtWorld,
  floorAtWorld,
  generateDungeon,
  roomAtWorld,
  summarizeDungeon,
  validateDungeon,
} from '../../src/world/dungeon.js';

test('generates 100 valid, connected floors with 6 rooms and short 2-wide corridors', () => {
  let maxAttempts = 0;
  for (let i = 0; i < 100; i += 1) {
    const dungeon = generateDungeon({ seed: `seed-${i}` });
    const validation = validateDungeon(dungeon);
    assert.equal(validation.ok, true, `seed-${i}: ${validation.errors.join('; ')}`);
    assert.equal(validation.connected, true);
    assert.equal(dungeon.rooms.length, 6);
    assert.equal(dungeon.corridors.length, dungeon.rooms.length - 1);
    maxAttempts = Math.max(maxAttempts, dungeon.attempts);

    // Roles are unique and ordered start -> key -> exit.
    const roles = dungeon.rooms.map((room) => room.role).sort();
    const expectedRoles = ['start', 'key', 'exit', 'safe', ...Array(dungeon.rooms.length - 4).fill('combat')].sort();
    assert.deepEqual(roles, expectedRoles);
    assert.notEqual(dungeon.keyRoomId, dungeon.startRoomId);
    assert.notEqual(dungeon.keyRoomId, dungeon.exitRoomId);
    assert.notEqual(dungeon.exitRoomId, dungeon.startRoomId);

    for (const corridor of dungeon.corridors) {
      assert.equal(Math.min(corridor.width, corridor.depth), 2);
      const length = Math.max(corridor.width, corridor.depth);
      assert.ok(length >= 3 && length <= 5, `corridor length ${length}`);
      assert.ok(dungeon.rooms.some((room) => room.id === corridor.from));
      assert.ok(dungeon.rooms.some((room) => room.id === corridor.to));
    }

    // Rooms never overlap one another.
    for (let a = 0; a < dungeon.rooms.length; a += 1) {
      for (let b = a + 1; b < dungeon.rooms.length; b += 1) {
        const ra = dungeon.rooms[a];
        const rb = dungeon.rooms[b];
        const overlap = ra.x < rb.x + rb.width && ra.x + ra.width > rb.x
          && ra.z < rb.z + rb.depth && ra.z + ra.depth > rb.z;
        assert.equal(overlap, false, `rooms ${a} and ${b} overlap`);
      }
    }

    // Floor tile count equals rooms + corridors with no overlaps; walls never overlap floor.
    const roomArea = dungeon.rooms.reduce((sum, room) => sum + room.width * room.depth, 0);
    const corridorArea = dungeon.corridors.reduce((sum, corridor) => sum + corridor.width * corridor.depth, 0);
    assert.equal(dungeon.floorMap.size, roomArea + corridorArea);
    for (const key of dungeon.floorMap.keys()) assert.equal(dungeon.wallSet.has(key), false);
    assert.equal(dungeon.walls.length, dungeon.wallSet.size);
    assert.equal(dungeon.doors.length, dungeon.corridors.length * 2);

    // Every door belongs to the room that actually sits at that corridor end.
    for (const door of dungeon.doors) {
      const room = dungeon.rooms.find((candidate) => candidate.id === door.roomId);
      assert.ok(room, `door ${door.id} has no room`);
      // Door side names the corridor end: the west end touches the east wall of
      // the room on its west side, and so on.
      if (door.side === 'west') assert.ok(Math.abs(door.x - (room.x + room.width)) < 1e-9);
      if (door.side === 'east') assert.ok(Math.abs(door.x - room.x) < 1e-9);
      if (door.side === 'north') assert.ok(Math.abs(door.z - (room.z + room.depth)) < 1e-9);
      if (door.side === 'south') assert.ok(Math.abs(door.z - room.z) < 1e-9);
      if (door.orientation === 'vertical') {
        assert.ok(door.z >= room.z && door.z <= room.z + room.depth);
      } else {
        assert.ok(door.x >= room.x && door.x <= room.x + room.width);
      }
    }
  }
  assert.ok(maxAttempts <= 120);
});

/** The room ids from the start to the exit, both included. */
function pathToExit(dungeon) {
  const walk = (id, from) => {
    if (id === dungeon.exitRoomId) return [id];
    for (const next of dungeon.rooms[id].connections) {
      if (next === from) continue;
      const rest = walk(next, id);
      if (rest) return [id, ...rest];
    }
    return null;
  };
  return walk(dungeon.startRoomId, null);
}

test('two rooms of 200 floors are safe: the start and a combat room midway to the exit', () => {
  for (let i = 0; i < 200; i += 1) {
    const dungeon = generateDungeon({ seed: `safe-${i}` });
    const validation = validateDungeon(dungeon);
    assert.equal(validation.ok, true, `safe-${i}: ${validation.errors.join('; ')}`);
    const { rooms, startRoomId, safeRoomId, keyRoomId, exitRoomId } = dungeon;
    assert.ok(rooms.every(({ kind }) => kind === 'safe' || kind === 'sealed'));
    assert.deepEqual(
      rooms.filter(({ kind }) => kind === 'safe').map(({ id }) => id),
      [startRoomId, safeRoomId].sort((a, b) => a - b),
    );
    assert.equal(rooms[keyRoomId].kind, 'sealed');
    assert.equal(rooms[exitRoomId].kind, 'sealed');
    assert.equal(rooms[safeRoomId].role, 'safe');
    assert.deepEqual([rooms[startRoomId].template, rooms[safeRoomId].template], ['safe', 'safe']);

    // It was a combat room: the one nearest the middle of the path, if the path has one.
    const combat = rooms.filter(({ id }) => ![startRoomId, keyRoomId, exitRoomId].includes(id)).map(({ id }) => id);
    assert.ok(combat.includes(safeRoomId));
    const path = pathToExit(dungeon);
    const fromMiddle = (id) => Math.abs(path.indexOf(id) - (path.length - 1) / 2);
    const onPath = path.filter((id) => combat.includes(id));
    if (onPath.length > 0) {
      assert.ok(onPath.includes(safeRoomId), `safe-${i}: safe room is off the path`);
      assert.equal(fromMiddle(safeRoomId), Math.min(...onPath.map(fromMiddle)));
    } else {
      assert.equal(safeRoomId, Math.min(...combat));
    }
  }
});

test('the same seed gives an identical floor; different seeds differ', () => {
  const a = generateDungeon({ seed: 'repeatable' });
  const b = generateDungeon({ seed: 'repeatable' });
  const c = generateDungeon({ seed: 'different' });
  assert.deepEqual(a, b);
  assert.notDeepEqual(summarizeDungeon(a).rooms, summarizeDungeon(c).rooms);
  assert.notDeepEqual(summarizeDungeon(a).corridors, summarizeDungeon(c).corridors);
  assert.equal(a.seed, b.seed);
  assert.notEqual(a.seed, c.seed);
});

test('room, corridor, floor, and active-room queries agree with the tile data', () => {
  const dungeon = generateDungeon({ seed: 'queries' });
  const start = dungeon.rooms[dungeon.startRoomId];
  assert.equal(floorAtWorld(dungeon, start.cx, start.cz).type, 'room');
  assert.equal(roomAtWorld(dungeon, start.cx, start.cz).id, start.id);
  const activeInStart = activeRoomsAt(dungeon, start.cx, start.cz);
  assert.equal(activeInStart[0], start.id);
  assert.equal(activeInStart.length, 1 + start.connections.length);

  const corridor = dungeon.corridors[0];
  const cx = corridor.x + corridor.width / 2;
  const cz = corridor.z + corridor.depth / 2;
  assert.equal(floorAtWorld(dungeon, cx, cz).type, 'corridor');
  assert.equal(corridorAtWorld(dungeon, cx, cz).id, corridor.id);
  assert.deepEqual(activeRoomsAt(dungeon, cx, cz), [corridor.from, corridor.to]);
  assert.equal(roomAtWorld(dungeon, cx, cz), null);

  const outside = { x: dungeon.bounds.minX - 3, z: dungeon.bounds.minZ - 3 };
  assert.equal(floorAtWorld(dungeon, outside.x, outside.z), null);
  assert.equal(floorAtWorld(dungeon, dungeon.bounds.maxX + 2, dungeon.bounds.maxZ + 2), null);
  assert.deepEqual(activeRoomsAt(dungeon, outside.x, outside.z), [dungeon.startRoomId]);

  const summary = summarizeDungeon(dungeon);
  assert.equal(summary.validation.ok, true);
  assert.equal(summary.rooms.length, dungeon.rooms.length);
  assert.equal(summary.wallCount, dungeon.walls.length);
  assert.equal(summary.floorTiles, dungeon.floorMap.size);
});

test('generation is fast enough to rebuild a floor at runtime', () => {
  const started = performance.now();
  for (let i = 0; i < 40; i += 1) generateDungeon({ seed: `speed-${i}` });
  const elapsed = performance.now() - started;
  assert.ok(elapsed < 2000, `40 floors took ${elapsed.toFixed(1)}ms`);
});
