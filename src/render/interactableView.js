import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { fixturesOf } from './fixtures.js';
import { requireIsHidden } from './hidden.js';
import { glowMaterial, solidMaterial } from './paint.js';

function mergedBoxes(specs) {
  const geometries = specs.map(({ size, position, rotation = [0, 0, 0] }) => {
    const geometry = new THREE.BoxGeometry(size[0], size[1], size[2]);
    const matrix = new THREE.Matrix4().compose(
      new THREE.Vector3(position[0], position[1], position[2]),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rotation[0], rotation[1], rotation[2])),
      new THREE.Vector3(1, 1, 1),
    );
    geometry.applyMatrix4(matrix);
    return geometry;
  });
  const merged = mergeGeometries(geometries, false);
  for (const geometry of geometries) geometry.dispose();
  return merged;
}

function makeMergedBoxes(material, specs, { castShadow = true } = {}) {
  const mesh = new THREE.Mesh(mergedBoxes(specs), material);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  return mesh;
}

function makeBox(material, size, position, { rotation = [0, 0, 0], castShadow = true } = {}) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(size[0], size[1], size[2]), material);
  mesh.position.set(position[0], position[1], position[2]);
  mesh.rotation.set(rotation[0], rotation[1], rotation[2]);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  return mesh;
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
}

/**
 * Three.js view for doors, chests, and stairs. Reads plain state
 * from InteractableSystem each frame and animates open progress.
 */
export class InteractableView {
  /** `isHidden` tells whether a point { x, z } is in a room nobody has seen. `look` is the floor's. */
  constructor({ system, materials, scene, isHidden, look = 'dungeon' }) {
    this.system = system;
    this.isHidden = requireIsHidden(isHidden, 'InteractableView');
    this.materials = materials;
    this.group = new THREE.Group();
    this.group.name = 'Interactables';
    this.doorViews = [];
    this.chestViews = [];
    this.stairsGroup = null;
    if (scene) scene.add(this.group);
    if (!system || system.fixture) return;

    this.fixtures = fixturesOf(look);
    this.paints = this.fixtures && { solid: solidMaterial(), glow: glowMaterial() };
    const mat = {
      wood: materials.get('wood'),
      iron: materials.get('iron'),
      gold: materials.get('gold'),
      stoneLight: materials.get('stoneLight'),
      stoneWall: materials.get('stoneWall'),
      stoneDark: materials.get('stoneDark'),
    };

    for (const door of system.doors.filter(({ edge }) => !edge)) this.doorViews.push(this.#buildDoor(door, mat));
    for (const chest of system.chests) this.chestViews.push(this.#buildChest(chest, mat));
    if (system.stairs) this.#buildStairs(system.stairs, mat);
    this.sync();
  }

  /** Painted shapes as one or two meshes in a group. */
  #painted({ solid, glow }) {
    const group = new THREE.Group();
    for (const [name, geometry] of [['solid', solid], ['glow', glow]]) {
      if (!geometry) continue;
      const mesh = new THREE.Mesh(geometry, this.paints[name]);
      mesh.castShadow = name === 'solid';
      mesh.receiveShadow = mesh.castShadow;
      group.add(mesh);
    }
    return group;
  }

  #buildDoor(door, mat) {
    const group = new THREE.Group();
    group.name = `DoorView:${door.id}`;
    const panel = new THREE.Group();
    const width = door.width;
    const height = 2.0;
    const thickness = 0.14;
    let lockPosition;
    let openAngle = -1.85;

    if (this.fixtures) {
      const vertical = door.orientation === 'vertical';
      group.position.set(door.x - (vertical ? 0 : width / 2), 0, door.z - (vertical ? width / 2 : 0));
      const leaf = this.#painted(this.fixtures.door(width));
      if (vertical) leaf.rotation.y = -Math.PI / 2;
      panel.add(leaf);
      lockPosition = vertical ? [0.1, 1.05, width / 2 - 0.05] : [width / 2 - 0.05, 1.05, 0.1];
    } else if (door.orientation === 'vertical') {
      group.position.set(door.x, 0, door.z - width / 2);
      panel.add(makeBox(mat.wood, [thickness, height, width - 0.1], [0, height / 2, width / 2]));
      panel.add(makeMergedBoxes(mat.iron, [0.5, 1.55].map((y) => ({
        size: [thickness + 0.05, 0.11, width - 0.18],
        position: [0, y, width / 2],
      }))));
      lockPosition = [0.1, 1.05, width - 0.22];
    } else {
      group.position.set(door.x - width / 2, 0, door.z);
      panel.add(makeBox(mat.wood, [width - 0.1, height, thickness], [width / 2, height / 2, 0]));
      panel.add(makeMergedBoxes(mat.iron, [0.5, 1.55].map((y) => ({
        size: [width - 0.18, 0.11, thickness + 0.05],
        position: [width / 2, y, 0],
      }))));
      lockPosition = [width - 0.22, 1.05, 0.1];
    }

    const lock = makeBox(mat.gold, [0.22, 0.28, 0.2], lockPosition, { castShadow: false });
    lock.name = 'DoorLock';
    panel.add(lock);
    group.add(panel);
    this.group.add(group);
    return { entity: door, group, panel, lock, openAngle };
  }

