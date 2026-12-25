// What the association has set out round Lesser Haven, and what the fair left behind when it
// went. What is over one tile stands round the middle of all it covers.

import * as THREE from 'three';
import { ball, box, paint, rod } from './paint.js';

const CREAM = 0xeadfc2;
const RED = 0xb8323a;
const GOLD = 0xd8a23c;
const PURPLE = 0x6a3a9c;
const WOOD = 0x8f6b46;
const WOOD_DARK = 0x4a3526;
const STONE = 0xe6ddcc;

export const HAVEN_SHAPES = {
  /** Four feet, marked in inches, with a red line where a hedge is to stop. */
  measuringStick: () => ({
    solid: [
      box(CREAM, [0.14, 1.5, 0.05], [0, 0.75, 0]), box(WOOD_DARK, [0.26, 0.06, 0.2], [0, 0.03, 0]),
      ...Array.from({ length: 11 }, (_, i) => box(0x2a2530, [i % 3 === 0 ? 0.11 : 0.06, 0.018, 0.01], [i % 3 === 0 ? 0 : -0.025, 0.2 + i * 0.115, 0.03])),
      box(RED, [0.5, 0.05, 0.03], [0, 1.21, 0.035]), box(PURPLE, [0.24, 0.17, 0.03], [0.1, 1.42, 0]), ball(GOLD, 0.045, [0, 1.53, 0]),
    ],
    glow: [],
  }),
  /** A booth for one troll's hat and coat, and the slot for the money. He himself is over the river. */
  tollBooth: () => ({
    solid: [
      box(STONE, [0.94, 0.16, 0.94], [0, 0.08, 0]), box(PURPLE, [0.84, 0.86, 0.84], [0, 0.59, 0]), box(GOLD, [0.92, 0.07, 0.92], [0, 1.04, 0]),
      ...[-0.37, 0.37].flatMap((x) => [-0.37, 0.37].map((z) => box(CREAM, [0.08, 1, 0.08], [x, 1.55, z]))),
      box(0x4a2a72, [0.8, 0.96, 0.05], [0, 1.54, -0.37]), box(GOLD, [1.04, 0.08, 1.04], [0, 2.08, 0]),
      paint(new THREE.ConeGeometry(0.74, 0.6, 4), PURPLE, [0, 2.42, 0], [0, Math.PI / 4, 0]), ball(GOLD, 0.08, [0, 2.76, 0]),
      box(CREAM, [0.62, 0.34, 0.03], [0, 0.66, 0.43]), box(0x2a2530, [0.3, 0.05, 0.02], [0, 0.72, 0.45]), box(RED, [0.44, 0.05, 0.02], [0, 0.58, 0.45]),
      rod(0x2a2530, 0.19, 0.2, [0.12, 1.86, -0.24]), rod(0x2a2530, 0.29, 0.03, [0.12, 1.77, -0.24]), // the hat, on its peg
    ],
    glow: [ball(0xffd27a, 0.1, [0, 1.94, 0.1])],
  }),
  /** A length of the big top, rolled and roped, and the pegs that came out with it. */
  rolledCanvas: (n) => ({
    solid: [
      ...Array.from({ length: 8 }, (_, i) => rod((i + n) % 2 ? CREAM : RED, 0.32, 0.34, [-1.19 + i * 0.34, 0.32, 0], [0, 0, Math.PI / 2])),
      ...[-0.8, 0.8].map((x) => paint(new THREE.TorusGeometry(0.33, 0.035, 6, 14), WOOD, [x, 0.32, 0], [0, Math.PI / 2, 0])),
      ...[-0.5, 0, 0.42].map((x, i) => box(WOOD_DARK, [0.42, 0.06, 0.07], [x, 0.03, 0.4 + (i % 2) * 0.08], [0, 0.4 - i * 0.35, 0])),
    ],
    glow: [],
  }),
};
