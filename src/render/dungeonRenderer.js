import * as THREE from 'three';
import { RNG, deriveSeed } from '../core/rng.js';
import { tileKey } from '../world/dungeon.js';
import { planRoom, summarizePlan } from '../world/templates.js';
import { themeDecalFor, themeMaterialNames } from '../world/themes.js';
import { WallCutaway } from './cutaway.js';
import { StaticMeshBuilder } from './geometry.js';
import {
  addBanner,
  addBarrel,
  addBonePile,
  addBones,
  addBrazier,
  addCellBars,
  addCobweb,
  addCrate,
  addFloorGrate,
  addForgeBed,
  addPillar,
  addPuddle,
  addRubble,
} from './props.js';

function shrinkRange(min, max, shrink) {
  if (max - min > shrink * 2 + 0.5) return [min + shrink, max - shrink];
  return [(min + max) / 2, (min + max) / 2];
}

function addWallGeometry(builder, colliders, tallWalls, wall, floorMap, palette) {
  // Every wall has a low, always-visible base. Far walls (north/west of a
  // room) also get a tall instanced extension that the cut-away controller can
  // lower when it stands between the camera and the hero.
  const hasFloorSouth = floorMap.has(tileKey(wall.x, wall.z + 1));
  const hasFloorEast = floorMap.has(tileKey(wall.x + 1, wall.z));
  const hasFloorNorth = floorMap.has(tileKey(wall.x, wall.z - 1));
  const hasFloorWest = floorMap.has(tileKey(wall.x - 1, wall.z));
  const tall = (hasFloorSouth || hasFloorEast) && !(hasFloorNorth || hasFloorWest);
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
  if (tall) tallWalls.push({ x: wall.x, z: wall.z });
  colliders.push({
    type: 'box',
    x: cx,
    z: cz,
    halfX: 0.5,
    halfZ: 0.5,
    tag: tall ? 'wall-tall' : 'wall-low',
  });
}

/**
 * Build the visible floor, walls, props, brazier lights, and collision shapes
 * for a generated dungeon from the room-template plans.
 */
