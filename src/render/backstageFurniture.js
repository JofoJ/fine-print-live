// What stands about Backstage: the lamps in the wings, and the cases everything travels in.

import { ball, box, cone, rod } from './paint.js';

const BLACK = 0x26222c;
const STEEL = 0x6c7078;
const BRASS = 0xc99a3e;

export const BACKSTAGE_SHAPES = {
  /** A lamp on a stand, turned on the boards. */
  spotlight: () => ({
    solid: [
      ...[0, 1, 2].map((i) => box(STEEL, [0.05, 0.05, 0.62], [Math.sin(i * 2.09) * 0.16, 0.12, Math.cos(i * 2.09) * 0.16], [0.42, i * 2.09, 0])),
      rod(STEEL, 0.035, 1.5, [0, 0.85, 0]), box(BLACK, [0.3, 0.32, 0.46], [0, 1.72, 0.02], [0.5, 0, 0]),
      cone(BLACK, 0.27, 0.24, [0, 1.62, 0.22], [2.07, 0, 0]), ...[-0.19, 0.19].map((x) => box(BRASS, [0.03, 0.34, 0.06], [x, 1.68, 0])),
    ],
    glow: [ball(0xffe2a0, 0.15, [0, 1.57, 0.29], [1, 1, 0.55])],
  }),
  /** Two cases on wheels, one on the other, with brass at the corners. */
  flightCase: (n) => ({
    solid: [
      box(BLACK, [0.82, 0.44, 0.68], [0, 0.32, 0]), box([0x7a2434, 0x2c4a5e, 0x4b3a68][n % 3], [0.7, 0.34, 0.56], [0.03, 0.72, 0], [0, 0.12, 0]),
      ...[-0.41, 0.41].flatMap((x) => [-0.34, 0.34].map((z) => box(BRASS, [0.05, 0.46, 0.05], [x, 0.32, z]))),
      ...[-0.3, 0.3].flatMap((x) => [-0.24, 0.24].map((z) => ball(STEEL, 0.06, [x, 0.06, z]))),
      box(BRASS, [0.84, 0.03, 0.7], [0, 0.4, 0]), box(0xe8dcc0, [0.26, 0.012, 0.18], [0.05, 0.9, 0.04], [0, 0.3, 0]),
    ],
    glow: [],
  }),
};
