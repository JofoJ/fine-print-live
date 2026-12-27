// The office's furniture, as painted shapes. Each piece stands on a tile of its own,
// within the box that blocks, so pieces side by side join up. Each faces +z.

import { CylinderGeometry } from 'three';
import { ball, box, cone, paint, rod } from './paint.js';

const WOOD = 0x9a6f45;
const WOOD_DARK = 0x6b4a2e;
const STEEL = 0x8a949c;
const STEEL_DARK = 0x59636b;
const CLOTH = 0x3f7479;
const TRIM = 0xc9cdc8;
const PAPER = 0xf1ead8;

/** The boughs of the atrium's tree: which way each goes, how far up it leaves the trunk, and how long it is. */
export const ATRIUM_BOUGHS = Object.freeze(Array.from({ length: 7 }, (_, i) => ({ turn: i * 0.9, up: 1.5 + 0.13 * (i % 4), long: 0.9 + 0.12 * (i % 3) })));

/** `n` is any whole number that goes with the piece, so that two of a kind can differ. */
export const OFFICE_SHAPES = {
  desk: (n) => ({
    solid: [
      box(WOOD, [1, 0.07, 0.96], [0, 0.72, 0]),
      box(STEEL_DARK, [0.08, 0.7, 0.8], [-0.42, 0.35, 0]),
      box(STEEL, [0.34, 0.6, 0.8], [0.3, 0.36, 0]),
      ...[0.2, 0.4, 0.58].map((y) => box(STEEL_DARK, [0.2, 0.03, 0.03], [0.3, y, 0.41])),
      ...(n % 3 === 0 ? [
        box(0xe6dfc8, [0.5, 0.4, 0.36], [-0.08, 1.0, -0.16]),
        box(0xcfc7ae, [0.26, 0.05, 0.26], [-0.08, 0.78, -0.14]),
        box(0xd8d0b8, [0.46, 0.035, 0.17], [-0.08, 0.775, 0.26]),
      ] : [
        box(PAPER, [0.28, 0.02 + 0.05 * (n % 4), 0.36], [-0.2, 0.77 + 0.025 * (n % 4), 0.02], [0, 0.2 * (n % 5), 0]),
        rod(n % 2 ? 0xb8433a : 0x3a6fb8, 0.06, 0.13, [0.26, 0.82, 0.16]),
      ]),
    ],
    glow: n % 3 === 0 ? [box(0x4fb8a0, [0.38, 0.27, 0.01], [-0.08, 1.02, 0.026])] : [],
  }),
  table: (n) => ({
    solid: [
      box(WOOD_DARK, [1, 0.09, 1], [0, 0.72, 0]),
      box(WOOD, [1, 0.02, 1], [0, 0.775, 0]),
      box(STEEL_DARK, [0.26, 0.66, 0.26], [0, 0.34, 0]),
      ...(n % 2 ? [box(PAPER, [0.22, 0.015, 0.3], [0.1 * (n % 3), 0.795, 0.1], [0, n, 0])] : []),
    ],
    glow: [],
  }),
  partition: () => ({
    solid: [
      box(CLOTH, [1, 1.2, 0.1], [0, 0.68, 0]),
      box(TRIM, [1, 0.07, 0.16], [0, 1.31, 0]),
      box(STEEL_DARK, [1, 0.1, 0.16], [0, 0.05, 0]),
    ],
    glow: [],
  }),
  cabinet: () => ({
    solid: [
      box(STEEL, [0.96, 1.3, 0.68], [0, 0.65, 0]),
      box(STEEL_DARK, [1, 0.05, 0.72], [0, 1.31, 0]),
      ...[-0.24, 0.24].flatMap((x) => [0.22, 0.62, 1.02].flatMap((y) => [
        box(0xa2acb4, [0.42, 0.34, 0.03], [x, y, 0.345]),
        box(STEEL_DARK, [0.16, 0.035, 0.04], [x, y + 0.06, 0.37]),
      ])),
    ],
    glow: [],
  }),
  copier: () => ({
    solid: [
      box(0xd6d3c8, [0.9, 0.78, 0.7], [0, 0.42, 0]),
      box(0x44505a, [0.92, 0.1, 0.72], [0, 0.86, 0]),
      box(0xe8e5da, [0.88, 0.1, 0.66], [0, 0.97, 0]),
      box(0x44505a, [0.36, 0.06, 0.3], [-0.2, 0.5, 0.36]),
      box(PAPER, [0.3, 0.05, 0.28], [-0.2, 0.55, 0.38]),
      box(0x9aa0a0, [0.7, 0.03, 0.02], [0, 0.24, 0.36]),
    ],
    glow: [
      box(0x8effa0, [0.2, 0.012, 0.1], [0.28, 1.025, 0.22]),
      box(0xc8ffe0, [0.8, 0.02, 0.02], [0, 0.915, 0.36]),
    ],
  }),
  plant: (n) => ({
    solid: [
      cone(0xa85a3a, 0.3, 0.62, [0, 0.24, 0], [Math.PI, 0, 0]),
      rod(0xb8684a, 0.27, 0.08, [0, 0.42, 0]),
      ...Array.from({ length: 7 }, (_, i) => {
        const turn = i * 0.9 + n;
        const lean = 0.35 + 0.12 * (i % 3);
        return box(i % 2 ? 0x3f8a4a : 0x2f6f3e, [0.12, 0.62, 0.03], [
          Math.sin(turn) * 0.16, 0.74, Math.cos(turn) * 0.16,
        ], [Math.cos(turn) * lean, turn, -Math.sin(turn) * lean]);
      }),
    ],
    glow: [],
  }),
  floorLamp: () => ({
    solid: [
      rod(0x3a2f2a, 0.2, 0.05, [0, 0.03, 0]),
      rod(0xb08a48, 0.03, 1.5, [0, 0.8, 0]),
      rod(0xb08a48, 0.25, 0.03, [0, 1.47, 0]),
      rod(0xb08a48, 0.2, 0.03, [0, 1.92, 0]),
    ],
    glow: [paint(new CylinderGeometry(0.19, 0.27, 0.42, 12), 0xffd08a, [0, 1.7, 0])],
  }),
  /** Dark wood, brass and leather, and nothing on it that has been read. */
  bossDesk: (n) => ({
    solid: [
      box(0x4a2c1c, [1, 0.74, 0.9], [0, 0.37, 0]),
      box(0x6e4227, [1.02, 0.08, 1], [0, 0.77, 0]),
      box(0x2f5a48, [0.7, 0.012, 0.6], [0, 0.816, 0]),
      ...[0.16, 0.6].map((y) => box(0xc99a3e, [0.9, 0.025, 0.02], [0, y, 0.455])),
      ...(n % 2 ? [box(PAPER, [0.26, 0.09, 0.34], [-0.16, 0.86, 0], [0, 0.3, 0])]
        : [rod(0xc99a3e, 0.09, 0.03, [0.2, 0.83, 0]), rod(0xc99a3e, 0.02, 0.3, [0.2, 0.98, 0])]),
    ],
    glow: n % 2 ? [] : [box(0x8effb0, [0.34, 0.1, 0.16], [0.2, 1.15, 0])],
  }),
  cooler: () => ({
    solid: [
      box(0xe2e6e4, [0.44, 0.9, 0.44], [0, 0.45, 0]),
      box(0x59636b, [0.3, 0.2, 0.04], [0, 0.66, 0.21]),
      rod(0x3a6fb8, 0.03, 0.07, [-0.07, 0.72, 0.25]),
      rod(0xb8433a, 0.03, 0.07, [0.07, 0.72, 0.25]),
      rod(0x4a9fd0, 0.19, 0.08, [0, 1.42, 0]),
    ],
    glow: [rod(0x7fd0f0, 0.18, 0.46, [0, 1.16, 0]), ball(0xd8f6ff, 0.05, [0.06, 1.26, 0.14])],
  }),
  // From here on, what the halls have in them. What hangs on a wall is at the back of its tile.
  sofa: (n) => {
    const cloth = [0x3f7479, 0x8a5a3c, 0x5a6b8a][n % 3];
    return {
      solid: [
        box(cloth, [1.7, 0.22, 0.62], [0, 0.34, 0.06]), box(cloth, [1.8, 0.5, 0.18], [0, 0.6, -0.3], [-0.1, 0, 0]),
        ...[-0.86, 0.86].map((x) => box(cloth, [0.16, 0.42, 0.74], [x, 0.42, 0.02])),
        ...[-0.42, 0.42].map((x) => box(TRIM, [0.78, 0.05, 0.56], [x, 0.47, 0.08])),
        ...[-0.78, 0.78].flatMap((x) => [-0.26, 0.3].map((z) => box(STEEL_DARK, [0.06, 0.22, 0.06], [x, 0.11, z]))),
      ],
      glow: [],
    };
  },
  fileBoxes: (n) => ({
    solid: [[-0.02, 0.2, 0, 0.1], [0.04, 0.58, -0.03, -0.12], ...(n % 2 ? [[-0.03, 0.93, 0.02, 0.3]] : [])].flatMap(([x, y, z, turn], i) => [
      box(i % 2 ? 0xb08a5c : 0xa07a4e, [0.72 - i * 0.06, 0.36, 0.6 - i * 0.05], [x, y, z], [0, turn, 0]),
      box(0xc8a672, [0.76 - i * 0.06, 0.07, 0.64 - i * 0.05], [x, y + 0.16, z], [0, turn, 0]),
      box(PAPER, [0.24, 0.13, 0.01], [x + Math.sin(turn) * 0.32, y - 0.02, z + 0.31 - i * 0.025], [0, turn, 0]),
    ]),
    glow: [],
  }),
  mailCart: (n) => ({
    solid: [
      ...[0.24, 0.66].map((y) => box(STEEL, [0.82, 0.05, 0.56], [0, y, 0])),
      ...[-0.38, 0.38].flatMap((x) => [-0.25, 0.25].flatMap((z) => [
        box(STEEL_DARK, [0.045, 0.86, 0.045], [x, 0.5, z]), ball(0x2a2a2e, 0.06, [x, 0.06, z]),
      ])),
      ...[0, 1, 2, 3, 4].map((i) => box(
        [PAPER, 0xd8b45a, 0xb8433a, PAPER, 0x3a6fb8][(i + n) % 5], [0.1, 0.3, 0.4], [-0.28 + i * 0.14, 0.83, 0], [0, 0, 0.08 * (i % 3) - 0.08],
      )),
      box(PAPER, [0.5, 0.16, 0.36], [-0.05, 0.35, 0], [0, 0.1, 0]),
    ],
    glow: [],
  }),
  /** The one living thing in the building, or the frame of it. boardView.js gives it its leaves. */
  atriumTree: () => ({
    solid: [
      rod(0x6d5a48, 1.3, 0.42, [0, 0.21, 0]), rod(0xc99a3e, 1.34, 0.07, [0, 0.45, 0]), rod(0x3a2a20, 1.18, 0.04, [0, 0.47, 0]),
      rod(0x6b4a34, 0.17, 1.2, [0, 1.0, 0], [0.04, 0, 0.05]),
      ...ATRIUM_BOUGHS.map(({ turn, up, long }) => rod(0x6b4a34, 0.06, long, [
        Math.sin(turn) * long * 0.36, up, Math.cos(turn) * long * 0.36,
      ], [Math.cos(turn) * 0.8, 0, -Math.sin(turn) * 0.8])),
    ],
    glow: Array.from({ length: 6 }, (_, i) => ball(0xffd9a0, 0.07, [Math.sin(i * 1.05) * 0.95, 0.52, Math.cos(i * 1.05) * 0.95])),
  }),
  lift: () => ({
    solid: [
      box(0xc99a3e, [1.9, 2.3, 0.05], [0, 1.15, -0.47]),
      ...[-0.41, 0.41].map((x) => box(0xa9b4bc, [0.78, 2, 0.04], [x, 1.02, -0.44])),
      ...[-0.62, -0.41, -0.2, 0.2, 0.41, 0.62].map((x) => box(0x8a949c, [0.03, 1.8, 0.015], [x, 1.02, -0.415])),
      box(0x1c222c, [1.2, 0.2, 0.05], [0, 2.16, -0.43]),
    ],
    glow: [box(0xffb648, [0.05, 0.08, 0.02], [0.88, 1.1, -0.43])],
  }),
  poster: (n) => {
    const [sky, shape] = [[0x2f5a78, 0xe8c25a], [0x7a3a3a, 0xe8dcc0], [0x35604a, 0xd8843a]][n % 3];
    return {
      solid: [
        box(0x1c1a18, [0.76, 1, 0.04], [0, 1.5, -0.46]), box(PAPER, [0.68, 0.92, 0.02], [0, 1.5, -0.435]), box(sky, [0.6, 0.6, 0.02], [0, 1.6, -0.43]),
        cone(shape, 0.2, 0.36, [-0.08, 1.5, -0.42]), box(0x1c1a18, [0.5, 0.06, 0.02], [0, 1.2, -0.43]), box(0x1c1a18, [0.34, 0.025, 0.02], [0, 1.12, -0.43]),
      ],
      glow: [],
    };
  },
};
