// The furniture of Low Orbit. It was all white once, and has a label. What can be held on to is
// orange, what can come loose is strapped down, and what was strapped down with care was so years ago.

import * as THREE from 'three';
import { ball, box, cone, paint, rod } from './paint.js';

const CREAM = 0xd6cfb8;
const CREAM_DARK = 0xa89f86;
const GREY = 0x7c7a74;
const DARK = 0x33343a;
const BLACK = 0x15171d;
const ORANGE = 0xd8702c;
const ORANGE_DARK = 0x96481a;
const PAPER = 0xf0ead8;
const FOIL = 0xc8a05a;
const STRAP = 0x4a5a72;
const TOMATO = 0xd8402c;
const LEAF = 0x4f8a44;
const LEAF_DARK = 0x376a38;
const SOIL = 0x4a3628;
const EARTH = 0x5aa8f0;
const STRIP = 0xe0ecff;
const SCREEN = 0x9fffd0;
const PINK = 0xff9ad8;
const CLOTHS = [0x8a4a4a, 0x4a6a8a, 0xc8a03c, 0x5a7a52, 0xd8d0c0, 0x7a5a86];

const each = (list, part) => list.flatMap(part);
const upTo = (count, part) => Array.from({ length: count }, (_, i) => i).flatMap(part);
const disc = (color, top, bottom, height, at, turn, sides = 16) => paint(new THREE.CylinderGeometry(top, bottom, height, sides), color, at, turn);
const ring = (color, radius, thick, at, turn = [0, 0, 0], arc = Math.PI * 2, sides = 20) => paint(new THREE.TorusGeometry(radius, thick, 6, sides, arc), color, at, turn);
const dial = (color, radius, at, turn = [0, 0, 0]) => paint(new THREE.CircleGeometry(radius, 16), color, at, turn);
const LYING = [Math.PI / 2, 0, 0];
const ACROSS = [0, 0, Math.PI / 2];
const FLAT = [-Math.PI / 2, 0, 0];

/** A label on whatever faces +z: a piece of paper, and two lines that nobody can read from here. */
const label = ([x, y, z], wide = 0.2, tall = 0.09) => [
  box(PAPER, [wide, tall, 0.01], [x, y, z]), box(DARK, [wide * 0.76, tall * 0.16, 0.006], [x, y + tall * 0.18, z + 0.006]), box(DARK, [wide * 0.5, tall * 0.16, 0.006], [x - wide * 0.12, y - tall * 0.16, z + 0.006]),
];
/** A handhold along x, on two feet that go back into what it is on. */
const handhold = ([x, y, z], long = 0.4) => [
  rod(ORANGE, 0.026, long, [x, y, z], ACROSS), ...[-1, 1].map((side) => rod(ORANGE_DARK, 0.022, 0.08, [x + (side * long) / 2, y, z - 0.03], LYING)),
];

