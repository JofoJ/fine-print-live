// The people of the floors below the office, and what is bolted down but talks, as painted
// shapes like those of officeFigures.js. Each stands at the origin and faces +z.

import { arm, buildFigure, eyes, worker } from './officeFigures.js';
import { ball, box, merged, rod } from './paint.js';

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
  pie_judge: () => ({
    solid: worker({ skin: 0xe0b08a, hair: 0xd8d4cc, top: 0x7a3a3a, legs: 0x4a3f35, wide: 1.2 }),
    glow: [],
    arm: arm([0.33, 1.08, 0], 0x7a3a3a, 0xe0b08a),
  }),
};

/** The figure of a person or a sign: { solid, glow, arm: { at, solid } | null }. */
export function buildPerson(id) {
  if (!PEOPLE[id]) return buildFigure(id);
  const { solid, glow, arm: limb = null } = PEOPLE[id]();
  return {
    solid: merged(solid),
    glow: glow.length ? merged(glow) : null,
    arm: limb && { at: limb.at, solid: merged(limb.solid) },
  };
}
