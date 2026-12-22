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
import { themeForDepth, themeKeyForDepth } from '../../src/world/themes.js';

test('generates 100 valid, connected floors with 5-6 rooms and short 2-wide corridors', () => {
  let minRooms = Infinity;
  let maxRooms = 0;
  let maxAttempts = 0;
  for (let i = 0; i < 100; i += 1) {
    const dungeon = generateDungeon({ seed: `seed-${i}`, depth: 1 + (i % 5) });
    const validation = validateDungeon(dungeon);
    assert.equal(validation.ok, true, `seed-${i}: ${validation.errors.join('; ')}`);
    assert.equal(validation.connected, true);
    assert.ok(dungeon.rooms.length >= 5 && dungeon.rooms.length <= 6);
    assert.equal(dungeon.corridors.length, dungeon.rooms.length - 1);
    minRooms = Math.min(minRooms, dungeon.rooms.length);
    maxRooms = Math.max(maxRooms, dungeon.rooms.length);
    maxAttempts = Math.max(maxAttempts, dungeon.attempts);

    // Roles are unique and ordered start -> key -> exit.
    const roles = dungeon.rooms.map((room) => room.role).sort();
    const expectedRoles = ['start', 'key', 'exit', ...Array(dungeon.rooms.length - 3).fill('combat')].sort();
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
  assert.equal(minRooms, 5);
  assert.equal(maxRooms, 6);
  assert.ok(maxAttempts <= 120);
});

test('same seed and depth are identical; different seeds differ', () => {
  const a = generateDungeon({ seed: 'repeatable', depth: 2 });
  const b = generateDungeon({ seed: 'repeatable', depth: 2 });
  const c = generateDungeon({ seed: 'different', depth: 2 });
  assert.deepEqual(a, b);
  assert.notDeepEqual(summarizeDungeon(a).rooms, summarizeDungeon(c).rooms);
  assert.notDeepEqual(summarizeDungeon(a).corridors, summarizeDungeon(c).corridors);
  assert.equal(a.seed, b.seed);
  assert.notEqual(a.seed, c.seed);
});

test('room, corridor, floor, and active-room queries agree with the tile data', () => {
  const dungeon = generateDungeon({ seed: 'queries', depth: 1 });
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

test('theme bands follow the depth schedule and cycle with decay', () => {
  assert.equal(themeKeyForDepth(1), 'oldHalls');
  assert.equal(themeKeyForDepth(2), 'oldHalls');
  assert.equal(themeKeyForDepth(3), 'floodedCells');
  assert.equal(themeKeyForDepth(5), 'floodedCells');
  assert.equal(themeKeyForDepth(6), 'boneCrypt');
  assert.equal(themeKeyForDepth(8), 'boneCrypt');
  assert.equal(themeKeyForDepth(9), 'emberForge');
  assert.equal(themeKeyForDepth(11), 'emberForge');
  assert.equal(themeKeyForDepth(12), 'oldHalls');
  assert.equal(themeKeyForDepth(15), 'floodedCells');
  assert.equal(themeForDepth(1).cycle, 0);
  assert.equal(themeForDepth(12).cycle, 0);
  assert.equal(themeForDepth(15).cycle, 1);
  assert.ok(themeForDepth(15).darker > 0);
  assert.ok(themeForDepth(15).colder > 0);
  assert.ok(themeForDepth(15).crowded > 0);
  assert.equal(themeForDepth(3).id, 'floodedCells');
});

test('generation is fast enough for runtime floor changes', () => {
  const started = performance.now();
  for (let i = 0; i < 40; i += 1) generateDungeon({ seed: `speed-${i}`, depth: 1 + (i % 12) });
  const elapsed = performance.now() - started;
  assert.ok(elapsed < 2000, `40 floors took ${elapsed.toFixed(1)}ms`);
});
