import * as THREE from 'three';
import { RNG } from '../core/rng.js';
import { StaticMeshBuilder } from './geometry.js';
import {
  addBanner,
  addBarrel,
  addBones,
  addCellBars,
  addCobweb,
  addCrate,
  addFloorSlab,
  addPillar,
  addPuddle,
  addRubble,
  addWallBlock,
} from './props.js';

export const TEST_ROOM = Object.freeze({
  width: 12,
  depth: 9,
  wallHeight: 2.6,
  wallThickness: 0.45,
});

/**
 * Hand-built room used until T13 replaces it with the generated dungeon.
 * Interior spans x [-6, 6], z [-4.5, 4.5]; y = 0 is the floor surface.
 */
export function createTestRoom(materials) {
  const rng = new RNG('test-room');
  const builder = new StaticMeshBuilder(materials);
  const colliders = [];
  const { width, depth, wallHeight, wallThickness } = TEST_ROOM;
  const halfW = width / 2;
  const halfD = depth / 2;
  const wallZ = halfD + wallThickness / 2;
  const wallX = halfW + wallThickness / 2;

  // Floor slab extends beneath the walls.
  addFloorSlab(builder, width + wallThickness * 2, depth + wallThickness * 2, {
    uvScale: [width / 4, depth / 4],
  });

  // Full-height far walls (away from the camera).
  addWallBlock(builder, {
    x: 0,
    z: -wallZ,
    width: width + wallThickness * 2,
    height: wallHeight,
    depth: wallThickness,
  });
  addWallBlock(builder, {
    x: -wallX,
    z: 0,
    width: depth,
    height: wallHeight,
    depth: wallThickness,
    rotationY: Math.PI / 2,
  });

  // Camera-facing walls are low stubs so the room is always visible. T15
  // replaces these with dynamic cut-away segments for generated rooms.
  addWallBlock(builder, {
    x: wallX,
    z: 0,
    width: depth,
    height: 0.34,
    depth: wallThickness,
    rotationY: Math.PI / 2,
    cap: false,
  });
  addWallBlock(builder, {
    x: 0,
    z: wallZ,
    width,
    height: 0.34,
    depth: wallThickness,
    cap: false,
  });

  // Pillars.
  for (const [x, z] of [[-3.9, -2.5], [-3.9, 2.35], [3.9, 2.35]]) {
    colliders.push(addPillar(builder, x, z));
  }
  // The back-right pillar slot is occupied by the cell instead.
  colliders.push(addCellBars(builder, 3.75, -4.2, { width: 3.2, height: 2.05, depth: 0.46 }));

  // Banner and cobwebs on the back wall.
  addBanner(builder, -0.35, 1.55, -4.46, { width: 1.15, height: 1.9 });
  addCobweb(builder, -5.2, 2.05, -4.44, { size: 2.2 });
  addCobweb(builder, 1.35, 2.22, -4.44, { size: 1.25 });

  // Crates, including one stacked pair.
  colliders.push(addCrate(builder, 1.55, 2.65, { size: 1.1, rotation: 0.04 }));
  addCrate(builder, 1.55, 2.65, { size: 0.8, rotation: 0.32, baseY: 1.1, collider: false });
  colliders.push(addCrate(builder, 0.25, 3.0, { size: 0.9, rotation: -0.16 }));

  // Barrels.
  colliders.push(addBarrel(builder, -0.95, 3.35, { scale: 1 }));
  colliders.push(addBarrel(builder, 2.95, 3.05, { scale: 0.9, rotation: 0.4 }));
  colliders.push(addBarrel(builder, -4.85, 3.15, { scale: 0.82, rotation: -0.5 }));

  // Rubble, bones, and a firelight-catching puddle.
  addRubble(builder, 4.95, 3.15, { rng, count: 9, radius: 0.72 });
  addRubble(builder, -4.95, -0.65, { rng, count: 6, radius: 0.55 });
  addBones(builder, -1.95, -0.95, { rng, rotationY: 0.45 });
  addBones(builder, 3.25, 0.65, { rng, rotationY: -0.7 });
  addPuddle(builder, -2.15, 1.2, { radius: 1.25, scaleX: 1.45, scaleZ: 0.9, rotation: 0.2 });

  const root = new THREE.Group();
  root.name = 'TestRoom';

  const { meshes } = builder.build(root, 'TestRoomStatic');

  // Temporary light rig until T07 introduces the torch and lit room flames.
  const lights = new THREE.Group();
  lights.name = 'TemporaryLights';
  lights.add(new THREE.AmbientLight(0x8b98b0, 2.05));
  const key = new THREE.DirectionalLight(0xffd3a0, 4.4);
  key.position.set(6, 10, 5);
  lights.add(key);
  const cold = new THREE.DirectionalLight(0x6e8fc4, 1.35);
  cold.position.set(-7, 5, -4);
  lights.add(cold);
  root.add(lights);

  let triangles = 0;
  for (const mesh of meshes) {
    triangles += mesh.geometry.getAttribute('position').count / 3;
  }

  root.userData = {
    colliders,
    staticMeshes: meshes.length,
    staticTriangles: triangles,
    propCount: builder.addedCount,
  };

  return root;
}
