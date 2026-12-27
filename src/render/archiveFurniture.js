// The Archive's furniture. What is over one tile stands round the middle of all it covers.

import * as THREE from 'three';
import { ball, box, cone, paint, rod } from './paint.js';

const WOOD = 0x6e4630;
const WOOD_DARK = 0x442b20;
const WOOD_LIGHT = 0x94643f;
const BRASS = 0xc99a3e;
const PAPER = 0xf0e4c4;
const GREEN = 0x2f7a5c;
const LEATHER = 0x6e2f2a;
const MARBLE = 0xd8d2c4;
const IRON = 0x3a3d44;
const FLAME = 0xffb84a;
const SPINES = [0x7a2c28, 0x2c5442, 0x303e68, 0x8c6834, 0x58324e, 0x3e464a, 0x9e8c68];

const disc = (color, top, bottom, height, at, sides = 18) => paint(new THREE.CylinderGeometry(top, bottom, height, sides), color, at);
const ring = (color, radius, thick, at, turn = [Math.PI / 2, 0, 0], sides = 24) => paint(new THREE.TorusGeometry(radius, thick, 6, sides), color, at, turn);
const line = (count, part) => Array.from({ length: count }, (_, i) => part(i, (i + 0.5) / count - 0.5)).flat();
const round = (count, part) => Array.from({ length: count }, (_, i) => part((i / count) * Math.PI * 2, i)).flat();
const spine = (n) => SPINES[((n * 7) % 31) % SPINES.length];

/** A row of spines `wide` across on a shelf at height y, seen from both sides. */
const spines = (n, wide, y, deep = 0.36, high = 0.3) => line(Math.round(wide * 9), (i, share) => {
  const tall = high * (0.74 + (((i * 5 + n * 3) % 7) / 7) * 0.26);
  return (i + n) % 11 === 0 ? [] : [box(spine(i + n * 5), [wide / Math.round(wide * 9) - 0.012, tall, deep], [share * wide, y + tall / 2, 0])];
});

/** A reading lamp: a brass stem and a shade of green glass. */
const lamp = (x, y, z = 0) => ({
  solid: [rod(BRASS, 0.07, 0.03, [x, y + 0.015, z]), rod(BRASS, 0.018, 0.32, [x, y + 0.17, z]), box(BRASS, [0.34, 0.02, 0.05], [x, y + 0.42, z])],
  glow: [paint(new THREE.CylinderGeometry(0.06, 0.13, 0.13, 10), 0x4fe0a0, [x, y + 0.36, z], [0, 0, 0]), box(0xffe6a8, [0.2, 0.012, 0.16], [x, y + 0.292, z])],
});
const openBook = (x, y, z, turn = 0) => [
  box(LEATHER, [0.36, 0.02, 0.26], [x, y + 0.01, z], [0, turn, 0]),
  ...[-1, 1].map((side) => box(PAPER, [0.165, 0.035, 0.23], [x + side * 0.084 * Math.cos(turn), y + 0.035, z - side * 0.084 * Math.sin(turn)], [0, turn, side * -0.08])),
];
const candle = (x, y, z, high = 0.16) => ({ solid: [rod(PAPER, 0.035, high, [x, y + high / 2, z])], glow: [paint(new THREE.SphereGeometry(0.035, 8, 6).scale(1, 1.9, 1), FLAME, [x, y + high + 0.05, z])] });
const joined = (...parts) => ({ solid: parts.flatMap(({ solid = [] }) => solid), glow: parts.flatMap(({ glow = [] }) => glow) });

const bookcase = (chained) => (n) => ({
  solid: [
    box(chained ? 0x33282a : WOOD_DARK, [1, 2.24, 0.06], [0, 1.12, 0]), box(chained ? 0x33282a : WOOD, [1, 0.14, 0.46], [0, 0.07, 0]), box(chained ? 0x3e3032 : WOOD_LIGHT, [1.02, 0.1, 0.5], [0, 2.26, 0]),
    ...[-0.48, 0.48].map((x) => box(chained ? 0x3e3032 : WOOD, [0.05, 2.2, 0.44], [x, 1.1, 0])),
    ...[0.14, 0.66, 1.18, 1.7].flatMap((y, i) => [...(i ? [box(chained ? 0x3e3032 : WOOD, [0.96, 0.04, 0.44], [0, y - 0.02, 0])] : []), ...spines(n + i * 3, 0.9, y, 0.38, 0.42)]),
    ...(chained ? [0.36, 0.88, 1.4, 1.92].flatMap((y) => [-1, 1].flatMap((side) => line(8, (i, share) => [box(0x8a949c, [0.075, 0.03, 0.03], [share, y - Math.cos(share * Math.PI) * 0.07, side * 0.225], [0, 0, share])]))) : []),
  ],
  glow: chained && n % 3 === 0 ? [-1, 1].flatMap((side) => [-0.05, 0.05].map((x) => ball(0xff7a3a, 0.02, [0.2 + x, 0.98, side * 0.2]))) : [],
});

