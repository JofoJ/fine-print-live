// The ship's furniture. What is over one tile stands round the middle of all it covers.

import * as THREE from 'three';
import { ball, box, cone, paint, rod } from './paint.js';

const TEAK = 0xa8743c;
const TEAK_DARK = 0x6e4626;
const WHITE = 0xf0eadb;
const NAVY = 0x24405f;
const BRASS = 0xc99a3e;
const STEEL = 0xb4bec2;
const STEEL_DARK = 0x66737a;
const CORAL = 0xe0604a;
const TEAL = 0x2f9a9c;

const disc = (color, top, bottom, height, at, sides = 20) => (
  paint(new THREE.CylinderGeometry(top, bottom, height, sides), color, at));
const ring = (color, radius, thick, at, turn = [Math.PI / 2, 0, 0], sides = 20) => (
  paint(new THREE.TorusGeometry(radius, thick, 6, sides), color, at, turn));
/** `count` parts round the middle. */
const round = (count, part) => Array.from({ length: count }, (_, i) => part((i / count) * Math.PI * 2, i)).flat();
const pick = (list, n) => list[n % list.length];

export const LIDO_SHAPES = {
  diningTable: (n) => ({
    solid: [
      rod(BRASS, 0.09, 0.7, [0, 0.35, 0]), disc(BRASS, 0.18, 0.3, 0.06, [0, 0.03, 0]),
      disc(WHITE, 0.64, 0.7, 0.34, [0, 0.6, 0]), disc(pick([CORAL, TEAL, NAVY], n), 0.42, 0.42, 0.012, [0, 0.777, 0]),
      ...round(4, (turn) => {
        const [x, z] = [Math.sin(turn + 0.78), Math.cos(turn + 0.78)];
        return [
          disc(WHITE, 0.13, 0.1, 0.02, [x * 0.45, 0.785, z * 0.45], 12),
          disc(0x9a3b3b, 0.2, 0.18, 0.08, [x * 0.86, 0.42, z * 0.86], 10), rod(TEAK_DARK, 0.04, 0.4, [x * 0.86, 0.2, z * 0.86]),
          box(TEAK_DARK, [0.36, 0.44, 0.05], [x * 0.98, 0.66, z * 0.98], [0, turn + 0.78, 0]),
        ];
      }),
      rod(0x3f7a4a, 0.05, 0.22, [0.08, 0.88, 0.02]),
    ],
    glow: [ball(0xffc860, 0.055, [-0.08, 0.86, 0]), ball(0xffe9b0, 0.03, [-0.08, 0.93, 0])],
  }),
  buffet: (n) => ({
    solid: [
      box(NAVY, [1, 0.74, 0.78], [0, 0.37, 0]), box(BRASS, [1, 0.05, 0.84], [0, 0.76, 0]), box(BRASS, [1, 0.05, 0.8], [0, 0.04, 0]),
      box(STEEL, [0.4, 0.05, 0.5], [-0.24, 0.8, 0]), box(STEEL, [0.4, 0.05, 0.5], [0.24, 0.8, 0]),
      ...[-0.24, 0.24].flatMap((x, i) => round(5, (turn) => [
        ball(pick([0xd8843a, 0x7aa84a, 0xc8462e, 0xe8c25a, 0xd88a9a], n + i), 0.085, [x + Math.sin(turn) * 0.09, 0.86, Math.cos(turn) * 0.13]),
      ])),
      ...[-0.48, 0.48].map((x) => rod(BRASS, 0.02, 0.62, [x, 1.08, 0])),
      box(0x9fc8cc, [1, 0.03, 0.44], [0, 1.4, 0.1], [0.35, 0, 0]),
    ],
    glow: [box(0xffb050, [0.9, 0.025, 0.06], [0, 1.35, -0.04])],
  }),
  theaterSeat: () => ({
    solid: [
      box(0x8f1f34, [0.8, 0.14, 0.46], [0, 0.42, -0.06]), box(0xa82a40, [0.8, 0.62, 0.12], [0, 0.72, 0.24], [0.12, 0, 0]),
      ...[-0.46, 0.46].map((x) => box(TEAK_DARK, [0.08, 0.6, 0.5], [x, 0.3, 0])), box(BRASS, [0.7, 0.03, 0.13], [0, 1.03, 0.28], [0.12, 0, 0]),
    ],
    glow: [],
  }),
  stage: () => ({
    solid: [
      box(0x8a5632, [11.9, 0.02, 3.9], [0, 0.008, 0]),
      ...Array.from({ length: 11 }, (_, i) => box(0x744526, [0.03, 0.022, 3.8], [i - 5, 0.009, 0])),
      box(BRASS, [11.9, 0.03, 0.1], [0, 0.015, 1.92]),
      ...[-3, 0, 3].map((x) => box(0x2a2530, [0.42, 0.16, 0.2], [x, 0.08, 2.04])),
    ],
    glow: [
      ...Array.from({ length: 12 }, (_, i) => ball(0xffd98a, 0.06, [i - 5.5, 0.05, 1.93])),
      ...[-3, 3].flatMap((x) => [disc(x < 0 ? 0xc07488 : 0x7c98a8, 1.25, 1.25, 0.004, [x, 0.022, -0.2], 28), disc(x < 0 ? 0xd28a96 : 0x94b2ba, 0.95, 0.95, 0.004, [x, 0.024, -0.2], 28)]),
    ],
  }),
  fountain: () => ({
    solid: [
      disc(0xd6c4a2, 1.8, 1.86, 0.44, [0, 0.22, 0], 28), disc(0xece0c4, 1.86, 1.86, 0.07, [0, 0.46, 0], 28),
      disc(0x5fa4a6, 1.55, 1.55, 0.02, [0, 0.495, 0], 28),
      ...round(8, (turn) => box(0x8fc4c0, [0.16, 0.012, 1.3], [Math.sin(turn) * 0.85, 0.508, Math.cos(turn) * 0.85], [0, turn, 0])),
      disc(0xd6c4a2, 0.24, 0.4, 0.7, [0, 0.82, 0], 14), disc(0xece0c4, 0.82, 0.3, 0.2, [0, 1.24, 0], 20), disc(0x5fa4a6, 0.7, 0.7, 0.02, [0, 1.35, 0], 20),
      rod(0xd6c4a2, 0.12, 0.5, [0, 1.6, 0]), disc(0xece0c4, 0.42, 0.14, 0.14, [0, 1.86, 0], 16), ball(BRASS, 0.17, [0, 2.06, 0]),
      // The mop bucket from the cleaning, and the sign with it.
      disc(0xe2b52e, 0.16, 0.13, 0.26, [0.95, 0.63, 0.7], 12), rod(TEAK, 0.02, 1, [1.06, 1.0, 0.76], [0.2, 0, -0.25]),
      box(0xf2c832, [0.32, 0.46, 0.03], [-0.8, 0.72, 1.0], [-0.25, -0.3, 0]),
    ],
    glow: round(9, (turn, i) => [disc(0xffd66a, 0.05, 0.05, 0.012, [Math.sin(turn * 2.3) * (0.65 + 0.1 * (i % 5)), 0.52, Math.cos(turn * 2.3) * (0.65 + 0.1 * (i % 5))], 8)]),
  }),
  cabinBed: (n) => ({
    solid: [
      box(TEAK_DARK, [1.9, 0.26, 0.92], [0, 0.17, 0]), box(WHITE, [1.84, 0.2, 0.86], [0, 0.38, 0]),
      box(pick([TEAL, CORAL, NAVY], n), [1.2, 0.05, 0.9], [0.3, 0.485, 0]), box(0xffffff, [0.36, 0.12, 0.6], [-0.68, 0.52, 0]),
      box(TEAK, [0.08, 0.8, 0.94], [-0.92, 0.4, 0]),
      // A towel, folded into something.
      ball(WHITE, 0.13, [0.3, 0.6, 0], [1.4, 0.9, 0.9]), ball(WHITE, 0.08, [0.48, 0.74, 0]), cone(WHITE, 0.03, 0.16, [0.46, 0.86, 0.05]), cone(WHITE, 0.03, 0.16, [0.46, 0.86, -0.05]),
    ],
    glow: [],
  }),
  bench: () => ({
    solid: [
      box(TEAL, [1.8, 0.16, 0.56], [0, 0.42, 0.02]), box(0x277f84, [1.8, 0.42, 0.12], [0, 0.66, -0.25]),
      ...[-0.82, 0.82].map((x) => box(BRASS, [0.06, 0.36, 0.5], [x, 0.18, 0])),
    ],
    glow: [],
  }),
  lounger: (n) => ({
    solid: [
      box(WHITE, [0.68, 0.06, 1.25], [0, 0.32, 0.24]), box(WHITE, [0.68, 0.06, 0.74], [0, 0.55, -0.62], [0.72, 0, 0]),
      ...[-0.3, 0.3].flatMap((x) => [-0.3, 0.7].map((z) => box(TEAK, [0.06, 0.3, 0.06], [x, 0.15, z]))),
      box(pick([CORAL, 0x3fa7c8, 0xe8b23a, 0xc84a86], n), [0.5, 0.03, 1.1], [0, 0.365, 0.28]),
      box(WHITE, [0.5, 0.032, 0.12], [0, 0.366, 0.5]), box(WHITE, [0.5, 0.032, 0.12], [0, 0.366, 0.05]),
    ],
    glow: [],
  }),
  parasol: (n) => ({
    solid: [
      disc(WHITE, 0.66, 0.66, 0.05, [0, 0.68, 0]), rod(TEAK, 0.045, 1.5, [0, 0.75, 0]), disc(STEEL_DARK, 0.26, 0.3, 0.08, [0, 0.04, 0]),
      ...round(8, (turn, i) => [paint(
        new THREE.ConeGeometry(0.98, 0.42, 2, 1, false, turn, Math.PI / 4), i % 2 ? WHITE : pick([CORAL, TEAL], n), [0, 1.66, 0],
      )]),
      ball(BRASS, 0.06, [0, 1.9, 0]),
      disc(0xf2a03c, 0.06, 0.045, 0.18, [0.3, 0.79, 0.2], 10), disc(0x7adcc8, 0.06, 0.045, 0.18, [-0.26, 0.79, 0.28], 10),
    ],
    glow: [],
  }),
  palm: (n) => ({
    solid: [
      disc(BRASS, 0.3, 0.22, 0.42, [0, 0.21, 0], 14), disc(0x4a3524, 0.26, 0.26, 0.03, [0, 0.42, 0], 14),
      ...[0, 1, 2, 3].map((i) => rod(0x8a6238, 0.075 - i * 0.008, 0.32, [0.03 * i, 0.56 + i * 0.29, 0], [0, 0, -0.1])),
      ...round(8, (turn, i) => {
        const at = turn + n;
        const [x, z] = [Math.sin(at), Math.cos(at)];
        return [
          box(i % 2 ? 0x3f9a58 : 0x2f7d49, [0.17, 0.03, 0.42], [0.1 + x * 0.22, 1.66, z * 0.22], [-0.25, at, 0]),
          box(i % 2 ? 0x348a4c : 0x286c40, [0.12, 0.03, 0.36], [0.1 + x * 0.53, 1.58, z * 0.53], [0.7, at, 0]),
        ];
      }),
    ],
    glow: [],
  }),
  deckLamp: () => ({
    solid: [
      disc(BRASS, 0.2, 0.28, 0.12, [0, 0.06, 0], 12), rod(NAVY, 0.05, 1.3, [0, 0.72, 0]), disc(BRASS, 0.2, 0.12, 0.08, [0, 1.36, 0], 8),
      ...round(4, (turn) => [rod(BRASS, 0.018, 0.4, [Math.sin(turn) * 0.17, 1.58, Math.cos(turn) * 0.17])]), disc(BRASS, 0.06, 0.24, 0.16, [0, 1.85, 0], 8),
    ],
    glow: [rod(0xffd08a, 0.13, 0.36, [0, 1.58, 0])],
  }),
  barCounter: (n) => ({
    solid: [
      box(0x8f5b30, [1, 0.94, 0.72], [0, 0.47, 0]), box(TEAK, [1, 0.08, 0.98], [0, 1, 0]),
      ...[-0.38, -0.13, 0.13, 0.38].map((x) => box(0xc99a5a, [0.16, 0.76, 0.76], [x, 0.44, 0])),
      disc(pick([0xf2a03c, 0xe0604a, 0x7ad87a, 0x6ac8f0], n), 0.07, 0.05, 0.2, [0.2, 1.14, 0.22], 10),
      ...(n % 2 ? [rod(pick([0x2f7a3a, 0x8a3a2a], n >> 1), 0.055, 0.34, [-0.22, 1.21, -0.1]), rod(0x2a2a2a, 0.022, 0.12, [-0.22, 1.43, -0.1])] : []),
    ],
    glow: [box(0xff4f9a, [1, 0.045, 0.78], [0, 0.9, 0]), box(0x3fe0ea, [1, 0.03, 0.78], [0, 0.08, 0])],
  }),
  lifeguardChair: () => ({
    solid: [
      ...[-0.36, 0.36].flatMap((x) => [-0.34, 0.34].map((z) => box(WHITE, [0.09, 1.7, 0.09], [x, 0.85, z]))),
      ...[0.35, 0.75, 1.15].map((y) => box(WHITE, [0.76, 0.07, 0.08], [0, y, 0.36])),
      box(CORAL, [0.84, 0.09, 0.8], [0, 1.6, 0]), box(CORAL, [0.84, 0.6, 0.08], [0, 1.94, -0.34]), box(WHITE, [0.4, 0.1, 0.02], [0, 2.0, -0.29]), box(WHITE, [0.1, 0.4, 0.02], [0, 2.0, -0.285]),
      rod(TEAK, 0.03, 1.1, [-0.36, 2.3, -0.34]),
    ],
    glow: [],
  }),
  pool: () => ({
    solid: [
      ...[-1, 1].flatMap((side) => [
        box(0xe8dcc0, [9, 0.2, 0.34], [0, 0.1, side * 2.33]), box(0xe8dcc0, [0.34, 0.2, 4.34], [side * 4.33, 0.1, 0]),
        box(0x2f86a8, [8.3, 0.06, 0.03], [0, 0.13, side * 2.155]),
      ]),
      ...[-0.25, 0.25].flatMap((z) => [box(STEEL, [0.05, 0.7, 0.05], [-4.2, 0.42, z]), box(STEEL, [0.5, 0.05, 0.05], [-4.0, 0.76, z])]),
      ring(0xffd24a, 0.4, 0.13, [2.4, 0.17, 0.7]), ring(CORAL, 0.36, 0.12, [-1.6, 0.17, -0.9]),
      ball(WHITE, 0.19, [0.5, 0.26, 1.2]), ball(CORAL, 0.15, [0.55, 0.32, 1.2]),
    ],
    glow: [
      box(0x1f9ec4, [8.34, 0.02, 4.34], [0, 0.1, 0]), box(0x35bfe0, [6.6, 0.02, 2.9], [0, 0.104, 0]), box(0x4fd4ee, [4.2, 0.02, 1.4], [0, 0.108, 0]),
      ...Array.from({ length: 26 }, (_, i) => box(0xb4f4ff, [0.5 + 0.12 * (i % 4), 0.02, 0.05], [
        ((i * 37) % 78) / 10 - 3.9, 0.112, ((i * 23) % 40) / 10 - 2, ], [0, 0.3 * ((i % 5) - 2), 0])),
    ],
  }),
  lifeRing: () => ({
    solid: [
      box(TEAK, [0.1, 1.1, 0.1], [0, 0.55, 0]), box(TEAK, [0.4, 0.08, 0.4], [0, 0.04, 0]),
      ...[0, 1, 2, 3].map((i) => paint(new THREE.TorusGeometry(0.24, 0.075, 6, 5, Math.PI / 2), i % 2 ? CORAL : WHITE, [0, 0.92, 0.1], [0, 0, i * Math.PI / 2])),
    ],
    glow: [],
  }),
  washer: (n) => ({
    solid: [
      box(WHITE, [0.94, 1.06, 0.86], [0, 0.55, 0]), box(STEEL_DARK, [0.9, 0.06, 0.82], [0, 0.03, 0]), box(0xd6d8d4, [0.94, 0.05, 0.88], [0, 1.1, 0]),
      ring(STEEL, 0.27, 0.05, [0, 0.52, 0.42], [0, 0, 0]), box(STEEL_DARK, [0.8, 0.14, 0.03], [0, 0.95, 0.435]), rod(STEEL, 0.05, 0.05, [-0.28, 0.95, 0.45], [Math.PI / 2, 0, 0]),
      ...(n % 3 === 0 ? [box(WHITE, [0.5, 0.2, 0.4], [0, 1.22, 0]), box(0x9ad0d8, [0.5, 0.05, 0.42], [0, 1.2, 0])] : []),
    ],
    glow: [
      paint(new THREE.CircleGeometry(0.23, 16), pick([0x3aa8d8, 0x5ad0e8, 0x3aa8d8, 0xe86aa0], n), [0, 0.52, 0.435]),
      box(n % 2 ? 0x7dffb0 : 0xffb43a, [0.1, 0.05, 0.01], [0.24, 0.95, 0.455]),
    ],
  }),
  laundryCart: () => ({
    solid: [
      box(0x3f6f92, [0.86, 0.5, 0.7], [0, 0.42, 0]), box(STEEL, [0.92, 0.05, 0.76], [0, 0.68, 0]),
      ball(WHITE, 0.24, [-0.16, 0.7, 0.05], [1.2, 0.8, 1]), ball(0xe8dfcf, 0.22, [0.18, 0.72, -0.06], [1.1, 0.8, 1]), ball(0xf0c8c8, 0.16, [0.06, 0.8, 0.14]),
      ...[-0.34, 0.34].flatMap((x) => [-0.26, 0.26].map((z) => ball(0x2a2a2e, 0.08, [x, 0.08, z]))),
    ],
    glow: [],
  }),
  galleyCounter: (n) => ({
    solid: [
      box(STEEL, [1, 0.82, 0.8], [0, 0.45, 0]), box(0xd6dee0, [1, 0.06, 0.92], [0, 0.89, 0]), box(STEEL_DARK, [1, 0.08, 0.72], [0, 0.04, 0]),
      box(STEEL_DARK, [0.02, 0.66, 0.02], [0, 0.46, 0.405]), box(STEEL_DARK, [0.22, 0.03, 0.03], [-0.24, 0.66, 0.42]), box(STEEL_DARK, [0.22, 0.03, 0.03], [0.24, 0.66, 0.42]),
      ...(n % 3 === 0 ? [disc(STEEL_DARK, 0.2, 0.18, 0.24, [0.14, 1.04, 0], 14), box(0x222222, [0.3, 0.03, 0.05], [0.42, 1.12, 0])] : []),
      ...(n % 3 === 1 ? [box(0xb07a44, [0.5, 0.04, 0.34], [-0.1, 0.94, 0]), ball(0xd85a3a, 0.07, [-0.16, 1.0, 0]), ball(0x7aa84a, 0.07, [0, 1.0, 0.08])] : []),
      ...(n % 3 === 2 ? [0, 1, 2, 3].map((i) => disc(WHITE, 0.17, 0.14, 0.03, [0.1, 0.94 + i * 0.035, 0.05], 14)) : []),
    ],
    glow: [],
  }),
  deepFryer: () => ({
    solid: [
      box(STEEL_DARK, [0.94, 0.84, 0.88], [0, 0.42, 0]), box(STEEL, [0.96, 0.1, 0.9], [0, 0.88, 0]), box(STEEL, [0.94, 0.5, 0.1], [0, 1.16, -0.4]),
      box(0x2a2a2e, [0.36, 0.16, 0.4], [0.2, 1.06, 0]), box(0x2a2a2e, [0.04, 0.04, 0.4], [0.2, 1.14, 0.3]),
    ],
    glow: [box(0xffa62a, [0.74, 0.02, 0.6], [0, 0.94, 0.04]), box(0xffe08a, [0.2, 0.022, 0.1], [-0.2, 0.945, 0.16]), box(0xff5a3a, [0.1, 0.06, 0.01], [-0.3, 0.7, 0.446])],
  }),
  console: (n) => ({
    solid: [
      box(TEAK_DARK, [1, 0.72, 0.7], [0, 0.36, -0.04]), box(TEAK, [1, 0.06, 0.62], [0, 0.82, 0.04], [0.35, 0, 0]), box(BRASS, [1, 0.04, 0.04], [0, 0.72, 0.34]),
      ...(n % 3 === 1 ? [rod(BRASS, 0.04, 0.3, [0.2, 0.98, 0]), ball(CORAL, 0.07, [0.2, 1.15, 0])] : []),
    ],
    glow: [
      ...(n % 2 ? [paint(new THREE.CircleGeometry(0.2, 18), 0x3affa0, [-0.16, 0.87, 0.05], [-1.2, 0, 0]), box(0x0f5a3a, [0.02, 0.2, 0.01], [-0.16, 0.89, 0.06], [-1.2, 0, 0.6])]
        : [box(0x58c8ff, [0.4, 0.012, 0.24], [-0.18, 0.87, 0.04], [0.35, 0, 0])]),
      ...[0.18, 0.28, 0.38].map((x, i) => ball(pick([0xff5a4a, 0xffd24a, 0x7dffb0], n + i), 0.03, [x, 0.8, 0.22])),
    ],
  }),
  shipsWheel: () => ({
    solid: [
      disc(TEAK_DARK, 0.26, 0.34, 0.14, [0, 0.07, 0], 14), rod(TEAK, 0.12, 0.9, [0, 0.5, 0]),
      ring(TEAK, 0.4, 0.05, [0, 1.16, 0.12], [0, 0, 0]), ball(BRASS, 0.09, [0, 1.16, 0.14]),
      ...round(8, (turn) => [box(TEAK, [0.045, 1.08, 0.045], [0, 1.16, 0.12], [0, 0, turn / 2])]),
    ],
    glow: [],
  }),
  captainsTable: () => ({
    solid: [
      box(WHITE, [3.7, 0.36, 1.3], [0, 0.62, 0]), box(NAVY, [3.74, 0.02, 0.4], [0, 0.812, 0]), ...[-1.5, 1.5].map((x) => box(TEAK_DARK, [0.2, 0.5, 0.9], [x, 0.25, 0])),
      ...[-1.3, -0.45, 0.45, 1.3].flatMap((x) => [-0.42, 0.42].flatMap((z) => [
        disc(0xffffff, 0.17, 0.13, 0.025, [x, 0.815, z], 14), disc(BRASS, 0.05, 0.03, 0.14, [x + 0.24, 0.87, z], 8),
      ])),
      disc(STEEL, 0.34, 0.36, 0.05, [0, 0.84, 0], 16), ball(STEEL, 0.3, [0, 0.86, 0], [1, 0.75, 1]), ball(BRASS, 0.05, [0, 1.1, 0]),
      ...[-0.9, 0.9].map((x) => rod(BRASS, 0.025, 0.34, [x, 0.98, 0])),
    ],
    glow: [-0.9, 0.9].map((x) => ball(0xffc860, 0.06, [x, 1.2, 0], [0.8, 1.5, 0.8])),
  }),
  // From here on, what the Promenade and the halls have in them.
  /** Taken in on the first day, polished since, and lit. boardView.js lights the bulbs round it. */
  anchor: () => ({
    solid: [
      disc(0x33506e, 1.3, 1.36, 0.36, [0, 0.18, 0], 28), disc(BRASS, 1.34, 1.34, 0.06, [0, 0.39, 0], 28), disc(0x24405f, 1.1, 1.1, 0.04, [0, 0.41, 0], 28),
      box(STEEL, [0.2, 1.7, 0.16], [0, 1.3, 0], [0, 0.78, 0]), box(STEEL, [1.05, 0.15, 0.17], [0, 1.86, 0], [0, 0.78, 0]),
      ...[-1, 1].flatMap((side) => [0, 1, 2, 3].map((i) => {
        const [out, up] = [0.18 + i * 0.2, 0.56 + i * i * 0.055];
        return box(STEEL, [0.27, 0.2, 0.17], [side * out * 0.71, up, -side * out * 0.71], [0, 0.78, side * (0.1 + i * 0.22)]);
      })),
      ...[-1, 1].map((side) => cone(STEEL, 0.17, 0.34, [side * 0.62, 1.2, -side * 0.62])),
      ring(BRASS, 0.2, 0.05, [0, 2.32, 0], [0, 0.78, 0]),
    ],
    glow: [],
  }),
  luggage: (n) => ({
    solid: [
      box(pick([0x8a4a34, 0x3f6f92, 0x7a6a3c], n), [0.76, 0.32, 0.56], [0, 0.17, 0], [0, 0.08, 0]), box(BRASS, [0.78, 0.04, 0.1], [0, 0.17, 0.1], [0, 0.08, 0]),
      box(pick([TEAL, 0xb8863a, CORAL], n), [0.62, 0.26, 0.48], [0.04, 0.46, -0.02], [0, -0.16, 0]), box(TEAK_DARK, [0.2, 0.05, 0.05], [0.04, 0.62, -0.02], [0, -0.16, 0]),
      ...(n % 2 ? [box(NAVY, [0.4, 0.2, 0.34], [-0.05, 0.69, 0], [0, 0.4, 0])]
        : [disc(0xe8d9b0, 0.24, 0.26, 0.03, [0, 0.62, 0], 16), disc(0xe8d9b0, 0.13, 0.15, 0.13, [0, 0.68, 0], 14)]),
    ],
    glow: [],
  }),
  roomService: (n) => ({
    solid: [
      box(WHITE, [0.84, 0.5, 0.6], [0, 0.5, 0]), box(BRASS, [0.9, 0.05, 0.66], [0, 0.77, 0]),
      ...[-0.36, 0.36].flatMap((x) => [-0.24, 0.24].map((z) => ball(0x2a2a2e, 0.08, [x, 0.08, z]))), rod(BRASS, 0.02, 0.6, [0.46, 0.92, 0], [Math.PI / 2, 0, 0]),
      disc(STEEL, 0.2, 0.22, 0.03, [-0.18, 0.81, 0.04], 16), ball(STEEL, 0.17, [-0.18, 0.83, 0.04], [1, 0.8, 1]), ball(BRASS, 0.03, [-0.18, 0.98, 0.04]),
      disc(pick([CORAL, 0xf2a03c], n), 0.05, 0.03, 0.18, [0.2, 0.89, 0.1], 10), disc(pick([CORAL, 0xf2a03c], n), 0.05, 0.03, 0.18, [0.3, 0.89, -0.08], 10),
    ],
    glow: [],
  }),
  telescope: () => ({
    solid: [
      disc(BRASS, 0.16, 0.28, 0.1, [0, 0.05, 0], 14), rod(NAVY, 0.06, 0.9, [0, 0.5, 0]), ball(BRASS, 0.11, [0, 0.98, 0]),
      paint(new THREE.CylinderGeometry(0.1, 0.075, 0.66, 14), 0xb8893a, [0, 1.12, -0.05], [-1.2, 0, 0]), box(STEEL_DARK, [0.16, 0.22, 0.12], [0, 0.72, 0.1]),
    ],
    glow: [box(0x7dffb0, [0.06, 0.03, 0.01], [0, 0.76, 0.165])],
  }),
};
