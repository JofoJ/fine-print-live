// The fair's furniture. What is over one tile stands round the middle of all it covers.

import * as THREE from 'three';
import { ball, box, cone, paint, rod } from './paint.js';

const RED = 0xb8323a;
const CREAM = 0xeadfc2;
const WOOD = 0x8f6b46;
const WOOD_DARK = 0x5e432c;
const GOLD = 0xd8a23c;
const HAY = 0xd8b252;
const HAY_DARK = 0xb08a38;
const TEAL = 0x2f9a9c;
const PURPLE = 0x5a4a9c;
const STEEL = 0x9aa6ac;
const BULB = 0xffd27a;

const disc = (color, top, bottom, height, at, sides = 20) => (
  paint(new THREE.CylinderGeometry(top, bottom, height, sides), color, at));
const ring = (color, radius, thick, at, turn = [Math.PI / 2, 0, 0], sides = 20) => (
  paint(new THREE.TorusGeometry(radius, thick, 6, sides), color, at, turn));
const round = (count, part) => Array.from({ length: count }, (_, i) => part((i / count) * Math.PI * 2, i)).flat();
const line = (count, part) => Array.from({ length: count }, (_, i) => part(i, (i + 0.5) / count - 0.5)).flat();
const pick = (list, n) => list[n % list.length];

/** An awning in stripes over a front `width` wide, sloping down toward +z. */
const awning = (width, y, z, color, deep = 0.7) => line(Math.round(width * 3), (i, share) => [
  box(i % 2 ? CREAM : color, [width / Math.round(width * 3), 0.05, deep], [share * width, y, z], [0.38, 0, 0]),
  box(i % 2 ? CREAM : color, [width / Math.round(width * 3), 0.16, 0.04], [share * width, y - 0.2, z + deep * 0.46]),
]);

function star(outer, inner) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i += 1) {
    const radius = i % 2 ? inner : outer;
    shape[i ? 'lineTo' : 'moveTo'](Math.sin((i * Math.PI) / 5) * radius, Math.cos((i * Math.PI) / 5) * radius);
  }
  return new THREE.ShapeGeometry(shape);
}

/** A stuffed animal of no kind anybody has claimed. */
const plush = (color, x, y, z, size = 1) => [
  ball(color, 0.13 * size, [x, y, z]), ball(color, 0.1 * size, [x, y + 0.18 * size, z + 0.02]),
  ...[-0.07, 0.07].map((dx) => ball(color, 0.04 * size, [x + dx * size, y + 0.27 * size, z])),
];

/** A carousel horse on its pole, facing the way round. */
function horse(color, saddle, turn, radius, lift) {
  const parts = [
    ball(color, 0.24, [0, 0.95 + lift, 0], [0.75, 0.8, 1.5]), box(color, [0.16, 0.44, 0.2], [0, 1.2 + lift, 0.36], [0.5, 0, 0]),
    ball(color, 0.13, [0, 1.42 + lift, 0.52], [0.8, 0.8, 1.5]), box(saddle, [0.4, 0.1, 0.3], [0, 1.13 + lift, -0.02]),
    ...[-0.1, 0.1].flatMap((x) => [[0.3, 0.5], [-0.3, -0.5]].map(([z, lean]) => box(color, [0.08, 0.44, 0.09], [x, 0.64 + lift, z], [lean * -1, 0, 0]))),
    box(saddle, [0.06, 0.36, 0.1], [0, 1.3 + lift, 0.24], [0.5, 0, 0]), rod(GOLD, 0.03, 2.1, [0, 1.35, 0]),
  ];
  for (const part of parts) part.translate(radius, 0, 0).rotateY(turn);
  return parts;
}

