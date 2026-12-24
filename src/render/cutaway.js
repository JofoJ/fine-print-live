import * as THREE from 'three';

const SQRT1_2 = Math.SQRT1_2;
const LOW_HEIGHT = 0.8;
const TALL_EXTENSION = 1.8;
const ZERO_MATRIX = new THREE.Matrix4().makeScale(0, 0, 0);

export const CUTAWAY_CONFIG = Object.freeze({
  focusHalfWidth: 6.2,
  forwardMin: -0.75,
  forwardMax: 7.0,
  speed: 9,
});

/**
 * Pure occlusion test for a tall wall tile in front of the hero. The camera
 * looks along (-1, -1) on the XZ plane, so:
 *   s = forward distance toward the camera along (+1, +1) / sqrt(2)
 *   p = sideways distance from the camera ray along (+1, -1) / sqrt(2)
 * A wall is cut when it is in front of the hero (s > forwardMin), within the
 * room-wide focus band (|p| < focusHalfWidth), and close enough to matter.
 */
export function wallOccludesHero(wall, heroX, heroZ, config = CUTAWAY_CONFIG) {
  const dx = wall.x - heroX;
  const dz = wall.z - heroZ;
  const forward = (dx + dz) * SQRT1_2;
  const sideways = Math.abs((dx - dz) * SQRT1_2);
  return forward > config.forwardMin
    && forward < config.forwardMax
    && sideways < config.focusHalfWidth;
}

function scaledBoxUVs(geometry, u, v) {
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) * u, uv.getY(i) * v);
  uv.needsUpdate = true;
  return geometry;
}

/**
 * Instanced tall-wall extensions that lower smoothly when they stand between
 * the camera and the hero/room. Low wall bases and colliders are untouched.
 * A wall that touches only rooms, none of them seen yet, is not drawn at all.
 */
export class WallCutaway {
  constructor({ tallWalls, materials, wall = 'stoneWall', cap = 'stoneLight', parent, config = CUTAWAY_CONFIG }) {
    this.config = { ...config };
    this.walls = tallWalls.map((wall) => ({
      x: wall.x + 0.5,
      z: wall.z + 0.5,
      rooms: wall.rooms,
      cut: 1,
      target: 1,
    }));
    this.seenRooms = new Set();
    this.parent = parent;
    this.count = this.walls.length;
    this.dirty = true;
    this.lastHero = { x: 0, z: 0 };

    if (this.count === 0) {
      this.extensions = null;
      this.caps = null;
      return;
    }

    const extensionGeometry = scaledBoxUVs(new THREE.BoxGeometry(1, TALL_EXTENSION, 1), 0.5, 0.7);
    extensionGeometry.translate(0, TALL_EXTENSION / 2, 0);
    this.extensions = new THREE.InstancedMesh(extensionGeometry, materials.get(wall), this.count);
    this.extensions.name = 'TallWallExtensions';
    this.extensions.castShadow = true;
    this.extensions.receiveShadow = true;
    this.extensions.frustumCulled = false;
    this.extensions.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    const capGeometry = new THREE.BoxGeometry(1.05, 0.1, 1.05);
    capGeometry.translate(0, 0.05, 0);
    this.caps = new THREE.InstancedMesh(capGeometry, materials.get(cap), this.count);
    this.caps.name = 'TallWallCaps';
    this.caps.castShadow = false;
    this.caps.receiveShadow = true;
    this.caps.frustumCulled = false;
    this.caps.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    this.dummy = new THREE.Object3D();
    parent.add(this.extensions);
    parent.add(this.caps);
    for (let i = 0; i < this.count; i += 1) this.#writeInstance(i);
    this.extensions.instanceMatrix.needsUpdate = true;
    this.caps.instanceMatrix.needsUpdate = true;
  }

