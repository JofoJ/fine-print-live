// The people of the floors below the office, and what is bolted down but talks, as painted
// shapes like those of officeFigures.js. Each stands at the origin and faces +z.

import { arm, buildFigure, eyes, worker } from './officeFigures.js';
import { ball, box, merged, rod } from './paint.js';
import { NEW_PEOPLE } from './peopleFigures.js';

const NAVY = 0x24324a;
const BRASS = 0xc99a3e;
const PAPER = 0xf4eedd;

const PEOPLE = {
  // ---- The ship --------------------------------------------------------------
  f2_greeter: () => ({
    solid: [
      ...[-0.56, 0.56].map((x) => box(0x8a949c, [0.12, 2.1, 0.24], [x, 1.05, 0])), box(0x8a949c, [1.24, 0.26, 0.3], [0, 2.2, 0]),
      box(0x9fc8cc, [0.46, 1.96, 0.05], [-0.26, 1, 0]), box(0x9fc8cc, [0.46, 1.96, 0.05], [0.26, 1, 0]), box(0x59636b, [0.03, 1.96, 0.07], [0, 1, 0]),
      box(PAPER, [0.5, 0.16, 0.02], [0, 0.96, 0.04]), box(BRASS, [1.2, 0.04, 0.5], [0, 0.02, 0.1]),
    ],
    glow: [...eyes(0x7dffb0, 1.52, 0.05, 0.2, 0.07), box(0x7dffb0, [0.34, 0.04, 0.02], [0, 1.3, 0.05]), box(0xffe28a, [0.7, 0.1, 0.02], [0, 2.2, 0.16])],
  }),
  f2_intercom: () => ({
    solid: [
      rod(0x24405f, 0.16, 1.1, [0, 0.55, 0]), box(BRASS, [0.62, 0.7, 0.3], [0, 1.35, 0]), box(0x3a2a18, [0.46, 0.34, 0.02], [0, 1.28, 0.155]),
      ...[1.18, 1.25, 1.32, 1.39].map((y) => box(BRASS, [0.42, 0.02, 0.02], [0, y, 0.17])),
      ball(0xf4f2ea, 0.22, [0, 1.74, 0], [1.2, 0.5, 1]), box(0x1c1a1e, [0.36, 0.05, 0.2], [0, 1.68, 0.14]), ball(BRASS, 0.05, [0, 1.76, 0.2]),
    ],
    glow: [...eyes(0xff5a4a, 1.58, 0.16, 0.12, 0.045)],
  }),
  f2_stage_manager: () => ({
    solid: [
      ...worker({ skin: 0x8a5a3c, hair: 0x2a2026, top: 0x1c1a24, legs: 0x1c1a24, tall: 1.04 }),
      box(0x3a3a44, [0.4, 0.05, 0.08], [0, 1.6, 0], [0, 0, 0]), box(0x3a3a44, [0.08, 0.14, 0.12], [-0.2, 1.42, 0]), box(0x3a3a44, [0.03, 0.03, 0.2], [-0.16, 1.33, 0.14]),
    ],
    glow: [ball(0xff4f9a, 0.03, [-0.13, 1.33, 0.24])],
    arm: arm([0.29, 1.1, 0], 0x1c1a24, 0x8a5a3c, [box(0x6b4a2e, [0.26, 0.34, 0.03], [0, -0.52, 0.14], [-0.9, 0, 0]), box(PAPER, [0.22, 0.29, 0.03], [0, -0.51, 0.16], [-0.9, 0, 0])]),
  }),
  f2_head_waiter: () => ({
    solid: [
      ...worker({ skin: 0xe8c4a4, hair: 0x15120f, top: 0x15161c, legs: 0x15161c, tie: 0xf4f2ea, tall: 1.1, wide: 0.92 }),
      box(0xa8263a, [0.2, 0.08, 0.05], [0, 1.24, 0.14]), box(0x15120f, [0.2, 0.03, 0.04], [0, 1.42, 0.17]),
    ],
    glow: [],
    arm: arm([0.28, 1.16, 0], 0x15161c, 0xf4f2ea, [
      rod(0xc8d0d4, 0.24, 0.02, [0, -0.5, 0.18]), ball(0xc8d0d4, 0.16, [0, -0.48, 0.18], [1, 0.8, 1]), box(PAPER, [0.14, 0.24, 0.03], [0, -0.36, 0.05]),
    ]),
  }),
  f2_inspector: () => ({
    solid: [
      ...worker({ skin: 0xc48a64, hair: 0x5a4030, top: 0xe8ecef, legs: 0x4a5560, tie: 0x2f7a6a, tall: 0.98, wide: 1.1 }),
      ball(0xe8ecef, 0.19, [0, 1.42, 0], [1.1, 0.6, 1.1]), ...[-0.07, 0.07].map((x) => rod(0x2a2d38, 0.05, 0.02, [x, 1.34, 0.17], [Math.PI / 2, 0, 0])),
    ],
    glow: [box(0xffe28a, [0.12, 0.09, 0.02], [0.13, 0.96, 0.15])],
    arm: arm([0.33, 1.06, 0], 0xe8ecef, 0xc48a64, [box(0x2a2d38, [0.24, 0.32, 0.03], [0, -0.52, 0.14], [-0.9, 0, 0]), box(PAPER, [0.2, 0.27, 0.03], [0, -0.51, 0.16], [-0.9, 0, 0])]),
  }),
  f2_steward: () => ({
    solid: [
      ...worker({ skin: 0xc98f66, hair: 0x1f1a18, top: 0xf2f0e8, legs: NAVY, tie: NAVY, tall: 0.94 }),
      rod(NAVY, 0.15, 0.09, [0, 1.47, 0]), box(BRASS, [0.18, 0.02, 0.02], [0, 1.45, 0.14]),
      // A towel, folded into a swan, which is held a little away from the body.
      ball(0xffffff, 0.14, [-0.24, 0.84, 0.28], [1, 0.8, 1.2]), rod(0xffffff, 0.03, 0.26, [-0.24, 1.0, 0.38], [0.3, 0, 0]), ball(0xffffff, 0.05, [-0.24, 1.13, 0.44]),
    ],
    glow: [],
    arm: arm([0.29, 1.02, 0], 0xf2f0e8, 0xc98f66),
  }),
  // ---- The fair --------------------------------------------------------------
  f3_carny: () => ({
    solid: [
      ...worker({ skin: 0xd8a47c, hair: 0x6a3a22, top: 0xeadfc2, legs: 0x4a3a30, tall: 1.02 }),
      ...[-0.15, -0.05, 0.05, 0.15].map((x) => box(0xb8323a, [0.045, 0.55, 0.275], [x, 0.9, 0])), box(0x2a2038, [0.3, 0.5, 0.29], [-0.14, 0.9, -0.01]),
      rod(0xe8d49a, 0.24, 0.03, [0, 1.5, 0]), rod(0xe8d49a, 0.15, 0.13, [0, 1.56, 0]), rod(0xb8323a, 0.155, 0.04, [0, 1.53, 0]), box(0x6a3a22, [0.16, 0.03, 0.04], [0, 1.31, 0.17]),
    ],
    glow: [],
    arm: arm([0.29, 1.08, 0], 0xeadfc2, 0xd8a47c, [rod(0x6e4a2e, 0.02, 0.8, [0, -0.36, 0.06]), ball(BRASS, 0.05, [0, 0.05, 0.06])]),
  }),
  f3_balloon_vendor: () => ({
    solid: [
      ...worker({ skin: 0x9a6a4a, hair: 0x1c1512, top: 0x2f9a9c, legs: 0xeadfc2, tie: 0xffd24a, tall: 0.96, wide: 1.12 }),
      ...[[-0.3, 2.1, 0xe05a86], [-0.52, 1.86, 0x5ab4e0], [-0.16, 2.36, 0xf0c04a], [-0.62, 2.22, 0x8ad07a], [-0.4, 2.48, 0xb08ae0]].flatMap(([x, y, color]) => [
        ball(color, 0.17, [x, y, 0.06], [1, 1.2, 1]), box(0xeadfc2, [0.008, y - 0.9, 0.008], [(x - 0.34) / 2, (y + 0.7) / 2, 0.1], [0, 0, (x + 0.34) * -0.5]),
      ]),
    ],
    glow: [],
    arm: arm([0.33, 1.04, 0], 0x2f9a9c, 0x9a6a4a),
  }),
  f3_pie_judge: () => ({
    solid: [
      ...worker({ skin: 0xe0b08a, hair: 0xd8d4cc, top: 0x7a3a3a, legs: 0x4a3f35, wide: 1.24, tall: 0.96 }),
      box(0xe8dcc0, [0.3, 0.34, 0.02], [0, 0.94, 0.17]), rod(0x4f8ae0, 0.08, 0.02, [-0.15, 1.08, 0.18], [Math.PI / 2, 0, 0]), box(0x4f8ae0, [0.05, 0.16, 0.015], [-0.15, 0.96, 0.18]),
      ball(0xffffff, 0.185, [0, 1.36, -0.01], [1.05, 0.3, 1.05]),
    ],
    glow: [],
    arm: arm([0.36, 1.04, 0], 0x7a3a3a, 0xe0b08a, [rod(0xc8a05a, 0.17, 0.05, [0, -0.5, 0.16]), rod(0xb84a4a, 0.14, 0.06, [0, -0.49, 0.16])]),
  }),
  f3_madame_static: () => ({
    solid: [
      box(0x4a2f7a, [0.92, 0.9, 0.7], [0, 0.45, 0]), box(BRASS, [0.96, 0.06, 0.74], [0, 0.92, 0]), box(BRASS, [0.96, 0.1, 0.74], [0, 2.02, 0]),
      ...[-0.42, 0.42].flatMap((x) => [-0.31, 0.31].map((z) => box(BRASS, [0.06, 1.1, 0.06], [x, 1.46, z]))), box(0x1c1430, [0.86, 1.06, 0.04], [0, 1.46, -0.3]),
      ball(0xd8b090, 0.17, [0, 1.5, -0.04]), ball(0xb8323a, 0.2, [0, 1.58, -0.08], [1, 0.8, 1]), box(0xb8323a, [0.5, 0.3, 0.26], [0, 1.18, -0.06]), box(BRASS, [0.5, 0.14, 0.02], [0, 0.55, 0.36]),
    ],
    glow: [ball(0x9ae8ff, 0.14, [0, 1.1, 0.18]), ...eyes(0x9ae8ff, 1.52, 0.12, 0.065, 0.028), box(0xffd27a, [0.7, 0.05, 0.02], [0, 2.02, 0.38])],
  }),
};

/** The figure of a person or a sign: { solid, glow, arm: { at, solid } | null }. */
export function buildPerson(id) {
  const figure = PEOPLE[id] ?? NEW_PEOPLE[id];
  if (!figure) return buildFigure(id);
  const { solid, glow, arm: limb = null } = figure();
  return {
    solid: merged(solid),
    glow: glow.length ? merged(glow) : null,
    arm: limb && { at: limb.at, solid: merged(limb.solid) },
  };
}