export const ORBIT_SHAPES = {
  // The post only. The lever and the lamp move, and are gravityView.js's.
  gravitySwitch: () => ({
    solid: [
      disc(DARK, 0.3, 0.34, 0.07, [0, 0.035, 0]), ...upTo(6, (i) => [ball(FOIL, 0.025, [Math.sin(i * 1.047) * 0.26, 0.08, Math.cos(i * 1.047) * 0.26])]),
      box(ORANGE, [0.26, 1.0, 0.26], [0, 0.55, 0]), box(ORANGE_DARK, [0.3, 0.08, 0.3], [0, 0.12, 0]), box(DARK, [0.34, 0.36, 0.32], [0, 1.08, 0], [0, Math.PI / 4, 0]), box(ORANGE, [0.38, 0.05, 0.36], [0, 1.28, 0], [0, Math.PI / 4, 0]),
      // The slot that the lever goes in, and which way is which.
      paint(new THREE.CylinderGeometry(0.13, 0.13, 0.03, 16).rotateX(Math.PI / 2), BLACK, [0.117, 1.06, 0.117], [0, Math.PI / 4, 0]), ...label([0, 0.78, 0.135], 0.2, 0.12), ...label([0, 0.56, 0.135], 0.2, 0.06), rod(DARK, 0.035, 0.14, [0, 1.36, 0]),
    ],
    glow: [],
  }),
  strut: (n) => ({
    solid: [
      disc(DARK, 0.4, 0.46, 0.12, [0, 0.06, 0]), disc(CREAM, 0.24, 0.24, 2.9, [0, 1.5, 0]), ...each([0.5, 1.5, 2.5], (y) => [ring(GREY, 0.25, 0.04, [0, y, 0], LYING)]), disc(DARK, 0.4, 0.3, 0.12, [0, 2.96, 0]),
      ...upTo(3, (i) => { const turn = n + i * 2.1; return [box(CREAM_DARK, [0.12, 2.7, 0.1], [Math.sin(turn) * 0.26, 1.5, Math.cos(turn) * 0.26], [0, turn, 0])]; }),
      // Cable, tied at every hand's breadth and then not at all.
      ...each([0xb86a3c, 0x44648a], (color, i) => [rod(color, 0.022, 1.7, [0.2 + i * 0.05, 1.05, 0.22 - i * 0.04]), rod(color, 0.022, 0.9, [0.22 + i * 0.05, 2.3, 0.24], [0.1 + i * 0.1, 0, -0.12])]),
      ...each([0.4, 0.8, 1.2, 1.6], (y) => [box(PAPER, [0.14, 0.03, 0.06], [0.22, y, 0.22], [0, 0.6, 0])]), ...handhold([0, 1.1, 0.3], 0.3), ...label([-0.04, 1.4, 0.262], 0.2, 0.12),
    ],
    glow: [],
  }),
  airTank: (n) => ({
    solid: [
      disc(DARK, 0.86, 0.9, 0.14, [0, 0.07, 0], undefined, 24), disc(CREAM, 0.72, 0.72, 1.5, [0, 0.98, 0], undefined, 24), ball(CREAM, 0.72, [0, 1.72, 0], [1, 0.52, 1]), ...each([0.42, 1.5], (y) => [ring(STRAP, 0.73, 0.045, [0, y, 0], LYING, Math.PI * 2, 26)]),
      box(0x5a9ab0, [1.0, 0.34, 0.03], [0, 0.98, 0.7]), ...label([0, 0.98, 0.72], 0.66, 0.2), rod(GREY, 0.07, 0.24, [0, 2.16, 0]), ring(ORANGE, 0.17, 0.035, [0, 2.28, 0], LYING), ...upTo(3, (i) => [rod(ORANGE, 0.02, 0.32, [0, 2.28, 0], [LYING[0], 0, i * 1.047])]),
      ...each([-0.68, 0.68], (x) => [rod(GREY, 0.05, 1.7, [x, 0.95, 0.44])]), disc(DARK, 0.13, 0.13, 0.05, [0.4, 1.4, 0.62], LYING), ...handhold([-0.36, 1.36, 0.72], 0.34),
    ],
    glow: [dial(n % 3 ? SCREEN : 0xffb060, 0.1, [0.4, 1.4, 0.65])],
  }),
  stripLamp: () => ({
    solid: [disc(DARK, 0.2, 0.24, 0.1, [0, 0.05, 0]), box(CREAM_DARK, [0.16, 2.2, 0.16], [0, 1.15, 0]), box(DARK, [0.24, 0.08, 0.24], [0, 2.28, 0]), box(ORANGE, [0.18, 0.07, 0.18], [0, 0.42, 0])],
    glow: [box(STRIP, [0.08, 1.6, 0.02], [0, 1.32, 0.088]), box(STRIP, [0.02, 1.6, 0.08], [0.088, 1.32, 0]), box(STRIP, [0.12, 0.05, 0.12], [0, 2.34, 0])],
  }),
  // The dinners are held down by their corners. Somebody has not come back to one.
  galleyTable: (n) => ({
    solid: [
      box(CREAM, [2.7, 0.07, 0.74], [0, 0.76, 0]), box(GREY, [2.72, 0.04, 0.78], [0, 0.72, 0]), ...each([-1.0, 1.0], (x) => [rod(GREY, 0.07, 0.7, [x, 0.36, 0]), box(DARK, [0.3, 0.05, 0.6], [x, 0.025, 0])]), ...each([-0.42, 0.42], (z) => [rod(ORANGE, 0.024, 2.6, [0, 0.66, z * 0.95], ACROSS)]),
      ...each([-0.95, -0.1, 0.78], (x, i) => [
        box(FOIL, [0.44, 0.05, 0.3], [x, 0.82, 0.04 * (i - 1)], [0, (n % 3) * 0.1, 0]), box(STRAP, [0.05, 0.012, 0.36], [x, 0.852, 0.04 * (i - 1)]), box([TOMATO, 0x8a9a4a, 0xd8b070][(n + i) % 3], [0.15, 0.03, 0.2], [x - 0.12, 0.85, 0.04 * (i - 1)]),
        ...((n + i) % 2 ? [rod(PAPER, 0.045, 0.16, [x + 0.34, 0.88, -0.12]), rod(ORANGE, 0.01, 0.1, [x + 0.35, 1.0, -0.12], [0, 0, -0.3])] : []),
      ]),
    ],
    glow: [],
  }),
  foodLockers: (n) => ({
    solid: [
      box(CREAM_DARK, [2.84, 2.0, 0.62], [0, 1.0, -0.06]), box(DARK, [2.86, 0.1, 0.68], [0, 0.05, -0.05]), box(GREY, [2.88, 0.06, 0.7], [0, 2.02, -0.05]),
      ...upTo(3, (row) => upTo(4, (i) => {
        const [x, y] = [-1.05 + i * 0.7, 0.42 + row * 0.6];
        // One of them is open. There is always one.
        if ((n + row * 4 + i) % 11 === 0) return [box(BLACK, [0.6, 0.5, 0.02], [x, y, 0.255]), box(CREAM, [0.04, 0.5, 0.2], [x - 0.3, y, 0.33], [0, 0.4, 0]), box(FOIL, [0.3, 0.18, 0.04], [x, y - 0.12, 0.27], [0, 0, 0.2])];
        return [box((i + row) % 5 === 2 ? 0xc0b48c : CREAM, [0.64, 0.54, 0.04], [x, y, 0.265]), ...label([x - 0.08, y + 0.14, 0.29], 0.3, 0.12), box(ORANGE, [0.05, 0.16, 0.04], [x + 0.24, y - 0.08, 0.3])];
      })),
      box(STRAP, [2.86, 0.06, 0.02], [0, 1.02, 0.3]),
    ],
    glow: [box(SCREEN, [0.3, 0.05, 0.01], [-1.05, 1.95, 0.26])],
  }),
  cargoNet: (n) => ({
    solid: [
      box(DARK, [1.74, 0.08, 0.8], [0, 0.04, 0]), box(CREAM, [0.8, 0.5, 0.62], [-0.42, 0.33, 0]), box(0x9ab0b8, [0.7, 0.4, 0.6], [0.42, 0.28, 0]), box(CREAM_DARK, [0.62, 0.32, 0.5], [(n % 3) * 0.2 - 0.3, 0.72, 0], [0, 0.12, 0]), ...label([-0.42, 0.4, 0.315], 0.36, 0.16),
      ...upTo(8, (i) => [rod(ORANGE, 0.014, 0.92, [-0.77 + i * 0.22, 0.5, 0.36], [-0.12, 0, 0])]), ...each([0.18, 0.4, 0.62, 0.84], (y) => [rod(ORANGE, 0.014, 1.64, [0, y, 0.4 - y * 0.12], ACROSS)]), ...upTo(5, (i) => [rod(ORANGE, 0.014, 0.72, [-0.66 + i * 0.33, 0.93, 0], LYING)]),
    ],
    glow: [],
  }),
  growRack: (n) => ({
    solid: [
      ...each([-1.38, 1.38], (x) => [box(CREAM, [0.07, 1.96, 0.66], [x, 0.98, 0])]), box(DARK, [2.8, 0.08, 0.7], [0, 0.04, 0]), box(CREAM, [2.84, 0.08, 0.72], [0, 1.96, 0]),
      ...each([0.34, 1.12], (y, row) => [
        box(CREAM_DARK, [2.7, 0.2, 0.56], [0, y, 0]), box(SOIL, [2.62, 0.03, 0.48], [0, y + 0.1, 0]), ...label([-1.0 + row * 0.3, y, 0.285], 0.3, 0.1),
        ...upTo(7, (i) => {
          const x = -1.14 + i * 0.38;
          const tall = 0.26 + ((i * 5 + n + row) % 4) * 0.05;
          return [rod(LEAF_DARK, 0.014, tall, [x, y + 0.1 + tall / 2, 0]), ball(i % 2 ? LEAF : LEAF_DARK, 0.15, [x, y + 0.12 + tall, 0.02], [1.05, 0.8, 1.2]), ...((i + n + row) % 3 ? [ball(TOMATO, 0.065, [x + 0.08, y + 0.08 + tall, 0.18])] : [])];
        }),
      ]),
    ],
    glow: each([0.92, 1.9], (y) => [box(PINK, [2.6, 0.03, 0.12], [0, y, 0.12])]),
  }),
  // The oldest plant on board. It has had the bed to itself for some time.
  planter: (n) => ({
    solid: [
      box(CREAM, [1.72, 0.5, 1.72], [0, 0.25, 0]), box(DARK, [1.76, 0.08, 1.76], [0, 0.04, 0]), box(ORANGE, [1.76, 0.06, 1.76], [0, 0.48, 0]), box(SOIL, [1.6, 0.04, 1.6], [0, 0.5, 0]), ...label([-0.4, 0.27, 0.87], 0.42, 0.18),
      ...upTo(9, (i) => {
        const [x, z] = [((i % 3) - 1) * 0.5, (Math.floor(i / 3) - 1) * 0.5];
        const tall = 0.34 + ((i * 7 + n) % 5) * 0.05;
        return [rod(FOIL, 0.012, tall + 0.2, [x + 0.05, 0.6 + tall / 2, z]), ball(i % 2 ? LEAF : LEAF_DARK, 0.21, [x, 0.52 + tall, z], [1, 0.85, 1]), ball(TOMATO, 0.075, [x + 0.12, 0.5 + tall, z + 0.14]), ...((i + n) % 2 ? [ball((i + n) % 4 ? TOMATO : 0xb8c04a, 0.065, [x - 0.12, 0.58 + tall, z + 0.12])] : [])];
      }),
    ],
    glow: [],
  }),
  // One in, one out, and one sock that was never in it.
  drumWasher: (n) => ({
    solid: [
      box(CREAM, [1.72, 1.24, 0.72], [0, 0.66, -0.04]), box(DARK, [1.74, 0.08, 0.76], [0, 0.04, -0.03]), box(GREY, [1.76, 0.06, 0.78], [0, 1.3, -0.03]),
      ...each([-0.43, 0.43], (x, i) => [
        ring(GREY, 0.31, 0.05, [x, 0.6, 0.33]), dial(0x1c2c38, 0.29, [x, 0.6, 0.325]), ...upTo(5, (k) => [ball(CLOTHS[(n + k + i * 2) % 6], 0.09, [x + Math.sin(k * 1.4 + n) * 0.15, 0.5 + Math.abs(Math.cos(k * 1.9)) * 0.14, 0.32], [1.2, 0.8, 0.3])]),
        rod(DARK, 0.05, 0.03, [x - 0.2, 1.1, 0.33], LYING), ...label([x + 0.1, 1.1, 0.325], 0.24, 0.1), box(ORANGE, [0.05, 0.16, 0.05], [x + 0.34, 0.6, 0.36]),
      ]),
      ...(n % 2 ? [box(CLOTHS[n % 6], [0.09, 0.03, 0.26], [0.5, 1.345, 0.02], [0, 0.5, 0]), box(CLOTHS[n % 6], [0.09, 0.03, 0.12], [0.58, 1.345, 0.16], [0, 1.6, 0])] : [box(PAPER, [0.5, 0.2, 0.34], [-0.4, 1.42, -0.04])]),
    ],
    glow: each([-0.43, 0.43], (x, i) => [box((n + i) % 3 ? SCREEN : 0xff7a5a, [0.08, 0.04, 0.01], [x + 0.3, 1.1, 0.33])]),
  }),
  // The harness is what makes it exercise, and what makes it mandatory.
  treadmill: () => ({
    solid: [
      box(DARK, [1.74, 0.16, 0.7], [0, 0.1, 0]), box(BLACK, [1.62, 0.03, 0.5], [-0.02, 0.19, 0]), ...upTo(6, (i) => [box(GREY, [0.02, 0.01, 0.5], [-0.72 + i * 0.28, 0.21, 0])]), ...each([-0.31, 0.31], (z) => [box(CREAM, [1.74, 0.07, 0.09], [0, 0.21, z]), rod(CREAM_DARK, 0.035, 0.98, [0.76, 0.66, z]), rod(ORANGE, 0.026, 0.7, [0.44, 0.98, z], ACROSS)]),
      box(CREAM, [0.14, 0.3, 0.66], [0.78, 1.16, 0], [0, 0, 0.3]), ...each([-0.26, 0.26], (z) => [rod(STRAP, 0.018, 0.68, [-0.3, 0.52, z * 1.1], [0, 0, 0.5])]), box(STRAP, [0.3, 0.09, 0.56], [-0.13, 0.84, 0], [0, 0, 0.1]),
    ],
    glow: [box(SCREEN, [0.02, 0.16, 0.4], [0.7, 1.18, 0], [0, 0, 0.3])],
  }),
  // They weigh whatever the switch says. The label gives both.
  weightRack: (n) => ({
    solid: [
      ...each([-1.34, 1.34], (x) => [box(GREY, [0.09, 1.3, 0.6], [x, 0.65, 0]), box(DARK, [0.16, 0.06, 0.7], [x, 0.03, 0])]), ...each([0.44, 1.04], (y) => [box(GREY, [2.66, 0.07, 0.36], [0, y - 0.13, 0])]),
      ...upTo(5, (i) => [rod(DARK, 0.03, 0.44, [-1.02 + i * 0.51, 0.52, 0], LYING), ...each([-0.18, 0.18], (z) => [disc([0x4a5a72, ORANGE, 0x6a6a70][(i + n) % 3], 0.15 + (i % 3) * 0.02, 0.15 + (i % 3) * 0.02, 0.12, [-1.02 + i * 0.51, 0.54, z], LYING)])]),
      rod(DARK, 0.03, 2.5, [0, 1.16, 0], ACROSS), ...each([-1, 1], (side) => [disc(DARK, 0.3, 0.3, 0.1, [side * 1.04, 1.16, 0], ACROSS), disc(ORANGE, 0.24, 0.24, 0.09, [side * 0.92, 1.16, 0], ACROSS)]), ...label([0, 0.92, 0.19], 0.6, 0.12), box(STRAP, [0.07, 0.4, 0.4], [0.3, 1.1, 0]),
    ],
    glow: [],
  }),
  suitStand: (n) => ({
    solid: [
      disc(DARK, 0.27, 0.31, 0.06, [0, 0.03, 0]), rod(GREY, 0.035, 0.9, [0, 0.45, -0.06]), ball(PAPER, 0.25, [0, 0.98, 0], [1.05, 1.15, 0.85]), box(CREAM_DARK, [0.38, 0.44, 0.16], [0, 1.0, -0.2]), box(STRAP, [0.24, 0.16, 0.05], [0, 0.95, 0.2]),
      ...each([-1, 1], (side) => [paint(new THREE.CapsuleGeometry(0.085, 0.34, 4, 9), PAPER, [side * 0.29, 0.9, 0.02], [0, 0, side * 0.18]), ring(ORANGE, 0.09, 0.02, [side * 0.31, 0.78, 0.02], LYING), ball(DARK, 0.075, [side * 0.33, 0.66, 0.02]), paint(new THREE.CapsuleGeometry(0.1, 0.32, 4, 9), PAPER, [side * 0.12, 0.5, 0])]),
      ring(ORANGE, 0.15, 0.03, [0, 1.26, 0], LYING), ball(PAPER, 0.19, [0, 1.42, 0]), ball(n % 2 ? 0xd8a040 : 0x3a4a62, 0.155, [0, 1.42, 0.075], [1, 0.8, 0.85]),
    ],
    glow: [],
  }),
  flightConsole: (n) => ({
    solid: [
      box(CREAM, [2.76, 0.7, 0.62], [0, 0.35, -0.04]), box(DARK, [2.78, 0.08, 0.66], [0, 0.04, -0.03]), box(CREAM_DARK, [2.8, 0.07, 0.76], [0, 0.74, 0.02], [0.14, 0, 0]), ...each([-0.92, 0, 0.92], (x, i) => [
        box(DARK, [0.74, 0.46, 0.2], [x, 1.03, -0.22], [-0.2, 0, 0]), ...upTo(4, (k) => [box([ORANGE, PAPER, 0x5a8aa0][(k + i + n) % 3], [0.08, 0.03, 0.06], [x - 0.24 + k * 0.16, 0.77, 0.18], [0.14, 0, 0])]),
      ]),
      // The headset is live. It is only that nobody is under it.
      ring(DARK, 0.11, 0.02, [((n % 3) - 1) * 0.92 + 0.44, 0.82, 0.06], [0.3, 0.3, 0], Math.PI), rod(PAPER, 0.045, 0.1, [0.46, 0.83, -0.02]), ...label([-0.9, 0.42, 0.275], 0.4, 0.14), ...handhold([0.3, 0.6, 0.31], 1.3),
    ],
    glow: each([-0.92, 0, 0.92], (x, i) => [box([SCREEN, EARTH, 0xffb060][(i + n) % 3], [0.62, 0.34, 0.01], [x, 1.03, -0.115], [-0.2, 0, 0]), box(BLACK, [0.4, 0.03, 0.012], [x - 0.06, 1.1, -0.125], [-0.2, 0, 0]), box(BLACK, [0.26, 0.03, 0.012], [x - 0.13, 1.02, -0.108], [-0.2, 0, 0])]),
  }),
  // The number on it is gravityView.js's. Round it is the way the station goes, which is round.
  boardScreen: (n) => ({
    solid: [
      box(DARK, [4.86, 2.4, 0.24], [0, 1.5, -0.1]), box(CREAM_DARK, [4.94, 0.1, 0.34], [0, 2.72, -0.08]), box(CREAM_DARK, [4.94, 0.12, 0.42], [0, 0.32, -0.04]), ...each([-2.2, 2.2], (x) => [box(CREAM, [0.3, 0.4, 0.4], [x, 0.2, -0.04])]), ...label([-1.9, 0.33, 0.176], 0.5, 0.08), ...handhold([0.6, 0.3, 0.2], 2.2),
    ],
    glow: [
      box(0x0e2440, [4.6, 2.1, 0.01], [0, 1.53, 0.026]), ...upTo(4, (i) => [box(0x1c4468, [0.012, 2.06, 0.006], [-1.84 + i * 1.227, 1.53, 0.034])]), ...each([1.0, 1.53, 2.06], (y) => [box(0x1c4468, [4.56, 0.012, 0.006], [0, y, 0.034])]),
      ...upTo(23, (i) => [box(EARTH, [0.12, 0.03, 0.006], [-2.2 + i * 0.2, 0.86 + Math.sin(i * 0.54 + n) * 0.17, 0.042], [0, 0, Math.cos(i * 0.54 + n) * 0.44])]), ball(0xffb060, 0.05, [-2.2 + (n % 20) * 0.2, 0.86 + Math.sin((n % 20) * 0.54 + n) * 0.17, 0.05], [1, 1, 0.3]),
    ],
  }),
  // Kept for looking at stars with. It has been turned round to look at somebody's house.
  observatory: () => ({
    solid: [
      disc(DARK, 0.72, 0.8, 0.12, [0, 0.06, 0], undefined, 24), disc(CREAM_DARK, 0.4, 0.56, 0.5, [0, 0.36, 0]), ...each([-0.36, 0.36], (x) => [box(CREAM, [0.12, 0.9, 0.34], [x, 1.0, 0])]), rod(ORANGE, 0.05, 0.9, [0, 1.36, 0], ACROSS),
      disc(CREAM, 0.27, 0.27, 1.15, [0, 1.5, 0.1], [1.0, 0, 0], 20), disc(DARK, 0.31, 0.31, 0.12, [0, 1.8, 0.56], [1.0, 0, 0], 20), disc(CREAM_DARK, 0.15, 0.2, 0.3, [0, 1.12, -0.48], [1.0, 0, 0]), disc(DARK, 0.08, 0.1, 0.16, [0, 1.0, -0.66], [1.0, 0, 0]), rod(GREY, 0.05, 0.6, [0.3, 1.62, 0.02], [1.0, 0, 0]),
      ring(STRAP, 0.28, 0.03, [0, 1.42, -0.04], [1.0 - Math.PI / 2, 0, 0]), ...label([0, 0.4, 0.5], 0.36, 0.12), ...handhold([0, 0.7, 0.42], 0.44),
    ],
    glow: [disc(EARTH, 0.25, 0.25, 0.015, [0, 1.835, 0.615], [1.0, 0, 0], 20)],
  }),
  // It comes in blue, and moves on. There is a new morning in it every ninety minutes.
  porthole: (n) => ({
    solid: [
      box(CREAM, [2.8, 2.3, 0.2], [0, 1.25, -0.16]), box(CREAM_DARK, [2.86, 0.12, 0.34], [0, 0.12, -0.08]), box(CREAM_DARK, [2.86, 0.1, 0.3], [0, 2.44, -0.1]), ring(GREY, 0.98, 0.09, [0, 1.32, -0.04], undefined, Math.PI * 2, 30), ring(DARK, 0.88, 0.04, [0, 1.32, -0.01], undefined, Math.PI * 2, 30),
      ...upTo(12, (i) => [ball(FOIL, 0.03, [Math.sin(i * 0.5236) * 0.98, 1.32 + Math.cos(i * 0.5236) * 0.98, 0.05])]), ...each([-1.2, 1.2], (x) => [rod(ORANGE, 0.035, 0.9, [x, 1.3, 0.04])]), ...label([1.06, 0.42, -0.05], 0.4, 0.14),
    ],
    glow: [
      dial(0x070b18, 0.86, [0, 1.32, -0.05]), paint(new THREE.CircleGeometry(0.86, 24, Math.PI + 0.32, Math.PI - 0.64), 0x7ac4ff, [0, 1.32, -0.045]), paint(new THREE.CircleGeometry(0.84, 24, Math.PI + 0.38, Math.PI - 0.76), 0x2a72c4, [0, 1.3, -0.04]),
      ...each([[-0.2, 0.86, 0.5], [0.26, 0.78, 0.36], [0.0, 0.66, 0.4], [-0.3, 0.72, 0.22]], ([x, y, wide]) => [box(0xd8eaf8, [wide, 0.035, 0.004], [x + (n % 3) * 0.05, y, -0.034])]), ...each([[-0.5, 1.7], [0.1, 1.94], [0.46, 1.56], [-0.14, 1.5], [0.6, 1.8]], ([x, y]) => [box(0xf4f6ff, [0.025, 0.025, 0.004], [x, y, -0.044])]),
    ],
  }),
  // The hub of it all. It turns, and everything else is told that it does not.
  spindle: () => ({
    solid: [
      disc(DARK, 0.9, 0.98, 0.16, [0, 0.08, 0], undefined, 28), disc(CREAM, 0.56, 0.62, 2.9, [0, 1.5, 0], undefined, 24), ...each([0.42, 2.72], (y) => [disc(CREAM_DARK, 0.76, 0.76, 0.24, [0, y, 0], undefined, 24)]), ...each([0.58, 2.56], (y) => [ring(ORANGE, 0.78, 0.035, [0, y, 0], LYING, Math.PI * 2, 30)]),
      ...upTo(8, (i) => { const turn = i * 0.785; return [box(CREAM_DARK, [0.07, 1.9, 0.12], [Math.sin(turn) * 0.62, 1.55, Math.cos(turn) * 0.62], [0, turn, 0]), ball(FOIL, 0.035, [Math.sin(turn) * 0.84, 0.18, Math.cos(turn) * 0.84])]; }),
      // What the numbers go on: gravityView.js puts them there.
      box(DARK, [1.24, 0.72, 0.12], [0, 1.66, 0.7]), box(DARK, [0.12, 0.72, 1.24], [0.7, 1.66, 0]),
    ],
    glow: each([2.2, 0.94], (y) => [ring(STRIP, 0.6, 0.02, [0, y, 0], LYING, Math.PI * 2, 30)]),
  }),
};
