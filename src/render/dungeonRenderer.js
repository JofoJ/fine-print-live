import * as THREE from 'three';
import { addBrazier } from './props.js';
import { StaticMeshBuilder } from './geometry.js';

function shrinkRange(min, max, shrink) {
  if (max - min > shrink * 2 + 0.5) return [min + shrink, max - shrink];
  return [(min + max) / 2, (min + max) / 2];
}

/**
 * T13 simple-block dungeon renderer. Floors, low walls, braziers, and runes are
 * merged into a few static meshes. T14/T15 replace this with full templates,
 * props, and dynamic cut-away walls.
 */
export function buildDungeonWorld({ dungeon, materials }) {
  const builder = new StaticMeshBuilder(materials);
  const colliders = [];
  const lightsByRoom = new Map();

  // Floor slabs for every room and corridor.
  for (const room of dungeon.rooms) {
    builder.addBox('flagstone', [room.width, 0.5, room.depth], [room.cx, -0.25, room.cz], {
      uvScale: [room.width / 4, room.depth / 4],
      castShadow: false,
      receiveShadow: true,
    });
  }
  for (const corridor of dungeon.corridors) {
    builder.addBox('flagstone', [corridor.width, 0.5, corridor.depth], [
      corridor.x + corridor.width / 2,
      -0.25,
      corridor.z + corridor.depth / 2,
    ], {
      uvScale: [corridor.width / 4, corridor.depth / 4],
      castShadow: false,
      receiveShadow: true,
    });
  }

  // Low perimeter walls around the union of floor tiles. T15 raises and cuts
  // these dynamically; at T13 they stay low so the whole floor is readable.
  for (const wall of dungeon.walls) {
    builder.addBox('stoneWall', [1, 0.8, 1], [wall.x + 0.5, 0.4, wall.z + 0.5], {
      uvScale: [0.5, 0.4],
      castShadow: true,
      receiveShadow: true,
    });
    builder.addBox('stoneLight', [1.04, 0.1, 1.04], [wall.x + 0.5, 0.85, wall.z + 0.5], {
      castShadow: false,
      receiveShadow: true,
    });
    colliders.push({
      type: 'box',
      x: wall.x + 0.5,
      z: wall.z + 0.5,
      halfX: 0.5,
      halfZ: 0.5,
      tag: 'wall',
    });
  }

  // Two or three lit braziers per room and a cold rune in some rooms.
  for (const room of dungeon.rooms) {
    const flameSlots = [];
    const coldAccents = [];
    const inset = 1.25;
    const candidates = [
      { x: room.x + inset, z: room.z + inset },
      { x: room.x + room.width - inset, z: room.z + room.depth - inset },
      { x: room.x + room.width - inset, z: room.z + inset },
      { x: room.x + inset, z: room.z + room.depth - inset },
      { x: room.cx, z: room.z + inset },
      { x: room.cx, z: room.z + room.depth - inset },
      { x: room.x + inset, z: room.cz },
      { x: room.x + room.width - inset, z: room.cz },
    ];
    const doorCenters = dungeon.doors
      .filter((door) => door.roomId === room.id)
      .map((door) => ({ x: door.x, z: door.z }));
    const distanceToNearestDoor = (spot) => {
      let best = Infinity;
      for (const door of doorCenters) best = Math.min(best, Math.hypot(spot.x - door.x, spot.z - door.z));
      return best;
    };
    // Keep brazier colliders clear of corridor mouths so a 2-tile corridor is
    // never pinched shut by a prop.
    const preferredCount = room.width >= 12 && room.depth >= 9 ? 3 : 2;
    const safe = candidates.filter((spot) => distanceToNearestDoor(spot) > 2.3);
    const remaining = candidates
      .filter((spot) => !safe.includes(spot))
      .sort((a, b) => distanceToNearestDoor(b) - distanceToNearestDoor(a));
    const spots = [...safe, ...remaining].slice(0, preferredCount);
    for (let i = 0; i < spots.length; i += 1) {
      const brazier = addBrazier(builder, spots[i].x, spots[i].z, {
        height: 0.95,
        rotation: 0.5 + room.id * 0.63 + i * 1.1,
      });
      colliders.push(brazier.collider);
      flameSlots.push(brazier.flame);
    }

    if (room.id === 0 || room.role === 'exit' || room.id % 2 === 0) {
      const rx = room.x + room.width * 0.5 + Math.min(2.2, room.width * 0.2);
      const rz = room.z + room.depth * 0.5 + Math.min(1.5, room.depth * 0.18);
      builder.addCircle('rune', 0.62, 24, [rx, 0.022, rz], {
        kind: 'basic',
        rotation: [-Math.PI / 2, 0, 0],
        castShadow: false,
        receiveShadow: false,
        renderOrder: 2,
      });
      coldAccents.push({
        kind: 'rune',
        x: rx,
        y: 0.55,
        z: rz,
        intensity: 7.2,
        distance: 5.5,
        color: dungeon.theme.coldTint ?? 0x3f7dff,
      });
    }

    lightsByRoom.set(room.id, { flameSlots, coldAccents });
  }

  const root = new THREE.Group();
  root.name = 'DungeonWorld';
  const { meshes } = builder.build(root, 'DungeonStatic');

  let staticTriangles = 0;
  for (const mesh of meshes) staticTriangles += mesh.geometry.getAttribute('position').count / 3;

  const bounds = { ...dungeon.bounds };
  const [camMinX, camMaxX] = shrinkRange(bounds.minX, bounds.maxX, 2.5);
  const [camMinZ, camMaxZ] = shrinkRange(bounds.minZ, bounds.maxZ, 2);
  const startRoom = dungeon.rooms[dungeon.startRoomId];

  return {
    group: root,
    colliders,
    lightsByRoom,
    bounds,
    cameraBounds: { minX: camMinX, maxX: camMaxX, minZ: camMinZ, maxZ: camMaxZ },
    start: { x: startRoom.cx, z: startRoom.cz },
    staticMeshes: meshes.length,
    staticTriangles,
    propCount: builder.addedCount,
  };
}
