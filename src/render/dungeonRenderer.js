import * as THREE from 'three';
import { RNG, deriveSeed } from '../core/rng.js';
import { tileKey } from '../world/dungeon.js';
import { summarizePlan } from '../world/templates.js';
import { WallCutaway } from './cutaway.js';
import { lookOf, styleOf } from './floorLooks.js';
import { FURNITURE, TURNING, furnish } from './furniture.js';
import { StaticMeshBuilder } from './geometry.js';
import { edgePieces } from './openEdges.js';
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

function shrinkRange(min, max, shrink) {
  if (max - min > shrink * 2 + 0.5) return [min + shrink, max - shrink];
  return [(min + max) / 2, (min + max) / 2];
}

/** A wall is made of what the room beside it is, or else of what corridors are. */
function wallStyle(wall, floorMap, styles, corridorStyle) {
  let found = null;
  for (let dz = -1; dz <= 1; dz += 1) {
    for (let dx = -1; dx <= 1; dx += 1) {
      const tile = floorMap.get(tileKey(wall.x + dx, wall.z + dz));
      if (tile?.type !== 'room') continue;
      if (dx === 0 || dz === 0) return styles[tile.id];
      found = styles[tile.id];
    }
  }
  return found ?? corridorStyle;
}

/** The night outside, as far as the camera can see past the last room. */
function addSurroundings(builder, { material, y }, { minX, maxX, minZ, maxZ }) {
  const margin = 24;
  const width = maxX - minX + margin * 2;
  const depth = maxZ - minZ + margin * 2;
  builder.addPlane(material, width, depth, [(minX + maxX) / 2, y, (minZ + maxZ) / 2], {
    rotation: [-Math.PI / 2, 0, 0], uvScale: [width / 6, depth / 6], castShadow: false, receiveShadow: true,
  });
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
  const palette = lookOf(dungeon.theme);
  const styles = dungeon.rooms.map((room) => styleOf(palette, room));
  const corridorStyle = styleOf(palette);
  const styleOfWall = (wall) => wallStyle(wall, dungeon.floorMap, styles, corridorStyle);

  // Floor slabs for every room and corridor.
  for (const room of dungeon.rooms) {
    builderFor([room.id]).addBox(styles[room.id].floor, [room.width, 0.5, room.depth], [room.cx, -0.25, room.cz], {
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
    if (palette.skirt) {
      builderFor([]).addBox(palette.skirt, [corridor.width, 1.3, corridor.depth], [
        corridor.x + corridor.width / 2, -1.15, corridor.z + corridor.depth / 2,
      ], { castShadow: false });
    }
  }

  const open = []; // the walls that are a rail or a fence instead
  for (const wall of walls) {
    const style = styleOfWall(wall);
    if (style.edge === 'wall') addWallGeometry(builderFor(wall.rooms), wall, style);
    else {
      open.push({ ...wall, edge: style.edge });
      builderFor(wall.rooms).addBox(style.floor, [1, 0.5, 1], [wall.x + 0.5, -0.25, wall.z + 0.5], {
        uvScale: [0.25, 0.25], castShadow: false, receiveShadow: true,
      });
    }
    const showsSide = [[1, 0], [0, 1]].some(([dx, dz]) => !dungeon.wallSet.has(tileKey(wall.x + dx, wall.z + dz)));
    if (palette.skirt && showsSide) {
      builderFor(wall.rooms).addBox(palette.skirt, [1, 1.3, 1], [wall.x + 0.5, -1.15, wall.z + 0.5], { castShadow: false });
    }
  }
  if (palette.around) addSurroundings(builderFor([]), palette.around, bounds);

  // Per-room template plans become props and lights.
  for (const room of dungeon.rooms) {
    const builder = builderFor([room.id]);
    const plan = plans.get(room.id);
    const rng = new RNG(deriveSeed(dungeon.seed, 'room-props', dungeon.depth, room.id));
    const flameSlots = [];
    const coldAccents = [];
    const lamps = [];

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

    for (const prop of plan.props) {
      if (prop.light) lamps.push({ x: prop.x, z: prop.z, ...prop.light });
    }
    lightsByRoom.set(room.id, { flameSlots, coldAccents, lamps });
  }

  const drifting = palette.around?.drifts ? materials.get(palette.around.material).map : null;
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
  // Painted furniture, one or two meshes for each room, and one or two for the corridors.
  const paints = { solid: solidMaterial(), glow: glowMaterial() };
  const turning = []; // { mesh, speed }
  const addPainted = (group, shapes, [x, z] = [0, 0]) => {
    for (const [paintName, geometry] of Object.entries(shapes)) {
      if (!geometry) continue;
      const mesh = new THREE.Mesh(geometry.toNonIndexed(), paints[paintName]);
      geometry.dispose();
      mesh.position.set(x, 0, z);
      mesh.castShadow = paintName === 'solid';
      mesh.receiveShadow = mesh.castShadow;
      group.add(mesh);
      meshes.push(mesh);
    }
    return group.children;
  };
  const places = [
    ...[...plans.values()].map(({ roomId, props }) => ({ rooms: [roomId], props })), { rooms: [], props: [] },
  ];
  for (const { rooms, props } of places) {
    const pieces = props.filter(({ type }) => FURNITURE.includes(type));
    const edges = open.filter((wall) => wall.rooms.join() === rooms.join());
    if (pieces.length + edges.length === 0) continue;
    const group = new THREE.Group();
    group.name = `Furniture:${rooms.join()}`;
    addPainted(group, furnish(pieces.filter(({ type }) => !TURNING[type]), edgePieces(edges, dungeon)));
    for (const piece of pieces.filter(({ type }) => TURNING[type])) {
      const own = new THREE.Group();
      group.add(own);
      for (const mesh of addPainted(own, furnish([{ ...piece, x: 0, z: 0 }]), [piece.x, piece.z])) {
        turning.push({ mesh, speed: TURNING[piece.type] });
      }
    }
    propCount += pieces.length;
    root.add(group);
    if (rooms.length === 0) continue;
    group.visible = false;
    roomParts.push({ rooms, group });
  }
  const cutaway = new WallCutaway({
    tallWalls: tallWalls.flatMap((wall) => {
      const { edge, wall: plain, upper, every, cap } = styleOfWall(wall);
      if (edge !== 'wall') return [];
      return [{ ...wall, wall: (wall.x + wall.z) % every === 0 ? upper : plain, cap }];
    }),
    materials,
    parent: root,
  });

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
    /** What moves by itself: the sea, and the carousel. */
    animate(time) {
      for (const { mesh, speed } of turning) mesh.rotation.y = time * speed;
      drifting?.offset.set((time * 0.012) % 1, Math.sin(time * 0.35) * 0.02);
    },
    hiddenRooms: () => dungeon.rooms.map(({ id }) => id).filter((id) => !seenRooms.has(id)),
    dispose() {
      for (const mesh of meshes) mesh.geometry.dispose();
      cutaway.dispose();
      for (const material of Object.values(paints)) material.dispose();
    },
  };
}
