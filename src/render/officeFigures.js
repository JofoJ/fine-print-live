// The monsters and the people of the office, as painted shapes. Each stands on the floor
// at the origin and faces +z. `arm` turns about its own point as an attack winds up and
// swings, and `glow` is lit from inside.

import * as THREE from 'three';
import { ball, box, cone, merged, paint, rod } from './paint.js';

const PAPER = 0xf4eedd;
const INK = 0x2a2d38;

/** Somebody who works here, from the shoes up. Their right arm is left out, for `arm` to be. */
export function worker({ skin, hair, top, legs, tie = null, wide = 1, tall = 1 }) {
  const at = (x, y, z) => [x * wide, y * tall, z];
  return [
    ...[-0.1, 0.1].flatMap((x) => [
      box(legs, [0.15 * wide, 0.56 * tall, 0.18], at(x, 0.32, 0)),
      box(0x1c1a1e, [0.16 * wide, 0.08, 0.28], at(x, 0.04 / tall, 0.05)),
    ]),
    box(top, [0.44 * wide, 0.56 * tall, 0.26 * wide], at(0, 0.88, 0)),
    box(top, [0.12, 0.48 * tall, 0.15], at(-0.29, 0.9, 0.04), [-0.25, 0, -0.08]),
    ball(skin, 0.07, at(-0.31, 0.64, 0.12)),
    ...(tie === null ? [] : [box(tie, [0.07, 0.38 * tall, 0.02], at(0, 0.94, 0.135 * wide + 0.005))]),
    ball(skin, 0.17, at(0, 1.33, 0.01), [0.95, 1.1, 0.95]),
    ball(hair, 0.18, at(0, 1.4, -0.035), [1, 0.85, 1]),
  ];
}

export const eyes = (color, y, z, apart = 0.065, size = 0.028) => [-apart, apart].map((x) => ball(color, size, [x, y, z]));
/** An arm that hangs from its shoulder, with whatever is in the hand. */
export const arm = (at, sleeve, skin, held = [], length = 0.48) => ({
  at,
  solid: [box(sleeve, [0.12, length, 0.14], [0, -length / 2, 0]), ball(skin, 0.07, [0, -length - 0.03, 0]), ...held],
});