  #buildChest(chest, mat) {
    const group = new THREE.Group();
    group.name = `ChestView:${chest.id}`;
    group.position.set(chest.x, 0, chest.z);
    group.rotation.y = chest.rotation ?? 0;

    if (this.fixtures) {
      const lid = this.#painted(this.fixtures.lid());
      lid.position.set(0, 0.55, -0.31);
      group.add(this.#painted(this.fixtures.crate()), lid);
      this.group.add(group);
      return { entity: chest, group, lid };
    }

    group.add(makeBox(mat.wood, [0.9, 0.52, 0.62], [0, 0.31, 0]));
    group.add(makeMergedBoxes(mat.iron, [0.16, 0.45].map((y) => ({
      size: [0.94, 0.075, 0.66],
      position: [0, y, 0],
    }))));

    const lid = new THREE.Group();
    lid.position.set(0, 0.57, -0.31);
    lid.add(makeBox(mat.wood, [0.94, 0.2, 0.66], [0, 0.1, 0.31]));
    lid.add(makeBox(mat.iron, [0.98, 0.07, 0.7], [0, 0.06, 0.31]));
    lid.add(makeBox(mat.gold, [0.16, 0.16, 0.05], [0, 0.0, 0.65], { castShadow: false }));
    group.add(lid);
    this.group.add(group);
    return { entity: chest, group, lid };
  }

  #buildStairs(stairs, mat) {
    const group = new THREE.Group();
    group.name = 'StairsView';
    group.position.set(stairs.x, 0, stairs.z);

    if (this.fixtures) {
      group.add(this.#painted(this.fixtures.stairs()));
      this.group.add(group);
      this.stairsGroup = group;
      return;
    }

    // Dark stairwell with five descending steps and low side rails (merged by material).
    group.add(makeBox(mat.stoneDark, [1.72, 0.04, 1.72], [0, 0.025, 0], { castShadow: false }));
    const lightSpecs = [];
    const wallSpecs = [];
    for (let i = 0; i < 5; i += 1) {
      const spec = { size: [1.55, 0.09, 0.31], position: [0, 0.38 - i * 0.082, -0.62 + i * 0.31] };
      if (i % 2 === 0) lightSpecs.push(spec);
      else wallSpecs.push(spec);
    }
    for (const side of [-1, 1]) {
      wallSpecs.push({ size: [0.14, 0.56, 1.8], position: [side * 0.92, 0.28, 0] });
    }
    lightSpecs.push({ size: [1.85, 0.12, 0.16], position: [0, 0.06, -0.9] });
    group.add(makeMergedBoxes(mat.stoneLight, lightSpecs));
    group.add(makeMergedBoxes(mat.stoneWall, wallSpecs));
    this.group.add(group);
    this.stairsGroup = group;
  }

  dispose() {
    if (this.group.parent) this.group.parent.remove(this.group);
    this.group.traverse((object) => object.geometry?.dispose());
    for (const material of Object.values(this.paints ?? {})) material.dispose();
    this.doorViews = [];
    this.chestViews = [];
  }

  sync() {
    for (const view of this.doorViews) {
      const door = view.entity;
      const progress = door.state === 'closed' || door.state === 'locked' ? 0 : door.openProgress;
      view.panel.rotation.y = view.openAngle * easeOutCubic(progress);
      view.lock.visible = door.locked;
    }
    for (const view of this.chestViews) {
      const chest = view.entity;
      view.group.visible = !this.isHidden(chest);
      view.lid.rotation.x = -1.9 * easeOutCubic(chest.openProgress);
    }
    if (this.stairsGroup) this.stairsGroup.visible = !this.isHidden(this.system.stairs);
  }
}
