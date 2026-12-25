// The monsters of Low Orbit, as painted shapes, in the way of officeFigures.js. They are what the
// station was kept going with, and each is told from the rest by its outline, from a long way up.

import * as THREE from 'three';
import { arm, eyes, worker } from './officeFigures.js';
import { ball, box, cone, paint, rod } from './paint.js';
import { along } from './undertowFigures.js';

const WHITE = 0xe6e0d0;
const CREAM = 0xc8bfa4;
const GREY = 0x7c7a74;
const DARK = 0x2c2e36;
const BLACK = 0x101218;
const ORANGE = 0xe0702a;
const ORANGE_DARK = 0x94461a;
const FOIL = 0xd8a84c;
const SILVER = 0xb8c0c8;
const SILVER_DARK = 0x828c98;
const IRON = 0x4e545e;
const NIGHT = 0x26305a;
const SOLAR = 0x24448a;
const LUNG = 0xc87a78;
const LIT = 0x8ae8ff;
const RED = 0xff5a44;
const AMBER = 0xffb648;
const SCREEN = 0x9fffd0;

const each = (list, part) => list.flatMap(part);
const upTo = (count, part) => Array.from({ length: count }, (_, i) => i).flatMap(part);
const torus = (color, radius, tube, at, turn = [Math.PI / 2, 0, 0], arc = Math.PI * 2, sides = 18) => paint(new THREE.TorusGeometry(radius, tube, 6, sides, arc), color, at, turn);
const drum = (color, top, bottom, height, at, turn, sides = 16) => paint(new THREE.CylinderGeometry(top, bottom, height, sides), color, at, turn);
const pill = (color, radius, long, at, turn) => paint(new THREE.CapsuleGeometry(radius, long, 4, 10), color, at, turn);
const FORWARD = [Math.PI / 2, 0, 0];
const ACROSS = [0, 0, Math.PI / 2];

/** A headset with nobody under it. There are a good many, so each has few sides. */
const headset = ([x, y, z], turn = 0) => {
  const by = (dx, dz) => [x + dx * Math.cos(turn) + dz * Math.sin(turn), z - dx * Math.sin(turn) + dz * Math.cos(turn)];
  const [left, right, mouth] = [by(-0.085, 0), by(0.085, 0), by(0.07, 0.09)];
  return {
    solid: [
      paint(new THREE.TorusGeometry(0.085, 0.014, 4, 8, Math.PI), DARK, [x, y, z], [0, turn, 0]),
      ...[left, right].map(([ex, ez]) => paint(new THREE.CylinderGeometry(0.04, 0.04, 0.035, 7), BLACK, [ex, y, ez], [0, turn, Math.PI / 2])),
    ],
    glow: [paint(new THREE.SphereGeometry(0.02, 5, 4), RED, [mouth[0], y - 0.05, mouth[1]])],
  };
};