export const OFFICE_FIGURES = {
  intern: () => ({
    solid: [
      ...worker({ skin: 0xe2b48c, hair: 0x7a4a26, top: 0xe8ecef, legs: 0x5a6272, tall: 0.92 }),
      cone(0x7a4a26, 0.06, 0.16, [0.05, 1.45, 0.02], [0.3, 0, -0.5]),
      box(0x3a8f6a, [0.03, 0.34, 0.02], [0.06, 0.9, 0.14], [0, 0, 0.18]),
    ],
    glow: [box(0x7dffb0, [0.11, 0.14, 0.02], [0, 0.7, 0.15]), ...eyes(0xff6a5a, 1.23, 0.16)],
    arm: arm([0.29, 1.02, 0], 0xe8ecef, 0xe2b48c, [
      box(PAPER, [0.26, 0.02, 0.34], [0, -0.52, 0.14]), box(0xd8d0bc, [0.26, 0.02, 0.34], [0.01, -0.49, 0.14], [0, 0.15, 0]),
    ]),
  }),
  poster: () => ({
    solid: [
      box(0x3a2c24, [0.98, 1.36, 0.09], [0, 1.02, 0]),
      box(0x2f6f9a, [0.86, 0.84, 0.03], [0, 1.2, 0.04]),
      cone(0xdfe8ee, 0.34, 0.5, [-0.12, 1.06, 0.05], [0, 0, 0]),
      cone(0x8fb0c4, 0.24, 0.34, [0.24, 0.98, 0.06], [0, 0, 0]),
      box(0x15161c, [0.86, 0.3, 0.03], [0, 0.56, 0.04]),
      ...[-0.3, 0.3].map((x) => box(0x3a2c24, [0.07, 0.5, 0.4], [x, 0.22, -0.08], [0.25, 0, 0])),
    ],
    glow: [
      box(0xffe28a, [0.66, 0.05, 0.01], [0, 0.63, 0.062]), box(0xffe28a, [0.44, 0.03, 0.01], [0, 0.53, 0.062]),
      ...eyes(0xffd24a, 1.36, 0.08, 0.17, 0.06),
    ],
  }),
  reply_all: () => ({
    solid: [
      [0, 0.72, 0, 0.1], [-0.27, 0.95, -0.1, 0.5], [0.27, 0.55, -0.06, -0.4], [0.2, 1.1, 0.1, -0.7], [-0.24, 0.42, 0.12, 0.8],
    ].flatMap(([x, y, z, turn]) => [
      box(PAPER, [0.46, 0.3, 0.05], [x, y, z], [0, turn, turn * 0.4]),
      box(0xc8bfa6, [0.3, 0.02, 0.06], [x, y + 0.05, z + 0.01], [0, turn, turn * 0.4 + 0.5]),
    ]),
    glow: [
      ...eyes(0xff3a4a, 0.76, 0.06, 0.09, 0.035),
      ball(0xff3a4a, 0.05, [-0.27, 0.95, -0.05]), ball(0xff3a4a, 0.05, [0.27, 0.55, 0]), ball(0xff3a4a, 0.05, [0.2, 1.1, 0.15]),
    ],
    hovers: true,
  }),
  shredder: () => ({
    solid: [
      box(0x7a848e, [0.86, 0.86, 0.62], [0, 0.55, 0]),
      box(0x4a5460, [0.94, 0.24, 0.72], [0, 1.08, 0]),
      ...[-0.32, 0.32].flatMap((x) => [-0.2, 0.2].map((z) => rod(0x1c1e22, 0.09, 0.08, [x, 0.09, z], [0, 0, Math.PI / 2]))),
      ...[-0.3, -0.15, 0, 0.15, 0.3].map((x, i) => box(PAPER, [0.08, 0.34 + 0.06 * (i % 2), 0.02], [x, 0.62, 0.33], [0.12, 0, 0])),
      ...[-0.34, -0.2, -0.06, 0.08, 0.22, 0.36].map((x) => cone(0xc8d0d6, 0.06, 0.14, [x, 0.92, 0.36], [Math.PI, 0, 0])),
    ],
    glow: [box(0xff4a3a, [0.74, 0.05, 0.02], [0, 1.02, 0.365]), ...eyes(0xffb03a, 1.14, 0.36, 0.2, 0.05)],
    arm: {
      at: [0, 0.5, 0.34],
      solid: [box(0x7f8a94, [0.8, 0.5, 0.07], [0, -0.05, 0.1]), box(0xa8b2ba, [0.84, 0.06, 0.09], [0, 0.2, 0.1])],
    },
  }),
  chair: () => ({
    solid: [
      ...[0, 1, 2, 3, 4].flatMap((i) => {
        const turn = (i * Math.PI * 2) / 5;
        return [
          box(0x2a2c32, [0.07, 0.06, 0.36], [Math.sin(turn) * 0.18, 0.13, Math.cos(turn) * 0.18], [0, turn, 0]),
          ball(0x15161a, 0.06, [Math.sin(turn) * 0.36, 0.06, Math.cos(turn) * 0.36]),
        ];
      }),
      rod(0x8a949c, 0.05, 0.36, [0, 0.3, 0]),
      box(0x23415c, [0.58, 0.12, 0.56], [0, 0.52, 0]),
      box(0x23415c, [0.54, 0.7, 0.12], [0, 0.98, -0.25], [-0.12, 0, 0]),
      ...[-0.32, 0.32].flatMap((x) => [
        box(0x2a2c32, [0.06, 0.24, 0.06], [x, 0.66, 0]), box(0x2a2c32, [0.09, 0.05, 0.34], [x, 0.79, 0.05]),
      ]),
    ],
    glow: eyes(0xff5a3a, 1.1, -0.17, 0.12, 0.05),
    spins: true,
  }),
  toner_wraith: () => ({
    solid: [
      ball(0x2f2f48, 0.36, [0, 1.12, 0], [1, 1.1, 0.9]),
      ball(0x3d3d5c, 0.3, [-0.24, 0.8, 0], [1, 0.9, 1]), ball(0x3d3d5c, 0.3, [0.24, 0.8, 0], [1, 0.9, 1]),
      cone(0x2f2f48, 0.4, 0.8, [0, 0.46, -0.04], [Math.PI, 0, 0]),
      box(0x7a80a0, [0.5, 0.16, 0.18], [0, 0.72, 0.24]),
    ],
    glow: [
      ...eyes(0x4fe8ff, 1.2, 0.31, 0.13, 0.055),
      box(0x4fe8ff, [0.1, 0.09, 0.02], [-0.16, 0.72, 0.34]), box(0xff4fc8, [0.1, 0.09, 0.02], [0, 0.72, 0.34]),
      box(0xffe24f, [0.1, 0.09, 0.02], [0.16, 0.72, 0.34]),
    ],
    hovers: true,
  }),
  executive_assistant: () => ({
    solid: [
      ...worker({ skin: 0xb98562, hair: 0x1f1a1c, top: 0x3a3f5c, legs: 0x2a2d40, tall: 1.04 }),
      ball(0x1f1a1c, 0.09, [0, 1.6, -0.1]),
      box(PAPER, [0.16, 0.2, 0.02], [0, 1.08, 0.135]),
      paint(new THREE.TorusGeometry(0.18, 0.018, 6, 14, Math.PI), 0x15161a, [0, 1.42, 0.01]),
    ],
    glow: [...eyes(0x9fd8ff, 1.4, 0.165), ball(0x4fe0ff, 0.035, [0.17, 1.36, 0.04])],
    arm: arm([0.29, 1.14, 0], 0x3a3f5c, 0xb98562, [
      box(0x15161a, [0.09, 0.3, 0.07], [0, -0.58, 0.12], [1.2, 0, 0]),
    ]),
  }),
  performance_review: () => ({
    solid: [
      box(0x6b4a2e, [0.98, 1.4, 0.1], [0, 0.98, 0]),
      box(PAPER, [0.86, 1.2, 0.04], [0, 0.94, 0.06]),
      box(0xa8b2ba, [0.42, 0.14, 0.14], [0, 1.64, 0.06]), rod(0x8a949c, 0.05, 0.3, [0, 1.72, 0.08], [0, 0, Math.PI / 2]),
      ...[1.0, 0.86, 0.72, 0.58].map((y, i) => box(0x8c8474, [0.6 - 0.07 * i, 0.03, 0.01], [-0.06, y, 0.085])),
      ...[1.0, 0.86, 0.72, 0.58].map((y) => box(INK, [0.07, 0.07, 0.01], [0.34, y, 0.085])),
      ...[-0.26, 0.26].map((x) => box(0x3a2c24, [0.16, 0.34, 0.2], [x, 0.17, 0])),
      box(0x6b4a2e, [0.12, 0.6, 0.12], [-0.56, 0.98, 0.06], [-0.4, 0, -0.2]),
    ],
    glow: [
      ...eyes(0xff3a2a, 1.32, 0.09, 0.18, 0.075),
      box(0xff3a2a, [0.5, 0.05, 0.012], [0, 1.16, 0.09], [0, 0, 0.06]),
      box(0xff3a2a, [0.34, 0.05, 0.012], [0.02, 0.44, 0.09], [0, 0, -0.12]),
    ],
    arm: {
      at: [0.56, 1.24, 0.04],
      solid: [
        box(0x6b4a2e, [0.13, 0.58, 0.13], [0, -0.29, 0]),
        rod(0x6b2a24, 0.07, 0.34, [0, -0.62, 0.16], [Math.PI / 2, 0, 0]), box(0xb8332a, [0.4, 0.3, 0.12], [0, -0.62, 0.36]),
      ],
    },
  }),
  regional_manager: () => ({
    solid: [
      ...worker({ skin: 0xd89a78, hair: 0x9a948c, top: 0x34383f, legs: 0x23262c, tie: 0xd8a23c, wide: 1.55, tall: 1.12 }),
      box(0xf0ece2, [0.24, 0.24, 0.02], [0, 1.17, 0.2]), box(0xd8a23c, [0.08, 0.42, 0.03], [0, 1.02, 0.215]),
      ball(0x34383f, 0.24, [0, 0.82, 0.12], [1.35, 1, 0.7]),
      box(0x9a948c, [0.2, 0.05, 0.05], [0, 1.44, 0.17]),
      box(0x5a3520, [0.12, 0.34, 0.5], [-0.56, 0.5, 0.12]), box(0xd8a23c, [0.13, 0.05, 0.08], [-0.56, 0.6, 0.34]),
    ],
    glow: eyes(0xffc23a, 1.52, 0.165, 0.07, 0.035),
    arm: arm([0.44, 1.26, 0], 0x34383f, 0xd89a78, [
      rod(0xf4eedd, 0.12, 0.2, [0, -0.62, 0.14], [0.3, 0, 0]), rod(0x4a2a18, 0.1, 0.01, [0, -0.51, 0.18], [0.3, 0, 0]),
    ], 0.54),
  }),
  suggestion_box: () => ({
    solid: [
      box(0x8a5a34, [0.98, 0.9, 0.76], [0, 0.62, 0]),
      box(0x6b4224, [1.06, 0.1, 0.84], [0, 0.2, 0]),
      box(0x6b4224, [1.06, 0.34, 0.84], [0, 1.26, -0.04], [-0.22, 0, 0]),
      ...[-0.36, 0.36].flatMap((x) => [-0.26, 0.26].map((z) => box(0x4a2e1a, [0.18, 0.2, 0.18], [x, 0.1, z]))),
      ...[-0.36, -0.18, 0, 0.18, 0.36].map((x) => cone(PAPER, 0.075, 0.2, [x, 1.0, 0.4], [Math.PI, 0, 0])),
      ...[-0.27, -0.09, 0.09, 0.27].map((x) => cone(PAPER, 0.07, 0.17, [x, 0.82, 0.4])),
      box(0xd8a23c, [0.2, 0.22, 0.08], [0, 0.46, 0.4]), box(PAPER, [0.44, 0.12, 0.02], [0, 0.3, 0.42]),
    ],
    glow: [
      box(0xff5a2a, [0.86, 0.26, 0.01], [0, 0.92, 0.385]), ...eyes(0xffd24a, 1.3, 0.4, 0.24, 0.08),
    ],
  }),
  fun_coordinator: () => ({
    solid: [
      ...worker({ skin: 0xf0c09a, hair: 0xd8623a, top: 0xf0c23a, legs: 0x3a8fa0, tall: 1.06, wide: 1.08 }),
      cone(0xd83a8f, 0.13, 0.36, [0.03, 1.74, 0], [0, 0, -0.12]), ball(0xf4eedd, 0.05, [0.06, 1.93, 0]),
      ...[[-0.12, 1.02], [0.1, 0.9], [-0.05, 0.78], [0.14, 1.08]].map(([x, y], i) => (
        ball([0xd83a8f, 0x3a8fa0, 0x6ac23a][i % 3], 0.035, [x, y, 0.145]))),
      box(0xd83a8f, [0.2, 0.03, 0.03], [0, 1.35, 0.17]),
    ],
    glow: eyes(0xff4fc8, 1.44, 0.165, 0.07, 0.035),
    arm: arm([0.31, 1.16, 0], 0xf0c23a, 0xf0c09a, [
      cone(0xf4eedd, 0.17, 0.36, [0, -0.56, 0.22], [-Math.PI / 2, 0, 0]), rod(0xd83a8f, 0.05, 0.16, [0, -0.56, 0.02], [Math.PI / 2, 0, 0]),
    ]),
  }),
  icebreaker: () => ({
    solid: [
      ...worker({ skin: 0x9ad8f0, hair: 0xe8f8ff, top: 0x4a7fb8, legs: 0x35506e, tall: 0.96 }),
      ...[-0.1, 0, 0.1].map((x, i) => cone(0xd8f4ff, 0.06, 0.24 + 0.06 * (i % 2), [x, 1.5, -0.03], [0, 0, -x * 3])),
      box(PAPER, [0.24, 0.14, 0.02], [-0.06, 1.0, 0.14]), box(0xb8332a, [0.24, 0.045, 0.022], [-0.06, 1.06, 0.141]),
    ],
    glow: eyes(0xffffff, 1.3, 0.165),
    arm: arm([0.29, 1.06, 0], 0x4a7fb8, 0x9ad8f0, [
      rod(0x8a5a34, 0.025, 0.5, [0, -0.54, 0.14], [1.2, 0, 0]), box(0xd8f4ff, [0.05, 0.32, 0.06], [0, -0.46, 0.38], [0.4, 0, 0]),
    ]),
  }),
  auditor: () => ({
    solid: [
      ...worker({ skin: 0xcfd0c4, hair: 0x23242a, top: 0x474b68, legs: 0x33364c, tie: 0x6a1f2a, tall: 1.28, wide: 0.95 }),
      box(0x2f7a4a, [0.36, 0.05, 0.24], [0, 1.76, 0.12]), box(0x33364c, [0.1, 1.0, 0.2], [0, 0.6, -0.16]),
      box(0x6a1f2a, [0.34, 0.44, 0.1], [-0.34, 0.98, 0.24], [-0.5, 0, 0]), box(PAPER, [0.3, 0.4, 0.06], [-0.34, 1.0, 0.27], [-0.5, 0, 0]),
    ],
    glow: [ball(0x9dff8a, 0.055, [0.075, 1.69, 0.15]), ball(0x9dff8a, 0.028, [-0.07, 1.69, 0.155])],
    arm: arm([0.28, 1.38, 0], 0x474b68, 0xcfd0c4, [
      rod(0xb8332a, 0.03, 0.56, [0, -0.68, 0.16], [1.1, 0, 0]), cone(INK, 0.035, 0.1, [0, -0.56, 0.45], [1.1, 0, 0]),
    ], 0.6),
  }),
  discrepancy: () => ({
    solid: [
      box(0x5a5e7c, [0.5, 0.5, 0.5], [0, 0.86, 0], [0.4, 0.4, 0.2]),
      ...[[-0.36, 1.14, 0.1], [0.38, 0.6, -0.1], [0.3, 1.2, 0.14], [-0.32, 0.5, 0.12]].map(([x, y, z], i) => (
        box(i % 2 ? 0x7a80a0 : 0xb8333f, [0.17, 0.17, 0.17], [x, y, z], [i, i * 0.7, 0]))),
    ],
    glow: [
      box(0xff4a5a, [0.34, 0.055, 0.02], [0, 0.93, 0.4]), box(0xff4a5a, [0.34, 0.055, 0.02], [0, 0.79, 0.4]),
      box(0xffffff, [0.05, 0.36, 0.02], [0, 0.86, 0.41], [0, 0, -0.5]),
    ],
    hovers: true,
  }),

  // ---- People ---------------------------------------------------------------
  dot: () => ({
    solid: [
      ...worker({ skin: 0x9a6a4a, hair: 0xd8d4cc, top: 0x8a4a7a, legs: 0x4a3f55, tall: 0.92, wide: 1.1 }),
      ball(0xd8d4cc, 0.1, [0, 1.42, -0.12]), box(0xd8a23c, [0.24, 0.05, 0.03], [0, 1.23, 0.17]),
      box(PAPER, [0.12, 0.16, 0.02], [0.1, 0.92, 0.15]),
    ],
    glow: [],
    arm: arm([0.31, 1.02, 0], 0x8a4a7a, 0x9a6a4a, [box(0x6b4a2e, [0.26, 0.34, 0.03], [0, -0.52, 0.14], [-0.9, 0, 0]), box(PAPER, [0.22, 0.29, 0.03], [0, -0.51, 0.16], [-0.9, 0, 0])]),
  }),
  desmond: () => ({
    solid: [
      ...worker({ skin: 0xe8c09a, hair: 0x2a2320, top: 0xc8d0b8, legs: 0x5a6272, tall: 0.84 }),
      box(0xb08a5a, [0.62, 0.42, 0.56], [0, 0.23, 0.04]), box(0x8f6d44, [0.64, 0.04, 0.06], [0, 0.42, 0.32]),
    ],
    glow: [],
    arm: arm([0.29, 0.92, 0], 0xc8d0b8, 0xe8c09a, [], 0.4),
  }),
  temp: () => ({
    solid: worker({ skin: 0x7a5038, hair: 0x15120f, top: 0xb8bcc0, legs: 0x3a3f4a, tall: 1 }),
    glow: [box(0xffe28a, [0.13, 0.1, 0.02], [0.1, 0.98, 0.145])],
    arm: arm([0.29, 1.08, 0], 0xb8bcc0, 0x7a5038, [box(0x8a949c, [0.05, 0.1, 0.04], [0, -0.56, 0.05])]),
  }),
  vending: () => ({
    solid: [
      box(0xb8332a, [0.92, 1.8, 0.62], [0, 0.9, 0]), box(0x5a1a18, [0.96, 0.1, 0.66], [0, 0.05, 0]),
      box(0x15161c, [0.56, 1.1, 0.03], [-0.12, 1.1, 0.31]), box(0x15161c, [0.56, 0.2, 0.03], [-0.12, 0.32, 0.31]),
      ...[0.74, 1.02, 1.3].map((y) => box(0x8a949c, [0.54, 0.025, 0.04], [-0.12, y, 0.325])),
    ],
    glow: [
      ...eyes(0xfff0b0, 1.44, 0.335, 0.12, 0.06).map((part) => part.translate(-0.12, 0, 0)),
      box(0xfff0b0, [0.26, 0.04, 0.02], [-0.12, 1.16, 0.33], [0, 0, 0.12]),
      box(0x7dffb0, [0.14, 0.08, 0.02], [0.32, 1.4, 0.32]), box(0xffe28a, [0.76, 0.12, 0.02], [0, 1.72, 0.32]),
    ],
  }),
  sign: () => ({
    solid: [box(0x5a4632, [0.86, 0.62, 0.05], [0, 1.28, 0]), box(PAPER, [0.76, 0.52, 0.03], [0, 1.28, 0.025])],
    glow: [
      box(0xb8332a, [0.6, 0.08, 0.01], [0, 1.45, 0.045]),
      ...[1.33, 1.25, 1.17, 1.09].map((y, i) => box(0x6a6252, [0.6 - 0.1 * (i % 2), 0.025, 0.01], [-0.03, y, 0.045])),
    ],
  }),
};

/** A figure with its shapes merged: { solid, glow, arm: { at, solid } | null, folded, bits, hovers, spins, rocks }. `bits` are shapes that come off it, the first first. */
export function buildFrom({ solid, glow, arm: limb = null, folded = null, bits = null, hovers = false, spins = false, rocks = false }) {
  return {
    solid: merged(solid),
    glow: glow.length ? merged(glow) : null,
    arm: limb && { at: limb.at, solid: merged(limb.solid) },
    folded: folded && merged(folded),
    bits: bits && bits.map(merged),
    hovers,
    spins,
    rocks,
  };
}

export const buildFigure = (name) => buildFrom(OFFICE_FIGURES[name]());