export const ARCHIVE_SHAPES = {
  bookcase: bookcase(false),
  chainedCase: bookcase(true),
  cardCabinet: (n) => ({
    solid: [
      box(WOOD, [0.96, 1.24, 0.76], [0, 0.7, 0]), box(WOOD_LIGHT, [1, 0.06, 0.82], [0, 1.35, 0]), box(WOOD_DARK, [0.98, 0.1, 0.78], [0, 0.05, 0]),
      ...[-1, 1].flatMap((side) => [0, 1, 2, 3, 4].flatMap((row) => [-0.31, 0, 0.31].flatMap((x, i) => {
        const out = side > 0 && (row * 3 + i + n) % 13 === 4 ? 0.2 : 0;
        const y = 0.24 + row * 0.23;
        return [box(WOOD_LIGHT, [0.28, 0.2, 0.05 + out], [x, y, side * (0.385 + out / 2)]), box(PAPER, [0.12, 0.06, 0.01], [x, y + 0.03, side * (0.415 + out)]), ball(BRASS, 0.022, [x, y - 0.05, side * (0.425 + out)])];
      }))),
      ...(n % 2 ? openBook(0.05, 1.38, 0.05, 0.3) : [box(PAPER, [0.2, 0.05, 0.14], [-0.2, 1.4, 0]), box(0xd8ccaa, [0.2, 0.05, 0.14], [-0.18, 1.45, 0.01], [0, 0.2, 0])]),
    ],
    glow: [],
  }),
  readingTable: (n) => joined({
    solid: [
      box(WOOD_LIGHT, [1.9, 0.07, 0.84], [0, 0.76, 0]), box(GREEN, [1.6, 0.01, 0.56], [0, 0.8, 0]), box(WOOD, [1.7, 0.12, 0.66], [0, 0.67, 0]),
      ...[-0.82, 0.82].flatMap((x) => [-0.32, 0.32].map((z) => box(WOOD_DARK, [0.09, 0.72, 0.09], [x, 0.36, z]))),
      ...openBook(-0.42, 0.8, 0.12, 0.2), ...(n % 2 ? openBook(0.5, 0.8, -0.06, -0.3) : [box(spine(n), [0.3, 0.07, 0.22], [0.5, 0.84, 0.04]), box(spine(n + 2), [0.28, 0.06, 0.2], [0.51, 0.905, 0.04], [0, 0.3, 0])]),
    ],
  }, lamp(0.04, 0.8, -0.08)),
  copyDesk: (n) => joined({
    solid: [
      ...[-0.36, 0.36].map((x) => box(WOOD_DARK, [0.07, 0.86, 0.6], [x, 0.43, 0])), box(WOOD, [0.82, 0.1, 0.66], [0, 0.82, 0]),
      box(WOOD_LIGHT, [0.8, 0.05, 0.6], [0, 1.0, 0.02], [0.42, 0, 0]), box(PAPER, [0.5, 0.012, 0.42], [-0.04, 1.035, 0.02], [0.42, 0, 0]),
      ...[0, 1, 2, 3].map((i) => box(0x4a3a34, [0.36 - (i % 2) * 0.1, 0.006, 0.02], [-0.04 - (i % 2) * 0.05, 1.09 - i * 0.034, -0.08 + i * 0.075], [0.42, 0, 0])),
      box(n % 2 ? 0xb8402e : 0x2f5a9a, [0.09, 0.008, 0.09], [-0.24, 1.098, -0.12], [0.42, 0, 0]),
      rod(0x17181f, 0.05, 0.08, [0.32, 1.1, -0.2]), paint(new THREE.ConeGeometry(0.03, 0.34, 5), 0xf6f2e6, [0.33, 1.3, -0.2], [0, 0, -0.35]),
    ],
  }, candle(-0.33, 1.06, -0.24, 0.14)),
  magazineRack: (n) => ({
    solid: [
      box(WOOD, [1, 0.1, 0.5], [0, 0.05, 0]), ...[-0.48, 0.48].map((x) => box(WOOD, [0.04, 1.0, 0.44], [x, 0.5, 0])),
      ...[-1, 1].flatMap((side) => [0.26, 0.56, 0.86].flatMap((y, row) => [
        box(WOOD_LIGHT, [0.96, 0.04, 0.1], [0, y - 0.15, side * (0.24 - row * 0.07)]),
        ...[-0.33, 0, 0.33].map((x, i) => box([0xd8543a, 0x3a8fb0, 0xe0b040, 0x5a9a5a, 0xc05a8a, PAPER][(n * 2 + row * 3 + i) % 6], [0.25, 0.28, 0.02], [x, y, side * (0.21 - row * 0.07)], [side * -0.3, 0, 0])),
        ...[-0.33, 0, 0.33].map((x) => box(PAPER, [0.19, 0.05, 0.022], [x, y + 0.075, side * (0.19 - row * 0.07)], [side * -0.3, 0, 0])),
      ])),
    ],
    glow: [],
  }),
  globe: (n) => ({
    solid: [
      disc(WOOD_DARK, 0.5, 0.62, 0.12, [0, 0.06, 0]), ...round(4, (turn) => [box(WOOD, [0.09, 0.66, 0.09], [Math.sin(turn) * 0.6, 0.42, Math.cos(turn) * 0.6], [0, turn, 0])]),
      ring(WOOD_LIGHT, 0.82, 0.06, [0, 0.8, 0]), ball(n % 2 ? 0x3e7a86 : 0xc8a868, 0.7, [0, 0.98, 0]),
      ...[[0.3, 0.3, 0.5, 0.34], [-0.44, 0.1, 0.42, 0.3], [0.52, -0.1, -0.3, 0.3], [-0.2, 0.46, -0.44, 0.3], [0.05, 0.62, 0.1, 0.26], [-0.58, 0.2, -0.2, 0.24]].map(([x, y, z, r]) => ball(n % 2 ? 0x9aa85a : 0x8a5a34, r, [x * 0.86, 0.98 + y * 0.86, z * 0.86])),
      ring(BRASS, 0.76, 0.03, [0, 0.98, 0], [0, 0.5, 0.4]), ball(BRASS, 0.06, [0.3, 1.68, 0]),
    ],
    glow: [],
  }),
  mapTable: () => joined({
    solid: [
      box(WOOD, [2.84, 0.1, 1.8], [0, 0.76, 0]), box(WOOD_LIGHT, [2.7, 0.03, 1.66], [0, 0.82, 0]), box(PAPER, [2.2, 0.012, 1.3], [-0.05, 0.842, 0.02], [0, 0.05, 0]),
      ...[-1.28, 1.28].flatMap((x) => [-0.78, 0.78].map((z) => box(WOOD_DARK, [0.14, 0.72, 0.14], [x, 0.36, z]))),
      ...[[-0.5, 0.2, 0.3, 0x7f9a68], [0.35, -0.2, 0.38, 0x7f9a68], [0.75, 0.35, 0.18, 0x6e9aa4], [-0.9, -0.25, 0.2, 0x6e9aa4], [0, 0.42, 0.14, 0xb88a50]].map(([x, z, r, color]) => disc(color, r, r, 0.012, [x, 0.852, z], 9)),
      ...[0, 1, 2, 3, 4, 5].map((i) => box(0xa83a2c, [0.12, 0.01, 0.03], [-0.6 + i * 0.22, 0.862, 0.1 + Math.sin(i) * 0.16], [0, i, 0])),
      ...[[-0.6, 0.1], [0.5, -0.15]].flatMap(([x, z]) => [rod(BRASS, 0.012, 0.2, [x, 0.95, z]), ball(0xd8303c, 0.045, [x, 1.06, z])]),
      rod(PAPER, 0.05, 1.1, [1.12, 0.89, -0.1], [Math.PI / 2, 0, 0]), rod(0xd8ccaa, 0.045, 0.9, [1.23, 0.88, 0.1], [Math.PI / 2, 0, 0]),
    ],
  }, lamp(-1.16, 0.84, -0.6)),
  frontDesk: () => joined({
    solid: [
      box(WOOD, [2.84, 0.94, 0.72], [0, 0.47, 0]), box(WOOD_LIGHT, [2.96, 0.08, 0.88], [0, 0.98, 0]), box(WOOD_DARK, [2.88, 0.12, 0.76], [0, 0.06, 0]),
      ...line(5, (i, share) => [box(WOOD_DARK, [0.46, 0.6, 0.02], [share * 2.7, 0.5, 0.365]), box(WOOD_LIGHT, [0.36, 0.5, 0.02], [share * 2.7, 0.5, 0.375])]),
      disc(BRASS, 0.02, 0.09, 0.08, [0.2, 1.06, 0.18], 14), ball(BRASS, 0.02, [0.2, 1.11, 0.18]),
      ...[0, 1, 2, 3, 4].map((i) => box(spine(i + 1), [0.36, 0.07, 0.26], [-0.95 + (i % 2) * 0.03, 1.055 + i * 0.07, 0], [0, i * 0.2, 0])), ...openBook(-0.3, 1.02, 0.05, 0.1),
    ],
  }, lamp(0.95, 1.02, -0.05)),
  armchair: () => ({
    solid: [
      box(LEATHER, [0.84, 0.3, 0.76], [0, 0.29, 0]), box(0x82392f, [0.56, 0.12, 0.58], [0, 0.49, 0.06]), box(LEATHER, [0.8, 0.74, 0.2], [0, 0.78, -0.3], [-0.12, 0, 0]),
      ...[-0.35, 0.35].flatMap((x) => [box(LEATHER, [0.16, 0.3, 0.72], [x, 0.56, 0.02]), rod(0x82392f, 0.1, 0.72, [x, 0.72, 0.02], [Math.PI / 2, 0, 0]), box(WOOD_DARK, [0.08, 0.14, 0.08], [x, 0.07, 0.3]), box(WOOD_DARK, [0.08, 0.14, 0.08], [x, 0.07, -0.3])]),
      ...[-0.2, 0, 0.2].flatMap((x) => [0.72, 0.94].map((y) => ball(BRASS, 0.018, [x, y, -0.2 - (y - 0.72) * 0.12]))),
    ],
    glow: [],
  }),
  glassCase: (n) => ({
    solid: [
      box(WOOD, [1.86, 0.74, 0.82], [0, 0.37, 0]), box(BRASS, [1.9, 0.05, 0.86], [0, 0.77, 0]), box(BRASS, [1.9, 0.04, 0.86], [0, 1.34, 0]),
      ...[-0.92, 0.92].flatMap((x) => [-0.4, 0.4].map((z) => box(BRASS, [0.04, 0.56, 0.04], [x, 1.05, z]))), box(0x3a2030, [1.7, 0.04, 0.66], [0, 0.81, 0]),
      ...(n % 2 ? [box(LEATHER, [0.5, 0.12, 0.36], [0, 0.9, 0], [0, 0.3, 0]), box(BRASS, [0.14, 0.125, 0.37], [0, 0.9, 0], [0, 0.3, 0])]
        : [ball(MARBLE, 0.15, [0, 1.0, 0]), box(MARBLE, [0.18, 0.12, 0.16], [0, 0.88, 0.04]), ...[-0.05, 0.05].map((x) => ball(0x15161c, 0.035, [x, 1.0, 0.13]))]),
      ...[-0.6, 0.6].flatMap((x) => [rod(PAPER, 0.045, 0.3, [x, 0.87, 0], [Math.PI / 2, 0, 0.3]), rod(0xa83a2c, 0.047, 0.05, [x, 0.87, 0], [Math.PI / 2, 0, 0.3])]),
    ],
    glow: [...[-0.41, 0.41].map((z) => box(0x9affd0, [1.78, 0.02, 0.02], [0, 1.3, z])), ...[-0.75, 0.3].map((x) => box(0xd8fff0, [0.03, 0.44, 0.012], [x, 1.06, 0.415], [0, 0, -0.5]))],
  }),
  bust: (n) => ({
    solid: [
      box(0x9a948a, [0.7, 0.12, 0.7], [0, 0.06, 0]), box(MARBLE, [0.54, 0.9, 0.54], [0, 0.56, 0]), box(0x9a948a, [0.64, 0.08, 0.64], [0, 1.05, 0]),
      ball(MARBLE, 0.24, [0, 1.24, 0], [1.3, 0.8, 0.8]), rod(MARBLE, 0.09, 0.18, [0, 1.42, 0]), ball(MARBLE, 0.18, [0, 1.62, 0], [0.9, 1.15, 0.95]), cone(MARBLE, 0.04, 0.1, [0, 1.6, 0.19], [Math.PI / 2, 0, 0]),
      ...(n % 2 ? [ball(0xc4beb2, 0.14, [0, 1.47, 0.1], [0.8, 1.1, 0.7])] : [ball(0xc4beb2, 0.19, [0, 1.72, -0.03], [1, 0.7, 1])]), box(BRASS, [0.34, 0.12, 0.02], [0, 0.7, 0.28]),
    ],
    glow: [],
  }),
  bookPile: (n) => ({
    solid: [0, 1, 2, 3, 4, 5].map((i) => box(spine(i + n), [0.62 - (i % 3) * 0.07, 0.13, 0.46 - (i % 2) * 0.05], [((i * 7) % 5) * 0.02 - 0.04, 0.065 + i * 0.13, 0], [0, i * 0.35 + n, 0])).concat(openBook(0, 0.78, 0, 0.5 + n)),
    glow: [],
  }),
  tallClock: () => ({
    solid: [
      box(WOOD_DARK, [0.66, 0.2, 0.52], [0, 0.1, 0]), box(WOOD, [0.5, 1.4, 0.4], [0, 0.9, 0]), box(WOOD_LIGHT, [0.64, 0.6, 0.5], [0, 1.9, 0]), box(WOOD_DARK, [0.7, 0.08, 0.56], [0, 2.22, 0]),
      ball(BRASS, 0.07, [0, 2.32, 0]), box(0x1a1412, [0.32, 0.9, 0.02], [0, 0.95, 0.205]), rod(BRASS, 0.012, 0.6, [0.05, 1.05, 0.22], [0, 0, 0.12]), disc(BRASS, 0.09, 0.09, 0.02, [0.09, 0.72, 0.22]),
      box(0x17181f, [0.03, 0.17, 0.02], [0, 1.96, 0.272]), box(0x17181f, [0.12, 0.03, 0.02], [0.05, 1.89, 0.272]),
    ],
    glow: [paint(new THREE.CircleGeometry(0.22, 24), 0xffeec0, [0, 1.9, 0.262])],
  }),
  rotundaFloor: () => ({
    solid: [
      disc(0x2e5a4c, 5.4, 5.4, 0.012, [0, 0.006, 0], 56), disc(0xb8a888, 5.0, 5.0, 0.014, [0, 0.007, 0], 56), disc(0x2e5a4c, 3.4, 3.4, 0.016, [0, 0.008, 0], 48), disc(0xc4b494, 3.1, 3.1, 0.018, [0, 0.009, 0], 48),
      // An open eye, for the library that sees everybody's record.
      paint(new THREE.CircleGeometry(1, 40).scale(2.3, 1.15, 1).rotateX(-Math.PI / 2), 0x23463c, [0, 0.022, 0]), disc(0xc99a3e, 0.92, 0.92, 0.026, [0, 0.013, 0], 32), disc(0x14201c, 0.44, 0.44, 0.03, [0, 0.015, 0], 24),
      ...round(16, (turn, i) => [box(i % 2 ? 0x8a6a3a : 0x6e4630, [0.26, 0.012, 1.3], [Math.sin(turn) * 4.2, 0.018, Math.cos(turn) * 4.2], [0, turn, 0])]),
    ],
    glow: round(32, (turn) => [box(0x6ae0b0, [0.3, 0.012, 0.04], [Math.sin(turn) * 5.2, 0.022, Math.cos(turn) * 5.2], [0, turn, 0])]),
  }),
  candleStand: () => joined({
    solid: [
      ...round(3, (turn) => [box(IRON, [0.05, 0.05, 0.26], [Math.sin(turn) * 0.12, 0.05, Math.cos(turn) * 0.12], [0, turn, 0])]), rod(IRON, 0.03, 1.3, [0, 0.68, 0]), ring(IRON, 0.19, 0.022, [0, 1.36, 0], undefined, 16),
      box(IRON, [0.4, 0.025, 0.03], [0, 1.34, 0]), box(IRON, [0.03, 0.025, 0.4], [0, 1.34, 0]),
    ],
  }, candle(0, 1.34, 0, 0.3), candle(0.18, 1.36, 0, 0.16), candle(-0.18, 1.36, 0, 0.22), candle(0, 1.36, 0.18, 0.13), candle(0, 1.36, -0.18, 0.19)),
};