export const FAIR_SHAPES = {
  careerBooth: (n) => {
    const color = pick([RED, TEAL, PURPLE, 0x3f8a4a, GOLD], n);
    return {
      solid: [
        box(WOOD, [1.8, 0.8, 0.6], [0, 0.4, 0.1]), box(color, [1.84, 0.5, 0.02], [0, 0.45, 0.41]), box(CREAM, [1.9, 0.06, 0.74], [0, 0.83, 0.1]),
        ...[-0.88, 0.88].map((x) => rod(WOOD_DARK, 0.035, 2, [x, 1, -0.3])), box(color, [1.86, 0.46, 0.06], [0, 1.86, -0.3]), box(CREAM, [1.5, 0.05, 0.02], [0, 1.8, -0.26]),
        box(CREAM, [0.3, 0.05, 0.22], [-0.5, 0.88, 0.16], [0, 0.2, 0]), box(CREAM, [0.3, 0.09, 0.22], [0.1, 0.9, 0.08]), rod(0x15161c, 0.05, 0.12, [0.55, 0.92, 0.2]),
      ],
      glow: line(7, (i, share) => [ball(BULB, 0.045, [share * 1.8, 2.12, -0.28])]),
    };
  },
  gameStall: (n) => {
    const color = pick([RED, TEAL, PURPLE], n);
    return {
      solid: [
        box(WOOD, [2.8, 0.8, 0.5], [0, 0.4, 0.66]), box(CREAM, [2.9, 0.07, 0.6], [0, 0.83, 0.64]), ...line(7, (i, share) => [box(i % 2 ? CREAM : color, [0.4, 0.7, 0.02], [share * 2.8, 0.4, 0.92])]),
        box(WOOD_DARK, [2.8, 2, 0.1], [0, 1, -0.88]), ...[-1.38, 1.38].flatMap((x) => [box(WOOD_DARK, [0.08, 1.9, 1.5], [x, 0.95, -0.15]), rod(CREAM, 0.05, 2.1, [x, 1.05, 0.7])]),
        ...awning(2.9, 2.22, 0.36, color, 1.2), ...[0.95, 1.5].map((y) => box(WOOD, [2.7, 0.05, 0.3], [0, y, -0.7])),
        ...line(6, (i, share) => [...plush(pick([0xe86a9a, 0x6ac0e8, 0xf0c04a, 0x8ad07a], n + i), share * 2.5, 1.1, -0.66), ...plush(pick([0xb08ae0, 0xf08a5a, 0x7ad8c8], n + i), share * 2.5, 1.65, -0.66)]),
        ...line(3, (i, share) => [disc(CREAM, 0.05, 0.08, 0.24, [share * 2.2, 0.98, 0.6], 10), disc(color, 0.056, 0.056, 0.04, [share * 2.2, 1.02, 0.6], 10)]),
      ],
      glow: line(9, (i, share) => [ball(BULB, 0.05, [share * 2.9, 1.98, 0.97])]),
    };
  },
  ticketBooth: () => ({
    solid: [
      box(RED, [0.88, 0.9, 0.88], [0, 0.45, 0]), box(CREAM, [0.94, 0.07, 0.94], [0, 0.92, 0]), ...[-0.4, 0.4].flatMap((x) => [-0.4, 0.4].map((z) => box(CREAM, [0.08, 0.9, 0.08], [x, 1.38, z]))),
      box(0x2a2038, [0.7, 0.86, 0.7], [0, 1.36, 0]), paint(new THREE.ConeGeometry(0.72, 0.5, 4), RED, [0, 2.06, 0], [0, Math.PI / 4, 0]), ball(GOLD, 0.08, [0, 2.36, 0]),
      box(CREAM, [0.5, 0.2, 0.02], [0, 0.56, 0.45]), box(GOLD, [0.36, 0.03, 0.02], [0, 0.56, 0.465]),
    ],
    glow: [box(0xffc060, [0.44, 0.44, 0.02], [0, 1.42, 0.36]), box(0xffc060, [0.02, 0.44, 0.44], [0.36, 1.42, 0]), ...line(4, (i, share) => [ball(BULB, 0.045, [share * 0.9, 1.84, 0.47])])],
  }),
  hayBale: (n) => ({
    solid: [
      box(n % 2 ? HAY : 0xcfa748, [0.96, 0.58, 0.76], [0, 0.29, 0]), ...[-0.24, 0.24].map((x) => box(0x7a5a3a, [0.03, 0.6, 0.78], [x, 0.29, 0])),
      ...[0, 1, 2, 3].map((i) => box(HAY_DARK, [0.2, 0.02, 0.02], [0.3 - i * 0.2, 0.12 + ((i * 7 + n) % 5) * 0.1, 0.385], [0, 0, i])),
    ],
    glow: [],
  }),
  hayStack: (n) => ({
    solid: [
      box(HAY, [0.96, 0.56, 0.88], [0, 0.28, 0]), box(0xcfa748, [0.86, 0.54, 0.86], [0.02, 0.84, 0], [0, 0.1, 0]), ...(n % 2 ? [box(HAY, [0.76, 0.48, 0.7], [-0.03, 1.34, 0], [0, -0.14, 0])] : []),
      ...[-0.22, 0.22].map((x) => box(0x7a5a3a, [0.03, 1.13, 0.9], [x, 0.56, 0])),
    ],
    glow: [],
  }),
  stallRail: () => ({
    solid: [box(CREAM, [0.12, 0.9, 0.12], [-0.44, 0.45, 0]), ...[0.36, 0.76].map((y) => box(0xa84838, [1, 0.13, 0.07], [0, y, 0])), box(0xa84838, [1.02, 0.1, 0.05], [0, 0.56, 0], [0, 0, 0.38])],
    glow: [],
  }),
  striker: () => ({
    solid: [
      box(RED, [0.8, 0.22, 0.8], [0, 0.11, 0]), disc(GOLD, 0.2, 0.24, 0.1, [0, 0.27, 0.16], 14), box(CREAM, [0.34, 2.6, 0.12], [0, 1.4, -0.28]), box(RED, [0.42, 2.6, 0.06], [0, 1.4, -0.33]),
      ...line(8, (i, share) => [box(i % 2 ? RED : TEAL, [0.26, 0.04, 0.02], [0, 1.4 + share * 2.3, -0.21])]), ball(GOLD, 0.2, [0, 2.8, -0.28], [1, 0.8, 1]),
      rod(WOOD, 0.03, 0.9, [0.3, 0.6, 0.1], [0, 0, 0.3]), box(WOOD_DARK, [0.3, 0.18, 0.18], [0.17, 1.05, 0.1], [0, 0, 0.3]),
    ],
    glow: [ball(0xff5a4a, 0.06, [0, 1.1, -0.19]), ...[-0.24, 0.24].flatMap((x) => [0.6, 1.2, 1.8, 2.4].map((y) => ball(BULB, 0.045, [x, y, -0.26])))],
  }),
  foodCart: (n) => {
    const color = pick([0xe07a2c, TEAL, RED, 0xe05a86], n);
    return {
      solid: [
        box(color, [1.8, 0.66, 0.78], [0, 0.55, 0]), box(CREAM, [1.88, 0.06, 0.88], [0, 0.91, 0]), ...[-0.6, 0.6].map((x) => ring(WOOD_DARK, 0.24, 0.05, [x, 0.27, 0.42], [0, 0, 0], 14)),
        ...[-0.86, 0.86].flatMap((x) => [-0.36, 0.3].map((z) => rod(CREAM, 0.03, 1.1, [x, 1.46, z]))), ...awning(1.9, 2.08, 0.02, color, 0.94),
        box(0x5a6268, [0.5, 0.16, 0.44], [-0.56, 1.02, 0]), ...line(4, (i, share) => [cone(0xe0a85a, 0.07, 0.2, [0.35 + share * 0.8, 1.03, 0.16], [Math.PI, 0, 0]), ball(pick([0xf0c860, 0xf4e6d0, 0xe06a8a], n + i), 0.085, [0.35 + share * 0.8, 1.16, 0.16])]),
      ],
      glow: [box(0xffa62a, [0.42, 0.02, 0.36], [-0.56, 1.11, 0]), ...line(6, (i, share) => [ball(BULB, 0.045, [share * 1.8, 1.82, 0.47])])],
    };
  },
  picnicTable: (n) => ({
    solid: [
      ...[-0.3, 0, 0.3].map((z) => box(WOOD, [1.76, 0.06, 0.27], [0, 0.74, z])), ...[-0.72, 0.72].flatMap((z) => [box(0x7f5d3c, [1.76, 0.06, 0.24], [0, 0.44, z])]),
      ...[-0.6, 0.6].flatMap((x) => [box(WOOD_DARK, [0.08, 0.06, 1.56], [x, 0.4, 0]), box(WOOD_DARK, [0.08, 0.8, 0.08], [x, 0.38, 0.22], [-0.4, 0, 0]), box(WOOD_DARK, [0.08, 0.8, 0.08], [x, 0.38, -0.22], [0.4, 0, 0])]),
      box(RED, [0.36, 0.03, 0.26], [0.3, 0.785, 0.1], [0, 0.3, 0]), ball(0xe0a85a, 0.08, [0.3, 0.83, 0.1]), disc(n % 2 ? TEAL : CREAM, 0.07, 0.05, 0.2, [-0.36, 0.87, -0.1], 10),
    ],
    glow: [],
  }),
  carousel: () => ({
    solid: [
      disc(RED, 3.2, 3.3, 0.24, [0, 0.12, 0], 32), disc(0xc99a5a, 3.1, 3.1, 0.03, [0, 0.25, 0], 32), disc(CREAM, 0.72, 0.72, 2.4, [0, 1.4, 0], 12),
      ...round(12, (turn, i) => (i % 2 ? [box(0x9fd0e8, [0.26, 1.3, 0.02], [Math.sin(turn) * 0.72, 1.5, Math.cos(turn) * 0.72], [0, turn, 0])] : [box(GOLD, [0.08, 2.3, 0.05], [Math.sin(turn) * 0.72, 1.4, Math.cos(turn) * 0.72], [0, turn, 0])])),
      ...round(8, (turn, i) => horse(pick([CREAM, 0x6a4a38, 0xd8c8e8, 0x2f2a38], i), pick([RED, TEAL, GOLD, PURPLE], i), turn, 2.25, 0.14 * (i % 2 ? 1 : -1) + 0.1)),
      // The top is cut back to a rim, so as not to hide the horses or whoever is behind them.
      ring(GOLD, 0.86, 0.08, [0, 2.62, 0]), ...round(8, (turn, i) => [box(i % 2 ? CREAM : RED, [0.2, 0.09, 2.2], [Math.sin(turn) * 1.7, 2.5, Math.cos(turn) * 1.7], [0.08, turn, 0])]),
      ring(RED, 2.84, 0.1, [0, 2.4, 0], [Math.PI / 2, 0, 0], 32), cone(RED, 0.86, 0.6, [0, 2.95, 0]), ball(GOLD, 0.12, [0, 3.24, 0]),
    ],
    glow: [
      ...round(32, (turn) => [ball(BULB, 0.065, [Math.sin(turn) * 2.94, 2.4, Math.cos(turn) * 2.94])]),
      ...round(24, (turn) => [ball(0xffb648, 0.05, [Math.sin(turn) * 3.24, 0.14, Math.cos(turn) * 3.24])]),
    ],
  }),
  standingMirror: () => ({
    solid: [
      box(GOLD, [0.98, 1.96, 0.16], [0, 0.98, 0]), box(0x4a3468, [1, 0.12, 0.26], [0, 0.06, 0]), ball(GOLD, 0.12, [0, 2, 0]),
      ...[-1, 1].flatMap((side) => [box(0x9fc0dc, [0.8, 1.66, 0.02], [0, 1.02, side * 0.085]), box(0xe8f6ff, [0.1, 1.1, 0.01], [-0.1, 1.1, side * 0.098], [0, 0, -0.5]), box(0xe8f6ff, [0.04, 0.9, 0.01], [0.08, 1.1, side * 0.098], [0, 0, -0.5])]),
    ],
    glow: [],
  }),
  teacup: (n) => {
    const color = pick([0xe88aa8, 0x7ac0d8, 0xf0c860, 0x9ad08a], n);
    return {
      solid: [
        disc(CREAM, 0.92, 0.7, 0.1, [0, 0.1, 0], 24), disc(color, 0.8, 0.5, 0.62, [0, 0.46, 0], 24), ring(CREAM, 0.8, 0.045, [0, 0.77, 0], [Math.PI / 2, 0, 0], 24), disc(0x5a3a30, 0.72, 0.72, 0.02, [0, 0.765, 0], 24),
        disc(GOLD, 0.24, 0.24, 0.05, [0, 0.98, 0], 14), rod(STEEL, 0.05, 0.3, [0, 0.85, 0]), ...round(6, (turn) => [ball(CREAM, 0.09, [Math.sin(turn) * 0.69, 0.5, Math.cos(turn) * 0.69])]),
      ],
      glow: round(10, (turn) => [ball(BULB, 0.045, [Math.sin(turn) * 0.9, 0.17, Math.cos(turn) * 0.9])]),
    };
  },
  turntable: () => ({
    solid: [
      disc(0x3c4468, 6.4, 6.4, 0.012, [0, 0.006, 0], 48), disc(0x4c5880, 6.0, 6.0, 0.014, [0, 0.007, 0], 48), disc(0x3c4468, 3.1, 3.1, 0.016, [0, 0.008, 0], 40), disc(0x4c5880, 2.8, 2.8, 0.018, [0, 0.009, 0], 40),
      ...round(12, (turn, i) => [box(i % 2 ? 0x7a88ac : 0x8a94a8, [0.34, 0.012, 1.7], [Math.sin(turn) * 4.5, 0.012, Math.cos(turn) * 4.5], [0, turn + 0.5, 0])]),
      paint(star(1.5, 0.7), 0x8a94a8, [0, 0.022, 0], [-Math.PI / 2, 0, 0]),
    ],
    glow: round(36, (turn) => [ball(BULB, 0.05, [Math.sin(turn) * 6.42, 0.04, Math.cos(turn) * 6.42])]),
  }),
  rideControls: () => ({
    solid: [
      box(PURPLE, [0.86, 0.86, 0.6], [0, 0.43, -0.04]), box(CREAM, [0.9, 0.08, 0.66], [0, 0.93, 0], [0.3, 0, 0]), rod(STEEL, 0.035, 0.5, [0.26, 1.18, -0.04], [0.3, 0, 0]), ball(0xe03a3a, 0.09, [0.26, 1.42, 0.04]),
      box(GOLD, [0.66, 0.2, 0.02], [0, 0.56, 0.27]),
    ],
    glow: [ball(0x7dffb0, 0.06, [-0.26, 1.0, 0.06]), ball(0xff5a4a, 0.06, [-0.08, 1.0, 0.06]), box(BULB, [0.5, 0.06, 0.02], [0, 0.56, 0.285])],
  }),
  paperMoon: () => ({
    solid: [
      box(0x1c2348, [2.5, 2.3, 0.08], [0, 1.2, -0.3]), box(GOLD, [2.6, 0.1, 0.12], [0, 2.36, -0.3]), ...[-1.25, 1.25].map((x) => box(GOLD, [0.1, 2.4, 0.12], [x, 1.2, -0.3])),
      ...[-0.8, 0, 0.8].map((x) => ball(0x6a7ab0, 0.42, [x, 0.16, 0], [1.2, 0.6, 0.6])),
    ],
    glow: [
      paint(new THREE.TorusGeometry(0.62, 0.2, 8, 18, Math.PI * 1.2), 0xfff0b8, [0.1, 1.3, -0.1], [0, 0, 2.2]),
      ...[[-0.9, 1.9], [0.85, 2.0], [0.95, 1.1], [-0.95, 0.9], [0.4, 1.45]].map(([x, y]) => paint(new THREE.SphereGeometry(0.08, 4, 2), 0xffe28a, [x, y, -0.22])),
    ],
  }),
  circusDrum: (n) => ({
    solid: [
      disc(pick([RED, PURPLE, TEAL], n), 0.68, 0.84, 0.62, [0, 0.31, 0], 20), ring(GOLD, 0.7, 0.05, [0, 0.62, 0]), ring(GOLD, 0.84, 0.05, [0, 0.05, 0]), disc(CREAM, 0.66, 0.66, 0.03, [0, 0.63, 0], 20),
      ...round(8, (turn) => [paint(new THREE.ConeGeometry(0.2, 0.44, 4), CREAM, [Math.sin(turn) * 0.7, 0.3, Math.cos(turn) * 0.7], [0, turn, 0])]),
    ],
    glow: round(8, (turn) => [ball(BULB, 0.05, [Math.sin(turn + 0.39) * 0.8, 0.5, Math.cos(turn + 0.39) * 0.8])]),
  }),
  cannon: () => ({
    solid: [
      paint(new THREE.CylinderGeometry(0.3, 0.38, 1.5, 16), RED, [0.1, 0.86, 0], [0, 0, -1.05]), paint(new THREE.CylinderGeometry(0.35, 0.35, 0.14, 16), GOLD, [0.72, 1.22, 0], [0, 0, -1.05]),
      paint(new THREE.CylinderGeometry(0.26, 0.26, 0.02, 16), 0x15161c, [0.785, 1.255, 0], [0, 0, -1.05]), ball(GOLD, 0.16, [-0.66, 0.44, 0]),
      ...[-0.36, 0.36].flatMap((z) => [ring(GOLD, 0.34, 0.06, [-0.1, 0.4, z], [0, 0, 0], 16), box(GOLD, [0.62, 0.05, 0.04], [-0.1, 0.4, z]), box(GOLD, [0.05, 0.62, 0.04], [-0.1, 0.4, z])]),
    ],
    glow: [ball(0xffb648, 0.05, [-0.7, 0.68, 0])],
  }),
  circusRing: () => ({
    solid: [
      ...round(40, (turn, i) => [box(i % 2 ? CREAM : RED, [0.76, 0.03, 0.24], [Math.sin(turn) * 4.75, 0.015, Math.cos(turn) * 4.75], [0, turn, 0])]),
      paint(star(1.9, 0.8), 0x4a5a94, [0, 0.012, 0], [-Math.PI / 2, 0, 0]),
    ],
    glow: round(20, (turn) => [ball(BULB, 0.05, [Math.sin(turn) * 4.92, 0.05, Math.cos(turn) * 4.92])]),
  }),
  fieldCot: () => ({
    solid: [
      box(0x4f7a5a, [1.84, 0.08, 0.76], [0, 0.42, 0]), box(CREAM, [1.2, 0.06, 0.78], [0.26, 0.48, 0]), box(0xffffff, [0.36, 0.12, 0.54], [-0.66, 0.52, 0]),
      ...[-0.7, 0.7].flatMap((x) => [box(WOOD, [0.06, 0.6, 0.06], [x, 0.21, 0], [0.9, 0, 0]), box(WOOD, [0.06, 0.6, 0.06], [x, 0.21, 0], [-0.9, 0, 0])]),
      box(RED, [0.3, 0.012, 0.09], [0.3, 0.517, 0]), box(RED, [0.09, 0.013, 0.3], [0.3, 0.517, 0]),
    ],
    glow: [],
  }),
  lampPost: () => ({
    solid: [disc(WOOD_DARK, 0.12, 0.2, 0.2, [0, 0.1, 0], 10), rod(WOOD_DARK, 0.055, 2.3, [0, 1.2, 0]), ...round(4, (turn) => [box(WOOD_DARK, [0.03, 0.03, 0.3], [Math.sin(turn) * 0.16, 2.2, Math.cos(turn) * 0.16], [0, turn, 0])])],
    glow: [ball(0xffe0a0, 0.17, [0, 2.45, 0]), ...round(4, (turn, i) => [ball(pick([0xff8a5a, BULB], i), 0.08, [Math.sin(turn) * 0.3, 2.12, Math.cos(turn) * 0.3])])],
  }),
  /** Round a field: two rails, and a post every tile. */
  fieldFence: (n) => ({
    solid: [box(WOOD, [0.13, 1, 0.13], [-0.44, 0.5, 0], [0, 0, ((n % 5) - 2) * 0.025]), ...[0.42, 0.8].map((y, i) => box(i ? WOOD : 0x7f5d3c, [1.04, 0.1, 0.06], [0, y, 0], [0, 0, ((n % 3) - 1) * 0.02]))],
    glow: [],
  }),
  /** The Undersigned, in bronze, with a pen as tall as anybody. The name has been taken off. */
  statue: () => ({
    solid: [
      box(0x77747e, [1.7, 0.3, 1.7], [0, 0.15, 0]), box(0x8d8a92, [1.3, 0.7, 1.3], [0, 0.62, 0]), box(0x77747e, [1.44, 0.12, 1.44], [0, 1, 0]), box(0x4c4a54, [0.8, 0.3, 0.03], [0, 0.62, 0.66]), box(0x2c2a34, [0.6, 0.05, 0.02], [0.05, 0.64, 0.68], [0, 0, 0.16]),
      disc(0x4f7a6a, 0.26, 0.56, 1.25, [0, 1.68, 0], 12), disc(0x5a8a78, 0.36, 0.42, 0.24, [0, 2.24, 0], 12), ball(0x5a8a78, 0.2, [0, 2.54, 0.02]), disc(0x4f7a6a, 0.12, 0.24, 0.26, [0, 2.72, 0], 8),
      rod(0x5a8a78, 0.09, 0.66, [0.36, 2.1, 0.16], [0.7, 0, 0.6]), rod(GOLD, 0.035, 1.9, [0.55, 1.95, 0.4], [0.1, 0, -0.12]), box(CREAM, [0.05, 0.8, 0.2], [0.66, 2.75, 0.45], [0.1, 0, -0.12]),
      box(CREAM, [0.4, 0.56, 0.05], [-0.38, 1.86, 0.36], [-0.3, 0.3, 0]),
    ],
    glow: [],
  }),
  flowerTub: (n) => ({
    solid: [
      disc(WOOD_DARK, 0.38, 0.3, 0.42, [0, 0.21, 0], 10), ...[0.12, 0.34].map((y) => disc(0x9aa0a8, 0.375 - (0.4 - y) * 0.1, 0.36 - (0.4 - y) * 0.1, 0.04, [0, y, 0], 10)), ball(0x3a6a4a, 0.34, [0, 0.46, 0], [1, 0.6, 1]),
      ...round(8, (turn, i) => [ball(pick([0xe86a8a, 0xf4ead2, 0xf0c04a, 0xb08ae0], n + (i % 2)), 0.075, [Math.sin(turn) * (i % 2 ? 0.26 : 0.13), 0.62 + (i % 2 ? 0 : 0.08), Math.cos(turn) * (i % 2 ? 0.26 : 0.13)])]),
    ],
    glow: [],
  }),
  well: () => ({
    solid: [
      disc(0x77747e, 0.86, 0.92, 0.72, [0, 0.36, 0], 14), disc(0x9a96a0, 0.94, 0.94, 0.12, [0, 0.76, 0], 14), disc(0x0c1420, 0.66, 0.66, 0.02, [0, 0.825, 0], 14),
      ...[-0.78, 0.78].map((x) => box(WOOD_DARK, [0.13, 1.7, 0.13], [x, 1.4, 0])), rod(WOOD, 0.07, 1.5, [0, 1.7, 0], [0, 0, Math.PI / 2]), rod(0xc8b890, 0.02, 0.6, [0.1, 1.4, 0]), disc(WOOD, 0.15, 0.12, 0.24, [0.1, 1.08, 0], 10),
      ...[-1, 1].flatMap((s) => line(5, (i, share) => [box(i % 2 ? 0x74443c : 0x84503f, [0.4, 0.07, 0.72], [share * 2, 2.36, s * 0.3], [s * 0.6, 0, 0])])),
    ],
    glow: [],
  }),
};
