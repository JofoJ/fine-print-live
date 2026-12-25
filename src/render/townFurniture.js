// What Lesser Haven has of its own that the fair never owned: the bell, the hedge and Bram's
// horses. What is over one tile stands round the middle of all it covers.

import * as THREE from 'three';
import { ball, box, cone, paint, rod } from './paint.js';

const WOOD = 0x8a5a34;
const WOOD_DARK = 0x4a3526;
const STONE = 0x77747e;
const BRONZE = 0xb8863a;
const ROPE = 0xc8b890;
const LEAF = [0x3f6a35, 0x4f7f3c, 0x34592e];

const pick = (list, n) => list[n % list.length];

export const TOWN_SHAPES = {
  /** Four posts, a roof and the bell. Thin enough to see whoever is behind it. */
  bellFrame: () => ({
    solid: [
      ...[-0.72, 0.72].flatMap((x) => [-0.72, 0.72].flatMap((z) => [
        box(STONE, [0.34, 0.24, 0.34], [x, 0.12, z]), box(WOOD, [0.14, 2.2, 0.14], [x, 1.3, z]),
      ])),
      ...[-0.72, 0.72].flatMap((at) => [box(WOOD_DARK, [1.7, 0.14, 0.14], [0, 2.38, at]), box(WOOD_DARK, [0.14, 0.14, 1.7], [at, 2.38, 0])]),
      box(WOOD_DARK, [1.6, 0.16, 0.16], [0, 2.32, 0]),
      paint(new THREE.ConeGeometry(1.32, 0.6, 4), 0x6a3a34, [0, 2.75, 0], [0, Math.PI / 4, 0]), ball(BRONZE, 0.08, [0, 3.07, 0]),
      paint(new THREE.CylinderGeometry(0.17, 0.44, 0.62, 16), BRONZE, [0, 1.5, 0]), ball(BRONZE, 0.18, [0, 1.82, 0], [1, 0.7, 1]),
      paint(new THREE.CylinderGeometry(0.47, 0.47, 0.07, 16), 0x8a6428, [0, 1.18, 0]),
      rod(ROPE, 0.03, 0.5, [0, 2.05, 0]), rod(ROPE, 0.025, 1.7, [0.5, 1.45, 0.5]), ball(0xb8332a, 0.07, [0.5, 0.62, 0.5], [1, 1.5, 1]),
    ],
    glow: [],
  }),
  /** Over-height already, and leaning toward whoever is talking. The flowers are its own idea. */
  oldHedge: (n) => ({
    solid: [
      box(0x3a3426, [0.9, 0.3, 0.3], [0, 0.15, 0]),
      ...[-0.32, 0, 0.32].flatMap((x, i) => [
        ball(pick(LEAF, n + i), 0.36, [x, 0.5, 0], [1, 1.1, 0.95]),
        ball(pick(LEAF, n + i + 1), 0.32, [x, 0.98 + ((n + i) % 3) * 0.08, 0.03], [1, 1, 0.95]),
      ]),
      ...[[-0.4, 1.28, 0.1, -0.5], [0.1, 1.4, 0.06, 0.2], [0.42, 1.22, 0.12, 0.6]].map(([x, y, z, lean]) => cone(LEAF[2], 0.05, 0.3, [x, y, z], [0.3, 0, lean])),
      ...(n % 2 ? [[-0.2, 0.86, 0.33], [0.3, 0.62, 0.35]] : [[0.05, 1.06, 0.34]]).map((at) => ball(0xf0e0f0, 0.05, at)),
    ],
    glow: [],
  }),
  /** The same one, after somebody came with a saw. It has not given up on the thought. */
  cutHedge: (n) => ({
    solid: [
      box(0x3a3426, [0.92, 0.16, 0.36], [0, 0.08, 0]),
      ...[-0.3, 0, 0.3].flatMap((x, i) => [rod(0x4a3c28, 0.07, 0.3 + ((n + i) % 3) * 0.05, [x, 0.24, 0]), rod(0xc8a878, 0.066, 0.02, [x, 0.4 + ((n + i) % 3) * 0.025, 0])]),
      ...(n % 3 === 0 ? [cone(LEAF[2], 0.05, 0.2, [0.12, 0.42, 0.08], [0.2, 0, 0.3])] : []),
    ],
    glow: [],
  }),
  /** A real one. It is facing the way it wants to. */
  horse: (n) => {
    const which = Math.floor(n / 3); // Bram's stand three tiles apart, or one behind another.
    const coat = pick([0x6a4a34, 0xb89468, 0x3a3230], which);
    const mane = pick([0x2a1e18, 0xe8dcc0, 0x8a8078], which);
    return {
      solid: [
        ball(coat, 0.32, [-0.08, 0.98, 0], [1.75, 0.95, 0.85]), ball(coat, 0.27, [-0.5, 1.02, 0], [0.95, 1, 0.95]),
        box(coat, [0.24, 0.62, 0.2], [0.48, 1.3, 0], [0, 0, -0.55]), ball(coat, 0.15, [0.7, 1.56, 0], [1.1, 1, 0.8]), box(coat, [0.32, 0.15, 0.16], [0.86, 1.47, 0], [0, 0, -0.45]),
        ...[-0.06, 0.06].map((z) => cone(coat, 0.04, 0.13, [0.64, 1.74, z])),
        box(mane, [0.1, 0.62, 0.07], [0.38, 1.4, 0], [0, 0, -0.55]), box(mane, [0.12, 0.56, 0.1], [-0.8, 0.82, 0], [0, 0, -0.16]),
        ...[-0.52, 0.32].flatMap((x) => [-0.14, 0.14].flatMap((z) => [box(coat, [0.12, 0.72, 0.11], [x, 0.42, z]), box(0x2a2420, [0.14, 0.1, 0.13], [x, 0.05, z])])),
      ],
      glow: [],
    };
  },
};
