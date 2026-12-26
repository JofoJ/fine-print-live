// The furniture of Holding Over: what the show left behind when it went, and what the village has found
// that it is good for. The show's things are black with silver corners. What has been done to them since is
// done in wood, string and vegetables. What is the Receiver's has a ribbon round it.
//
// The three big machines are here as far as they stand still. What moves of them is holdingMachines.js's.

import * as THREE from 'three';
import { ball, box, cone, paint, rod } from './paint.js';

const BLACK = 0x2b2c36;
const BLACK_WORN = 0x454754;
const SILVER = 0xa9b0ba;
const BRASS = 0xd8a23c;
const CREAM = 0xf0e6cc;
const PAPER = 0xf6f0e0;
const INK = 0x3a3a44;
const WOOD = 0x9a7048;
const WOOD_DARK = 0x573c28;
const ROPE = 0xc4a676;
const LEAF = 0x5a9440;
const LEAF_DARK = 0x3c6e34;
const STRAW = 0xdcb860;
const TURNIP = 0xe9dcec;
const TURNIP_TOP = 0xa8508c;
const SOIL = 0x5a3e2a;
const GREEN_SCREEN = 0x3fb84a;
const LAMP = 0xffe2a0;
const SCREEN = 0x9fe8ff;
/** Solicitors' tape, which is called red and is pink. All that has it round it is the Receiver's. */
export const RIBBON = 0xe2507e;
export const RIBBON_EDGE = 0xffd9e2;
export const SEAL = 0x9c1f38;
const BLOSSOM = [0xf4ead2, 0xe8604a, 0xf4ead2];
export const CLOTHS = [0xf4ecda, 0xc9504a, 0x5a86b4, 0xe8b84a, 0x7aa06a, 0x9a6aa8];

const { PI } = Math;
const LYING = [PI / 2, 0, 0];
const ACROSS = [0, 0, PI / 2];
const each = (list, part) => list.flatMap(part);
const upTo = (count, part) => Array.from({ length: count }, (_, i) => i).flatMap(part);
const tube = (color, top, bottom, height, at, turn, sides = 14) => paint(new THREE.CylinderGeometry(top, bottom, height, sides), color, at, turn);
const ring = (color, radius, thick, at, turn = [0, 0, 0], arc = PI * 2, sides = 18) => paint(new THREE.TorusGeometry(radius, thick, 6, sides, arc), color, at, turn);
const dial = (color, radius, at, turn = [0, 0, 0]) => paint(new THREE.CircleGeometry(radius, 16), color, at, turn);

const turnip = ([x, y, z], size = 0.1, lean = 0) => [
  ball(TURNIP, size, [x, y, z], [1, 0.9, 1]), ball(TURNIP_TOP, size * 0.86, [x, y + size * 0.24, z], [1, 0.72, 1]),
  ...[-1, 0, 1].map((side) => cone(LEAF, size * 0.22, size * 1.7, [x + side * size * 0.3, y + size * 1.35, z], [lean, 0, -side * 0.5])),
];
/** One of the show's cases: black, with silver along every edge and a ball on each corner. */
const flightCase = ([w, h, d], [x, y, z], color = BLACK) => [
  box(color, [w, h, d], [x, y, z]),
  ...each([-1, 1], (a) => each([-1, 1], (b) => [
    box(SILVER, [w + 0.02, 0.035, 0.035], [x, y + (a * h) / 2, z + (b * d) / 2]), box(SILVER, [0.035, h + 0.02, 0.035], [x + (a * w) / 2, y, z + (b * d) / 2]), box(SILVER, [0.035, 0.035, d + 0.02], [x + (a * w) / 2, y + (b * h) / 2, z]),
  ])),
  box(BLACK_WORN, [w * 0.96, 0.02, 0.01], [x, y + h * 0.22, z + d / 2 + 0.006]), ...[-0.3, 0.3].map((share) => box(SILVER, [0.09, 0.12, 0.03], [x + share * w, y + h * 0.22, z + d / 2 + 0.012])),
];
const paperOn = ([x, y, z], wide, tall, rows, turn = [0, 0, 0]) => [
  box(PAPER, [wide, tall, 0.012], [x, y, z], turn), ...upTo(rows, (i) => [box(INK, [wide * (i % 3 === 2 ? 0.45 : 0.72), 0.018, 0.006], [x - (i % 3 === 2 ? wide * 0.12 : 0), y + tall * (0.32 - (0.64 * i) / Math.max(1, rows - 1)), z + 0.009], turn)]),
];
const wheel = (x, y, z, radius = 0.24, turn = [0, 0, PI / 2]) => [
  tube(BLACK, radius, radius, 0.1, [x, y, z], turn), tube(SILVER, radius * 0.45, radius * 0.45, 0.115, [x, y, z], turn),
];
/** A lamp on a rig: a can with a lens, and doors to shut it with that have not been shut for years. It looks along +z and down. */
const setLampHead = ([x, y, z], size = 1, down = 0.5) => {
  const at = (ahead, up = 0) => [x, y - Math.sin(down) * ahead * size + Math.cos(down) * up * size, z + Math.cos(down) * ahead * size + Math.sin(down) * up * size];
  return {
    solid: [tube(BLACK, 0.17 * size, 0.13 * size, 0.36 * size, at(0), [PI / 2 + down, 0, 0]), ring(SILVER, 0.17 * size, 0.022 * size, at(0.18), [down, 0, 0]), box(BLACK_WORN, [0.36 * size, 0.02, 0.2 * size], at(0.28, 0.2), [down - 0.5, 0, 0]), box(BLACK_WORN, [0.36 * size, 0.02, 0.2 * size], at(0.28, -0.2), [down + 0.5, 0, 0])],
    glow: [dial(LAMP, 0.15 * size, at(0.19), [down, 0, 0])],
  };
};
const bow = ([x, y, z], size = 1) => [
  ...[-1, 1].flatMap((side) => [
    paint(new THREE.TorusGeometry(0.12 * size, 0.035 * size, 6, 12).scale(1.25, 0.7, 1.4), RIBBON, [x + side * 0.15 * size, y + 0.03 * size, z], [0, 0, side * 0.35]),
    box(RIBBON, [0.09 * size, 0.34 * size, 0.02], [x + side * 0.09 * size, y - 0.2 * size, z], [0, 0, side * 0.3]),
  ]),
  tube(SEAL, 0.1 * size, 0.1 * size, 0.05, [x, y, z + 0.03], LYING, 9), ball(0xc23a54, 0.045 * size, [x, y, z + 0.06], [1, 1, 0.4]),
];

