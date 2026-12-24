import test from 'node:test';
import assert from 'node:assert/strict';

import * as THREE from 'three';

import { CUTAWAY_CONFIG, WallCutaway, wallOccludesHero } from '../../src/render/cutaway.js';
import { generateDungeon, tileKey } from '../../src/world/dungeon.js';
import { layoutFloor } from '../../src/world/floorLayout.js';

/** What is on the floor of the eight tiles round a wall, as 'room:3' or 'corridor:1', each once. */
function floorsRound({ x, z }, floorMap) {
  const found = new Set();
  for (const dx of [-1, 0, 1]) {
    for (const dz of [-1, 0, 1]) {
      const tile = floorMap.get(tileKey(x + dx, z + dz));
      if (tile) found.add(`${tile.type}:${tile.id}`);
    }
  }
  return [...found];
}

/** How high above the low wall each tall wall is drawn, in the order of `tallWalls`. */
function drawnHeights({ extensions }) {
  const matrix = new THREE.Matrix4();
  const size = new THREE.Vector3();
  const height = extensions.geometry.parameters.height;
  return Array.from({ length: extensions.count }, (_, i) => {
    extensions.getMatrixAt(i, matrix);
    size.setFromMatrixScale(matrix);
    return size.x * size.z === 0 ? 0 : size.y * height;
  });
}

test('tall walls in front of the hero within the room-wide band are cut', () => {
  const wall = { x: 0, z: 0 };
  assert.equal(wallOccludesHero(wall, -2, -2), true);
  assert.equal(wallOccludesHero(wall, -1, -1), true);
  // Wall centre directly along the camera diagonal, but the hero is right next to it.
  assert.equal(wallOccludesHero(wall, -0.2, -0.2), true);
  // At the far forward edge the wall no longer matters.
  assert.equal(wallOccludesHero(wall, -5, -5), false);
  // Just inside the forward range.
  assert.equal(wallOccludesHero(wall, -4.8, -4.8), true);
});

test('walls behind the hero or far to the side stay tall', () => {
  const wall = { x: 0, z: 0 };
  assert.equal(wallOccludesHero(wall, 2, 2), false);
  assert.equal(wallOccludesHero(wall, 0.7, 0.7), false);
  // Forward 1.4, sideways 7.07 > focusHalfWidth 6.2.
  assert.equal(wallOccludesHero(wall, -6, 4), false);
  assert.equal(wallOccludesHero(wall, 4, -6), false);
  // Sideways 4.24 inside the band.
  assert.equal(wallOccludesHero(wall, -4, 2), true);
});

test('occlusion threshold is symmetric and respects custom config', () => {
  const wall = { x: 10, z: -3 };
  assert.equal(wallOccludesHero(wall, 8, -5), wallOccludesHero(wall, 8.0001, -5.0001));
  const custom = { ...CUTAWAY_CONFIG, focusHalfWidth: 1 };
  assert.equal(wallOccludesHero(wall, 8, -5), true);
  assert.equal(wallOccludesHero(wall, 6, -1), true);
  assert.equal(wallOccludesHero(wall, 6, -1, custom), false);
  const tightForward = { ...CUTAWAY_CONFIG, forwardMax: 1 };
  assert.equal(wallOccludesHero({ x: 0, z: 0 }, -2, -2), true);
  assert.equal(wallOccludesHero({ x: 0, z: 0 }, -2, -2, tightForward), false);
});

test('a wall knows the one room it belongs to, and a shared one has none', () => {
  const found = { own: 0, corridor: 0, twoRooms: 0 };
  for (let i = 0; i < 40; i += 1) {
    const dungeon = generateDungeon({ seed: `shot-${i}` });
    const { walls, tallWalls } = layoutFloor(dungeon);
    assert.ok(tallWalls.length > 0 && tallWalls.every((wall) => walls.includes(wall)));
    for (const wall of walls) {
      const floors = floorsRound(wall, dungeon.floorMap);
      const at = `floor ${i}, wall ${wall.x},${wall.z}`;
      if (floors.some((name) => name.startsWith('corridor'))) {
        assert.deepEqual([wall.roomId, wall.rooms], [null, []], at);
        found.corridor += 1;
      } else if (floors.length === 1) {
        const id = Number(floors[0].split(':')[1]);
        assert.deepEqual([wall.roomId, wall.rooms], [id, [id]], at);
        found.own += 1;
      } else {
        assert.equal(wall.roomId, null, at);
        assert.deepEqual(wall.rooms.map((id) => `room:${id}`).sort(), floors.sort(), at);
        found.twoRooms += 1;
      }
    }
  }
  for (const [kind, count] of Object.entries(found)) assert.ok(count > 0, `no wall of kind ${kind}`);
});

test('the cut-away raises no wall of an unseen room', () => {
  const tallWalls = [
    { x: 0, z: 0, roomId: 1, rooms: [1] },
    { x: 1, z: 0, roomId: 2, rooms: [2] },
    { x: 2, z: 0, roomId: null, rooms: [1, 2] },
    { x: 3, z: 0, roomId: null, rooms: [] },
  ];
  const cutaway = new WallCutaway({
    tallWalls, materials: { get: () => new THREE.MeshStandardMaterial() }, parent: new THREE.Group(),
  });
  // The hero is on the camera's side of all four, so none of them is cut.
  const raised = () => {
    cutaway.update(20, 20, 1 / 60);
    return drawnHeights(cutaway).map((height) => height > 1);
  };
  assert.deepEqual(raised(), [false, false, false, true]);
  assert.equal(cutaway.getInfo().raisedWalls, 1);

  cutaway.setRoomSeen(1, true);
  assert.deepEqual(raised(), [true, false, true, true], 'all at once, with no rise');
  cutaway.setRoomSeen(2, true);
  cutaway.setRoomSeen(1, false);
  assert.deepEqual(raised(), [false, true, true, true], 'a wall between two rooms shows with either');
  cutaway.setRoomSeen(2, false);
  assert.deepEqual(raised(), [false, false, false, true]);
});
