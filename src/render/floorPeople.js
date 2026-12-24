// The people of the floors below the office, and what is bolted down but talks, as painted
// shapes like those of officeFigures.js. Each stands at the origin and faces +z.

import { arm, buildFigure, worker } from './officeFigures.js';
import { merged } from './paint.js';

const PEOPLE = {
  f2_steward: () => ({
    solid: worker({ skin: 0xc98f66, hair: 0x1f1a18, top: 0xf2f0e8, legs: 0x24324a, tie: 0x24324a, tall: 0.96 }),
    glow: [],
    arm: arm([0.29, 1.04, 0], 0xf2f0e8, 0xc98f66),
  }),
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