  #isHidden({ rooms }) {
    return rooms.length > 0 && !rooms.some((id) => this.seenRooms.has(id));
  }

  /** Draw the walls of a room, or stop. Each stands at once as high as it should. */
  setRoomSeen(roomId, seen) {
    if (this.seenRooms.has(roomId) === seen) return;
    if (seen) this.seenRooms.add(roomId);
    else this.seenRooms.delete(roomId);
    this.dirty = true;
  }

  #writeInstance(index) {
    if (!this.extensions || !this.caps) return;
    const wall = this.walls[index];
    if (this.#isHidden(wall)) {
      this.extensions.setMatrixAt(index, ZERO_MATRIX);
      this.caps.setMatrixAt(index, ZERO_MATRIX);
      return;
    }
    const cut = wall.cut;

    this.dummy.position.set(wall.x, LOW_HEIGHT, wall.z);
    this.dummy.scale.set(1, Math.max(cut, 0.0001), 1);
    this.dummy.rotation.set(0, 0, 0);
    this.dummy.updateMatrix();
    this.extensions.setMatrixAt(index, this.dummy.matrix);

    if (cut < 0.02) {
      this.dummy.position.set(wall.x, LOW_HEIGHT, wall.z);
      this.dummy.scale.set(0.0001, 0.0001, 0.0001);
    } else {
      this.dummy.position.set(wall.x, LOW_HEIGHT + TALL_EXTENSION * cut, wall.z);
      this.dummy.scale.set(1, 1, 1);
    }
    this.dummy.updateMatrix();
    this.caps.setMatrixAt(index, this.dummy.matrix);
  }

  /**
   * Recompute cut targets and animate toward them. With snap=true the walls
   * jump straight to their target height (boot, floor change, tests).
   */
  update(heroX, heroZ, dt = 0, { snap = false } = {}) {
    this.lastHero.x = heroX;
    this.lastHero.z = heroZ;
    if (this.count === 0) return this.getInfo();

    let changed = false;
    const step = Math.max(0, dt) * this.config.speed;
    for (let i = 0; i < this.count; i += 1) {
      const wall = this.walls[i];
      wall.target = wallOccludesHero(wall, heroX, heroZ, this.config) ? 0 : 1;
      if (snap) {
        if (wall.cut !== wall.target) {
          wall.cut = wall.target;
          changed = true;
        }
      } else if (wall.cut !== wall.target) {
        const delta = wall.target - wall.cut;
        wall.cut = Math.abs(delta) <= step ? wall.target : wall.cut + Math.sign(delta) * step;
        changed = true;
      }
      if (changed || this.dirty) this.#writeInstance(i);
    }

    if (changed || this.dirty) {
      this.extensions.instanceMatrix.needsUpdate = true;
      this.caps.instanceMatrix.needsUpdate = true;
      this.dirty = false;
    }
    return this.getInfo();
  }

  dispose() {
    for (const mesh of [this.extensions, this.caps]) {
      mesh?.geometry.dispose();
      mesh?.dispose();
    }
  }

  getTallWalls() {
    return this.walls.map((wall) => ({ x: wall.x, z: wall.z }));
  }

  getInfo() {
    let cutWalls = 0;
    let loweredWalls = 0;
    let raisedWalls = 0;
    let transitioning = 0;
    let hiddenWalls = 0;
    const cutWallIndices = [];
    for (let i = 0; i < this.count; i += 1) {
      const wall = this.walls[i];
      if (this.#isHidden(wall)) {
        hiddenWalls += 1;
        continue;
      }
      if (wall.target === 0) {
        cutWalls += 1;
        cutWallIndices.push(i);
      }
      if (wall.cut <= 0.05) loweredWalls += 1;
      else if (wall.cut >= 0.95) raisedWalls += 1;
      else transitioning += 1;
    }
    return {
      mode: 'instanced',
      tallWalls: this.count,
      cutWalls,
      loweredWalls,
      raisedWalls,
      transitioning,
      hiddenWalls,
      cutWallIndices,
      focusHalfWidth: this.config.focusHalfWidth,
      forwardMin: this.config.forwardMin,
      forwardMax: this.config.forwardMax,
      lastHero: [this.lastHero.x, this.lastHero.z],
    };
  }
}
