// The office's furniture, as painted shapes. Each piece stands on a tile of its own,
// within the box that blocks, so pieces side by side join up. Each faces +z.

import { ball, box, cone, merged, rod } from './paint.js';

const WOOD = 0x9a6f45;
const WOOD_DARK = 0x6b4a2e;
const STEEL = 0x8a949c;
const STEEL_DARK = 0x59636b;
const CLOTH = 0x3f7479;
const TRIM = 0xc9cdc8;
const PAPER = 0xf1ead8;

/** `n` is any whole number that goes with the piece, so that two of a kind can differ. */
const SHAPES = {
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
};

export const OFFICE_FURNITURE = Object.freeze(Object.keys(SHAPES));

/** The merged shapes of a list of props, as { solid, glow }, each where its prop stands, or null for none. */
export function furnish(props) {
  const solid = [];
  const glow = [];
  for (const { type, x, z, runs } of props) {
    const n = Math.floor(x) * 7 + Math.floor(z) * 3;
    const shape = SHAPES[type](n);
    for (const [parts, all] of [[shape.solid, solid], [shape.glow, glow]]) {
      for (const part of parts) {
        if (runs === 'z') part.rotateY(Math.PI / 2);
        all.push(part.translate(x, 0, z));
      }
    }
  }
  return { solid: solid.length ? merged(solid) : null, glow: glow.length ? merged(glow) : null };
}
