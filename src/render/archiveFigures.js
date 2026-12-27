// The monsters of the Archive, as painted shapes, in the way of officeFigures.js.

import * as THREE from 'three';
import { arm, eyes, worker } from './officeFigures.js';
import { ball, box, cone, paint, rod } from './paint.js';

const PAPER = 0xf4ead0;
const PAPER_DARK = 0xd8c9a0;
const INK = 0x1b1c2c;
const BRASS = 0xc99a3e;
const WOOD = 0x7a4e32;
const WOOD_DARK = 0x4a2f22;
const LEATHER = 0x5a2436;
const MARBLE = 0xdcd6c8;
const WOOL = 0x3c6a58;
const GREEN = 0x4fe0a0;

const torus = (color, radius, tube, at, turn, arc = Math.PI * 2) => paint(new THREE.TorusGeometry(radius, tube, 7, 20, arc), color, at, turn);
const lines = (count, y, by, wide, z) => Array.from({ length: count }, (_, i) => box(INK, [wide * (i === count - 1 ? 0.6 : 0.9 + (i % 2) * 0.1), 0.018, 0.008], [i === count - 1 ? -wide * 0.18 : 0, y - i * by, z]));

export const ARCHIVE_FIGURES = {
  // A page in flight, folded down the middle, with something to say about it.
  loose_page: () => ({
    hovers: true,
    solid: [
      box(PAPER, [0.36, 0.02, 0.5], [-0.17, 0.98, 0], [0.12, 0, 0.42]), box(PAPER_DARK, [0.36, 0.02, 0.5], [0.17, 0.98, 0], [0.12, 0, -0.42]),
      ...[-0.14, -0.04, 0.06].flatMap((z) => [box(INK, [0.24, 0.006, 0.025], [-0.18, 0.995, z], [0.12, 0, 0.42]), box(INK, [0.24, 0.006, 0.025], [0.18, 0.995, z], [0.12, 0, -0.42])]),
      cone(PAPER, 0.09, 0.26, [0, 0.93, 0.33], [Math.PI / 2, 0, 0]), box(PAPER_DARK, [0.12, 0.015, 0.2], [0, 0.92, -0.3], [-0.5, 0, 0]),
    ],
    glow: eyes(0xff7a3a, 0.98, 0.33, 0.05, 0.028),
  }),
  grimoire: () => ({
    hovers: true,
    solid: [
      // Its covers are its jaws.
      box(LEATHER, [0.86, 0.08, 0.7], [0, 0.72, 0.06], [0.1, 0, 0]), box(LEATHER, [0.86, 0.08, 0.7], [0, 1.24, 0.0], [-0.62, 0, 0]), box(0x441a28, [0.88, 0.5, 0.12], [0, 0.92, -0.32], [-0.2, 0, 0]),
      box(PAPER, [0.76, 0.12, 0.6], [0, 0.81, 0.06], [0.1, 0, 0]), box(PAPER, [0.76, 0.12, 0.58], [0, 1.16, 0.0], [-0.62, 0, 0]),
      ...[-0.28, -0.14, 0, 0.14, 0.28].flatMap((x) => [cone(PAPER, 0.045, 0.15, [x, 0.92, 0.33]), cone(PAPER, 0.045, 0.15, [x + 0.06, 1.2, 0.27], [Math.PI, 0, 0])]),
      ...[-0.4, 0.4].flatMap((x) => [0.42, -0.26].map((z) => ball(BRASS, 0.06, [x, z > 0 ? 0.68 : 0.76, z]))), box(0xb8402e, [0.13, 0.03, 0.46], [0.1, 0.86, 0.38], [0.5, 0, 0]),
      torus(BRASS, 0.16, 0.03, [0, 1.36, 0.08], [-0.62 + Math.PI / 2, 0, 0]),
    ],
    glow: [...eyes(0xff8a3a, 1.42, 0.14, 0.15, 0.06), box(0xff9a4a, [0.5, 0.05, 0.02], [0, 0.99, -0.2])],
  }),
  ink_blot: () => ({
    solid: [
      ball(INK, 0.44, [0, 0.32, 0], [1.1, 0.72, 1]), ball(INK, 0.26, [0.3, 0.2, 0.18], [1, 0.7, 1]), ball(INK, 0.24, [-0.32, 0.18, 0.12], [1, 0.7, 1]), ball(INK, 0.28, [0.02, 0.62, -0.04], [0.95, 1, 0.9]),
      ...[[0.5, 0.1], [-0.52, -0.06], [0.2, 0.5], [-0.24, -0.48], [-0.36, 0.42]].map(([x, z]) => ball(0x24263c, 0.12, [x, 0.05, z], [1.2, 0.4, 1.2])), ball(0x4a5088, 0.08, [-0.12, 0.78, 0.12], [1.3, 0.6, 1]),
      cone(0xf6f2e6, 0.07, 0.6, [0.2, 0.98, -0.1], [0, 0, -0.5]), rod(BRASS, 0.018, 0.2, [0.06, 0.74, -0.1], [0, 0, -0.5]),
    ],
    glow: eyes(0xc8d0ff, 0.6, 0.22, 0.09, 0.05),
  }),
  bookend: () => ({
    solid: [
      box(0x9a948a, [0.84, 0.16, 0.8], [0, 0.08, 0]), box(MARBLE, [0.72, 1.2, 0.18], [0, 0.72, -0.28]), box(0xb8b2a4, [0.76, 0.1, 0.22], [0, 1.34, -0.28]),
      // Half a lion, leaning its weight on what is not there.
      ball(MARBLE, 0.32, [0, 0.5, -0.02], [1, 0.95, 1]), ball(0xc4bcaa, 0.32, [0, 0.98, 0.04], [1.05, 1, 0.8]), ball(MARBLE, 0.22, [0, 0.97, 0.18]), ball(MARBLE, 0.12, [0, 0.89, 0.36], [1.1, 0.8, 0.9]),
      box(0x6a645a, [0.08, 0.05, 0.04], [0, 0.94, 0.455]), ...[-0.2, 0.2].flatMap((x) => [rod(MARBLE, 0.09, 0.5, [x, 0.4, 0.28], [-0.2, 0, 0]), ball(MARBLE, 0.12, [x, 0.2, 0.36], [1, 0.7, 1.3])]),
      ...[-0.17, 0.17].map((x) => ball(MARBLE, 0.07, [x, 1.22, 0.08])),
    ],
    glow: eyes(0xffc85a, 1.03, 0.37, 0.09, 0.034),
  }),
  shusher: () => ({
    solid: [
      ...worker({ skin: 0xe0c4a8, hair: 0x6a4a34, top: 0x8a7a9a, legs: 0x4a3f4a, tall: 1.04, wide: 0.9 }),
      ball(0x6a4a34, 0.1, [0, 1.62, -0.08]), box(0xa89ab8, [0.42, 0.14, 0.27], [0, 1.12, 0]), ...[-0.07, 0.07].map((x) => torus(BRASS, 0.055, 0.012, [x, 1.4, 0.175])), box(BRASS, [0.04, 0.012, 0.01], [0, 1.4, 0.18]),
      ...[0, 1, 2].map((i) => box([0x7a2c28, 0x2c5442, 0x8c6834][i], [0.24, 0.07, 0.3], [-0.26, 0.72 + i * 0.075, 0.16])),
    ],
    glow: eyes(0xc8f0ff, 1.4, 0.16, 0.07, 0.03),
    arm: arm([0.27, 1.14, 0], 0x8a7a9a, 0xe0c4a8, [box(WOOD, [0.09, 0.05, 0.05], [0, -0.55, 0.06]), rod(WOOD_DARK, 0.03, 0.16, [0, -0.48, 0.1], [0.4, 0, 0]), box(0xb8402e, [0.16, 0.06, 0.12], [0, -0.6, 0.08])]),
  }),
  reading_lamp: () => ({
    solid: [
      rod(BRASS, 0.3, 0.06, [0, 0.05, 0]), rod(0xa87c2e, 0.2, 0.08, [0, 0.11, 0]), rod(BRASS, 0.04, 0.8, [0, 0.5, -0.06], [-0.18, 0, 0]), ball(BRASS, 0.07, [0, 0.9, -0.14]),
      rod(BRASS, 0.035, 0.6, [0, 1.16, 0], [0.5, 0, 0]), ball(BRASS, 0.07, [0, 1.42, 0.14]), box(BRASS, [0.62, 0.05, 0.12], [0, 1.5, 0.2], [0.3, 0, 0]),
      ...[-0.2, 0.2].map((x) => box(BRASS, [0.12, 0.05, 0.2], [x, 0.04, 0.24])), rod(PAPER_DARK, 0.008, 0.3, [0.2, 1.22, 0.24]), ball(BRASS, 0.025, [0.2, 1.06, 0.24]),
    ],
    glow: [
      paint(new THREE.CylinderGeometry(0.2, 0.2, 0.6, 14, 1, false, -Math.PI / 2, Math.PI), GREEN, [0, 1.36, 0.22], [0.3, 0, Math.PI / 2]),
      box(0xffe6a8, [0.5, 0.03, 0.26], [0, 1.33, 0.26], [0.3, 0, 0]), ...eyes(0xfff6d8, 1.3, 0.4, 0.12, 0.05),
    ],
  }),
  // An asterisk, on legs, with a small coat.
  footnote: () => ({
    solid: [
      ...[-0.07, 0.07].map((x) => box(INK, [0.07, 0.26, 0.09], [x, 0.13, 0])), box(0x3a3f5c, [0.3, 0.36, 0.22], [0, 0.42, 0]), box(PAPER, [0.12, 0.3, 0.02], [0, 0.42, 0.115]), ...lines(4, 0.52, 0.06, 0.09, 0.13),
      ...[0, 1, 2].map((i) => box(INK, [0.13, 0.52, 0.1], [0, 0.84, 0], [0, 0, (i * Math.PI) / 3])), ...[-0.2, 0.2].map((x) => box(0x3a3f5c, [0.08, 0.28, 0.1], [x, 0.44, 0.02], [0, 0, x])),
    ],
    glow: eyes(0xffe08a, 0.86, 0.07, 0.055, 0.03),
  }),

  the_index: () => ({
    solid: [
      ...[-0.24, 0.24].flatMap((x) => [box(WOOD, [0.28, 0.5, 0.36], [x, 0.29, 0]), box(WOOD_DARK, [0.32, 0.1, 0.46], [x, 0.05, 0.04]), box(PAPER, [0.12, 0.05, 0.01], [x, 0.36, 0.185]), ball(BRASS, 0.025, [x, 0.27, 0.19])]),
      box(WOOD, [0.96, 0.86, 0.56], [0, 0.98, 0]), box(WOOD_DARK, [1.02, 0.06, 0.62], [0, 0.56, 0]), box(WOOD_DARK, [1.06, 0.08, 0.64], [0, 1.44, 0]),
      ...[0.7, 0.92, 1.14, 1.34].flatMap((y, row) => [-0.31, 0, 0.31].flatMap((x, i) => {
        const out = (row * 3 + i) % 5 === 1 ? 0.16 : 0;
        return [box(0x9a6a44, [0.28, 0.17, 0.04 + out], [x, y, 0.29 + out / 2]), box(PAPER, [0.12, 0.05, 0.01], [x, y + 0.03, 0.315 + out]), ball(BRASS, 0.022, [x, y - 0.045, 0.32 + out]), ...(out ? [box(PAPER, [0.22, 0.05, out], [x, y + 0.1, 0.29 + out / 2])] : [])];
      })),
      box(WOOD, [0.46, 0.34, 0.4], [0, 1.66, 0.02]), box(WOOD_DARK, [0.52, 0.06, 0.46], [0, 1.85, 0.02]), box(PAPER, [0.32, 0.05, 0.02], [0, 1.55, 0.225]),
      ...[0, 1, 2, 3].map((i) => box(PAPER, [0.2, 0.14, 0.015], [-0.12 + i * 0.07, 1.93, -0.04 + i * 0.02], [0.1, 0.2 * i, 0.12 * (i - 1.5)])),
      box(WOOD, [0.24, 0.62, 0.26], [-0.64, 1.02, 0.04], [-0.1, 0, -0.1]), box(0x9a6a44, [0.3, 0.26, 0.34], [-0.68, 0.64, 0.1]), ball(BRASS, 0.04, [-0.68, 0.64, 0.29]),
    ],
    glow: [...eyes(0xffc04a, 1.7, 0.225, 0.11, 0.045), box(0xffc04a, [0.86, 0.015, 0.01], [0, 1.03, 0.285])],
    arm: arm([0.64, 1.34, 0], WOOD, WOOD_DARK, [box(0x9a6a44, [0.34, 0.3, 0.42], [0, -0.68, 0.06]), box(PAPER, [0.16, 0.07, 0.01], [0, -0.64, 0.275]), ball(BRASS, 0.04, [0, -0.74, 0.28])], 0.56),
  }),
  head_librarian: () => ({
    solid: [
      // A long skirt of wool and a cardigan, and a bun that has been up for four hundred years.
      paint(new THREE.CylinderGeometry(0.22, 0.46, 0.76, 16), 0x2e3a38, [0, 0.38, 0]), paint(new THREE.CylinderGeometry(0.465, 0.475, 0.04, 16), BRASS, [0, 0.04, 0]),
      box(WOOL, [0.5, 0.6, 0.32], [0, 1.02, 0]), box(PAPER, [0.16, 0.52, 0.02], [0, 1.06, 0.165]), box(WOOL, [0.62, 0.12, 0.34], [0, 1.3, 0]), ...[0.86, 1.0, 1.14].map((y) => ball(BRASS, 0.025, [0.1, y, 0.17])),
      ball(0x8a4a4a, 0.05, [0, 1.32, 0.17]), box(WOOL, [0.13, 0.5, 0.16], [-0.34, 1.02, 0.06], [-0.4, 0, -0.1]), ball(0xe8d4c0, 0.075, [-0.35, 0.82, 0.18]),
      rod(0xe8d4c0, 0.07, 0.12, [0, 1.4, 0]), ball(0xe8d4c0, 0.18, [0, 1.56, 0.01], [0.9, 1.15, 0.95]), ball(0xc8ccd0, 0.2, [0, 1.63, -0.04], [1, 0.85, 1]), ball(0xb8bcc2, 0.14, [0, 1.86, -0.06]), rod(WOOD, 0.014, 0.44, [0, 1.86, -0.06], [0, 0, 1.2]), rod(WOOD, 0.014, 0.44, [0, 1.86, -0.06], [0, 0, -1.2]),
      ...[-0.075, 0.075].map((x) => torus(BRASS, 0.062, 0.013, [x, 1.57, 0.185])), box(BRASS, [0.04, 0.012, 0.01], [0, 1.57, 0.19]),
      // Her keys, and a book that she has not put down.
      torus(BRASS, 0.09, 0.012, [-0.24, 0.72, 0.24]), ...[-0.05, 0, 0.05].map((x) => box(BRASS, [0.02, 0.14, 0.012], [-0.24 + x, 0.58, 0.25], [0, 0, x * 4])), box(LEATHER, [0.1, 0.38, 0.28], [-0.45, 0.92, 0.16]), box(PAPER, [0.07, 0.35, 0.26], [-0.44, 0.92, 0.175]),
      // Books turn in the air round her.
      ...[0, 1, 2, 3, 4].map((i) => box([0x7a2c28, 0x2c5442, 0x303e68, 0x8c6834, 0x58324e][i], [0.24, 0.07, 0.18], [Math.sin(i * 1.257) * 0.78, 1.7 + (i % 2) * 0.16, Math.cos(i * 1.257) * 0.62 - 0.1], [0.3 * i, i, 0.2])),
    ],
    glow: [...eyes(0xb0ffe0, 1.57, 0.17, 0.075, 0.038), ball(GREEN, 0.03, [0, 1.86, 0.08])],
    arm: arm([0.34, 1.26, 0], WOOL, 0xe8d4c0, [box(WOOD, [0.05, 0.03, 0.9], [0, -0.55, 0.36]), ...[0, 1, 2, 3, 4, 5].map((i) => box(INK, [0.052, 0.032, 0.012], [0, -0.55, 0.06 + i * 0.13]))]),
  }),
};
