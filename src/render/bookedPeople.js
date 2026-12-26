// Who is new on Floor 15, for floorPeople.js: the one who keeps the landing light, one of No Strings who has come out
// for some air, and Pim, who is not nine any more and is drawn as the others are not, by `figure` (speakerView.js).
// It is night there, and what light there is comes from low down: a pale edge tells more than a dark one.

import * as THREE from 'three';
import { arm, eyes, worker } from './officeFigures.js';
import { ball, box, cone, paint, rod } from './paint.js';

const DARK = 0x2a262c;
const WOOD = 0x8a5a34;
const STRAW = 0xe0bc6a;
const BRASS = 0xc99a3e;
const PAPER = 0xf4eedd;
const LANTERN = 0xffc86a;
const WAX = 0x6a7a4a;
const WAX_DARK = 0x4a5836;
const PINK = 0xf080b4;
const PINK_PALE = 0xf8bcd6;
const TURQUOISE = 0x48c8c0;
const CREAM = 0xfaf0e4;

const ring = (color, radius, tube, at, turn = [Math.PI / 2, 0, 0], arc = Math.PI * 2) => paint(new THREE.TorusGeometry(radius, tube, 7, 18, arc), color, at, turn);
const drum = (color, top, bottom, height, at, turn) => paint(new THREE.CylinderGeometry(top, bottom, height, 16), color, at, turn);
const mouth = (color, wide, at, up = true) => ring(color, wide, 0.012, at, [0, 0, up ? Math.PI : 0], Math.PI);
/** Bits of the evening that did not rake: [x, y, z] each. */
const bits = (spots) => spots.map((at, i) => box([PINK, TURQUOISE, 0xf8dc60, CREAM][i % 4], [0.045, 0.045, 0.012], at, [0.3 * i, 0.5 * i, 0.7 * i]));

