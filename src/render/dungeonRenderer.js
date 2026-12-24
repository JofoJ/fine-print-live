import * as THREE from 'three';
import { RNG, deriveSeed } from '../core/rng.js';
import { summarizePlan } from '../world/templates.js';
import { WallCutaway } from './cutaway.js';
import { StaticMeshBuilder } from './geometry.js';
import { OFFICE_FURNITURE, furnish } from './officeFurniture.js';
import { glowMaterial, solidMaterial } from './paint.js';
import {
  addBanner,
  addBarrel,
  addBones,
  addBrazier,
  addCellBars,
  addCobweb,
  addCrate,
  addPillar,
  addPuddle,
  addRubble,
} from './props.js';

/** The materials of each look a theme can have. */
const PALETTES = Object.freeze({
  dungeon: {
    wall: 'stoneWall',
    cap: 'stoneLight',
    floor: 'flagstone',
    corridor: 'flagstone',
    rubble: ['stoneWall', 'stoneDark', 'stoneLight'],
  },
  office: {
    wall: 'officeWall',
    cap: 'officeTrim',
    floor: 'carpet',
    corridor: 'linoleum',
    rubble: ['officeWall', 'officeTrim', 'officeWall'],
  },
});

function shrinkRange(min, max, shrink) {
  if (max - min > shrink * 2 + 0.5) return [min + shrink, max - shrink];
  return [(min + max) / 2, (min + max) / 2];
}

function addWallGeometry(builder, wall, palette) {
  // Every wall has a low, always-visible base. The tall extension on far walls
  // belongs to the cut-away controller.
  const cx = wall.x + 0.5;
  const cz = wall.z + 0.5;

  builder.addBox(palette.wall, [1, 0.8, 1], [cx, 0.4, cz], {
    uvScale: [0.5, 0.4],
    castShadow: true,
    receiveShadow: true,
  });
  builder.addBox(palette.cap, [1.05, 0.1, 1.05], [cx, 0.85, cz], {
    castShadow: false,
    receiveShadow: true,
  });
}

/**
 * Build the visible floor, walls, props and brazier lights for a generated
 * dungeon from its floor layout. What belongs to rooms alone is in a group of
 * its own, not drawn until `setRoomSeen` says that one of them is seen.
 */
