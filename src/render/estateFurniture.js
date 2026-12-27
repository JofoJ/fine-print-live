// The furniture of the Gated Community. What is over one tile stands round the middle of all it covers.

import * as THREE from 'three';
import { ball, box, cone, paint, rod } from './paint.js';

const STONE = 0xe6ddcc;
const SHADE = 0xb8ab98;
const DARK = 0x4a4350;
const LEAF = 0x3f7a3a;
const LEAVES = [0x3f7a3a, 0x4a8a42, 0x357034];
const PURPLE = 0x6a3a9c;
const GOLD = 0xd8a63c;
const IRON = 0x3a3840;
const STEEL = 0xa8b0bc;
const WOOD = 0x6e4a2e;
const WATER = 0x3a86b0;
const FLAME = 0xffa040;
const PALE = 0xffe28a;

const disc = (color, top, bottom, height, at, sides = 20) => paint(new THREE.CylinderGeometry(top, bottom, height, sides), color, at);
const ring = (color, radius, thick, at, turn = [Math.PI / 2, 0, 0], sides = 28, arc = Math.PI * 2) => paint(new THREE.TorusGeometry(radius, thick, 6, sides, arc), color, at, turn);
const round = (count, part) => Array.from({ length: count }, (_, i) => part((i / count) * Math.PI * 2, i)).flat();
const candle = (x, y, z, tall = 0.16) => ({ solid: [rod(0xf4ecd8, 0.03, tall, [x, y + tall / 2, z])], glow: [ball(PALE, 0.032, [x, y + tall + 0.04, z], [1, 1.7, 1])] });
const flame = (x, y, z, size) => [
  ball(FLAME, size, [x, y, z], [1, 1.1, 1]), paint(new THREE.ConeGeometry(size * 0.85, size * 2.2, 8), FLAME, [x, y + size * 1.2, z]), paint(new THREE.ConeGeometry(size * 0.45, size * 1.5, 8), PALE, [x, y + size * 0.9, z + size * 0.5]),
];

