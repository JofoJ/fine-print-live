// The small life of the Giant's Kitchen, which is not all of it alive: steam off the kettle, and flour in the
// sunlight over the halls. No rule knows of either, as of all that is in floorLife.js.

import * as THREE from 'three';
import { KETTLE } from './kitchenFurniture.js';
import { ball, merged } from './paint.js';

const PUFFS = 14;
const RISE = 7; // seconds from the spout until there is nothing of it
const SPOUT = Object.freeze({ x: 7.2 * KETTLE, y: 5.8 * KETTLE, z: 2.2 * KETTLE }); // from the middle of the kettle
const MOTES = 70;

/** The kinds of life as FloorLife makes them. */
export const kitchenLife = [class Steam {
  constructor({ group, dungeon, solid }) {
    this.kettle = dungeon.halls.props.find(({ type }) => type === 'greatKettle') ?? null;
    this.own = solid.clone();
    Object.assign(this.own, { transparent: true, opacity: 0.34, depthWrite: false });
    this.own.emissive?.set(0x6a5a48);
    this.mesh = new THREE.InstancedMesh(merged([ball(0xfff6e8, 1, [0, 0, 0])]), this.own, PUFFS);
    this.mesh.name = 'Steam';
    this.mesh.count = this.kettle ? PUFFS : 0;
    this.mesh.frustumCulled = false;
    this.mesh.addEventListener('dispose', () => this.own.dispose());
    group.add(this.mesh);
    this.at = new THREE.Object3D();
  }

  sync(now, dt, time) {
    if (!this.kettle) return;
    for (let i = 0; i < PUFFS; i += 1) {
      const share = ((time / RISE) + i / PUFFS) % 1;
      const drift = Math.sin(time * 0.5 + i * 1.9) * share;
      this.at.position.set(this.kettle.x + SPOUT.x + share * 2.6 + drift, SPOUT.y + share * 6.5, this.kettle.z + SPOUT.z - share * 1.4 + drift * 0.6);
      this.at.scale.setScalar(Math.max(0.001, (0.24 + share * 1.4) * Math.min(1, share * 8) * Math.min(1, (1 - share) * 3)));
      this.at.updateMatrix();
      this.mesh.setMatrixAt(i, this.at.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}, class Flour {
  constructor({ group, dungeon, rng, glow }) {
    const tiles = [...dungeon.floorMap].filter(([, { type }]) => type === 'corridor').map(([key]) => key.split(',').map(Number));
    this.motes = Array.from({ length: tiles.length ? MOTES : 0 }, () => {
      const [x, z] = rng.pick(tiles);
      return { x: x + 0.5, z: z + 0.5, high: rng.float(0.4, 3), at: rng.float(0, 60), pace: rng.float(0.1, 0.26) };
    });
    this.mesh = new THREE.InstancedMesh(merged([ball(0xffe8b8, 0.024, [0, 0, 0])]), glow, Math.max(1, this.motes.length));
    this.mesh.name = 'Flour';
    this.mesh.count = this.motes.length;
    this.mesh.frustumCulled = false;
    group.add(this.mesh);
    this.at = new THREE.Object3D();
  }

  sync(now, dt, time) {
    this.motes.forEach(({ x, z, high, at, pace }, i) => {
      const t = time * pace + at;
      this.at.position.set(x + Math.sin(t) * 1.6, high + Math.sin(t * 1.3) * 0.5, z + Math.cos(t * 0.8) * 1.6);
      this.at.scale.setScalar(0.4 + 0.6 * Math.max(0, Math.sin(t * 3.1)));
      this.at.updateMatrix();
      this.mesh.setMatrixAt(i, this.at.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}];