export function buildDungeonWorld({ dungeon, materials }) {
  const builder = new StaticMeshBuilder(materials);
  const colliders = [];
  const lightsByRoom = new Map();
  const plans = new Map();
  const tallWalls = [];
  const theme = dungeon.theme;
  const palette = themeMaterialNames(theme);
  const roomFlameTint = theme.id === 'oldHalls' ? null : theme.flameTint;

  // Floor slabs for every room and corridor.
  for (const room of dungeon.rooms) {
    builder.addBox(palette.floor, [room.width, 0.5, room.depth], [room.cx, -0.25, room.cz], {
      uvScale: [room.width / 4, room.depth / 4],
      castShadow: false,
      receiveShadow: true,
    });
  }
  for (const corridor of dungeon.corridors) {
    builder.addBox(palette.floor, [corridor.width, 0.5, corridor.depth], [
      corridor.x + corridor.width / 2,
      -0.25,
      corridor.z + corridor.depth / 2,
    ], {
      uvScale: [corridor.width / 4, corridor.depth / 4],
      castShadow: false,
      receiveShadow: true,
    });
  }

  for (const wall of dungeon.walls) addWallGeometry(builder, colliders, tallWalls, wall, dungeon.floorMap, palette);

  // Per-room template plans become props, lights, and gameplay slots.
  for (const room of dungeon.rooms) {
    const plan = planRoom(room, dungeon);
    plans.set(room.id, plan);
    const rng = new RNG(deriveSeed(dungeon.seed, 'room-props', dungeon.depth, room.id));
    const flameSlots = [];
    const coldAccents = [];

    for (let i = 0; i < plan.torchSpots.length; i += 1) {
      const spot = plan.torchSpots[i];
      const brazier = addBrazier(builder, spot.x, spot.z, {
        height: 0.95,
        rotation: 0.4 + room.id * 0.7 + i * 1.3,
      });
      colliders.push(brazier.collider);
      flameSlots.push({ ...brazier.flame, scale: brazier.flame.scale * (spot.scale ?? 1) });
    }

    const addAccent = (accent) => {
      const baseKind = accent.kind ?? 'rune';
      const kind = theme.id !== 'oldHalls' && baseKind === 'rune' ? theme.coldKind : baseKind;
      const decal = themeDecalFor(theme, kind);
      builder.addCircle(decal.material, decal.radius, 24, [accent.x, 0.022, accent.z], {
        kind: 'basic',
        rotation: [-Math.PI / 2, 0, 0],
        castShadow: false,
        receiveShadow: false,
        renderOrder: 2,
      });
      const lightAccent = { ...accent, kind };
      if (theme.id !== 'oldHalls' && lightAccent.y === undefined) {
        if (kind === 'moon') lightAccent.y = 1.2;
        else if (kind === 'forge') lightAccent.y = 0.42;
      }
      coldAccents.push(lightAccent);
    };
    if (plan.coldAccent) addAccent(plan.coldAccent);
    for (const accent of plan.themeAccents ?? []) addAccent(accent);

    for (const prop of plan.props) {
      switch (prop.type) {
        case 'pillar': {
          const collider = addPillar(builder, prop.x, prop.z, {
            height: prop.height ?? 2.6,
            size: prop.size ?? 0.8,
            material: palette.wall,
            capMaterial: palette.cap,
          });
          colliders.push(collider);
          break;
        }
        case 'crate': {
          const collider = addCrate(builder, prop.x, prop.z, {
            size: prop.size ?? 1,
            rotation: prop.rotation ?? 0,
          });
          if (collider) colliders.push(collider);
          break;
        }
        case 'barrel': {
          const collider = addBarrel(builder, prop.x, prop.z, {
            scale: prop.size ?? 1,
            rotation: prop.rotation ?? 0,
          });
          colliders.push(collider);
          break;
        }
        case 'cell': {
          const collider = addCellBars(builder, prop.x, prop.z, {
            width: prop.width,
            height: prop.height,
            rotationY: prop.rotationY ?? 0,
            material: palette.wall,
          });
          colliders.push(collider);
          break;
        }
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
        case 'grate':
          addFloorGrate(builder, prop.x, prop.z, {
            size: prop.size ?? 0.95,
            rotation: prop.rotation ?? 0,
          });
          break;
        case 'bonePile':
          addBonePile(builder, prop.x, prop.z, {
            rng,
            rotationY: prop.rotationY ?? 0,
          });
          break;
        case 'forgeBed':
          addForgeBed(builder, prop.x, prop.z, {
            size: prop.size ?? 0.95,
            rotation: prop.rotation ?? 0,
          });
          break;
        default:
          break;
      }
    }

    lightsByRoom.set(room.id, { flameSlots, coldAccents, flameTint: roomFlameTint });
  }

  // Guarantee at least one swinging blade and one spike plate on every floor.
  const allTrapSlots = [...plans.values()].flatMap((plan) => plan.trapSlots);
  if (allTrapSlots.length > 0) {
    if (!allTrapSlots.some((slot) => slot.type === 'blade')) allTrapSlots[0].type = 'blade';
    if (!allTrapSlots.some((slot) => slot.type === 'spikes')) allTrapSlots[allTrapSlots.length - 1].type = 'spikes';
  }

  const root = new THREE.Group();
  root.name = 'DungeonWorld';
  const { meshes } = builder.build(root, 'DungeonStatic');
  const cutaway = new WallCutaway({ tallWalls, materials, parent: root });

  let staticTriangles = 0;
  for (const mesh of meshes) staticTriangles += mesh.geometry.getAttribute('position').count / 3;

  const bounds = { ...dungeon.bounds };
  const [camMinX, camMaxX] = shrinkRange(bounds.minX, bounds.maxX, 2.5);
  const [camMinZ, camMaxZ] = shrinkRange(bounds.minZ, bounds.maxZ, 2);
  const startRoom = dungeon.rooms[dungeon.startRoomId];

  return {
    group: root,
    theme,
    colliders,
    lightsByRoom,
    plans,
    cutaway,
    planSummaries: [...plans.values()].map(summarizePlan),
    bounds,
    cameraBounds: { minX: camMinX, maxX: camMaxX, minZ: camMinZ, maxZ: camMaxZ },
    start: { x: startRoom.cx, z: startRoom.cz },
    staticMeshes: meshes.length,
    staticTriangles,
    propCount: builder.addedCount,
  };
}
