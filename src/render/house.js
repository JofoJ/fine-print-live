// The house, past the edge of a stage: rows of seats in the dark, and whoever is in them. It is the show's audience, so
// not all of them have two eyes. Nothing in it comes up to the boards, so it hides nobody.

import { RNG } from '../core/rng.js';
import { ball, box } from './paint.js';

const DOWN = -1.55; // where they sit, below the boards
const ROWS = 7;
const APART = Object.freeze({ row: 1.45, seat: 1.15 });
const EMPTY = 0.22; // the share of seats nobody has taken
const [HEAD, EYE] = [[8, 5], [5, 3]]; // how round they are: there are a hundred and fifty of them, in the dark
const EYES = Object.freeze([0xffe08a, 0xffe08a, 0xfff4d0, 0x8ff0c8, 0xff8f7a, 0xb79bff, 0x8fd0ff]);

/** One of them, facing `turn`, whose eyes are lit. */
function guest(rng, x, z, turn) {
  const tall = rng.float(0.1, 0.34);
  const y = DOWN + 0.78 + tall;
  const color = rng.pick(EYES);
  const wide = rng.float(0.16, 0.22);
  const count = rng.pick([2, 2, 2, 2, 1, 3]);
  const [ahead, aside] = [[Math.sin(turn), Math.cos(turn)], [Math.cos(turn), -Math.sin(turn)]];
  return {
    solid: [ball(0x17131d, wide + 0.05, [x, y, z], [1, 1, 1], HEAD), ball(0x120f17, 0.32, [x, y - 0.42, z], [1.1, 1, 0.8], HEAD)],
    glow: Array.from({ length: count }, (_, i) => {
      const off = (i - (count - 1) / 2) * 0.17;
      return ball(color, count === 1 ? 0.1 : 0.068, [x + aside[0] * off + ahead[0] * 0.08, y + wide + 0.02, z + aside[1] * off + ahead[1] * 0.08], [1, 1, 1], EYE);
    }),
  };
}

/** The parts of the house south and east of `bounds`, as { solid, glow }. */
export function housePieces({ minX, maxX, minZ, maxZ }) {
  const rng = new RNG('house');
  const solid = [];
  const glow = [];
  const seat = (x, z, turn) => {
    solid.push(box(0x3a1420, [0.86, 0.5, 0.16], [x - Math.sin(turn) * 0.4, DOWN + 0.42, z - Math.cos(turn) * 0.4], [0, turn, 0]));
    if (rng.next() < EMPTY) return;
    const { solid: body, glow: eyes } = guest(rng, x, z, turn);
    solid.push(...body);
    glow.push(...eyes);
  };
  for (let row = 0; row < ROWS; row += 1) {
    const out = 1.6 + row * APART.row;
    const shift = (row % 2) * (APART.seat / 2);
    for (let x = minX + shift; x < maxX + 1; x += APART.seat) seat(x, maxZ + out, Math.PI);
    for (let z = minZ + shift; z < maxZ + 1; z += APART.seat) seat(maxX + out, z, -Math.PI / 2);
  }
  return { solid, glow };
}