const MADE = {
  /** It was for the merchandise. It sells turnips, gives a receipt for each, and has never been asked for one. */
  tillRobot: () => ({
    solid: [
      ...[-0.2, 0.2].flatMap((x) => wheel(x, 0.13, 0.06, 0.13)), box(BLACK, [0.52, 0.5, 0.44], [0, 0.45, 0]), box(SILVER, [0.56, 0.05, 0.48], [0, 0.71, 0]),
      box(BLACK_WORN, [0.4, 0.12, 0.03], [0, 0.32, 0.23]), box(SILVER, [0.14, 0.03, 0.04], [0, 0.32, 0.25]), // the drawer
      rod(SILVER, 0.05, 0.18, [0, 0.8, 0]), box(CREAM, [0.5, 0.36, 0.34], [0, 1.05, 0]), box(BLACK, [0.42, 0.26, 0.02], [0, 1.06, 0.175]),
      // A straw hat, which somebody thought it would want.
      tube(STRAW, 0.36, 0.38, 0.035, [0, 1.25, 0]), tube(STRAW, 0.17, 0.2, 0.16, [0, 1.33, 0]), tube(RIBBON_EDGE, 0.203, 0.206, 0.04, [0, 1.28, 0]),
      ...each([-1, 1], (side) => [rod(SILVER, 0.03, 0.4, [side * 0.34, 0.66, 0.14], [0.9, 0, side * 0.2]), ball(BLACK, 0.055, [side * 0.37, 0.55, 0.31])]),
      ...turnip([0.38, 0.64, 0.34], 0.1), ...turnip([-0.12, 0.8, 0.12], 0.08), ...turnip([0.13, 0.79, 0.1], 0.075),
      // The receipt. It is for one turnip.
      ...upTo(7, (i) => [box(PAPER, [0.13, 0.15, 0.008], [-0.3 - 0.015 * Math.sin(i), 0.86 - i * 0.13, 0.26 + 0.05 * Math.sin(i * 1.4)], [0.35 * Math.cos(i * 1.4), 0, 0])]),
      ...[0, 1, 2].map((i) => box(PAPER, [0.13, 0.008, 0.14], [-0.31 + i * 0.05, 0.012 + i * 0.006, 0.36 + (i % 2) * 0.05], [0, i * 0.5, 0])),
    ],
    glow: [...[-0.1, 0.1].map((x) => box(0x9fffd0, [0.07, 0.09, 0.01], [x, 1.09, 0.19])), box(0x9fffd0, [0.16, 0.022, 0.01], [0, 0.98, 0.19])],
  }),
  /** Two tiles of vegetables on a road case, with prices by weight and by applause. */
  turnipStall: (n) => ({
    solid: [
      ...flightCase([1.8, 0.5, 0.66], [0, 0.3, 0]), box(WOOD, [1.86, 0.05, 0.8], [0, 0.58, 0]), ...[-0.88, 0.88].flatMap((x) => [rod(WOOD_DARK, 0.03, 1.35, [x, 1.2, -0.3]), rod(WOOD_DARK, 0.03, 1.1, [x, 1.1, 0.32])]),
      ...upTo(8, (i) => [box(i % 2 ? CREAM : 0x3f8a7a, [0.235, 0.035, 0.86], [-0.822 + i * 0.235, 1.76, 0.02], [0.32, 0, 0]), box(i % 2 ? CREAM : 0x3f8a7a, [0.235, 0.14, 0.02], [-0.822 + i * 0.235, 1.55, 0.43])]),
      ...each([-0.6, 0, 0.6], (x, i) => [box(WOOD_DARK, [0.52, 0.12, 0.52], [x, 0.67, 0.08], [0.14, 0, 0]), ...upTo(5, (k) => {
        const at = [x - 0.16 + (k % 3) * 0.16, 0.79 + (k > 2 ? 0.02 : 0), 0.18 - Math.floor(k / 3) * 0.2];
        return (i + n) % 3 === 0 ? turnip(at, 0.085) : (i + n) % 3 === 1 ? [ball(LEAF, 0.1, at), ball(LEAF_DARK, 0.075, [at[0], at[1] + 0.04, at[2]])] : [cone(0xe88a34, 0.05, 0.26, at, [PI / 2, 0, 0.2]), cone(LEAF, 0.04, 0.12, [at[0], at[1], at[2] - 0.17], [-PI / 2, 0, 0])];
      })]),
      ...paperOn([0.62, 1.32, 0.45], 0.36, 0.24, 3),
    ],
    glow: [ball(LAMP, 0.055, [-0.6, 1.48, 0.3]), ball(LAMP, 0.055, [0, 1.48, 0.3]), ball(LAMP, 0.055, [0.6, 1.48, 0.3])],
  }),
  /** Between two stands that used to hold up a backdrop. */
  washingLine: (n) => {
    const sag = (x) => 1.72 - 0.16 * (1 - (x / 1.32) ** 2);
    return {
      solid: [
        ...each([-1.32, 1.32], (x) => [rod(BLACK, 0.035, 1.8, [x, 0.9, 0]), ...[0, 2.1, 4.2].map((turn) => box(BLACK, [0.04, 0.04, 0.4], [x + Math.sin(turn) * 0.16, 0.08, Math.cos(turn) * 0.16], [0.35, turn, 0])), box(BRASS, [0.09, 0.05, 0.09], [x, 0.95, 0])]),
        ...upTo(12, (i) => { const [a, b] = [-1.32 + i * 0.22, -1.1 + i * 0.22]; return [box(ROPE, [0.23, 0.014, 0.014], [(a + b) / 2, (sag(a) + sag(b)) / 2, 0], [0, 0, Math.atan2(sag(b) - sag(a), 0.22)])]; }),
        ...each([-0.95, -0.42, 0.1, 0.58, 1.0], (x, i) => {
          const color = CLOTHS[(n + i) % 6];
          const top = sag(x);
          const pegs = [-0.1, 0.1].map((by) => box(WOOD, [0.025, 0.08, 0.04], [x + by, top + 0.01, 0]));
          if ((n + i) % 4 === 1) return [...pegs, ...[-0.075, 0.075].map((by) => box(color, [0.13, 0.62, 0.03], [x + by, top - 0.33, 0.02], [0.05, 0, by])), box(color, [0.3, 0.12, 0.035], [x, top - 0.07, 0.01])]; // trousers
          if ((n + i) % 4 === 3) return [...pegs, box(color, [0.32, 0.46, 0.03], [x, top - 0.25, 0.01], [-0.05, 0, 0]), ...[-1, 1].map((side) => box(color, [0.24, 0.13, 0.028], [x + side * 0.21, top - 0.15, 0.01], [0, 0, side * -0.7]))]; // a shirt
          return [...pegs, box(color, [0.4, 0.78, 0.018], [x, top - 0.4, 0.02], [0.06, 0, 0]), box(0xffffff, [0.4, 0.05, 0.022], [x, top - 0.7, 0.04], [0.06, 0, 0])];
        }),
        tube(ROPE, 0.24, 0.19, 0.22, [0.3, 0.11, 0.25]), ball(CLOTHS[(n + 2) % 6], 0.17, [0.3, 0.22, 0.25], [1, 0.6, 1]),
      ],
      glow: [],
    };
  },
  /** Beans, on their way up a pair of boom stands to the light. */
  beanRow: (n) => ({
    solid: [
      box(SOIL, [1.9, 0.14, 0.72], [0, 0.07, 0]), ...each([-0.75, -0.25, 0.25, 0.75], (x, i) => {
        const tall = 1.35 + ((n + i) % 3) * 0.16;
        return [
          ...[-0.2, 0.2].map((z) => rod(i % 2 ? WOOD : BLACK_WORN, 0.018, tall, [x, tall / 2, z * 0.6], [z * 0.5, 0, 0])),
          ...upTo(7, (k) => [ball(k % 2 ? LEAF : LEAF_DARK, 0.115 - k * 0.007, [x + Math.sin(k * 2.1 + i) * 0.1, 0.28 + (k * (tall - 0.3)) / 6.4, Math.cos(k * 2.1 + i) * 0.12], [1, 0.55, 1])]),
          ...upTo(3, (k) => [box(0x86b84c, [0.03, 0.2, 0.03], [x + (k - 1) * 0.12, 0.6 + k * 0.22, 0.17], [0.1, 0, 0.15])]), ball(BLOSSOM[(n + i) % 3], 0.045, [x + 0.08, tall * 0.8, 0.14]),
        ];
      }), box(WOOD, [1.62, 0.03, 0.03], [0, 1.32, 0]),
    ],
    glow: [],
  }),
  /** Half of a revolve, stood on a millstone. The half that is missing is under the inn. */
  millRevolve: () => ({
    solid: [
      tube(0x8d8a92, 1.3, 1.36, 0.36, [0, 0.18, 0], [0, 0, 0], 24), tube(0xb8b2a8, 1.12, 1.12, 0.08, [0, 0.4, 0], [0, 0, 0], 24), ring(STRAW, 1.18, 0.05, [0, 0.39, 0], LYING, PI * 2, 28),
      paint(new THREE.CylinderGeometry(1.06, 1.06, 0.16, 20, 1, false, 0, PI), WOOD, [0, 0.55, 0]), paint(new THREE.CylinderGeometry(1.1, 1.1, 0.06, 20, 1, false, 0, PI), BLACK, [0, 0.47, 0]), box(0x7c5636, [2.1, 0.17, 0.05], [0, 0.55, 0], [0, PI / 2, 0]),
      ...upTo(5, (i) => { const turn = 0.35 + i * 0.6; return [box(WOOD_DARK, [0.02, 0.012, 1.0], [Math.sin(turn) * 0.52, 0.64, Math.cos(turn) * 0.52], [0, turn, 0])]; }), ...paperOn([0.5, 0.64, 0.05], 0.3, 0.4, 3, [-PI / 2, 0, 0.3]),
      rod(WOOD_DARK, 0.11, 1.3, [0, 1.0, 0]), box(WOOD, [0.1, 0.1, 2.0], [0, 1.05, 0]), tube(CREAM, 0.42, 0.14, 0.44, [0, 1.75, 0], [0, 0, 0], 8), tube(STRAW, 0.38, 0.38, 0.03, [0, 1.95, 0], [0, 0, 0], 8), box(BRASS, [0.12, 0.16, 0.12], [0, 1.05, -0.96]), box(BRASS, [0.12, 0.16, 0.12], [0, 1.05, 0.96]),
    ],
    glow: upTo(6, (i) => { const turn = 0.3 + i * 0.5; return [ball(0xffc46a, 0.045, [Math.sin(turn) * 1.1, 0.56, Math.cos(turn) * 1.1])]; }),
  }),
  /** One lamp from the rig, on a stand from another, with a birdhouse on it. */
  setLamp: (n) => {
    const head = setLampHead([0, 1.95, 0.08], 1.1, 0.7);
    return {
      solid: [
        rod(BLACK, 0.04, 1.8, [0, 0.95, 0]), rod(SILVER, 0.052, 0.5, [0, 0.55, 0]), ...[0, 2.1, 4.2].map((turn) => box(BLACK, [0.05, 0.05, 0.5], [Math.sin(turn) * 0.2, 0.1, Math.cos(turn) * 0.2], [0.35, turn, 0])), ...head.solid,
        ...(n % 2 ? [box(WOOD, [0.2, 0.2, 0.18], [0, 1.34, -0.12]), box(0xb8503c, [0.26, 0.04, 0.24], [0, 1.47, -0.12]), dial(INK, 0.045, [0, 1.35, -0.028])] : [ring(ROPE, 0.12, 0.03, [0, 1.2, 0.05], [0.2, 0, 0]), ring(ROPE, 0.13, 0.025, [0, 1.16, 0.05], [0.3, 0, 0])]),
      ],
      glow: head.glow,
    };
  },
  /** For half a mile of cable. It is a table now, and is laid. */
  cableDrum: (n) => ({
    solid: [
      tube(WOOD, 0.42, 0.42, 0.06, [0, 0.62, 0], [0, 0, 0], 18), tube(WOOD_DARK, 0.42, 0.42, 0.06, [0, 0.05, 0], [0, 0, 0], 18), tube(BLACK, 0.25, 0.25, 0.52, [0, 0.33, 0]), ...upTo(5, (i) => [ring(i % 2 ? 0x34384a : BLACK, 0.27, 0.05, [0, 0.14 + i * 0.1, 0], LYING)]),
      ...[-0.18, 0.2].map((x) => rod(PAPER, 0.05, 0.09, [x, 0.69, 0.1])), ...(n % 2 ? [rod(0x5a86b4, 0.09, 0.14, [0.02, 0.72, -0.14]), ball(0x5a86b4, 0.09, [0.02, 0.79, -0.14], [1, 0.5, 1])] : [tube(CREAM, 0.13, 0.09, 0.05, [0, 0.675, -0.14]), ball(0xd8a05a, 0.1, [0, 0.72, -0.14], [1, 0.6, 1])]),
    ],
    glow: [],
  }),
  /** It followed the action. It follows a small child to market. */
  cameraTrolley: () => ({
    solid: [
      ...each([-0.28, 0.28], (x) => [-0.3, 0.3].flatMap((z) => wheel(x, 0.12, z, 0.12))), box(BLACK, [0.6, 0.09, 0.8], [0, 0.25, 0]), rod(SILVER, 0.07, 0.62, [0, 0.58, -0.16]), box(BLACK, [0.3, 0.3, 0.5], [0, 1.02, -0.12]), tube(BLACK, 0.12, 0.15, 0.22, [0, 1.02, 0.22], LYING), ring(SILVER, 0.13, 0.02, [0, 1.02, 0.32]),
      ...[-0.1, 0.12].map((z) => tube(BLACK_WORN, 0.14, 0.14, 0.09, [0, 1.28, z - 0.14], ACROSS)), ...[-1, 1].map((side) => rod(SILVER, 0.018, 0.42, [side * 0.2, 0.95, -0.46], [1.1, 0, 0])),
      box(WOOD, [0.54, 0.2, 0.42], [0, 0.4, 0.2]), ...turnip([-0.14, 0.55, 0.22], 0.1), ...turnip([0.1, 0.55, 0.12], 0.1), ball(LEAF, 0.13, [0.12, 0.56, 0.3]),
    ],
    glow: [dial(SCREEN, 0.09, [0, 1.02, 0.34]), ball(0xff5a4a, 0.03, [0.11, 1.2, 0.12])],
  }),
  /** A stack of speakers with the fronts off. The bees like the bottom one. */
  speakerHives: () => ({
    solid: [
      ...flightCase([0.78, 0.66, 0.56], [0, 0.36, 0]), ...flightCase([0.7, 0.54, 0.5], [0, 0.98, 0]), box(STRAW, [0.82, 0.06, 0.62], [0, 1.29, 0]), box(0x8a7a40, [0.6, 0.07, 0.4], [0, 1.35, 0]),
      tube(0x4a4c5a, 0.23, 0.23, 0.03, [0, 0.36, 0.29], LYING, 18), tube(0xe0a83a, 0.17, 0.1, 0.04, [0, 0.36, 0.3], LYING, 6), tube(INK, 0.05, 0.05, 0.05, [0, 0.36, 0.31], LYING, 8), ...[-0.17, 0.17].map((x) => tube(0xe0a83a, 0.11, 0.07, 0.04, [x, 0.98, 0.26], LYING, 6)),
      box(WOOD, [0.5, 0.03, 0.12], [0, 0.07, 0.34]), ...[[0.3, 0.5, 0.36], [-0.32, 0.7, 0.33], [0.1, 0.82, 0.37], [-0.12, 0.22, 0.38], [0.36, 1.16, 0.3]].map((at) => ball(0xf0c030, 0.026, at, [1.4, 1, 1])),
    ],
    glow: [],
  }),
  /** Four monitors, each with a hen in it, and one with the weather. */
  henMonitors: (n) => ({
    solid: [
      box(WOOD_DARK, [1.8, 0.08, 0.6], [0, 0.24, 0]), ...[-0.8, 0.8].flatMap((x) => [-0.2, 0.2].map((z) => rod(WOOD, 0.04, 0.24, [x, 0.12, z]))), box(0xb8503c, [1.96, 0.06, 0.8], [0, 1.52, 0.02], [0.16, 0, 0]),
      ...each([[-0.46, 0.58], [0.46, 0.58], [-0.46, 1.16], [0.46, 1.16]], ([x, y], i) => [
        box(BLACK, [0.84, 0.55, 0.05], [x, y, -0.24]), ...[-1, 1].flatMap((side) => [box(BLACK, [0.05, 0.55, 0.52], [x + side * 0.4, y, 0]), box(BLACK, [0.84, 0.05, 0.52], [x, y + side * 0.255, 0])]), box(STRAW, [0.72, 0.1, 0.44], [x, y - 0.19, 0]),
        ...(i === (n + 1) % 4 ? [] : [ball([0xd8c8b0, 0xa8603a, 0xf2ece0][(i + n) % 3], 0.15, [x, y - 0.03, 0.03], [1.25, 0.9, 1]), ball([0xd8c8b0, 0xa8603a, 0xf2ece0][(i + n) % 3], 0.075, [x + 0.15, y + 0.12, 0.08]), cone(0xe8a030, 0.025, 0.07, [x + 0.24, y + 0.11, 0.08], [0, 0, -PI / 2]), ball(0xd03a34, 0.035, [x + 0.15, y + 0.19, 0.08], [1.3, 1, 0.5])]),
      ]),
      box(WOOD, [0.26, 0.03, 0.62], [0.1, 0.15, 0.36], [0.42, 0, 0]),
    ],
    glow: [box(0x86c8f0, [0.7, 0.4, 0.01], [[-0.46, 0.46][((n + 1) % 4) % 2], (n + 1) % 4 < 2 ? 0.6 : 1.18, 0.2]), ball(0xffd84a, 0.07, [[-0.46, 0.46][((n + 1) % 4) % 2] + 0.14, (n + 1) % 4 < 2 ? 0.68 : 1.26, 0.21], [1, 1, 0.2])],
  }),
  /** The autocue. Whatever is on the parish's mind goes past on it, slowly, and the crier reads it out. */
  autocueBoard: () => ({
    solid: [
      ...each([-0.34, 0.34], (x) => [rod(BLACK, 0.035, 1.75, [x, 0.88, -0.05])]), box(BLACK, [0.86, 0.72, 0.09], [0, 1.4, 0]), box(WOOD, [0.98, 0.07, 0.36], [0, 1.82, 0.06], [0.24, 0, 0]), box(WOOD_DARK, [0.8, 0.05, 0.3], [0, 0.06, 0]),
      ...paperOn([-0.22, 0.82, 0.02], 0.26, 0.3, 4, [0, 0, 0.05]), ...paperOn([0.14, 0.84, 0.02], 0.3, 0.24, 3, [0, 0, -0.06]), box(WOOD, [0.84, 0.44, 0.03], [0, 0.82, -0.01]),
    ],
    glow: [box(0x1c4a3c, [0.76, 0.6, 0.012], [0, 1.4, 0.05]), ...[0.2, 0.09, -0.02, -0.13, -0.24].map((y, i) => box(i === 2 ? 0xffffff : 0x9fffd0, [[0.5, 0.6, 0.56, 0.42, 0.58][i], 0.045, 0.006], [[-0.06, 0, -0.02, -0.08, 0][i], 1.4 + y, 0.06]))],
  }),
  flightCases: (n) => ({
    solid: [
      ...flightCase([0.86, 0.6, 0.72], [0, 0.33, 0], n % 3 === 1 ? 0x3a4c6a : BLACK), ...each([-0.3, 0.3], (x) => [-0.24, 0.24].map((z) => ball(INK, 0.045, [x, 0.04, z]))),
      ...(n % 2 ? [...flightCase([0.62, 0.42, 0.52], [0.06, 0.87, -0.04], n % 3 === 0 ? 0x6a3440 : BLACK_WORN), ...paperOn([0.02, 0.36, 0.38], 0.22, 0.15, 2)] : [tube(ROPE, 0.27, 0.22, 0.16, [0, 0.72, 0]), ...turnip([-0.08, 0.84, 0.05], 0.11), ...turnip([0.13, 0.83, -0.02], 0.1), ball(LEAF, 0.11, [0.02, 0.85, -0.13])]),
    ],
    glow: [],
  }),
  /** It could put anybody anywhere. It keeps the wind off the lettuces. */
  greenScreen: () => ({
    solid: [
      ...each([-1.4, 1.4], (x) => [rod(BLACK, 0.035, 1.7, [x, 0.85, -0.08]), box(BLACK, [0.05, 0.05, 0.6], [x, 0.05, 0])]), rod(SILVER, 0.03, 2.86, [0, 1.68, -0.08], ACROSS), ...upTo(12, (i) => [box(new THREE.Color(GREEN_SCREEN).multiplyScalar(i % 2 ? 1 : 0.86).getHex(), [0.24, 1.44, 0.03], [-1.32 + i * 0.24, 0.93, -0.06 + (i % 2) * 0.025])]),
      box(0xb8503c, [0.34, 0.3, 0.02], [0.52, 0.66, -0.02], [0, 0, 0.12]), ...[-1, 1].map((s) => box(CREAM, [0.3, 0.012, 0.004], [0.52, 0.66 + s * 0.12, -0.007], [0, 0, 0.12])), // a patch, in what there was
      box(SOIL, [2.6, 0.1, 0.36], [0, 0.05, 0.22]), ...upTo(7, (i) => [ball(i % 2 ? 0x8ac05a : LEAF, 0.13, [-1.14 + i * 0.38, 0.15, 0.22], [1.15, 0.7, 1.05]), ball(0xa8d87a, 0.07, [-1.14 + i * 0.38, 0.22, 0.22], [1, 0.8, 1])]),
    ],
    glow: [],
  }),
  /** Supper is ready when it is lit. Everybody claps, and comes in. */
  applauseSign: () => ({
    solid: [
      rod(WOOD_DARK, 0.07, 2.1, [0, 1.05, -0.06]), box(BLACK, [0.94, 0.4, 0.14], [0, 1.95, 0]), ...[-1, 1].map((s) => box(SILVER, [0.98, 0.03, 0.17], [0, 1.95 + s * 0.2, 0])), box(WOOD, [0.5, 0.05, 0.05], [0.16, 1.5, 0.02]), tube(BRASS, 0.17, 0.17, 0.03, [0.3, 1.26, 0.04], LYING, 18), rod(ROPE, 0.01, 0.12, [0.3, 1.44, 0.04]),
      rod(WOOD, 0.02, 0.34, [-0.2, 1.24, 0.06], [0, 0, 0.2]), ball(CREAM, 0.05, [-0.17, 1.08, 0.06]), ...upTo(3, (i) => [box(0x8d8a92, [0.24, 0.12, 0.2], [Math.sin(i * 2.1) * 0.16, 0.06, Math.cos(i * 2.1) * 0.14 - 0.03], [0, i, 0])]),
    ],
    // Two hands, clapping.
    glow: [box(0xff8a4a, [0.86, 0.3, 0.02], [0, 1.95, 0.075]), ...[-1, 1].flatMap((s) => [box(0xfff4d8, [0.13, 0.16, 0.012], [s * 0.1, 1.92, 0.09], [0, 0, s * 0.35]), ...[0, 1, 2].map((i) => box(0xfff4d8, [0.032, 0.12, 0.012], [s * (0.1 - (i - 1) * 0.046) - s * 0.045, 2.04 - Math.abs(i - 1) * 0.01, 0.09], [0, 0, s * 0.35]))]), ...[-1, 1].flatMap((s) => [0, 1].map((i) => box(0xfff4d8, [0.1, 0.02, 0.012], [s * (0.32 + i * 0.02), 1.98 - i * 0.09, 0.09], [0, 0, s * (0.4 - i * 0.6)])))],
  }),
  /** The Receiver's. Long, laid for one, with an in-tray for the town and none for what comes out. */
  receiverTable: () => ({
    solid: [
      box(0x4a2430, [4.7, 0.1, 1.5], [0, 0.82, 0]), box(0x6a3040, [4.74, 0.04, 1.54], [0, 0.89, 0]), ...[-2.1, -0.7, 0.7, 2.1].flatMap((x) => [-0.55, 0.55].map((z) => tube(0x3a1c26, 0.07, 0.05, 0.78, [x, 0.4, z]))), box(PAPER, [4.0, 0.012, 0.62], [0, 0.917, 0.1]),
      ...each([-1.72, -1.2], (x, i) => [box(BLACK, [0.42, 0.04, 0.52], [x, 0.94, -0.36]), ...upTo(6 + i * 5, (k) => [box(k % 3 ? PAPER : CREAM, [0.34, 0.03, 0.44], [x + Math.sin(k * 3.1) * 0.02, 0.975 + k * 0.03, -0.36], [0, Math.sin(k * 5) * 0.12, 0])])]),
      // Spools of it, and a stick of wax.
      ...each([0.9, 1.22, 1.54], (x, i) => [tube(RIBBON, 0.14, 0.14, 0.13, [x, 0.99, -0.38], [0, 0, 0], 16), tube(RIBBON_EDGE, 0.05, 0.05, 0.14, [x, 0.99, -0.38]), box(RIBBON, [0.1, 0.012, 0.4 + i * 0.14], [x + 0.13, 0.925, -0.1 + i * 0.07])]), rod(SEAL, 0.03, 0.26, [1.95, 0.95, -0.2], [0, 0.5, PI / 2]), tube(BRASS, 0.05, 0.08, 0.14, [2.05, 0.98, -0.42]), ball(WOOD_DARK, 0.055, [2.05, 1.09, -0.42]),
      ...bow([0, 0.74, 0.8], 1.2), ...each([-1, 1], (s) => upTo(6, (i) => [box(RIBBON, [0.4, 0.13, 0.02], [s * (0.32 + i * 0.38), 0.74 - 0.1 * Math.sin(((i + 0.5) / 6) * PI), 0.79], [0, 0, -s * 0.16 * Math.cos(((i + 0.5) / 6) * PI)])])),
      rod(BRASS, 0.09, 0.03, [-0.5, 0.93, -0.5]), rod(BRASS, 0.02, 0.32, [-0.5, 1.08, -0.5]), rod(BRASS, 0.09, 0.03, [0.42, 0.93, -0.5]), rod(BRASS, 0.02, 0.32, [0.42, 1.08, -0.5]), ...paperOn([-0.2, 0.93, 0.12], 0.34, 0.44, 5, [-PI / 2, 0, 0.1]),
    ],
    glow: [ball(0xffc46a, 0.05, [-0.5, 1.29, -0.5], [1, 1.7, 1]), ball(0xffc46a, 0.05, [0.42, 1.29, -0.5], [1, 1.7, 1])],
  }),
  /** A stand with a ribbon that goes from it to nowhere in particular, politely. */
  ribbonPost: (n) => ({
    solid: [tube(BRASS, 0.17, 0.2, 0.05, [0, 0.03, 0]), rod(BRASS, 0.035, 0.92, [0, 0.5, 0]), ball(BRASS, 0.07, [0, 1.0, 0]), ...bow([0, 0.8, 0.06], 0.85), ...(n % 2 ? paperOn([0, 0.44, 0.05], 0.24, 0.3, 4) : [box(RIBBON, [0.1, 0.4, 0.02], [0.05, 0.42, 0.05], [0, 0, 0.12])])],
    glow: [],
  }),
  /** Somebody's things, received. They have been counted, tied up, and thanked. */
  receivedGoods: (n) => ({
    solid: [
      box(WOOD, [0.8, 0.44, 0.58], [0, 0.24, 0]), box(WOOD_DARK, [0.84, 0.05, 0.62], [0, 0.47, 0]), ...(n % 2 ? [box(0x7a5a86, [0.4, 0.4, 0.4], [-0.12, 0.7, 0]), rod(BRASS, 0.04, 0.3, [0.25, 0.65, 0.05]), cone(CREAM, 0.15, 0.2, [0.25, 0.86, 0.05])] : [rod(0x5a86b4, 0.17, 0.32, [-0.14, 0.66, 0]), ball(0x5a86b4, 0.17, [-0.14, 0.82, 0], [1, 0.6, 1]), box(CREAM, [0.26, 0.34, 0.22], [0.2, 0.67, -0.03])]),
      box(RIBBON, [0.12, 0.5, 0.64], [0, 0.26, 0]), box(RIBBON, [0.88, 0.11, 0.64], [0, 0.26, 0]), ...bow([0, 0.38, 0.35], 0.9), ...paperOn([0.28, 0.2, 0.33], 0.16, 0.2, 3, [0, 0, 0.1]),
    ],
    glow: [],
  }),

  // ---- The three machines, as far as they stand still. Each looks along +z -----------------------

  /** The Weather, Second-Hand: a boiler on a cart, with a tank, a chimney and a tap that is not to be touched. */
  weatherMachine: () => ({
    solid: [
      ...each([-0.95, 0.95], (x) => [-0.72, 0.72].flatMap((z) => wheel(x, 0.26, z, 0.26, LYING))), box(WOOD, [2.6, 0.14, 1.3], [0, 0.5, 0]), box(WOOD_DARK, [2.7, 0.08, 0.1], [0, 0.5, 0.67]),
      tube(0x5a7a8c, 0.5, 0.5, 1.5, [-0.42, 1.08, -0.05], ACROSS, 20), ...[-1.1, -0.42, 0.26].map((x) => ring(BRASS, 0.51, 0.035, [x, 1.08, -0.05], [0, PI / 2, 0])), ball(0x6a8a9c, 0.49, [-1.17, 1.08, -0.05], [0.35, 1, 1]),
      rod(BLACK, 0.13, 1.0, [-0.85, 2.0, -0.05]), tube(BLACK, 0.24, 0.14, 0.24, [-0.85, 2.55, -0.05]), rod(BRASS, 0.05, 0.6, [-0.1, 1.78, -0.05]), tube(BRASS, 0.13, 0.13, 0.06, [-0.1, 2.08, -0.05]),
      tube(WOOD, 0.36, 0.32, 0.62, [0.85, 0.9, -0.3]), ...[0.68, 1.1].map((y) => ring(SILVER, 0.36, 0.02, [0.85, y, -0.3], LYING)), tube(0x7ac0d8, 0.32, 0.32, 0.02, [0.85, 1.2, -0.3]), // the water
      rod(BRASS, 0.045, 0.7, [0.45, 1.36, -0.2], ACROSS), rod(BRASS, 0.045, 0.24, [0.78, 1.25, -0.2]), box(WOOD_DARK, [0.16, 1.3, 0.16], [0.75, 1.2, 0.3]), // what the fan is on
      ...paperOn([-0.42, 1.1, 0.46], 0.34, 0.24, 3), ring(BRASS, 0.1, 0.02, [0.16, 1.0, 0.45]), tube(CREAM, 0.1, 0.1, 0.02, [0.16, 1.0, 0.44], LYING), ...[-1.02, 0.02].map((x) => rod(ROPE, 0.02, 1.0, [x, 0.98, 0.42], [0.5, 0, 0])), tube(SILVER, 0.13, 0.1, 0.2, [1.1, 0.67, 0.42]),
    ],
    glow: [],
  }),
  /** The Follow Spot, on a platform that was a choir's. The yoke and the lamp are holdingMachines.js's. */
  followSpot: () => ({
    solid: [
      tube(WOOD, 0.92, 0.96, 0.24, [0, 0.12, 0], [0, PI / 8, 0], 8), tube(WOOD_DARK, 0.96, 0.96, 0.05, [0, 0.25, 0], [0, PI / 8, 0], 8), tube(BLACK, 0.44, 0.5, 0.2, [0, 0.37, 0], [0, 0, 0], 18), ring(BRASS, 0.42, 0.035, [0, 0.48, 0], LYING), tube(SILVER, 0.14, 0.2, 0.62, [0, 0.76, 0]),
      ...upTo(8, (i) => { const turn = i * (PI / 4) + 0.39; return [box(CREAM, [0.05, 0.12, 0.02], [Math.sin(turn) * 0.94, 0.14, Math.cos(turn) * 0.94], [0, turn, 0])]; }),
      box(BLACK, [0.4, 0.5, 0.26], [-0.62, 0.52, -0.3], [0, 0.6, 0]), ...[0.62, 0.5, 0.4].map((y) => box(SILVER, [0.26, 0.03, 0.02], [-0.54, y, -0.18], [0, 0.6, 0])), rod(WOOD, 0.025, 1.1, [0.72, 0.8, -0.3], [0, 0, -0.1]), ring(WOOD, 0.09, 0.02, [0.8, 1.42, -0.3], [0, 0.4, 0], PI * 1.3), // a crook
    ],
    glow: [box(0x9fffd0, [0.06, 0.04, 0.02], [-0.6, 0.69, -0.15], [0, 0.6, 0])],
  }),
  /** The Big Crane: what it is bolted to, and the counterweight, which is the bell they are not using. */
  bigCrane: () => ({
    solid: [
      box(BLACK, [2.0, 0.26, 2.0], [0, 0.34, 0]), ...each([-1, 1], (x) => [-1, 1].flatMap((z) => [box(BRASS, [0.18, 0.14, 1.1], [x * 1.05, 0.24, z * 1.05], [0, x * z * 0.785, 0]), tube(0x8d8a92, 0.22, 0.26, 0.16, [x * 1.24, 0.08, z * 1.24])])),
      ...flightCase([0.8, 0.4, 0.6], [-0.55, 0.67, 0.55]), ...flightCase([0.6, 0.4, 0.6], [0.6, 0.67, 0.58], 0x3a4c6a), tube(BLACK, 0.46, 0.54, 0.2, [0, 0.56, 0], [0, 0, 0], 20), ring(BRASS, 0.45, 0.04, [0, 0.67, 0], LYING), tube(BLACK_WORN, 0.2, 0.26, 1.3, [0, 1.28, 0]), ...[0.9, 1.3, 1.7].map((y) => ring(SILVER, 0.24 - (y - 0.9) * 0.05, 0.02, [0, y, 0], LYING)),
      tube(ROPE, 0.26, 0.2, 0.26, [0.82, 0.6, -0.5]), ball(CLOTHS[0], 0.2, [0.82, 0.75, -0.5], [1, 0.6, 1]), ...paperOn([0.6, 0.68, 0.9], 0.24, 0.18, 3), ...upTo(4, (i) => [box(i % 2 ? 0xf0c030 : INK, [0.5, 0.09, 0.03], [-0.75 + i * 0.5, 0.34, 1.01])]),
    ],
    glow: [],
  }),
};

export const HOLDING_SHAPES = Object.freeze(MADE);
export { bow, paperOn, setLampHead };
