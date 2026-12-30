// The monsters of the Fairgrounds, as painted shapes, in the way of officeFigures.js.

import * as THREE from 'three';
import { arm, eyes, worker } from './officeFigures.js';
import { ball, box, cone, paint, rod } from './paint.js';

const CREAM = 0xfaf0d8;
const GOLD = 0xe8b23c;
const RED = 0xd8303c;
const INK = 0x1c1a22;
const FLAT = [Math.PI / 2, 0, 0];

const torus = (color, radius, tube, at, turn, arc = Math.PI * 2) => paint(new THREE.TorusGeometry(radius, tube, 7, 20, arc), color, at, turn);
const round = (count, place) => Array.from({ length: count }, (_, i) => (
  place(Math.sin((i / count) * Math.PI * 2), Math.cos((i / count) * Math.PI * 2), i)));
/** Upright stripes down the front and back of a body. */
const stripes = (color, xs, y, [width, height, depth]) => xs.map((x) => box(color, [width, height, depth], [x, y, 0]));
const boater = (y, band) => [rod(CREAM, 0.29, 0.03, [0, y, 0]), rod(CREAM, 0.18, 0.12, [0, y + 0.07, 0]), rod(band, 0.184, 0.05, [0, y + 0.04, 0])];

export const FAIR_FIGURES = {
  ticket_taker: () => ({
    solid: [
      ...worker({ skin: 0xd8a880, hair: 0x5a3a24, top: RED, legs: INK, tall: 1 }),
      ...stripes(CREAM, [-0.16, 0, 0.16], 0.88, [0.06, 0.55, 0.27]), rod(INK, 0.2, 0.12, [0, 1.52, 0]), box(INK, [0.28, 0.03, 0.18], [0, 1.47, 0.2]),
      // A roll of tickets on one hip, and what has come off it.
      rod(0xff9a3a, 0.2, 0.14, [-0.36, 0.7, 0.1], [0, 0, Math.PI / 2]), rod(CREAM, 0.07, 0.16, [-0.36, 0.7, 0.1], [0, 0, Math.PI / 2]),
      ...[0, 1, 2].map((i) => box(i % 2 ? 0xffb86a : 0xff9a3a, [0.13, 0.02, 0.18], [-0.36, 0.5 - i * 0.15, 0.3 + i * 0.05], [1.2, 0, 0])),
    ],
    glow: eyes(0xffe24f, 1.33, 0.165),
    arm: arm([0.29, 1.08, 0], RED, 0xd8a880, [
      // The punch, which is the size of his head.
      box(0xb8c2ca, [0.13, 0.09, 0.6], [0, -0.48, 0.3], [-0.24, 0, 0]), box(0x8a949c, [0.13, 0.09, 0.56], [0, -0.66, 0.28], [0.2, 0, 0]),
      cone(0xb8c2ca, 0.07, 0.16, [0, -0.54, 0.54], [Math.PI, 0, 0]),
    ]),
  }),
  prize_plush: () => ({
    solid: [
      ball(0xb86ae0, 0.5, [0, 0.62, 0], [1, 1.05, 0.9]), ball(0xf0d0ff, 0.34, [0, 0.6, 0.2], [1, 1.05, 0.8]),
      ball(0xb86ae0, 0.42, [0, 1.36, 0.04], [1.1, 0.95, 0.95]), ball(0xf0d0ff, 0.17, [0, 1.26, 0.4], [1.2, 0.85, 0.8]), ball(INK, 0.06, [0, 1.33, 0.54]),
      ...[-0.36, 0.36].flatMap((x) => [ball(0xb86ae0, 0.17, [x, 1.7, 0]), ball(0xff9ac8, 0.1, [x, 1.71, 0.1])]),
      ...[-0.3, 0.3].flatMap((x) => [ball(0xb86ae0, 0.22, [x, 0.2, 0.2], [1, 1, 1.3]), ball(0xf0d0ff, 0.13, [x, 0.2, 0.42], [1, 1, 0.5])]),
      ball(0xb86ae0, 0.18, [-0.54, 0.92, 0.18], [1, 1.5, 1]),
      // Badly sewn, and still for sale.
      ...[0.42, 0.56, 0.7, 0.84].map((y) => box(INK, [0.12, 0.02, 0.02], [0, y, 0.475 - Math.abs(y - 0.6) * 0.3], [0, 0, 0.5])),
      box(0xffe24f, [0.26, 0.17, 0.02], [0.46, 1.56, 0.16], [0, 0.3, -0.5]), cone(RED, 0.12, 0.2, [-0.12, 1.02, 0.38], [0, 0, -Math.PI / 2]), cone(RED, 0.12, 0.2, [0.12, 1.02, 0.38], [0, 0, Math.PI / 2]),
    ],
    glow: [-0.16, 0.16].flatMap((x) => [
      paint(new THREE.CylinderGeometry(0.095, 0.095, 0.03, 14), 0xff3a4a, [x, 1.46, 0.4], FLAT),
      ...[-0.7, 0.7].map((turn) => box(0xffffff, [0.12, 0.022, 0.012], [x, 1.46, 0.42], [0, 0, turn])),
    ]),
    arm: { at: [0.48, 1.02, 0.1], solid: [ball(0xb86ae0, 0.19, [0.06, -0.18, 0.06], [1, 1.6, 1]), ball(0xf0d0ff, 0.12, [0.06, -0.44, 0.12])] },
  }),
  fried_thing: () => ({
    solid: [
      ball(0xd8902c, 0.32, [0, 0.62, 0], [1, 1.25, 1]), ball(0xe8a83c, 0.27, [0.02, 0.98, 0.02], [1, 1.1, 1]),
      ...round(7, (x, z, i) => ball(i % 2 ? 0xb8701c : 0xf0bc5a, 0.1, [x * 0.3, 0.42 + 0.13 * (i % 4), z * 0.3])),
      rod(0xf0dcae, 0.045, 0.6, [0, 1.42, 0]), box(0xf0d23a, [0.09, 0.5, 0.04], [0.08, 0.86, 0.33], [-0.1, 0, 0.5]), box(RED, [0.07, 0.4, 0.04], [-0.1, 0.7, 0.35], [-0.1, 0, -0.5]),
      // It stands in the paper tray it was served in.
      box(CREAM, [0.62, 0.05, 0.62], [0, 0.1, 0]), ...[-0.33, 0.33].map((x) => box(RED, [0.05, 0.2, 0.66], [x, 0.17, 0], [0, 0, -x * 0.7])), ...[-0.33, 0.33].map((z) => box(CREAM, [0.66, 0.2, 0.05], [0, 0.17, z], [z * 0.7, 0, 0])),
    ],
    glow: [...eyes(0xff3a1a, 1.02, 0.28, 0.1, 0.05), box(0xff3a1a, [0.18, 0.04, 0.02], [0, 0.89, 0.31])],
    arm: { at: [0.3, 0.86, 0.04], solid: [rod(0xd8902c, 0.06, 0.3, [0.04, -0.12, 0.06], [0.3, 0, 0]), ball(0xf0bc5a, 0.1, [0.04, -0.3, 0.12])] },
  }),
  carousel_horse: () => ({
    solid: [
      ball(CREAM, 0.36, [0, 0.86, -0.06], [0.8, 0.8, 1.5]), box(CREAM, [0.24, 0.62, 0.3], [0, 1.2, 0.42], [0.5, 0, 0]),
      box(CREAM, [0.24, 0.26, 0.5], [0, 1.5, 0.68], [0.3, 0, 0]), ...[-0.08, 0.08].map((x) => cone(CREAM, 0.06, 0.18, [x, 1.72, 0.5])),
      // Always at the gallop.
      ...[[-0.17, 0.42, 0.9], [0.17, 0.36, 0.5], [-0.17, -0.5, -0.8], [0.17, -0.44, -0.4]].map(([x, z, turn]) => box(CREAM, [0.12, 0.58, 0.13], [x, 0.5, z], [-turn, 0, 0])),
      ...[0, 1, 2, 3].map((i) => ball(0xff5a9a, 0.12, [0, 1.6 - i * 0.16, 0.34 - i * 0.09])), ...[0, 1, 2].map((i) => ball(0xff5a9a, 0.13, [0, 0.92 - i * 0.15, -0.66 - i * 0.08])),
      box(0x2f8fd8, [0.62, 0.12, 0.5], [0, 1.1, -0.06]), box(GOLD, [0.64, 0.05, 0.56], [0, 1.03, -0.06]), box(RED, [0.3, 0.16, 0.34], [0, 1.18, -0.06]),
      rod(GOLD, 0.045, 2.5, [0, 1.25, -0.06]), ball(GOLD, 0.09, [0, 2.52, -0.06]),
      box(RED, [0.26, 0.05, 0.05], [0, 1.44, 0.84]), ball(GOLD, 0.06, [0.14, 1.5, 0.74]),
    ],
    glow: [-0.125, 0.125].map((x) => ball(0x3affc8, 0.04, [x, 1.57, 0.68])),
    rocks: true,
  }),
  barker: () => ({
    solid: [
      ...worker({ skin: 0xf0c09a, hair: 0x2a1a12, top: 0x2f9a6a, legs: CREAM, tie: RED, tall: 1.08 }),
      ...stripes(CREAM, [-0.17, 0.17], 0.95, [0.05, 0.58, 0.28]), ...boater(1.6, RED), box(0x2a1a12, [0.24, 0.035, 0.03], [0, 1.39, 0.175]),
      box(0x9a6a3a, [0.7, 0.12, 0.6], [0, 0.0, 0]), rod(INK, 0.022, 0.9, [-0.36, 0.5, 0.18], [0.16, 0, 0]), ball(GOLD, 0.055, [-0.36, 0.95, 0.25]),
    ],
    glow: eyes(0xffe24f, 1.46, 0.165),
    arm: arm([0.31, 1.18, 0], 0x2f9a6a, 0xf0c09a, [
      cone(GOLD, 0.27, 0.56, [0, -0.52, 0.32], [-Math.PI / 2, 0, 0]), torus(RED, 0.26, 0.03, [0, -0.52, 0.6]), rod(RED, 0.05, 0.14, [0, -0.52, 0.0], FLAT),
    ]),
  }),
  reflection: () => ({
    solid: [
      // Too thin here, too wide there, and the frame it came out of.
      ...[-0.09, 0.09].map((x) => box(0x9ac8e0, [0.09, 0.62, 0.1], [x, 0.32, 0])), ball(0xb8e0f4, 0.32, [0, 0.8, 0], [1.15, 0.6, 0.55]), ball(0x9ac8e0, 0.16, [0, 1.12, 0], [0.8, 1.6, 0.7]),
      ball(0xd8f4ff, 0.24, [0, 1.52, 0.02], [1.25, 0.85, 0.7]), box(0x9ac8e0, [0.07, 0.72, 0.08], [-0.34, 0.86, 0.06], [-0.3, 0, -0.35]),
      ...[-0.46, 0.46].map((x) => box(GOLD, [0.08, 1.7, 0.07], [x, 0.95, -0.22])), ...[0.12, 1.8].map((y) => box(GOLD, [1.0, 0.09, 0.07], [0, y, -0.22])),
      box(0x3a5a78, [0.86, 1.62, 0.03], [0, 0.95, -0.23]), ball(GOLD, 0.11, [0, 1.9, -0.22]),
    ],
    glow: [...eyes(0xffffff, 1.55, 0.18, 0.11, 0.05), ...[[-0.24, 1.4, 0.7], [0.26, 0.62, -0.5], [0.1, 1.12, 0.9]].map(([x, y, turn]) => box(0xd8f8ff, [0.32, 0.018, 0.01], [x, y, -0.205], [0, 0, turn]))],
    arm: { at: [0.32, 1.14, 0.02], solid: [box(0x9ac8e0, [0.07, 0.6, 0.08], [0, -0.28, 0]), ball(0xd8f4ff, 0.12, [0, -0.6, 0.04], [0.6, 1.3, 0.4]), cone(0xd8f8ff, 0.07, 0.36, [0, -0.7, 0.2], [Math.PI / 2, 0, 0])] },
  }),
  stilt_walker: () => ({
    solid: [
      ...[-0.17, 0.17].flatMap((x) => [
        rod(0x9a6a3a, 0.05, 0.6, [x, 0.3, 0]), box(0x6b4224, [0.18, 0.09, 0.28], [x, 0.045, 0.03]),
        ...[0, 1, 2, 3, 4].map((i) => box(i % 2 ? CREAM : 0x2f5fd8, [0.2, 0.2, 0.22], [x * (1 - i * 0.06), 0.66 + i * 0.2, 0])),
      ]),
      box(0x2f5fd8, [0.44, 0.5, 0.26], [0, 1.8, 0]), ...[-0.1, 0.1].map((x) => cone(0x2f5fd8, 0.1, 0.5, [x, 1.46, -0.18], [Math.PI + 0.4, 0, 0])),
      box(CREAM, [0.14, 0.42, 0.02], [0, 1.84, 0.135]), box(RED, [0.2, 0.09, 0.04], [0, 2.02, 0.15]),
      box(0x2f5fd8, [0.12, 0.5, 0.14], [-0.34, 1.82, 0.04], [0, 0, -0.9]), ball(CREAM, 0.17, [0, 2.24, 0.01], [0.95, 1.1, 0.95]), ball(RED, 0.05, [0, 2.23, 0.18]),
      ...[-0.18, 0.18].map((x) => ball(0xff8a2a, 0.11, [x, 2.3, -0.03])), rod(RED, 0.24, 0.03, [0, 2.4, 0]), rod(RED, 0.15, 0.3, [0, 2.55, 0]), rod(GOLD, 0.155, 0.06, [0, 2.45, 0]),
    ],
    glow: eyes(0xffe24f, 2.29, 0.155),
    arm: arm([0.3, 2.0, 0], 0x2f5fd8, CREAM, [rod(0x9a6a3a, 0.03, 1.5, [0, -0.86, 0.3], [0.5, 0, 0]), torus(GOLD, 0.12, 0.03, [0, -1.5, 0.68], [0.5, 0, 0], 4.4)], 0.56),
  }),

  // ---- Bosses ---------------------------------------------------------------
  ride_operator: () => ({
    solid: [
      ...worker({ skin: 0xc89a78, hair: 0x4a3a2c, top: 0xf0e0b8, legs: 0x3a5a8a, tall: 1.06, wide: 1.42 }),
      box(0x3a5a8a, [0.5, 0.46, 0.42], [0, 0.8, 0.02]), ball(0x3a5a8a, 0.29, [0, 0.76, 0.1], [1.1, 0.9, 0.8]), ...[-0.18, 0.18].map((x) => box(0x3a5a8a, [0.09, 0.4, 0.42], [x, 1.08, 0.02])),
      rod(0xff8a2a, 0.24, 0.13, [0, 1.6, 0]), box(0xff8a2a, [0.34, 0.03, 0.24], [0, 1.55, 0.26]), box(0x4a3a2c, [0.3, 0.14, 0.08], [0, 1.27, 0.15]),
      // The controls come with him, strapped on.
      box(0xffc23a, [0.74, 0.12, 0.34], [0, 0.98, 0.46], [0.3, 0, 0]), box(INK, [0.78, 0.05, 0.38], [0, 0.92, 0.45], [0.3, 0, 0]),
      ...[-0.26, -0.1].map((x) => rod(0x8a949c, 0.022, 0.2, [x, 1.12, 0.48])), ...[-0.26, -0.1].map((x) => ball(RED, 0.05, [x, 1.23, 0.48])),
      ...round(8, (x, z, i) => box(i % 2 ? INK : 0xffc23a, [0.24, 0.1, 0.06], [x * 0.35, 0.56, z * 0.3], [0, Math.atan2(x, z), 0])),
    ],
    glow: [...eyes(0xff5a2a, 1.43, 0.17, 0.075, 0.036), ball(0x7dff6a, 0.045, [0.12, 1.08, 0.5]), ball(0xff3a3a, 0.045, [0.26, 1.08, 0.5])],
    arm: arm([0.42, 1.2, 0], 0xf0e0b8, 0xc89a78, [
      // The lever, off at the root.
      rod(0x8a949c, 0.05, 1.1, [0, -0.52, 0.4], [1.3, 0, 0]), ball(RED, 0.15, [0, -0.38, 0.95]), box(0x5a626c, [0.22, 0.22, 0.14], [0, -0.66, -0.14], [1.3, 0, 0]),
    ], 0.5),
  }),
  ringmaster: () => ({
    solid: [
      ...worker({ skin: 0xf0c8a8, hair: INK, top: RED, legs: CREAM, tall: 1.16, wide: 1.2 }),
      ...[-0.13, 0.13].map((x) => box(INK, [0.21, 0.4, 0.24], [x, 0.22, 0.01])),
      ...[-0.13, 0.13].map((x) => box(RED, [0.2, 0.62, 0.05], [x, 0.56, -0.2], [0.2, 0, 0])),
      box(CREAM, [0.2, 0.4, 0.02], [0, 1.1, 0.165]), box(INK, [0.18, 0.08, 0.04], [0, 1.31, 0.17]),
      ...[-0.33, 0.33].map((x) => box(GOLD, [0.24, 0.05, 0.3], [x, 1.35, 0])), ...[0.94, 1.06, 1.18].flatMap((y) => [-0.15, 0.15].map((x) => ball(GOLD, 0.028, [x, y, 0.165]))),
      ...[-0.1, 0.1].map((x) => box(INK, [0.17, 0.035, 0.03], [x, 1.5, 0.185], [0, 0, x * 5])),
      rod(INK, 0.36, 0.035, [0, 1.75, 0]), paint(new THREE.CylinderGeometry(0.25, 0.2, 0.46, 16), INK, [0, 1.98, 0]), rod(RED, 0.215, 0.09, [0, 1.81, 0]),
    ],
    glow: eyes(0xffe24f, 1.6, 0.17, 0.072, 0.036),
    arm: arm([0.36, 1.3, 0], RED, CREAM, [
      rod(0x5a3520, 0.035, 0.34, [0, -0.58, 0.16], [1.3, 0, 0]),
      ...Array.from({ length: 9 }, (_, i) => ball(0x5a3520, 0.036, [Math.sin(i * 0.8) * 0.13, -0.56 - i * 0.03, 0.36 + i * 0.1], [1, 1, 1.9])),
    ], 0.5),
  }),
};