export function buildDungeonWorld({ dungeon, layout, materials }) {
  const parts = new Map(); // 'room ids' -> { rooms, builder }; no ids for what is always drawn
  const builderFor = (rooms) => {
    const key = rooms.join();
    if (!parts.has(key)) parts.set(key, { rooms, builder: new StaticMeshBuilder(materials) });
    return parts.get(key).builder;
  };
  const lightsByRoom = new Map();
  const { plans, walls, tallWalls, bounds } = layout;
  const palette = PALETTES[dungeon.theme.look] ?? PALETTES.dungeon;

  // Floor slabs for every room and corridor.
  for (const room of dungeon.rooms) {
    builderFor([room.id]).addBox(palette.floor, [room.width, 0.5, room.depth], [room.cx, -0.25, room.cz], {
      uvScale: [room.width / 4, room.depth / 4],
      castShadow: false,
      receiveShadow: true,
    });
  }
  for (const corridor of dungeon.corridors) {
    builderFor([]).addBox(palette.corridor, [corridor.width, 0.5, corridor.depth], [
      corridor.x + corridor.width / 2,
      -0.25,
      corridor.z + corridor.depth / 2,
    ], {
      uvScale: [corridor.width / 4, corridor.depth / 4],
      castShadow: false,
      receiveShadow: true,
    });
  }

  for (const wall of walls) addWallGeometry(builderFor(wall.rooms), wall, palette);

  // Per-room template plans become props and lights.
  for (const room of dungeon.rooms) {
    const builder = builderFor([room.id]);
    const plan = plans.get(room.id);
    const rng = new RNG(deriveSeed(dungeon.seed, 'room-props', dungeon.depth, room.id));
    const flameSlots = [];
    const coldAccents = [];

    for (let i = 0; i < plan.torchSpots.length; i += 1) {
      const spot = plan.torchSpots[i];
      const brazier = addBrazier(builder, spot.x, spot.z, {
        height: 0.95,
        rotation: 0.4 + room.id * 0.7 + i * 1.3,
      });
      flameSlots.push({ ...brazier.flame, scale: brazier.flame.scale * (spot.scale ?? 1) });
    }

    if (plan.coldAccent) {
      const accent = plan.coldAccent;
      builder.addCircle('rune', 0.62, 24, [accent.x, 0.022, accent.z], {
        kind: 'basic',
        rotation: [-Math.PI / 2, 0, 0],
        castShadow: false,
        receiveShadow: false,
        renderOrder: 2,
      });
      coldAccents.push({ ...accent });
    }

    for (const prop of plan.props) {
      switch (prop.type) {
        case 'pillar':
          addPillar(builder, prop.x, prop.z, {
            height: prop.height ?? 2.6,
            size: prop.size ?? 0.8,
            material: palette.wall,
            capMaterial: palette.cap,
          });
          break;
        case 'crate':
          addCrate(builder, prop.x, prop.z, {
            size: prop.size ?? 1,
            rotation: prop.rotation ?? 0,
          });
          break;
        case 'barrel':
          addBarrel(builder, prop.x, prop.z, {
            scale: prop.size ?? 1,
            rotation: prop.rotation ?? 0,
          });
          break;
        case 'cell':
          addCellBars(builder, prop.x, prop.z, {
            width: prop.width,
            height: prop.height,
            rotationY: prop.rotationY ?? 0,
            material: palette.wall,
          });
          break;
        case 'banner':
          addBanner(builder, prop.x, prop.y, prop.z, {
            width: prop.width,
            height: prop.height,
            rotationY: prop.rotationY ?? 0,
          });
          break;
        case 'cobweb':
          addCobweb(builder, prop.x, prop.y, prop.z, {
            size: prop.size,
            rotationY: prop.rotationY ?? 0,
          });
          break;
        case 'puddle':
          addPuddle(builder, prop.x, prop.z, {
            radius: prop.radius,
            scaleX: prop.scaleX,
            scaleZ: prop.scaleZ,
            rotation: prop.rotation ?? 0,
          });
          break;
        case 'bones':
          addBones(builder, prop.x, prop.z, {
            rng,
            rotationY: prop.rotationY ?? 0,
          });
          break;
        case 'rubble':
          addRubble(builder, prop.x, prop.z, {
            rng,
            count: prop.count ?? 7,
            radius: prop.radius ?? 0.6,
            materials: palette.rubble,
          });
          break;
        default:
          break;
      }
    }

    lightsByRoom.set(room.id, { flameSlots, coldAccents });
  }

  const root = new THREE.Group();
  root.name = 'DungeonWorld';
  const meshes = [];
  let propCount = 0;
  const seenRooms = new Set();
  const roomParts = []; // { rooms, group }
  for (const { rooms, builder } of parts.values()) {
    const built = builder.build(root, `DungeonStatic:${rooms.join()}`);
    meshes.push(...built.meshes);
    propCount += builder.addedCount;
    if (rooms.length === 0) continue;
    built.group.visible = false;
    roomParts.push({ rooms, group: built.group });
  }
  // Painted furniture, one or two meshes for each room.
  const paints = { solid: solidMaterial(), glow: glowMaterial() };
  for (const { roomId, props } of plans.values()) {
    const pieces = props.filter(({ type }) => OFFICE_FURNITURE.includes(type));
    if (pieces.length === 0) continue;
    const group = new THREE.Group();
    group.name = `Furniture:${roomId}`;
    for (const [paintName, geometry] of Object.entries(furnish(pieces))) {
      if (!geometry) continue;
      const mesh = new THREE.Mesh(geometry.toNonIndexed(), paints[paintName]);
      geometry.dispose();
      mesh.castShadow = paintName === 'solid';
      mesh.receiveShadow = mesh.castShadow;
      group.add(mesh);
      meshes.push(mesh);
    }
    propCount += pieces.length;
    group.visible = false;
    root.add(group);
    roomParts.push({ rooms: [roomId], group });
  }
  const cutaway = new WallCutaway({ tallWalls, materials, wall: palette.wall, cap: palette.cap, parent: root });

  let staticTriangles = 0;
  for (const mesh of meshes) staticTriangles += mesh.geometry.getAttribute('position').count / 3;

  const [camMinX, camMaxX] = shrinkRange(bounds.minX, bounds.maxX, 2.5);
  const [camMinZ, camMaxZ] = shrinkRange(bounds.minZ, bounds.maxZ, 2);

  return {
    group: root,
    lightsByRoom,
    cutaway,
    stations: [...plans.values()].flatMap(({ roomId, stations }) => stations.map((station) => ({ ...station, roomId }))),
    planSummaries: [...plans.values()].map(summarizePlan),
    cameraBounds: { minX: camMinX, maxX: camMaxX, minZ: camMinZ, maxZ: camMaxZ },
    staticMeshes: meshes.length,
    staticTriangles,
    propCount,
    setRoomSeen(roomId, seen) {
      if (seenRooms.has(roomId) === seen) return;
      if (seen) seenRooms.add(roomId);
      else seenRooms.delete(roomId);
      for (const { rooms, group } of roomParts) group.visible = rooms.some((id) => seenRooms.has(id));
      cutaway.setRoomSeen(roomId, seen);
    },
    hiddenRooms: () => dungeon.rooms.map(({ id }) => id).filter((id) => !seenRooms.has(id)),
    dispose() {
      for (const mesh of meshes) mesh.geometry.dispose();
      cutaway.dispose();
      for (const material of Object.values(paints)) material.dispose();
    },
  };
}
