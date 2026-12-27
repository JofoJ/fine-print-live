// The monsters of the Lido Deck, as painted shapes, in the way of officeFigures.js. Seen
// from above and from some way off, so hats, trays and colours do most of the telling.

import * as THREE from 'three';
import { arm, eyes, worker } from './officeFigures.js';
import { ball, box, cone, paint, rod } from './paint.js';

const WHITE = 0xf6f2e6;
const GOLD = 0xe8b23c;
const RED = 0xe0402f;
const TEAL = 0x1fa8a0;
const PINK = 0xff5a8a;
const STEEL = 0xb8c2ca;
const SKY = 0x5fc8f0;

const torus = (color, radius, tube, at, turn, arc = Math.PI * 2) => paint(new THREE.TorusGeometry(radius, tube, 7, 20, arc), color, at, turn);
const FLAT = [Math.PI / 2, 0, 0];
/** Things set out in a circle: `place(sine, cosine, i)` gives each. */
const round = (count, place) => Array.from({ length: count }, (_, i) => (
  place(Math.sin((i / count) * Math.PI * 2), Math.cos((i / count) * Math.PI * 2), i)));
const lei = (y, radius) => round(9, (x, z, i) => ball([PINK, 0xffc23a, WHITE][i % 3], 0.065, [x * radius, y + z * -0.04, z * radius * 0.8 + 0.02]));