export const BOOKED_FIGURES = {
  // A long waxed coat, a scarf over the hair, and the broom. Some of the evening is on the hem.
  f15_sweeper: () => ({
    solid: [
      ...worker({ skin: 0xc89070, hair: 0xb8b4ac, top: WAX, legs: DARK, wide: 1.08 }), drum(WAX, 0.24, 0.38, 0.76, [0, 0.46, 0]), drum(WAX_DARK, 0.385, 0.4, 0.07, [0, 0.12, 0]), box(WAX_DARK, [0.05, 1.0, 0.03], [0, 0.66, 0.29], [-0.16, 0, 0]),
      // The scarf, knotted under the chin.
      ball(0xb84a3a, 0.205, [0, 1.39, -0.045], [1.02, 1.0, 1.0]), ring(0xd87a5a, 0.165, 0.024, [0, 1.37, 0.06], [0.12, 0, 0]), ball(0xb84a3a, 0.055, [0, 1.15, 0.15], [1.3, 0.8, 0.8]), ...[-1, 1].map((side) => cone(0xb84a3a, 0.045, 0.14, [side * 0.05, 1.07, 0.18], [Math.PI, 0, side * 0.4])),
      ball(0xc89070, 0.034, [0, 1.3, 0.19]), mouth(0x7a4a3a, 0.045, [0, 1.25, 0.17]), ...[-0.07, 0.07].map((x) => box(0xb8b4ac, [0.07, 0.018, 0.02], [x, 1.405, 0.165], [0, 0, x * 2])),
      // A dustpan at the belt, and the cloth for the glass.
      box(WOOD, [0.52, 0.06, 0.4], [0, 0.82, 0.02]), box(BRASS, [0.24, 0.02, 0.2], [-0.4, 0.62, 0.14], [0.5, 0, 0.25]), box(BRASS, [0.24, 0.08, 0.02], [-0.42, 0.68, 0.05], [0.5, 0, 0.25]), box(PAPER, [0.14, 0.24, 0.03], [0.24, 0.66, 0.3], [-0.15, 0, 0.1]),
      ...bits([[-0.2, 0.2, 0.36], [0.12, 0.3, 0.35], [0.29, 0.16, 0.25], [-0.32, 0.3, 0.16], [0.02, 0.15, 0.4], [-0.1, 0.52, 0.3]]),
    ],
    glow: [...eyes(0xfff6e0, 1.355, 0.17, 0.065, 0.026), ...eyes(DARK, 1.35, 0.192, 0.063, 0.014)],
    // The broom stands on the ground, taller than its keeper.
    arm: arm([0.33, 1.1, 0], WAX, 0xc89070, [
      rod(WOOD, 0.022, 1.62, [0, -0.2, 0.15]), rod(WAX_DARK, 0.05, 0.05, [0, -0.78, 0.15]), drum(STRAW, 0.05, 0.17, 0.3, [0, -0.92, 0.15]), drum(0xc09a4a, 0.092, 0.1, 0.03, [0, -0.85, 0.15]),
    ]),
  }),
  // Padded all over, in both of the ship's colors, with a balloon that has begun to have names on it. The smile is
  // still on. It is the brows that have started to ask.
  f15_jubilee: () => ({
    solid: [
      ...[-0.13, 0.13].flatMap((x) => [ball(TURQUOISE, 0.15, [x, 0.3, 0], [0.95, 1.45, 1]), ball(CREAM, 0.13, [x, 0.08, 0.05], [1, 0.62, 1.5])]),
      ball(PINK, 0.36, [0, 0.82, 0], [1, 1.05, 0.85]), ring(PINK_PALE, 0.3, 0.05, [0, 0.62, 0]), ring(PINK_PALE, 0.31, 0.05, [0, 0.82, 0]), ring(PINK_PALE, 0.26, 0.05, [0, 1.02, 0]), ...[0.72, 0.92].map((y) => ball(TURQUOISE, 0.052, [0, y, 0.32], [1, 1, 0.6])),
      ring(TURQUOISE, 0.17, 0.065, [0, 1.17, 0]),
      ball(0x9a6448, 0.18, [0, 1.38, 0.01], [0.96, 1.08, 0.95]), ball(0x9a6448, 0.032, [0, 1.36, 0.19]), mouth(0xf8e8e0, 0.065, [0, 1.32, 0.168]), ...[-1, 1].map((side) => ball(PINK, 0.036, [side * 0.115, 1.34, 0.15], [1.1, 0.75, 0.5])),
      ...[-1, 1].map((side) => box(0x3a2420, [0.075, 0.018, 0.02], [side * 0.07, 1.475, 0.168], [0, 0, side * -0.42])),
      // Hair, up, in three soft rounds, and nobody has said that one is coming down.
      ball(0x3a2420, 0.195, [0, 1.45, -0.05], [1.02, 0.9, 0.95]), ball(0x3a2420, 0.13, [0, 1.63, -0.04]), ball(0x3a2420, 0.09, [0.02, 1.77, -0.03]), ball(0x3a2420, 0.08, [0.18, 1.5, -0.1], [0.8, 1.2, 0.8]), ring(TURQUOISE, 0.115, 0.03, [0, 1.55, -0.04]),
      // The arm that the balloon is not in, held across.
      ball(PINK, 0.12, [-0.35, 1.0, 0.04], [0.9, 1.3, 0.9]), ball(PINK, 0.1, [-0.32, 0.82, 0.2], [1.1, 0.9, 1.3]), ball(CREAM, 0.085, [-0.18, 0.84, 0.32]),
      rod(DARK, 0.016, 0.2, [-0.15, 0.93, 0.37], [0.5, 0, -0.3]),
    ],
    glow: [...eyes(0xffffff, 1.41, 0.165, 0.07, 0.034), ...eyes(DARK, 1.418, 0.192, 0.066, 0.017)],
    arm: arm([0.33, 1.06, 0], PINK, CREAM, [
      ball(PINK, 0.12, [0, -0.08, 0], [0.9, 1.1, 0.9]), ball(PINK, 0.11, [0, -0.3, 0.02], [0.9, 1.3, 0.9]), rod(PAPER, 0.006, 1.06, [0, 0.05, 0.12]),
      ball(PINK_PALE, 0.2, [0, 0.76, 0.12], [1, 1.16, 1]), cone(PINK, 0.03, 0.05, [0, 0.52, 0.12]),
      // The list: four names, each smaller than the last.
      ...[0, 1, 2, 3].map((i) => box(DARK, [0.19 - i * 0.035, 0.018 - i * 0.002, 0.012], [0, 0.88 - i * 0.055, 0.12 + 0.178 + (i === 0 ? -0.012 : i === 3 ? 0.012 : 0.008)])),
    ], 0.44),
  }),
  // The cape of the child who had seen a light is a scarf by now.
  f15_pim: () => ({
    solid: [
      ...worker({ skin: 0xe0ac84, hair: 0xb8622e, top: 0x4a6a8a, legs: 0x4a4238, tall: 0.86, wide: 0.86 }), ball(0xe0ac84, 0.165, [0, 1.16, 0.01], [0.95, 1.08, 0.95]), ball(0xb8622e, 0.185, [0, 1.25, -0.035], [1.04, 0.86, 1.04]), ...[-0.1, 0.02, 0.12].map((x, i) => cone(0xb8622e, 0.05, 0.14, [x, 1.4, -0.02], [0, 0, (1 - i) * 0.5])),
      ball(0xe0ac84, 0.03, [0, 1.14, 0.175]), mouth(0x8a4a34, 0.045, [0, 1.095, 0.15]), ring(0x8a2f3a, 0.115, 0.045, [0, 0.99, 0.01]), box(0x8a2f3a, [0.1, 0.42, 0.03], [0.1, 0.78, 0.15], [-0.1, 0, -0.1]), box(0xb84a52, [0.1, 0.05, 0.034], [0.12, 0.62, 0.165], [-0.1, 0, -0.1]),
      box(0x5a3a22, [0.42, 0.05, 0.27], [0, 0.55, 0]), box(0x5a3a22, [0.13, 0.13, 0.08], [-0.2, 0.5, 0.13]), ball(0x9a9a98, 0.045, [-0.2, 0.585, 0.13]), ...[0.72, 0.64].map((y) => ball(BRASS, 0.018, [-0.02, y + 0.06, 0.125])),
    ],
    glow: [...eyes(0xfff6e0, 1.18, 0.158, 0.06, 0.026), ...eyes(DARK, 1.178, 0.18, 0.058, 0.014), ball(LANTERN, 0.05, [0.24, 0.5, 0.12])],
    // The spyglass, and what is left of the first of nine balloons.
    arm: arm([0.26, 0.93, 0], 0x4a6a8a, 0xe0ac84, [rod(0x5a4632, 0.032, 0.2, [0, -0.42, 0.14], [Math.PI / 2, 0, 0]), rod(BRASS, 0.042, 0.05, [0, -0.42, 0.25], [Math.PI / 2, 0, 0])], 0.36),
  }),
};
