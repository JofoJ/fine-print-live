import * as THREE from 'three';
import { RNG, deriveSeed } from '../core/rng.js';
import { STATION_SIZE, summarizePlan } from '../world/templates.js';
import { WallCutaway } from './cutaway.js';
import { StaticMeshBuilder } from './geometry.js';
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

const PALETTE = Object.freeze({
  wall: 'stoneWall',
  cap: 'stoneLight',
  floor: 'flagstone',
  rubble: ['stoneWall', 'stoneDark', 'stoneLight'],
});

function shrinkRange(min, max, shrink) {
  if (max - min > shrink * 2 + 0.5) return [min + shrink, max - shrink];
  return [(min + max) / 2, (min + max) / 2];
}

function addWallGeometry(builder, wall) {
  // Every wall has a low, always-visible base. The tall extension on far walls
  // belongs to the cut-away controller.
  const cx = wall.x + 0.5;
  const cz = wall.z + 0.5;

  builder.addBox(PALETTE.wall, [1, 0.8, 1], [cx, 0.4, cz], {
    uvScale: [0.5, 0.4],
    castShadow: true,
    receiveShadow: true,
  });
  builder.addBox(PALETTE.cap, [1.05, 0.1, 1.05], [cx, 0.85, cz], {
    castShadow: false,
    receiveShadow: true,
  });
}

/**
 * Build the visible floor, walls, props and brazier lights for a generated
 * dungeon from its floor layout.
 */
export function buildDungeonWorld({ dungeon, layout, materials }) {
  const builder = new StaticMeshBuilder(materials);
  const lightsByRoom = new Map();
  const { plans, tallWalls, bounds } = layout;

  // Floor slabs for every room and corridor.
  for (const room of dungeon.rooms) {
    builder.addBox(PALETTE.floor, [room.width, 0.5, room.depth], [room.cx, -0.25, room.cz], {
      uvScale: [room.width / 4, room.depth / 4],
      castShadow: false,
      receiveShadow: true,
    });
  }
  for (const corridor of dungeon.corridors) {
    builder.addBox(PALETTE.floor, [corridor.width, 0.5, corridor.depth], [
      corridor.x + corridor.width / 2,
      -0.25,
      corridor.z + corridor.depth / 2,
    ], {
      uvScale: [corridor.width / 4, corridor.depth / 4],
      castShadow: false,
      receiveShadow: true,
    });
  }

  for (const wall of dungeon.walls) addWallGeometry(builder, wall);

  // Per-room template plans become props and lights.
  for (const room of dungeon.rooms) {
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
            material: PALETTE.wall,
            capMaterial: PALETTE.cap,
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
            material: PALETTE.wall,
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
            materials: PALETTE.rubble,
          });
          break;
        default:
          break;
      }
    }

    // A plain box for each station.
    for (const { x, z, facing } of plan.stations) {
      builder.addBox('wood', [STATION_SIZE.width, 0.8, STATION_SIZE.depth], [x, 0.4, z], {
        rotation: [0, facing, 0],
      });
    }

    lightsByRoom.set(room.id, { flameSlots, coldAccents });
  }

  const root = new THREE.Group();
  root.name = 'DungeonWorld';
  const { meshes } = builder.build(root, 'DungeonStatic');
  const cutaway = new WallCutaway({ tallWalls, materials, parent: root });

  let staticTriangles = 0;
  for (const mesh of meshes) staticTriangles += mesh.geometry.getAttribute('position').count / 3;

  const [camMinX, camMaxX] = shrinkRange(bounds.minX, bounds.maxX, 2.5);
  const [camMinZ, camMaxZ] = shrinkRange(bounds.minZ, bounds.maxZ, 2);

  return {
    group: root,
    lightsByRoom,
    cutaway,
    planSummaries: [...plans.values()].map(summarizePlan),
    cameraBounds: { minX: camMinX, maxX: camMaxX, minZ: camMinZ, maxZ: camMaxZ },
    staticMeshes: meshes.length,
    staticTriangles,
    propCount: builder.addedCount,
  };
}