export const ORBIT_FIGURES = {
  // The visor is up, and there is nothing in it but the inside of the back.
  unoccupied_suit: () => ({
    solid: [
      ...each([-1, 1], (side) => [pill(WHITE, 0.14, 0.34, [side * 0.17, 0.38, 0]), box(DARK, [0.24, 0.14, 0.38], [side * 0.18, 0.07, 0.05]), torus(ORANGE, 0.145, 0.022, [side * 0.17, 0.5, 0])]),
      ball(WHITE, 0.36, [0, 0.96, 0], [1, 1.05, 0.82]), box(CREAM, [0.6, 0.76, 0.28], [0, 1.02, -0.32]), box(GREY, [0.5, 0.1, 0.24], [0, 1.44, -0.32]), box(DARK, [0.34, 0.2, 0.08], [0, 0.98, 0.28]), ...each([-0.09, 0, 0.09], (x) => [ball([ORANGE, SILVER, 0x4a7ab0][Math.round(x * 11) + 1], 0.024, [x, 1.0, 0.325])]),
      // One sleeve hangs, and knows it.
      pill(WHITE, 0.115, 0.36, [-0.43, 0.88, 0.06], [-0.3, 0, -0.24]), torus(ORANGE, 0.12, 0.022, [-0.49, 0.7, 0.12], [1.3, 0, 0]), ball(DARK, 0.11, [-0.51, 0.58, 0.15]),
      torus(SILVER, 0.22, 0.035, [0, 1.34, 0]), ball(WHITE, 0.29, [0, 1.56, -0.02]), ball(BLACK, 0.245, [0, 1.56, 0.075], [1, 0.86, 0.95]), torus(FOIL, 0.24, 0.03, [0, 1.57, 0.1], [0, 0, 0]), box(ORANGE, [0.05, 0.03, 0.4], [0, 1.85, -0.03]),
      ...along([[-0.2, 1.1, -0.3], [-0.52, 1.24, -0.06], [-0.3, 1.1, 0.28], [-0.1, 1.0, 0.31]], 8, [0.03, 0.03], GREY),
    ],
    glow: [...eyes(LIT, 1.58, 0.3, 0.08, 0.03), box(RED, [0.05, 0.05, 0.02], [0.24, 1.18, 0.27])],
    arm: arm([0.4, 1.16, 0.02], WHITE, DARK, [ball(DARK, 0.14, [0, -0.58, 0.05], [1, 1, 1.25]), torus(ORANGE, 0.1, 0.025, [0, -0.42, 0])], 0.5),
  }),
  // Low, round and on wheels, with a neck twice as long as itself, and at the end of that a mouth.
  the_vacuum: () => ({
    solid: [
      drum(ORANGE, 0.36, 0.42, 0.46, [0, 0.42, -0.14], undefined, 18), ball(CREAM, 0.36, [0, 0.66, -0.14], [1, 0.55, 1]), torus(DARK, 0.41, 0.05, [0, 0.24, -0.14]), torus(SILVER, 0.37, 0.03, [0, 0.62, -0.14]), rod(DARK, 0.04, 0.34, [0, 0.96, -0.2], ACROSS), ...each([-0.16, 0.16], (x) => [rod(DARK, 0.03, 0.18, [x, 0.88, -0.2])]),
      ...each([-1, 1], (side) => [drum(BLACK, 0.17, 0.17, 0.1, [side * 0.38, 0.17, -0.26], ACROSS), drum(GREY, 0.07, 0.07, 0.12, [side * 0.38, 0.17, -0.26], ACROSS)]), ball(BLACK, 0.08, [0, 0.08, 0.26]),
      // The bag. It has never been emptied.
      ball(0x8a7a9a, 0.32, [0, 0.74, -0.48], [0.95, 1.2, 0.7]), box(WHITE, [0.2, 0.12, 0.02], [0, 0.8, -0.71]),
      ...along([[0, 0.5, 0.2], [0.1, 0.62, 0.48], [0.18, 1.14, 0.4], [0.02, 1.62, 0.1], [-0.02, 1.7, 0.42], [0, 1.42, 0.68]], 26, [0.085, 0.07], (i) => (i % 2 ? GREY : DARK)),
      box(ORANGE_DARK, [0.62, 0.13, 0.22], [0, 1.36, 0.76], [0.5, 0, 0]), box(BLACK, [0.54, 0.05, 0.16], [0, 1.31, 0.86], [0.5, 0, 0]), ...upTo(6, (i) => [cone(WHITE, 0.03, 0.09, [-0.23 + i * 0.092, 1.28, 0.9], [Math.PI - 0.6, 0, 0])]),
    ],
    glow: [...eyes(AMBER, 1.49, 0.78, 0.17, 0.045), box(LIT, [0.3, 0.05, 0.02], [0, 0.5, 0.245])],
  }),
  // It rears. What it was clipped to is not there, and the clip is open.
  slack_tether: () => ({
    solid: [
      ...upTo(3, (i) => [torus(i % 2 ? WHITE : ORANGE, 0.34 - i * 0.05, 0.065, [Math.sin(i * 2) * 0.03, 0.07 + i * 0.11, Math.cos(i * 2) * 0.03])]),
      ...along([[0.24, 0.34, 0], [0.18, 0.62, -0.22], [-0.16, 0.9, -0.2], [-0.12, 1.3, 0.02], [0.06, 1.62, 0.06], [0.04, 1.6, 0.34]], 28, [0.085, 0.055], (i) => (i % 4 < 2 ? ORANGE : WHITE)),
      // The tail, frayed where it came away from somebody.
      ...along([[-0.3, 0.08, -0.1], [-0.62, 0.05, 0.06], [-0.78, 0.12, -0.14]], 8, [0.06, 0.035], ORANGE), ...upTo(4, (i) => [box(WHITE, [0.02, 0.02, 0.16], [-0.84 - (i % 2) * 0.03, 0.12 + i * 0.03, -0.18], [0.3 * i, 0.5 * i - 0.8, 0])]),
      torus(SILVER, 0.2, 0.045, [0.04, 1.48, 0.52], [0.35, 0, 0.9], Math.PI * 1.62), rod(SILVER_DARK, 0.06, 0.14, [0.04, 1.62, 0.4], [1.1, 0, 0]), box(SILVER_DARK, [0.05, 0.26, 0.05], [0.24, 1.4, 0.6], [0.35, 0, -0.75]),
    ],
    glow: eyes(RED, 1.66, 0.45, 0.075, 0.034),
  }),
  // Four hundred kilograms, and it says so on every side.
  the_ballast: () => ({
    solid: [
      box(IRON, [0.92, 0.82, 0.8], [0, 0.6, 0]), box(0x3c424c, [1.04, 0.2, 0.92], [0, 0.2, 0]), box(0x5c6470, [0.76, 0.16, 0.66], [0, 1.08, 0]), ...each([-1, 1], (x) => each([-1, 1], (z) => [box(0x3c424c, [0.16, 0.78, 0.16], [x * 0.42, 0.6, z * 0.36])])),
      torus(0x6a727e, 0.2, 0.06, [0, 1.3, 0], [0, 0, 0]), box(FOIL, [0.94, 0.1, 0.82], [0, 0.86, 0]), ...upTo(5, (i) => [box(BLACK, [0.07, 0.11, 0.84], [-0.36 + i * 0.18, 0.86, 0], [0, 0, 0.5])]),
      // A brow, and under it what it thinks of you.
      box(0x3c424c, [0.66, 0.1, 0.1], [0, 0.72, 0.42], [0.2, 0, 0]), box(BLACK, [0.5, 0.05, 0.03], [0, 0.42, 0.41]), ...each([-1, 1], (side) => [box(0x3c424c, [0.24, 0.12, 0.34], [side * 0.28, 0.06, 0.3])]),
      ...each([-1, 1], (side) => [rod(0x5c6470, 0.09, 0.3, [side * 0.56, 0.62, 0], ACROSS), box(IRON, [0.2, 0.34, 0.26], [side * 0.72, 0.52, 0.04])]),
    ],
    glow: eyes(AMBER, 0.62, 0.42, 0.17, 0.055),
    rocks: true,
  }),
  // A bag on two short legs, with one corner torn, and the fork that came with it.
  freeze_dried_dinner: () => ({
    solid: [
      ball(SILVER, 0.31, [0, 0.6, 0], [1, 1.2, 0.62]), box(SILVER_DARK, [0.58, 0.07, 0.1], [0, 0.98, 0], [0, 0, 0.05]), box(SILVER, [0.54, 0.05, 0.05], [0, 1.04, 0], [0, 0, 0.05]), cone(SILVER_DARK, 0.09, 0.2, [0.24, 1.07, 0], [0, 0, -0.8]), box(SILVER_DARK, [0.5, 0.06, 0.12], [0, 0.26, 0]),
      box(0xd84a34, [0.36, 0.22, 0.02], [0, 0.52, 0.19], [-0.08, 0, 0]), box(WHITE, [0.26, 0.04, 0.01], [0, 0.56, 0.205]), box(WHITE, [0.18, 0.03, 0.01], [-0.03, 0.49, 0.205]), ...each([-0.13, 0.13], (x) => [box(SILVER_DARK, [0.1, 0.24, 0.1], [x, 0.14, 0]), box(DARK, [0.13, 0.06, 0.2], [x, 0.03, 0.04])]),
      ball(0x8a5a3a, 0.1, [-0.13, 1.03, 0.02], [1.3, 0.7, 0.8]), ball(0x6a9a4a, 0.055, [0.04, 1.06, 0.05]), pill(SILVER, 0.05, 0.16, [-0.34, 0.6, 0.05], [-0.3, 0, -0.5]),
    ],
    glow: eyes(LIT, 0.76, 0.19, 0.1, 0.04),
    arm: { at: [0.31, 0.72, 0.02], solid: [box(SILVER, [0.08, 0.24, 0.09], [0, -0.12, 0]), rod(WHITE, 0.022, 0.42, [0, -0.28, 0.16], FORWARD), box(WHITE, [0.13, 0.03, 0.06], [0, -0.28, 0.38]), ...[-0.05, 0, 0.05].map((x) => box(WHITE, [0.022, 0.025, 0.14], [x, -0.28, 0.46]))] },
  }),
  // Two wings that do not flap, and a dish that is turned to whoever is not paying.
  lapsed_satellite: () => ({
    solid: [
      box(FOIL, [0.42, 0.5, 0.42], [0, 1.0, 0]), ...each([0.78, 1.22], (y) => [box(0xa87a30, [0.45, 0.05, 0.45], [0, y, 0])]), box(DARK, [0.3, 0.2, 0.05], [0, 1.02, 0.22]),
      ...each([-1, 1], (side) => [
        rod(SILVER, 0.025, 0.24, [side * 0.32, 1.02, 0], ACROSS), box(SOLAR, [0.62, 0.03, 0.56], [side * 0.72, 1.02, 0], [0.5, 0, side * 0.06]), ...[-0.2, 0, 0.2].map((x) => box(SILVER, [0.016, 0.04, 0.57], [side * 0.72 + x, 1.02 + x * side * side * 0.06 * side, 0], [0.5, 0, side * 0.06])), box(SILVER, [0.63, 0.04, 0.016], [side * 0.72, 1.025, 0], [0.5, 0, side * 0.06]),
      ]),
      rod(SILVER, 0.03, 0.26, [0, 1.36, 0]), paint(new THREE.SphereGeometry(0.34, 16, 6, 0, Math.PI * 2, 0, 0.9).scale(1, 0.8, 1), WHITE, [0, 1.36, 0.16], [Math.PI + 0.9, 0, 0]), rod(DARK, 0.018, 0.3, [0, 1.6, 0.24], [0.9, 0, 0]), rod(SILVER, 0.012, 0.6, [-0.14, 0.5, -0.1], [0.2, 0, -0.2]), rod(SILVER, 0.012, 0.6, [0.14, 0.5, -0.1], [0.2, 0, 0.2]), box(WHITE, [0.2, 0.12, 0.01], [0.06, 0.88, 0.222]),
    ],
    glow: [...eyes(RED, 1.03, 0.25, 0.075, 0.035), ball(RED, 0.04, [0, 1.73, 0.35]), cone(LIT, 0.08, 0.2, [0, 0.64, 0], [Math.PI, 0, 0])],
    hovers: true,
  }),
  // Half of its head is always in the dark. The mop is held as if for somebody else.
  night_shift: () => ({
    solid: [
      ...worker({ skin: 0x8a94b4, hair: NIGHT, top: NIGHT, legs: 0x1c2444, tall: 1.02, wide: 1.05 }).slice(0, -2), box(ORANGE, [0.47, 0.06, 0.28], [0, 0.72, 0]), box(WHITE, [0.14, 0.07, 0.02], [-0.1, 1.04, 0.142]), torus(NIGHT, 0.13, 0.05, [0, 1.17, 0]),
      ball(0x141a34, 0.29, [0, 1.5, -0.02]), ball(0x5a7ab8, 0.27, [0, 1.5, 0.045]), ball(0xd8e4f4, 0.1, [0.1, 1.64, 0.17], [1.5, 0.5, 0.7]), ball(0x4a7a5a, 0.09, [-0.13, 1.58, 0.17], [1, 0.8, 0.8]), torus(FOIL, 0.09, 0.012, [0.23, 0.62, 0.16], [0, 0.4, 0]), ...[-0.03, 0.03].map((x) => box(FOIL, [0.02, 0.12, 0.012], [0.23 + x, 0.5, 0.17], [0, 0, x * 5])),
      rod(CREAM, 0.022, 1.36, [-0.4, 0.8, 0.2], [0.06, 0, 0.06]), drum(WHITE, 0.05, 0.14, 0.2, [-0.36, 0.12, 0.16], undefined, 9),
    ],
    glow: [...eyes(AMBER, 1.47, 0.29, 0.085, 0.034), rod(AMBER, 0.06, 0.03, [0.31, 0.42, 0.29], FORWARD)],
    arm: arm([0.31, 1.1, 0], NIGHT, 0x8a94b4, [rod(DARK, 0.05, 0.34, [0, -0.52, 0.16], FORWARD), rod(SILVER, 0.075, 0.07, [0, -0.52, 0.34], FORWARD)]),
  }),

  // ---- Bosses -------------------------------------------------------------
  // A chest and no head. The lung in the middle of it is the only part that was ever serviced.
  life_support: () => ({
    solid: [
      box(CREAM, [1.06, 0.34, 0.7], [0, 0.24, -0.04]), ...each([-0.4, 0.4], (x) => each([-0.26, 0.2], (z) => [drum(BLACK, 0.1, 0.1, 0.12, [x, 0.1, z], ACROSS)])), box(WHITE, [0.24, 0.92, 0.64], [-0.44, 0.86, -0.06]), box(WHITE, [0.24, 0.92, 0.64], [0.44, 0.86, -0.06]), box(CREAM, [1.1, 0.24, 0.66], [0, 1.4, -0.06]), box(DARK, [0.72, 0.9, 0.3], [0, 0.86, -0.2]),
      // The bellows, in six folds.
      ...upTo(6, (i) => [drum(i % 2 ? LUNG : 0x9a5458, i % 2 ? 0.3 : 0.23, i % 2 ? 0.3 : 0.23, 0.13, [0, 0.52 + i * 0.13, 0.14], undefined, 18)]),
      // Eleven vents. The two great ones are what it breathes by.
      ...each([-1, 1], (side) => [...along([[side * 0.42, 1.42, -0.1], [side * 0.62, 1.68, -0.08], [side * 0.6, 1.72, 0.2], [side * 0.5, 1.6, 0.38]], 14, [0.13, 0.13], (i) => (i % 2 ? GREY : SILVER)), drum(ORANGE, 0.24, 0.13, 0.22, [side * 0.48, 1.54, 0.5], [1.9, 0, 0]), drum(BLACK, 0.19, 0.19, 0.02, [side * 0.475, 1.505, 0.61], [1.9, 0, 0])]),
      ...each([-1, 1], (side) => [0.56, 0.8, 1.04].flatMap((y) => [box(DARK, [0.02, 0.14, 0.38], [side * 0.565, y, -0.04]), box(SILVER, [0.03, 0.02, 0.38], [side * 0.57, y, -0.04], [0, 0, side * 0.4])])), ...each([-0.3, 0, 0.3], (x) => [drum(DARK, 0.09, 0.09, 0.05, [x, 1.54, -0.2])]),
      box(DARK, [0.44, 0.16, 0.05], [0, 1.4, 0.28]), ...each([-0.44, 0.44], (x) => [box(ORANGE, [0.05, 0.4, 0.05], [x, 0.9, 0.3]), box(0xf0ead8, [0.16, 0.09, 0.01], [x, 1.18, 0.265])]), ...along([[-0.3, 0.4, 0.3], [-0.12, 0.26, 0.42], [0.1, 0.34, 0.42], [0.3, 0.44, 0.3]], 8, [0.035, 0.035], 0x4a7ab0),
    ],
    glow: [...eyes(LIT, 1.4, 0.31, 0.12, 0.045), ...each([-1, 1], (side) => [torus(LIT, 0.21, 0.016, [side * 0.474, 1.5, 0.62], [1.9 - Math.PI / 2, 0, 0])]), ...upTo(4, (i) => [box(i === 2 ? RED : SCREEN, [0.05, 0.05, 0.02], [-0.44 + i * 0.03 + (i > 1 ? 0.8 : 0), 0.66 + (i % 2) * 0.09, 0.27])])],
  }),
  // Two rows of desks on wheels, forty headsets standing over them as if over heads, and a mast that has the count.
  mission_control: () => {
    const sets = [[8, 0.62, 0.9, 0.34], [8, 0.72, 1.08, 0.16], [8, 0.78, 1.26, -0.02], [8, 0.72, 1.44, -0.2], [8, 0.62, 1.62, -0.38]].flatMap(([count, half, y, z]) => (
      Array.from({ length: count }, (_, i) => {
        const across = (i / (count - 1)) * 2 - 1;
        return headset([across * half, y + ((i * 3) % 4) * 0.02, z - across * across * 0.14], -across * 0.5);
      })));
    return {
      solid: [
        ...each([[0.36, 0.62, 0.3], [-0.12, 0.86, 0.3]], ([z, tall, deep], row) => each([-1, 0, 1], (at) => {
          const [x, back, turn] = [at * 0.58, z - Math.abs(at) * 0.14, -at * 0.42];
          return [
            box(CREAM, [0.6, tall - 0.14, deep], [x, 0.12 + (tall - 0.14) / 2, back], [0, turn, 0]), box(row ? GREY : ORANGE, [0.64, 0.05, deep + 0.08], [x, tall, back], [0, turn, 0]), box(DARK, [0.4, 0.24, 0.08], [x, tall + 0.14, back - 0.06], [-0.2, turn, 0]),
            ...[-0.2, 0.2].map((dx) => drum(BLACK, 0.075, 0.075, 0.06, [x + dx, 0.075, back + 0.04], ACROSS)),
          ];
        })),
        rod(DARK, 0.05, 1.5, [0, 0.98, -0.42]), box(DARK, [0.72, 0.42, 0.1], [0, 1.9, -0.44]), box(ORANGE, [0.78, 0.05, 0.14], [0, 2.13, -0.44]), ...each([-0.36, 0.36], (x) => [box(FOIL, [0.1, 0.14, 0.02], [x * 1.4, 0.44, 0.45], [0, -x, 0])]),
        ...along([[0.6, 0.4, -0.3], [0.86, 0.1, -0.44], [0.62, 0.05, -0.7], [0.9, 0.05, -0.86]], 9, [0.035, 0.03], DARK), ...sets.flatMap(({ solid }) => solid),
      ],
      glow: [
        ...each([[0.36, 0.62], [-0.12, 0.86]], ([z, tall], row) => each([-1, 0, 1], (at) => [box([SCREEN, AMBER, LIT][(at + row + 1) % 3], [0.33, 0.17, 0.01], [at * 0.58 - Math.sin(at * 0.42) * 0.0, tall + 0.14, z - Math.abs(at) * 0.14 - 0.012], [-0.2, -at * 0.42, 0])])),
        box(RED, [0.6, 0.05, 0.012], [0, 2.03, -0.385]), ...each([-0.14, 0.14], (x) => [box(RED, [0.18, 0.045, 0.012], [x, 1.94, -0.385]), box(RED, [0.18, 0.045, 0.012], [x, 1.78, -0.385]), box(RED, [0.045, 0.2, 0.012], [x + 0.07, 1.86, -0.385])]), ...sets.flatMap(({ glow }) => glow),
      ],
    };
  },
};