export const ESTATE_SHAPES = {
  // Cut with a spirit level, by order.
  clippedHedge: (n) => ({
    solid: [
      box(LEAVES[n % 3], [1.02, 1.16, 0.66], [0, 0.62, 0]), box(0x2f6030, [1.02, 0.12, 0.7], [0, 0.06, 0]), box(0x5a9a4e, [1.02, 0.05, 0.62], [0, 1.21, 0]),
      ...[-0.34, 0, 0.34].flatMap((x, i) => [-1, 1].map((side) => box(LEAVES[(n + i + 1) % 3], [0.24, 0.3, 0.03], [x, 0.4 + ((i * 5 + n) % 3) * 0.24, side * 0.335]))),
      ...(n % 4 === 0 ? [ball(0xf4f0ea, 0.05, [0.2, 0.9, 0.34]), ball(0xf4f0ea, 0.045, [-0.24, 0.6, 0.34])] : []),
    ],
    glow: [],
  }),
  topiaryBall: (n) => ({
    solid: [
      box(STONE, [0.62, 0.42, 0.62], [0, 0.21, 0]), box(SHADE, [0.7, 0.07, 0.7], [0, 0.42, 0]), rod(WOOD, 0.05, 0.5, [0, 0.66, 0]),
      ball(LEAVES[n % 3], 0.42, [0, 1.06, 0]), ball(LEAVES[(n + 1) % 3], 0.3, [0, 1.6, 0]), ball(0x5a9a4e, 0.19, [0, 1.98, 0]),
    ],
    glow: [],
  }),
  // A lion, or what the committee agreed was a lion.
  topiaryBeast: () => ({
    solid: [
      box(STONE, [1.8, 0.24, 0.76], [0, 0.12, 0]), box(SHADE, [1.86, 0.05, 0.82], [0, 0.26, 0]),
      ...[-0.5, 0.36].flatMap((x) => [-0.16, 0.16].map((z) => box(LEAVES[2], [0.2, 0.5, 0.18], [x, 0.52, z]))), ball(LEAF, 0.4, [-0.06, 0.98, 0], [1.55, 0.85, 0.85]),
      ball(LEAVES[1], 0.36, [0.56, 1.3, 0], [0.8, 1.1, 1.05]), ball(0x5a9a4e, 0.23, [0.72, 1.34, 0]), box(0x5a9a4e, [0.18, 0.14, 0.18], [0.92, 1.26, 0]), ...[-0.17, 0.17].map((z) => ball(LEAVES[2], 0.08, [0.6, 1.66, z])),
      rod(LEAF, 0.05, 0.6, [-0.72, 1.24, 0], [0, 0, 0.5]), ball(0x5a9a4e, 0.12, [-0.86, 1.54, 0]), box(GOLD, [0.4, 0.12, 0.02], [0, 0.14, 0.39]),
    ],
    glow: [],
  }),
  estateFountain: () => ({
    solid: [
      disc(STONE, 1.38, 1.44, 0.46, [0, 0.23, 0], 12), disc(SHADE, 1.42, 1.42, 0.07, [0, 0.47, 0], 12), disc(WATER, 1.2, 1.2, 0.03, [0, 0.51, 0], 24), disc(STONE, 0.22, 0.32, 0.7, [0, 0.8, 0]),
      disc(STONE, 0.72, 0.3, 0.2, [0, 1.2, 0]), disc(WATER, 0.62, 0.62, 0.02, [0, 1.31, 0]), disc(STONE, 0.1, 0.16, 0.4, [0, 1.48, 0]), disc(STONE, 0.36, 0.14, 0.13, [0, 1.72, 0]),
      // It is a dragon, and it is very small, and she had it made herself.
      ball(PURPLE, 0.12, [0, 1.9, 0], [0.9, 1.1, 1.2]), ball(PURPLE, 0.08, [0, 2.08, 0.1]), ...[-1, 1].map((side) => paint(new THREE.ConeGeometry(0.13, 0.34, 3).scale(1, 1, 0.2), 0x8a5ac0, [side * 0.18, 2.04, -0.05], [0, 0, side * -0.8])),
    ],
    glow: [...round(8, (turn) => [rod(0x9adcf4, 0.022, 0.72, [Math.sin(turn) * 0.72, 0.88, Math.cos(turn) * 0.72])]), ...round(5, (turn) => [rod(0x9adcf4, 0.016, 0.38, [Math.sin(turn) * 0.34, 1.52, Math.cos(turn) * 0.34])]), ring(0x7ac4e8, 0.86, 0.012, [0, 0.53, 0])],
  }),
  stoneBench: (n) => ({
    solid: [
      box(STONE, [1.8, 0.1, 0.52], [0, 0.44, 0]), ...[-0.66, 0.66].flatMap((x) => [box(SHADE, [0.2, 0.4, 0.44], [x, 0.2, 0]), box(STONE, [0.28, 0.06, 0.5], [x, 0.03, 0])]),
      ...(n % 2 ? [box(PURPLE, [0.36, 0.1, 0.36], [0.5, 0.54, 0], [0, 0.2, 0])] : [box(0xf0ecdc, [0.26, 0.02, 0.2], [-0.4, 0.5, 0.04], [0, 0.5, 0])]),
    ],
    glow: [],
  }),
  estateMailbox: (n) => ({
    solid: [
      box(0xf0ece2, [0.1, 0.96, 0.1], [0, 0.48, 0]), box(PURPLE, [0.3, 0.26, 0.46], [0, 1.08, 0]), rod(PURPLE, 0.15, 0.46, [0, 1.21, 0], [Math.PI / 2, 0, 0]), box(GOLD, [0.31, 0.03, 0.47], [0, 0.96, 0]),
      box(0xc83a3a, [0.02, 0.2, 0.05], [0.17, 1.3, 0.06]), box(0xc83a3a, [0.02, 0.09, 0.13], [0.17, 1.38, 0.1]), ...(n % 2 ? [box(0xf4eedd, [0.2, 0.02, 0.3], [0, 1.14, 0.2], [0.15, 0.1, 0]), box(0xf4eedd, [0.2, 0.02, 0.3], [0.01, 1.18, 0.18], [0.1, -0.2, 0])] : []),
    ],
    glow: [],
  }),
  // The only one that was approved.
  lawnFlamingo: () => ({
    solid: [
      ...[-0.05, 0.05].map((x) => rod(STEEL, 0.012, 0.6, [x, 0.3, 0])), ball(0xf07aa0, 0.2, [0, 0.72, -0.04], [0.8, 0.8, 1.25]), rod(0xf07aa0, 0.035, 0.42, [0, 0.96, 0.2], [0.25, 0, 0]), ball(0xf07aa0, 0.075, [0, 1.18, 0.27]),
      cone(0x2a2430, 0.035, 0.14, [0, 1.13, 0.36], [Math.PI * 0.72, 0, 0]), box(0xd85a88, [0.02, 0.14, 0.26], [0.16, 0.74, -0.08]), box(0xf4eedd, [0.2, 0.13, 0.01], [0, 0.42, 0.04]),
    ],
    glow: [],
  }),
  cauldron: () => ({
    solid: [
      ball(IRON, 0.72, [0, 0.68, 0], [1, 0.82, 1]), ring(0x55505c, 0.62, 0.07, [0, 1.12, 0]), disc(0x2f8a4a, 0.58, 0.58, 0.04, [0, 1.12, 0]), ...round(3, (turn) => [rod(IRON, 0.07, 0.3, [Math.sin(turn) * 0.46, 0.14, Math.cos(turn) * 0.46])]),
      ...[-1, 1].map((side) => ring(0x55505c, 0.13, 0.025, [side * 0.74, 0.86, 0], [0, Math.PI / 2, 0])), rod(WOOD, 0.035, 1.2, [0.28, 1.4, -0.1], [0.12, 0, -0.45]), ...round(7, (turn, i) => [rod(WOOD, 0.05, 0.4, [Math.sin(turn) * 0.42, 0.05, Math.cos(turn) * 0.42], [Math.PI / 2, 0, turn + i])]),
    ],
    glow: [ball(0x9affa8, 0.13, [-0.2, 1.16, 0.12]), ball(0x9affa8, 0.09, [0.12, 1.17, 0.3]), ball(0x9affa8, 0.07, [0.05, 1.42, 0.1]), ball(0x9affa8, 0.045, [-0.1, 1.64, 0.02]), ...round(4, (turn) => flame(Math.sin(turn + 0.4) * 0.34, 0.12, Math.cos(turn + 0.4) * 0.34, 0.07))],
  }),
  crystalStand: () => ({
    solid: [
      disc(PURPLE, 0.33, 0.36, 0.66, [0, 0.33, 0]), ring(GOLD, 0.335, 0.02, [0, 0.62, 0]), disc(0x54307c, 0.35, 0.33, 0.05, [0, 0.68, 0]), disc(GOLD, 0.1, 0.17, 0.12, [0, 0.76, 0]), ball(0x7a5ab8, 0.23, [0, 1.02, 0]),
    ],
    glow: [ball(0xd8b0ff, 0.12, [0.03, 1.04, 0.13]), ball(0xffffff, 0.035, [-0.09, 1.14, 0.17]), ...round(4, (turn) => [ball(GOLD, 0.018, [Math.sin(turn + 0.6) * 0.35, 0.3, Math.cos(turn + 0.6) * 0.35])])],
  }),
  moat: (n) => ({
    solid: [
      box(STONE, [5.9, 0.34, 1.9], [0, 0.17, 0]), box(WATER, [5.56, 0.04, 1.56], [0, 0.35, 0]), ...[-0.87, 0.87].map((z) => box(SHADE, [5.94, 0.1, 0.2], [0, 0.39, z])), ...[-2.87, 2.87].map((x) => box(SHADE, [0.2, 0.1, 1.94], [x, 0.39, 0])),
      ...[-1.9, 0.3, 1.8].map((x, i) => disc(0x4a9a4e, 0.2, 0.2, 0.02, [x + (n % 3) * 0.2, 0.385, (i % 2 ? 0.34 : -0.3)], 9)), ball(0xf0a0c8, 0.08, [0.3 + (n % 3) * 0.2, 0.44, 0.34], [1, 0.8, 1]),
      // Regulation crocodile, one per moat.
      ball(0x4a7a3a, 0.16, [-0.8, 0.4, 0.1], [1.8, 0.5, 0.9]), box(0x4a7a3a, [0.44, 0.07, 0.18], [-0.38, 0.41, 0.1]), ...[-0.06, 0.06].map((z) => ball(0x5c8e48, 0.045, [-0.62, 0.5, 0.1 + z])),
    ],
    glow: [...[-0.06, 0.06].map((z) => ball(PALE, 0.02, [-0.59, 0.52, 0.1 + z])), ...[[-2.1, 0.4], [0.9, -0.45], [2.2, 0.2]].map(([x, z]) => box(0x7ac4e8, [0.6, 0.006, 0.03], [x, 0.376, z]))],
  }),
  suitOfArmour: () => ({
    solid: [
      box(STONE, [0.62, 0.2, 0.62], [0, 0.1, 0]), ...[-0.1, 0.1].flatMap((x) => [box(STEEL, [0.14, 0.62, 0.17], [x, 0.52, 0]), box(0x7e8692, [0.16, 0.08, 0.26], [x, 0.24, 0.04]), ball(0x7e8692, 0.09, [x, 0.56, 0.05])]),
      box(STEEL, [0.42, 0.5, 0.28], [0, 1.08, 0]), box(0x7e8692, [0.44, 0.07, 0.3], [0, 0.84, 0]), ...[-0.28, 0.28].flatMap((x) => [ball(0x7e8692, 0.13, [x, 1.3, 0]), box(STEEL, [0.11, 0.5, 0.13], [x, 1.02, 0.03])]),
      ball(STEEL, 0.17, [0, 1.52, 0], [0.95, 1.15, 1]), box(0x1c1a22, [0.24, 0.035, 0.03], [0, 1.54, 0.16]), cone(PURPLE, 0.07, 0.34, [0, 1.82, -0.05], [-0.3, 0, 0]), rod(WOOD, 0.022, 1.9, [0.3, 1.14, 0.2]), cone(0xe0e6ee, 0.06, 0.24, [0.3, 2.2, 0.2]),
      box(PURPLE, [0.22, 0.3, 0.02], [0, 1.08, 0.15]), ball(GOLD, 0.05, [0, 1.1, 0.165], [1, 1, 0.3]),
    ],
    glow: [],
  }),
  longTable: () => {
    const candles = [-1.4, 0, 1.4].map((x) => candle(x, 1.0, 0, 0.18));
    return {
      solid: [
        box(WOOD, [4.7, 0.1, 1.5], [0, 0.82, 0]), box(PURPLE, [4.72, 0.02, 0.6], [0, 0.882, 0]), ...[-2, 0, 2].flatMap((x) => [box(0x543620, [0.18, 0.78, 1.1], [x, 0.4, 0]), box(0x543620, [0.28, 0.08, 1.4], [x, 0.04, 0])]),
        ...[-1.9, -0.95, 0.95, 1.9].flatMap((x) => [-0.5, 0.5].flatMap((z) => [disc(GOLD, 0.16, 0.13, 0.025, [x, 0.89, z]), rod(STEEL, 0.035, 0.15, [x + 0.24, 0.95, z])])),
        disc(0xd8c08a, 0.36, 0.36, 0.04, [0.7, 0.9, 0]), ball(0xa8642e, 0.22, [0.7, 1.04, 0], [1.3, 0.75, 1]), box(0x8a5a34, [0.4, 0.14, 0.2], [-0.7, 0.96, 0.02], [0, 0.4, 0]), ...candles.flatMap(({ solid }) => solid), ...[-1.4, 0, 1.4].map((x) => disc(GOLD, 0.05, 0.12, 0.12, [x, 0.95, 0])),
        // The seating plan. It has been to a vote.
        box(0xf4eedd, [0.5, 0.012, 0.34], [-1.95, 0.905, 0], [0, 0.15, 0]),
      ],
      glow: candles.flatMap(({ glow }) => glow),
    };
  },
  tallCandelabra: () => {
    const arms = [[0, 1.78, 0], [-0.24, 1.6, 0], [0.24, 1.6, 0], [0, 1.6, 0.24], [0, 1.6, -0.24]];
    const candles = arms.map(([x, y, z]) => candle(x, y, z, 0.18));
    return {
      solid: [disc(GOLD, 0.1, 0.24, 0.1, [0, 0.05, 0]), rod(GOLD, 0.035, 1.6, [0, 0.9, 0]), ball(GOLD, 0.07, [0, 0.9, 0]), box(GOLD, [0.5, 0.03, 0.03], [0, 1.52, 0]), box(GOLD, [0.03, 0.03, 0.5], [0, 1.52, 0]), ...arms.map(([x, y, z]) => disc(GOLD, 0.055, 0.03, 0.07, [x, y - 0.03, z])), ...candles.flatMap(({ solid }) => solid)],
      glow: candles.flatMap(({ glow }) => glow),
    };
  },
  tomb: (n) => ({
    solid: [
      box(0xa8a2a8, [1.84, 0.56, 0.84], [0, 0.32, 0]), box(0x8a8490, [1.94, 0.1, 0.94], [0, 0.05, 0]), box(0xc0bac0, [1.94, 0.12, 0.94], [n % 3 === 0 ? 0.16 : 0, 0.66, 0], [0, n % 3 === 0 ? 0.14 : 0, 0]),
      ball(0xd0cad0, 0.16, [-0.62, 0.8, 0], [1, 0.8, 1]), box(0xd0cad0, [0.9, 0.12, 0.34], [0, 0.78, 0]), box(0xd0cad0, [0.3, 0.16, 0.24], [0.6, 0.78, 0]), ...[-0.5, 0, 0.5].map((x) => box(0x8a8490, [0.32, 0.32, 0.02], [x, 0.34, 0.425])),
      // Rent is on the side.
      box(0xf4eedd, [0.2, 0.26, 0.012], [0.06, 0.36, 0.44], [0, 0, 0.08]),
    ],
    glow: [],
  }),
  headstone: () => ({
    solid: [box(0x9a949c, [0.62, 0.62, 0.18], [0, 0.31, 0]), paint(new THREE.CylinderGeometry(0.31, 0.31, 0.18, 16), 0x9a949c, [0, 0.62, 0], [Math.PI / 2, 0, 0]), box(0x7a7480, [0.76, 0.1, 0.32], [0, 0.05, 0]), ...[0.7, 0.58, 0.46].map((y, i) => box(0x5a5460, [0.36 - i * 0.06, 0.03, 0.01], [0, y, 0.095]))],
    glow: [],
  }),
  houseBanner: () => ({
    solid: [
      disc(DARK, 0.2, 0.24, 0.07, [0, 0.035, 0]), rod(GOLD, 0.03, 2.7, [0, 1.35, -0.08]), ball(GOLD, 0.07, [0, 2.74, -0.08]), box(GOLD, [0.74, 0.04, 0.04], [0, 2.56, -0.04]), box(PURPLE, [0.66, 1.5, 0.03], [0, 1.8, 0]), ...[-0.22, 0, 0.22].map((x) => cone(PURPLE, 0.11, 0.24, [x, 0.95, 0], [Math.PI, 0, 0])),
      ...[-0.31, 0.31].map((x) => box(GOLD, [0.03, 1.5, 0.035], [x, 1.8, 0])), box(GOLD, [0.28, 0.24, 0.012], [0, 1.86, 0.02]), cone(GOLD, 0.2, 0.2, [0, 2.08, 0.012]), box(PURPLE, [0.09, 0.14, 0.014], [0, 1.81, 0.022]),
    ],
    glow: [],
  }),
  // The arms of the association: a house, rampant.
  hallCrest: () => ({
    solid: [
      disc(0x54307c, 5.9, 5.9, 0.012, [0, 0.008, 0], 48), disc(0xe6ddcc, 5.4, 5.4, 0.012, [0, 0.013, 0], 48), disc(0x7a4aac, 4.9, 4.9, 0.012, [0, 0.018, 0], 48),
      ...round(12, (turn) => [box(GOLD, [0.16, 0.012, 1.1], [Math.sin(turn) * 4.1, 0.028, Math.cos(turn) * 4.1], [0, turn, 0])]), disc(GOLD, 3.1, 3.1, 0.012, [0, 0.024, 0], 6), disc(0x54307c, 2.85, 2.85, 0.012, [0, 0.03, 0], 6),
      box(GOLD, [2.2, 0.012, 1.5], [0, 0.037, 0.5]), paint(new THREE.CylinderGeometry(1.55, 1.55, 0.012, 3), GOLD, [0, 0.037, -0.75], [0, Math.PI, 0]), box(0x54307c, [0.56, 0.012, 0.9], [0, 0.044, 0.8]), ...[-0.7, 0.7].map((x) => box(0x54307c, [0.36, 0.012, 0.36], [x, 0.044, 0.35])),
    ],
    glow: [],
  }),
  theChair: () => ({
    solid: [
      box(STONE, [1.8, 0.16, 1.5], [0, 0.08, 0]), box(DARK, [1.4, 0.36, 1], [0, 0.34, 0]), box(PURPLE, [1.2, 0.14, 0.9], [0, 0.58, 0.04]), box(GOLD, [1.44, 1.9, 0.16], [0, 1.4, -0.5]), box(PURPLE, [1.14, 1.5, 0.06], [0, 1.4, -0.4]),
      ...[-0.68, 0.68].flatMap((x) => [box(GOLD, [0.16, 0.4, 0.96], [x, 0.76, 0]), ball(GOLD, 0.13, [x, 1.02, 0.44]), cone(GOLD, 0.13, 0.5, [x, 2.56, -0.5])]), cone(GOLD, 0.24, 0.56, [0, 2.6, -0.5]),
    ],
    glow: [ball(0xc08aff, 0.09, [0, 2.24, -0.4]), ...[-0.68, 0.68].map((x) => ball(0xc08aff, 0.045, [x, 2.3, -0.41]))],
  }),
  brazier: () => ({
    solid: [...round(3, (turn) => [rod(IRON, 0.03, 0.96, [Math.sin(turn) * 0.16, 0.46, Math.cos(turn) * 0.16], [-Math.cos(turn) * 0.2, 0, Math.sin(turn) * 0.2])]), disc(IRON, 0.3, 0.14, 0.24, [0, 0.98, 0], 10), ring(0x5a5460, 0.3, 0.03, [0, 1.1, 0]), ...round(4, (turn) => [ball(0x2a2428, 0.09, [Math.sin(turn) * 0.14, 1.1, Math.cos(turn) * 0.14])])],
    glow: flame(0, 1.24, 0, 0.15),
  }),
};