export const SHIP_FIGURES = {
  sample_pusher: () => ({
    solid: [
      ...worker({ skin: 0xe2b48c, hair: 0x3a2418, top: WHITE, legs: 0x1f2a44, tie: TEAL, tall: 0.94 }),
      rod(TEAL, 0.19, 0.1, [0, 1.42, 0]), box(TEAL, [0.24, 0.03, 0.14], [0, 1.39, 0.2]),
      // The tray, held up over one shoulder, is most of what is seen of them.
      box(WHITE, [0.12, 0.34, 0.12], [-0.34, 1.06, 0.12], [0.3, 0, 0.1]),
      rod(STEEL, 0.4, 0.035, [-0.42, 1.27, 0.18]), torus(0x8a949c, 0.4, 0.02, [-0.42, 1.29, 0.18], FLAT),
      ...round(6, (x, z, i) => ball([RED, 0x8ac23a, GOLD][i % 3], 0.065, [-0.42 + x * 0.25, 1.34, 0.18 + z * 0.25])),
      ...round(6, (x, z) => rod(0xd8b070, 0.01, 0.16, [-0.42 + x * 0.25, 1.44, 0.18 + z * 0.25])),
    ],
    glow: eyes(0xff6a5a, 1.24, 0.16),
    arm: arm([0.29, 1.04, 0], WHITE, 0xe2b48c, [
      rod(0xe0b878, 0.022, 0.9, [0, -0.5, 0.36], [1.35, 0, 0]), cone(0xe0b878, 0.03, 0.14, [0, -0.4, 0.85], [1.35, 0, 0]),
      ball(0x8ac23a, 0.08, [0, -0.46, 0.55]),
    ]),
  }),
  slush: () => ({
    solid: [
      paint(new THREE.CylinderGeometry(0.42, 0.28, 0.92, 16), 0xe8f6ff, [0, 0.54, 0]),
      ...[0.34, 0.62].map((y, i) => paint(new THREE.CylinderGeometry(0.36 + i * 0.05, 0.335 + i * 0.05, 0.12, 16), RED, [0, y, 0])),
      ball(SKY, 0.42, [0, 1.02, 0], [1, 0.62, 1]), ball(0x9fe4ff, 0.26, [0.08, 1.22, 0.02], [1, 0.7, 1]),
      ball(0xd8f6ff, 0.13, [0.14, 1.38, 0]),
      ...round(5, (x, z) => cone(0xd8f6ff, 0.07, 0.3, [x * 0.3, 1.26, z * 0.3], [z * 0.7, 0, -x * 0.7])),
      rod(RED, 0.05, 0.86, [-0.16, 1.46, -0.08], [-0.16, 0, 0.26]),
      // Its hands are ice.
      ...[-0.5, 0.5].map((x) => box(0x9fe4ff, [0.2, 0.2, 0.2], [x, 0.66, 0.14], [0.4, 0.5, 0.2])),
    ],
    glow: [...eyes(0x1f5cff, 0.86, 0.4, 0.13, 0.062), box(0x1f5cff, [0.2, 0.04, 0.02], [0, 0.72, 0.4])],
  }),
  hawker: () => ({
    solid: [
      ...worker({ skin: 0xc88a5c, hair: 0x2a1a12, top: 0xff8a3c, legs: 0xe8d8b0, tall: 1.02, wide: 1.1 }),
      // He is a wall: a board before and a board behind.
      box(0xffd23a, [0.86, 0.92, 0.05], [0, 0.72, 0.3], [-0.08, 0, 0]), box(0xffd23a, [0.86, 0.92, 0.05], [0, 0.72, -0.26], [0.08, 0, 0]),
      box(RED, [0.74, 0.16, 0.02], [0, 0.98, 0.31], [-0.08, 0, 0]),
      ...[0.76, 0.64, 0.52].map((y, i) => box(0x2a5a8a, [0.62 - 0.12 * i, 0.05, 0.02], [0, y, 0.335], [-0.08, 0, 0])),
      ...[-0.24, 0.24].map((x) => box(0x6b4a2e, [0.07, 0.05, 0.6], [x, 1.2, 0.02])),
      rod(0xf0dc9a, 0.34, 0.03, [0, 1.52, 0]), rod(0xf0dc9a, 0.18, 0.14, [0, 1.58, 0]), rod(RED, 0.185, 0.05, [0, 1.55, 0]),
      box(0x15161a, [0.26, 0.07, 0.03], [0, 1.4, 0.16]),
    ],
    glow: eyes(0x7dffe0, 1.4, 0.175, 0.065, 0.026),
    arm: arm([0.36, 1.14, 0], 0xff8a3c, 0xc88a5c, [
      ...[-0.5, -0.17, 0.17, 0.5].map((turn, i) => box([SKY, WHITE, PINK, GOLD][i], [0.13, 0.32, 0.02], [turn * 0.36, -0.66, 0.16 - Math.abs(turn) * 0.06], [-0.7, 0, turn])),
    ]),
  }),
  neon_sign: () => ({
    solid: [
      box(0x2a1f4a, [0.96, 1.16, 0.62], [0, 0.66, 0]), box(0x43307a, [1.06, 0.12, 0.7], [0, 0.1, 0]), box(0x43307a, [1.06, 0.1, 0.7], [0, 1.27, 0]),
      ...[-0.26, 0.26].flatMap((x) => [rod(0x15121f, 0.19, 0.05, [x, 0.38, 0.32], FLAT), rod(0x6a5aa8, 0.08, 0.07, [x, 0.38, 0.33], FLAT)]),
      box(0x0c0a14, [0.8, 0.46, 0.03], [0, 0.92, 0.31]),
      rod(0x8a949c, 0.02, 0.26, [0, 1.44, 0]), ball(0xdfe8f0, 0.2, [0, 1.62, 0]),
    ],
    glow: [
      ...eyes(0xff4fd8, 1.0, 0.335, 0.2, 0.075), box(0xff4fd8, [0.42, 0.05, 0.02], [0, 0.8, 0.335]),
      ...[-0.5, 0.5].map((x) => rod(0x4fe8ff, 0.03, 1.1, [x, 0.68, 0.33])), rod(0x4fe8ff, 0.03, 1.0, [0, 1.25, 0.33], [0, 0, Math.PI / 2]),
      ...round(6, (x, z, i) => ball([0xff4fd8, 0x4fe8ff, 0xffe24f][i % 3], 0.045, [x * 0.19, 1.62 + 0.06 * (i % 2 ? 1 : -1), z * 0.19])),
    ],
    arm: {
      at: [0.56, 0.98, 0.1],
      solid: [rod(0x15121f, 0.03, 0.5, [0, -0.22, 0]), rod(0x8a949c, 0.05, 0.26, [0, -0.5, 0.1], [1, 0, 0]), ball(0xdfe8f0, 0.1, [0, -0.42, 0.26])],
    },
  }),
  // An elephant, as the cabin steward meant it.
  pretzel: () => ({
    solid: [
      ball(WHITE, 0.42, [0, 0.72, -0.12], [1, 0.9, 1.15]),
      ...[-0.24, 0.24].flatMap((x) => [-0.4, 0.2].map((z) => rod(0xe6dfcc, 0.14, 0.5, [x, 0.25, z]))),
      ball(WHITE, 0.3, [0, 1.06, 0.36]),
      ...[-0.4, 0.4].map((x) => ball(0xe6dfcc, 0.3, [x, 1.1, 0.26], [1, 1.15, 0.28])),
      ...[-0.4, 0.4].map((x) => ball(SKY, 0.2, [x, 1.1, 0.31], [1, 1.15, 0.25])),
      box(SKY, [0.87, 0.07, 0.5], [0, 0.98, -0.16]), box(SKY, [0.88, 0.5, 0.09], [0, 0.72, -0.2]),
      box(0x15161a, [0.46, 0.12, 0.05], [0, 1.16, 0.63]), box(0x15161a, [0.05, 0.05, 0.4], [0.26, 1.16, 0.44]), box(0x15161a, [0.05, 0.05, 0.4], [-0.26, 1.16, 0.44]),
      rod(0xe6dfcc, 0.05, 0.3, [0, 0.82, -0.62], [0.7, 0, 0]),
    ],
    glow: eyes(0xff5a2a, 1.17, 0.655, 0.11, 0.045),
    arm: {
      at: [0, 0.98, 0.6],
      solid: [rod(WHITE, 0.12, 0.34, [0, -0.15, 0.02]), rod(0xe6dfcc, 0.1, 0.3, [0, -0.42, 0.06], [-0.3, 0, 0]), ball(WHITE, 0.12, [0, -0.58, 0.14])],
    },
    folded: [
      ...[0, 1, 2].map((i) => box(i % 2 ? 0xe6dfcc : WHITE, [0.82 - i * 0.05, 0.1, 0.62 - i * 0.05], [0, 0.06 + i * 0.1, 0])),
      box(SKY, [0.13, 0.32, 0.6], [0.2, 0.17, 0]), ball(0xffc23a, 0.07, [-0.14, 0.34, 0]), ...round(5, (x, z) => ball(PINK, 0.06, [-0.14 + x * 0.09, 0.33, z * 0.09])),
    ],
  }),
  fryer_sludge: () => ({
    solid: [
      ball(0x9a7a34, 0.66, [0, 0.36, 0], [1.1, 0.62, 1]), ball(0xb8963e, 0.48, [0.06, 0.74, 0.02], [1, 0.75, 0.95]), ball(0xc8aa4e, 0.3, [0, 1.06, 0.04]),
      ...round(8, (x, z, i) => ball(i % 2 ? 0x8a6a2c : 0xa8863a, 0.2, [x * 0.68, 0.14, z * 0.64], [1, 0.7, 1])),
      // What was left out: prawns, a lobster's claw, a melon, the lid of a dish.
      ...round(5, (x, z) => torus(0xff8a6a, 0.1, 0.045, [x * 0.5, 0.66, z * 0.46 + 0.02], [x, z, 0], Math.PI * 1.3)),
      ball(0x6ac23a, 0.17, [-0.34, 0.92, -0.16]), cone(WHITE, 0.09, 0.2, [0.32, 0.98, -0.18], [0, 0, -0.4]),
      ball(STEEL, 0.34, [0, 1.24, -0.04], [1, 0.6, 1]), ball(0x8a949c, 0.05, [0, 1.47, -0.04]), torus(0x8a949c, 0.34, 0.025, [0, 1.23, -0.04], FLAT),
    ],
    glow: [...eyes(0xffe24f, 1.1, 0.32, 0.13, 0.065), box(0xff7a2a, [0.5, 0.1, 0.03], [0, 0.72, 0.46]), box(0xffe24f, [0.36, 0.04, 0.035], [0, 0.74, 0.465])],
    arm: {
      at: [0.5, 0.8, 0.12],
      solid: [rod(0xd8402a, 0.09, 0.4, [0, -0.16, 0.1], [0.5, 0, 0]), ball(0xe8503a, 0.17, [0, -0.36, 0.26], [0.8, 1.2, 0.8]), cone(0xe8503a, 0.09, 0.28, [0.08, -0.56, 0.34], [Math.PI - 0.4, 0, 0])],
    },
  }),
  side_order: () => ({
    solid: [
      ...worker({ skin: 0x8a5a3c, hair: 0x1a1210, top: 0xff4f6a, legs: WHITE, tall: 0.98 }),
      torus(WHITE, 0.17, 0.035, [0, 1.4, 0.02], FLAT), box(WHITE, [0.3, 0.03, 0.2], [0, 1.39, 0.24]),
      ball(GOLD, 0.04, [0, 1.02, 0.15]), box(0x15161a, [0.02, 0.2, 0.02], [0.05, 1.12, 0.14], [0, 0, 0.3]),
      box(GOLD, [0.14, 0.05, 0.02], [-0.12, 1.02, 0.14]),
    ],
    glow: eyes(0xffe24f, 1.3, 0.165),
    arm: arm([0.29, 1.06, 0], 0xff4f6a, 0x8a5a3c, [
      box(0x7a5030, [0.3, 0.42, 0.03], [0, -0.6, 0.18], [-1.1, 0, 0]), box(WHITE, [0.25, 0.35, 0.03], [0, -0.58, 0.19], [-1.1, 0, 0]),
      box(STEEL, [0.12, 0.05, 0.05], [0, -0.52, 0.34], [-1.1, 0, 0]),
    ]),
  }),

  // ---- Bosses ---------------------------------------------------------------
  mall_cop: () => ({
    solid: [
      ...[-0.17, 0.17].flatMap((x) => [box(0xc87a4a, [0.2, 0.34, 0.22], [x, 0.18, 0]), box(RED, [0.27, 0.32, 0.32], [x, 0.44, 0])]),
      box(WHITE, [0.56, 0.05, 0.34], [0, 0.6, 0]),
      // All shoulders.
      box(0xd88a56, [0.62, 0.3, 0.32], [0, 0.76, 0]), box(0xd88a56, [0.86, 0.34, 0.36], [0, 1.04, 0]),
      ...[-0.19, 0.19].map((x) => ball(0xe09862, 0.17, [x, 1.05, 0.15], [1.1, 0.8, 0.5])),
      box(0xd88a56, [0.19, 0.5, 0.2], [-0.52, 0.94, 0.04], [-0.2, 0, -0.16]), ball(0xd88a56, 0.12, [-0.58, 0.66, 0.12]),
      ball(0xd88a56, 0.18, [0, 1.36, 0.02]), ball(0xf0d060, 0.2, [0, 1.45, -0.03], [1.05, 0.7, 1.05]),
      box(WHITE, [0.07, 0.06, 0.06], [0, 1.34, 0.2]), box(0x15161a, [0.32, 0.08, 0.05], [0, 1.41, 0.17]),
      box(0x15161a, [0.03, 0.26, 0.02], [0.06, 1.14, 0.2], [0, 0, 0.3]), ball(GOLD, 0.055, [0.02, 1.02, 0.23]),
      box(RED, [0.16, 0.06, 0.02], [-0.2, 0.96, 0.235]), box(RED, [0.06, 0.16, 0.02], [-0.2, 0.96, 0.235]),
    ],
    glow: eyes(0x7dffe0, 1.41, 0.2, 0.08, 0.032),
    arm: {
      at: [0.5, 1.14, 0],
      solid: [
        box(0xd88a56, [0.19, 0.5, 0.2], [0, -0.22, 0]), ball(0xd88a56, 0.12, [0, -0.5, 0.02]),
        // The rescue tube.
        rod(0xff3a24, 0.13, 0.78, [0, -0.52, 0.2], FLAT), ball(0xff3a24, 0.13, [0, -0.52, 0.6]), ball(0xff3a24, 0.13, [0, -0.52, -0.2]),
        rod(WHITE, 0.135, 0.09, [0, -0.52, 0.42], FLAT), rod(WHITE, 0.135, 0.09, [0, -0.52, -0.02], FLAT),
      ],
    },
  }),
  combo_meal: () => ({
    solid: [
      ...worker({ skin: 0xf0b88a, hair: 0x6a3a1a, top: WHITE, legs: 0x20407a, tall: 1.1, wide: 1.3 }),
      ...lei(1.24, 0.3), box(GOLD, [0.12, 0.7, 0.02], [0.02, 0.96, 0.18], [0, 0, 0.7]),
      ...[-0.34, 0.34].flatMap((x) => [box(GOLD, [0.22, 0.05, 0.3], [x, 1.29, 0]), ...[-0.1, 0, 0.1].map((z) => rod(GOLD, 0.018, 0.1, [x * 1.28, 1.23, z]))]),
      // A captain's hat, on somebody who is not the captain.
      rod(0x15161a, 0.2, 0.09, [0, 1.6, 0]), rod(WHITE, 0.3, 0.1, [0, 1.69, -0.01]), box(0x15161a, [0.32, 0.03, 0.17], [0, 1.57, 0.22]),
      ball(GOLD, 0.075, [0, 1.66, 0.27]),
      // The microphone never leaves the other hand.
      rod(0x15161a, 0.035, 0.24, [-0.4, 0.98, 0.3], [0.5, 0, 0]), ball(STEEL, 0.075, [-0.4, 1.1, 0.36]),
    ],
    glow: [...eyes(0xffe24f, 1.5, 0.17, 0.075, 0.036), box(0xffffff, [0.19, 0.06, 0.02], [0, 1.38, 0.172])],
    arm: arm([0.39, 1.22, 0], WHITE, 0xf0b88a, [
      // Number one ship at sea.
      box(0xff3a8a, [0.4, 0.46, 0.13], [0, -0.74, 0.08]), box(0xff3a8a, [0.13, 0.4, 0.13], [-0.06, -1.12, 0.08]), box(0xff3a8a, [0.12, 0.24, 0.12], [0.24, -0.72, 0.08], [0, 0, 0.6]),
      box(WHITE, [0.05, 0.24, 0.15], [0, -0.74, 0.08]),
    ], 0.44),
  }),
  cabin_courier: () => ({
    solid: [
      ...worker({ skin: 0xc98f62, hair: 0x2a2320, top: RED, legs: 0x2a2f3c, tall: 0.92 }),
      rod(RED, 0.15, 0.1, [0, 1.46, 0]), rod(GOLD, 0.155, 0.03, [0, 1.42, 0]),
      box(0x8a5a34, [0.5, 0.42, 0.34], [0, 0.98, -0.3]), ...[-0.14, 0.14].map((x) => box(GOLD, [0.05, 0.44, 0.36], [x, 0.98, -0.3])),
      ...[0.86, 1, 1.14].map((y) => ball(GOLD, 0.026, [0, y, 0.15])),
    ],
    glow: [box(0xffc23a, [0.16, 0.16, 0.02], [0, 0.98, -0.48]), ...eyes(0xffe28a, 1.23, 0.16)],
    arm: arm([0.29, 1.02, 0], RED, 0xc98f62, [rod(STEEL, 0.17, 0.03, [0, -0.52, 0.14]), ball(STEEL, 0.13, [0, -0.5, 0.14], [1, 0.8, 1])]),
  }),
  captains_portrait: () => ({
    solid: [
      box(GOLD, [1.12, 1.5, 0.1], [0, 1.08, 0]), box(0x24486a, [0.92, 1.28, 0.03], [0, 1.08, 0.05]),
      ball(0xe2b48c, 0.2, [0, 1.24, 0.06], [1, 1.1, 0.4]), box(WHITE, [0.46, 0.12, 0.04], [0, 1.46, 0.075]), box(0x15161a, [0.4, 0.05, 0.05], [0, 1.39, 0.08]),
      box(WHITE, [0.62, 0.44, 0.04], [0, 0.74, 0.07]), ...[-0.24, 0.24].map((x) => box(GOLD, [0.16, 0.05, 0.05], [x, 0.94, 0.075])),
      ...[-0.36, 0.36].map((x) => box(0x8a6c2c, [0.08, 0.54, 0.44], [x, 0.24, -0.08], [0.25, 0, 0])),
    ],
    glow: eyes(0xffe24f, 1.26, 0.15, 0.07, 0.03),
  }),
};
