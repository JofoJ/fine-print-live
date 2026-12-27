// The small life of the Glasshouse: motes that shine, over the halls. They go about as they like, and
// make room for whoever comes by. No rule knows of them, as of all that is in floorLife.js.

import * as THREE from 'three';
import { merged, paint } from './paint.js';

const MOTES = 60;
const SHY = 2.4; // metres

/** The kinds of life as FloorLife makes them. */
export const gardenLife = [class Motes {
  constructor({ group, dungeon, rng, glow }) {
    const tiles = [...dungeon.floorMap].filter(([, { type }]) => type === 'corridor').map(([key]) => key.split(',').map(Number));
    this.motes = Array.from({ length: tiles.length ? MOTES : 0 }, () => {
      const [x, z] = rng.pick(tiles);
      return { x: x + 0.5, z: z + 0.5, high: rng.float(0.7, 2.6), at: rng.float(0, 60), pace: rng.float(0.25, 0.6), away: 0 };
    });
    this.mesh = new THREE.InstancedMesh(merged([paint(new THREE.OctahedronGeometry(0.036), 0xd8ff9a, [0, 0, 0])]), glow, Math.max(1, this.motes.length));
    this.mesh.name = 'Motes';
    this.mesh.count = this.motes.length;
    this.mesh.frustumCulled = false;
    group.add(this.mesh);
    this.at = new THREE.Object3D();
  }

  sync({ bodies }, dt, time) {
    this.motes.forEach((mote, i) => {
      const t = time * mote.pace + mote.at;
      const [x, z] = [mote.x + Math.sin(t) * 1.1 + Math.sin(t * 0.37) * 0.6, mote.z + Math.cos(t * 0.8) * 1.1];
      const near = bodies.some((body) => Math.hypot(body.x - x, body.z - z) < SHY);
      mote.away += ((near ? 1 : 0) - mote.away) * Math.min(1, dt * 2);
      this.at.position.set(x, mote.high + mote.away * 0.9 + Math.sin(t * 1.7) * 0.18, z);
      this.at.scale.setScalar(0.35 + 0.65 * Math.max(0, Math.sin(t * 2.3)));
      this.at.updateMatrix();
      this.mesh.setMatrixAt(i, this.at.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}];
