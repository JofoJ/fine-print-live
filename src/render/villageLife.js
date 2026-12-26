// What goes about in the lanes of Holding Over and belongs to somebody: hens, which have been let out of the
// monitors, and sheep, which are lost, and are not worried about it. They keep out of any room there could be a
// fight in, step aside for whoever comes, and come back to where they were.

import * as THREE from 'three';
import { tileKey } from '../world/dungeon.js';
import { box, cone, merged, paint } from './paint.js';

/** They are small, there are twenty of them and each throws a shadow, so they are made of less than furniture is. */
const ball = (color, radius, at, scale = [1, 1, 1]) => paint(new THREE.SphereGeometry(radius, 7, 5).scale(...scale), color, at);
const rod = (color, radius, height, at) => paint(new THREE.CylinderGeometry(radius, radius, height, 5), color, at);

const KINDS = Object.freeze({
  hens: {
    count: 14, roams: 1.6, shy: 1.7, pace: 1.5, colors: [0xffffff, 0xc07848, 0xe8d0a8, 0x8a5a3c],
    shape: () => [
      ball(0xe8e0d0, 0.15, [0, 0.24, -0.02], [0.85, 0.9, 1.25]), ball(0xe8e0d0, 0.085, [0, 0.4, 0.15]), ball(0xe8e0d0, 0.09, [0, 0.33, -0.2], [0.6, 1.3, 0.7]), cone(0xe8a030, 0.03, 0.08, [0, 0.39, 0.25], [Math.PI / 2, 0, 0]),
      ball(0xd03a34, 0.04, [0, 0.49, 0.14], [0.5, 1, 1.2]), ...[-0.05, 0.05].map((x) => rod(0xe8a030, 0.012, 0.14, [x, 0.07, 0])),
    ],
  },
  sheep: {
    count: 7, roams: 2.4, shy: 2.1, pace: 0.8, colors: [0xffffff, 0xf4ecdc, 0xe8e4e0],
    shape: () => [
      ball(0xf4efe2, 0.34, [0, 0.52, -0.06], [0.9, 0.85, 1.25]), ...[[-0.14, 0.7, 0.12], [0.14, 0.72, -0.1], [0, 0.76, -0.28], [-0.16, 0.64, -0.3], [0.18, 0.6, 0.16]].map((at) => ball(0xfffaf0, 0.17, at)),
      ball(0x4a4048, 0.14, [0, 0.7, 0.42], [0.8, 0.95, 1.2]), ball(0xfffaf0, 0.11, [0, 0.83, 0.34]), ...[-1, 1].flatMap((s) => [ball(0x4a4048, 0.06, [s * 0.15, 0.75, 0.36], [1.5, 0.5, 0.7]), ...[-0.24, 0.16].map((z) => rod(0x4a4048, 0.04, 0.3, [s * 0.15, 0.15, z]))]),
      box(0xe2a23c, [0.12, 0.08, 0.02], [0.17, 0.68, 0.36]), // a tag from the props department
    ],
  },
});

/** Open tiles with open ground about them, out in the country and in the towns, that nothing stands on. */
function grazing(dungeon, taken) {
  const isFree = (x, z) => {
    const tile = dungeon.floorMap.get(tileKey(x, z));
    return Boolean(tile) && !taken.has(tileKey(x, z)) && (tile.type === 'corridor' || dungeon.rooms[tile.id].kind === 'safe');
  };
  const towns = dungeon.world?.towns ?? [];
  const nearTown = (x, z) => towns.some((town) => x > town.x - 9 && z > town.z - 9 && x < town.x + town.rows[0].length + 9 && z < town.z + town.rows.length + 9);
  return [...dungeon.floorMap.keys()].map((key) => key.split(',').map(Number))
    .filter(([x, z]) => [-1, 0, 1].every((dz) => [-1, 0, 1].every((dx) => isFree(x + dx, z + dz)))).map(([x, z]) => ({ x: x + 0.5, z: z + 0.5, isNear: nearTown(x, z) }));
}

class Flock {
  constructor({ group, dungeon, rng, solid }, name, taken) {
    this.kind = KINDS[name];
    const all = grazing(dungeon, taken);
    const near = all.filter(({ isNear }) => isNear);
    const from = near.length > 40 ? near : all;
    this.each = [];
    for (let i = 0; i < this.kind.count && from.length > 0; i += 1) {
      const home = rng.pick(from);
      this.each.push({ home, x: home.x, z: home.z, turn: rng.float(0, 6.28), at: rng.float(0, 40), step: 0 });
    }
    this.mesh = new THREE.InstancedMesh(merged(this.kind.shape()), solid, Math.max(1, this.each.length));
    this.mesh.name = name;
    this.mesh.count = this.each.length;
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    this.each.forEach((_, i) => this.mesh.setColorAt(i, new THREE.Color(rng.pick(this.kind.colors))));
    group.add(this.mesh);
    this.at = new THREE.Object3D();
  }

  sync({ bodies }, dt) {
    const { roams, shy, pace } = this.kind;
    this.each.forEach((one, i) => {
      one.at += dt;
      const { home } = one;
      // Off to one side or another of where it lives, and a while to think in between.
      const spell = Math.floor(one.at / 5);
      const way = Math.sin(spell * 12.9 + i * 4.7) * 9;
      let to = one.at % 5 < 2.2 ? { x: home.x + Math.sin(way) * roams * 0.5, z: home.z + Math.cos(way) * roams * 0.5 } : one;
      let speed = pace * 0.45;
      for (const { x, z } of bodies) {
        const far = Math.hypot(one.x - x, one.z - z);
        if (far >= shy || Math.hypot(one.x - home.x, one.z - home.z) >= roams * 1.6) continue;
        to = { x: one.x + (one.x - x) / (far || 1), z: one.z + (one.z - z) / (far || 1) };
        speed = pace * 1.6;
      }
      const [dx, dz] = [to.x - one.x, to.z - one.z];
      const far = Math.hypot(dx, dz);
      const goes = far > 0.06;
      if (goes) {
        const by = Math.min(far, speed * dt);
        one.x += (dx / far) * by;
        one.z += (dz / far) * by;
        one.step += by;
        const wanted = Math.atan2(dx, dz);
        one.turn += Math.atan2(Math.sin(wanted - one.turn), Math.cos(wanted - one.turn)) * Math.min(1, dt * 7);
      }
      const pecks = !goes && Math.sin(one.at * 0.9 + i) > 0.25 ? 0.35 + 0.3 * Math.sin(one.at * 7) : 0;
      this.at.position.set(one.x, goes ? Math.abs(Math.sin(one.step * 11)) * 0.045 : 0, one.z);
      this.at.rotation.set(Math.max(0, pecks) * (roams > 2 ? 0.4 : 1), one.turn, goes ? Math.sin(one.step * 11) * 0.07 : 0, 'YXZ');
      this.at.updateMatrix();
      this.mesh.setMatrixAt(i, this.at.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** The kinds of life as FloorLife makes them. `takenTiles` is its own, for where something stands. */
export const villageLife = (takenTiles) => ['hens', 'sheep'].map((name) => class extends Flock {
  constructor(given) { super(given, name, takenTiles(given.dungeon)); }
});
