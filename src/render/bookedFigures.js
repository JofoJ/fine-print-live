// No Strings' crew, as painted shapes, in the way of officeFigures.js. All of it is rounded, padded and very clean, and
// smiles. They stand on green country at night, so each has one strong color of its own, a pale face, and a shape that is
// told from above. What they hand out, throw and turn is here too: showView.js draws it.

import * as THREE from 'three';
import { arm } from './officeFigures.js';
import { ball, box, cone, merged, paint, rod } from './paint.js';
import { along } from './undertowFigures.js';

const BLACK = 0x241c30;
const WHITE = 0xfffaf2;
const CREAM = 0xfff1dc;
const PINK = 0xff7ac0;
const PINK_DARK = 0xc8408c;
const PINK_PALE = 0xffc4e2;
const TURQUOISE = 0x30d0c8;
const TURQUOISE_DARK = 0x128a8c;
const TURQUOISE_PALE = 0xa8f4ec;
const GOLD = 0xffcc3a;
const GOLD_DARK = 0xd08a1c;
const VIOLET = 0x7a48e0;
const VIOLET_DARK = 0x4a2498;
const CORAL = 0xff6844;
const CORAL_DARK = 0xc03c24;
const WINE = 0xb01e78;
const WINE_DARK = 0x74104e;
const SKIN = 0xf2c09a;
const SKIN_DARK = 0xa86c48;
const SILVER = 0xd8e2f0;

const TURN = Math.PI * 2;
const SIDES = [-1, 1];
const each = (list, part) => list.flatMap(part);
const upTo = (count, part) => Array.from({ length: count }, (_, i) => i).flatMap(part);
const torus = (color, radius, tube, at, turn = [Math.PI / 2, 0, 0], arc = TURN, sides = 20) => paint(new THREE.TorusGeometry(radius, tube, 8, sides, arc), color, at, turn);
const drum = (color, top, bottom, height, at, turn, sides = 16) => paint(new THREE.CylinderGeometry(top, bottom, height, sides), color, at, turn);
const dome = (color, radius, at, scale = [1, 1, 1]) => paint(new THREE.SphereGeometry(radius, 18, 8, 0, TURN, 0, Math.PI / 2).scale(...scale), color, at);

/** Round eyes, wide open, with a light in them: everybody here is glad to see you. */
const glad = (y, z, apart, size) => each(SIDES, (side) => [
  ball(WHITE, size, [side * apart, y, z], [1, 1.15, 0.7]), ball(BLACK, size * 0.62, [side * apart * 0.95, y, z + size * 0.5], [1, 1.2, 0.6]), ball(WHITE, size * 0.2, [side * apart * 0.95 + size * 0.2, y + size * 0.3, z + size * 0.92]),
]);
/** A smile with all of its teeth in it. */
const smile = (y, z, wide, deep = 0.45) => [
  ball(BLACK, wide, [0, y, z], [1, deep, 0.4]), box(WHITE, [wide * 1.45, wide * 0.26, 0.05], [0, y + wide * deep * 0.42, z + wide * 0.36]),
];
/** A star with five padded points, upright. */
const star = (color, radius, [x, y, z], lean = 0) => [ball(color, radius * 0.55, [x, y, z], [1, 1, 0.6]), ...upTo(5, (i) => [cone(color, radius * 0.36, radius * 0.75, [x + Math.sin(i * 1.2566 + lean) * radius * 0.62, y + Math.cos(i * 1.2566 + lean) * radius * 0.62, z], [0, 0, -i * 1.2566 - lean])])];
const balloon = (color, [x, y, z], size) => [paint(new THREE.SphereGeometry(size, 12, 9).scale(1, 1.2, 1), color, [x, y, z]), cone(color, size * 0.22, size * 0.24, [x, y - size * 1.24, z]), ball(WHITE, size * 0.18, [x - size * 0.42, y + size * 0.6, z + size * 0.6], [1, 1.4, 0.6])];

/** What the Goody Bag gives you, and the Host. */
export const gift = () => merged([
  box(PINK, [0.72, 0.52, 0.72], [0, 0.28, 0]), box(PINK_PALE, [0.8, 0.14, 0.8], [0, 0.6, 0]), box(WHITE, [0.16, 0.69, 0.82], [0, 0.34, 0]), box(WHITE, [0.82, 0.69, 0.16], [0, 0.34, 0]),
  ...each(SIDES, (side) => [torus(WHITE, 0.15, 0.05, [side * 0.17, 0.82, 0], [0, 0.3, 0])]), ball(WHITE, 0.1, [0, 0.72, 0]),
]);
/** The one microphone, on its end: showView.js throws it, and puts it by whoever has it. */
export const microphone = () => merged([ball(SILVER, 0.21, [0, 0.42, 0]), torus(BLACK, 0.2, 0.03, [0, 0.38, 0]), torus(BLACK, 0.21, 0.02, [0, 0.42, 0], [0, 0, 0]), drum(BLACK, 0.12, 0.075, 0.56, [0, 0.04, 0]), torus(GOLD, 0.12, 0.03, [0, 0.28, 0])]);
/** One balloon, on a string from the ground up. */
export const oneBalloon = () => merged([...balloon(CORAL, [0, 1.0, 0], 0.3), rod(WHITE, 0.018, 0.72, [0, 0.3, 0])]);
/** A note, to float over whoever sings. */
export const quaver = () => merged([ball(WHITE, 0.13, [-0.07, 0, 0], [1.3, 0.9, 0.6]), rod(WHITE, 0.03, 0.46, [0.08, 0.22, 0]), box(WHITE, [0.2, 0.07, 0.05], [0.17, 0.4, 0], [0, 0, -0.5])]);

export const BOOKED_FIGURES = {
  // It has something for you. It has something for everybody.
  goody_bag: () => ({
    solid: [
      ...each(SIDES, (side) => [rod(PINK_DARK, 0.06, 0.24, [side * 0.18, 0.16, 0]), ball(PINK, 0.14, [side * 0.18, 0.08, 0.06], [1, 0.7, 1.4])]),
      box(TURQUOISE, [0.82, 0.86, 0.52], [0, 0.7, 0]), ...each([-0.27, 0, 0.27], (x) => [box(WHITE, [0.09, 0.865, 0.525], [x, 0.7, 0])]), box(TURQUOISE_DARK, [0.86, 0.09, 0.56], [0, 1.12, 0]), box(TURQUOISE_DARK, [0.86, 0.07, 0.56], [0, 0.29, 0]),
      ball(WHITE, 0.3, [0, 0.74, 0.18], [1.15, 1, 0.42]), ...glad(0.82, 0.29, 0.12, 0.085), ...smile(0.64, 0.29, 0.15),
      // What sticks out of the top of it.
      ...upTo(7, (i) => [cone(i % 2 ? PINK : PINK_PALE, 0.17, 0.42, [Math.sin(i * 0.9) * 0.24, 1.28, Math.cos(i * 0.9) * 0.13], [Math.cos(i * 0.9) * 0.5, 0, -Math.sin(i * 0.9) * 0.5])]), ...star(GOLD, 0.2, [0.06, 1.52, 0.02], 0.2),
      ...each(SIDES, (side) => [torus(PINK_DARK, 0.19, 0.035, [0, 1.17, side * 0.24], [0, 0, 0], Math.PI)]), ...along([[-0.42, 0.86, 0.05], [-0.62, 0.72, 0.18], [-0.56, 0.62, 0.4]], 6, [0.06, 0.05], WHITE), ball(WHITE, 0.11, [-0.56, 0.62, 0.42]),
    ],
    glow: [],
    arm: { at: [0.42, 0.9, 0.05], solid: [rod(WHITE, 0.055, 0.42, [0.02, -0.2, 0.04]), ball(WHITE, 0.11, [0.02, -0.42, 0.06]), box(PINK, [0.26, 0.2, 0.26], [0.02, -0.46, 0.24]), box(WHITE, [0.06, 0.21, 0.27], [0.02, -0.46, 0.24])] },
  }),
  // The arms are the first thing you see of it, and the last.
  fond_mascot: () => ({
    rocks: true,
    solid: [
      ...each(SIDES, (side) => [ball(PINK, 0.24, [side * 0.24, 0.2, 0], [1, 1, 1.1]), ball(PINK_DARK, 0.2, [side * 0.26, 0.09, 0.14], [1, 0.5, 1.5])]),
      ball(PINK, 0.56, [0, 0.72, 0], [1, 1, 0.88]), ball(CREAM, 0.42, [0, 0.7, 0.2], [0.95, 1, 0.8]), ...star(GOLD, 0.2, [0, 0.72, 0.56]),
      ball(PINK, 0.48, [0, 1.44, 0.02], [1.12, 0.95, 0.95]), ball(CREAM, 0.26, [0, 1.32, 0.34], [1.2, 0.82, 0.7]), ball(PINK_DARK, 0.09, [0, 1.42, 0.52], [1.3, 0.9, 0.7]), ...glad(1.56, 0.38, 0.2, 0.115), ...smile(1.24, 0.48, 0.16),
      ...each(SIDES, (side) => [
        ball(PINK, 0.2, [side * 0.4, 1.86, -0.04], [1, 1, 0.6]), ball(PINK_PALE, 0.12, [side * 0.4, 1.86, 0.07], [1, 1, 0.5]), ball(PINK_DARK, 0.07, [side * 0.38, 1.36, 0.38], [1.2, 0.8, 0.4]),
        // Out to either side, and a little forward, with the hands open.
        ...along([[side * 0.42, 1.0, 0], [side * 0.74, 1.1, 0.1], [side * 0.88, 1.2, 0.42]], 7, [0.17, 0.15], PINK), ball(PINK_PALE, 0.2, [side * 0.88, 1.22, 0.5], [1, 1, 0.8]), ...each([-0.12, 0, 0.12], (y) => [ball(PINK_DARK, 0.055, [side * 0.9, 1.22 + y, 0.65])]),
      ]),
    ],
    glow: [],
  }),
  // The mouth never stops. It is only ever numbers.
  keen_choreographer: () => ({
    spins: true,
    solid: [
      ...each(SIDES, (side) => [rod(VIOLET_DARK, 0.075, 0.42, [side * 0.13, 0.5, 0], [0, 0, side * 0.12]), drum(TURQUOISE, 0.12, 0.14, 0.3, [side * 0.17, 0.2, 0]), torus(WHITE, 0.125, 0.03, [side * 0.17, 0.33, 0]), box(WHITE, [0.15, 0.08, 0.28], [side * 0.17, 0.04, 0.05])]),
      ball(VIOLET, 0.24, [0, 0.76, 0], [1, 0.8, 0.8]), drum(VIOLET, 0.25, 0.18, 0.42, [0, 1.0, 0]), box(GOLD, [0.42, 0.07, 0.36], [0, 0.8, 0]), ball(SKIN_DARK, 0.2, [0, 1.42, 0], [1, 1.08, 1]),
      ball(BLACK, 0.21, [0, 1.52, -0.05], [1, 0.8, 1]), ball(BLACK, 0.13, [0, 1.75, -0.08]), torus(TURQUOISE, 0.195, 0.04, [0, 1.51, 0.01], [Math.PI / 2 - 0.15, 0, 0]), ...glad(1.44, 0.16, 0.08, 0.05), ball(BLACK, 0.06, [0, 1.31, 0.18], [1, 1.1, 0.5]),
      // The other hand is up, with the count on it.
      ...along([[-0.24, 1.16, 0], [-0.46, 1.3, 0.04], [-0.46, 1.62, 0.1]], 6, [0.07, 0.055], VIOLET), ball(SKIN_DARK, 0.09, [-0.46, 1.68, 0.1]), ...upTo(5, (i) => [rod(SKIN_DARK, 0.022, 0.15, [-0.46 + (i - 2) * 0.05, 1.8 - Math.abs(i - 2) * 0.02, 0.1], [0, 0, -(i - 2) * 0.25])]),
      torus(SILVER, 0.21, 0.02, [0, 1.46, 0], [0, 0, 0], Math.PI), ball(SILVER, 0.055, [0.21, 1.42, 0]), ...along([[0.21, 1.4, 0.02], [0.2, 1.3, 0.14], [0.08, 1.28, 0.22]], 5, [0.014, 0.014], SILVER), ball(BLACK, 0.035, [0.07, 1.28, 0.23]),
    ],
    glow: [],
    arm: arm([0.26, 1.16, 0], VIOLET, SKIN_DARK, [rod(GOLD, 0.03, 0.72, [0, -0.52, 0.32], [Math.PI / 2, 0, 0]), ball(PINK, 0.09, [0, -0.52, 0.7])], 0.42),
  }),
  // It is as wide as it is tall, and most of it is not there.
  load_bearing_letter: () => ({
    rocks: true,
    solid: [
      torus(GOLD, 0.62, 0.27, [0, 1.06, 0], [0, 0, 0], TURN, 26), torus(PINK, 0.62, 0.09, [0, 1.06, 0.24], [0, 0, 0], TURN, 26), torus(GOLD_DARK, 0.9, 0.04, [0, 1.06, 0], [0, 0, 0], TURN, 26), torus(GOLD_DARK, 0.35, 0.035, [0, 1.06, 0], [0, 0, 0], TURN, 20),
      ...each(SIDES, (side) => [rod(GOLD_DARK, 0.09, 0.22, [side * 0.3, 0.17, 0]), ball(PINK, 0.17, [side * 0.32, 0.09, 0.1], [1, 0.65, 1.4]), ...along([[side * 0.86, 1.1, 0], [side * 1.0, 0.92, 0.14], [side * 0.92, 0.7, 0.34]], 6, [0.075, 0.06], GOLD_DARK), ball(WHITE, 0.14, [side * 0.92, 0.68, 0.36])]),
      ...glad(1.72, 0.24, 0.16, 0.115), ...smile(1.5, 0.3, 0.13), ...upTo(8, (i) => [ball(WHITE, 0.055, [Math.sin(i * 0.785 + 0.39) * 0.62, 1.06 + Math.cos(i * 0.785 + 0.39) * 0.62, 0.33], [1, 1, 0.5])].filter(() => i > 0 && i < 7)),
    ],
    glow: [],
  }),
  // They hold him down, or he holds them down. It changes.
  balloon_man: () => ({
    solid: [
      ...each(SIDES, (side) => [drum(CORAL_DARK, 0.1, 0.13, 0.44, [side * 0.14, 0.34, 0]), ball(BLACK, 0.17, [side * 0.16, 0.08, 0.1], [0.9, 0.55, 1.6])]),
      drum(CORAL, 0.25, 0.36, 0.72, [0, 0.86, 0]), ...each([0.64, 0.86, 1.08], (y) => [torus(CREAM, 0.36 - (y - 0.5) * 0.15, 0.035, [0, y, 0])]), torus(CREAM, 0.25, 0.07, [0, 1.24, 0]), ball(TURQUOISE, 0.08, [0, 1.12, 0.29]),
      ball(SKIN, 0.24, [0, 1.46, 0.02]), ball(CORAL, 0.07, [0, 1.44, 0.27]), ...glad(1.53, 0.19, 0.095, 0.06), ...smile(1.34, 0.21, 0.11), drum(BLACK, 0.2, 0.21, 0.2, [0.03, 1.74, -0.02], [0, 0, -0.14]), drum(BLACK, 0.3, 0.3, 0.035, [0.015, 1.65, -0.02], [0, 0, -0.14]), torus(CORAL, 0.21, 0.03, [0.02, 1.68, -0.02], [Math.PI / 2, 0.14, 0]),
      // The bunch, on his other side.
      ...along([[-0.28, 1.12, 0], [-0.46, 1.0, 0.1], [-0.5, 1.12, 0.2]], 5, [0.075, 0.06], CORAL), ball(WHITE, 0.09, [-0.5, 1.16, 0.2]), ...each([[-0.86, 2.1, 0.12, PINK, 0.27], [-0.4, 2.32, 0.16, TURQUOISE, 0.29], [-0.7, 2.5, -0.2, GOLD, 0.27], [-0.62, 1.98, 0.5, WHITE, 0.23]], ([x, y, z, color, size]) => [...balloon(color, [x, y, z], size), ...along([[-0.5, 1.18, 0.2], [(x - 0.5) / 2, (1.2 + y) / 2, z * 0.6 + 0.05], [x, y - size * 1.2, z]], 4, [0.012, 0.012], CREAM)]),
    ],
    glow: [],
    arm: arm([0.28, 1.14, 0], CORAL, WHITE, [...balloon(CORAL, [0, -0.5, 0.34], 0.17), ...balloon(CORAL, [0, -0.5, 0.62], 0.13)], 0.42),
  }),

  // ---- The stars -----------------------------------------------------------------
  // Mostly leg.
  nightly_hoofer: () => ({
    spins: true,
    solid: [
      ...each(SIDES, (side) => [rod(SKIN, 0.07, 0.86, [side * 0.13, 0.56, 0], [0, 0, side * 0.08]), ball(TURQUOISE_DARK, 0.1, [side * 0.17, 0.09, 0.07], [0.8, 0.7, 1.7]), torus(TURQUOISE_PALE, 0.085, 0.03, [side * 0.16, 0.2, 0])]),
      ball(TURQUOISE, 0.23, [0, 1.04, 0], [1, 0.8, 0.85]), drum(TURQUOISE, 0.23, 0.15, 0.4, [0, 1.28, 0]), ...upTo(14, (i) => [ball(WHITE, 0.03, [Math.sin(i * 2.4) * 0.215, 1.06 + i * 0.03, Math.cos(i * 2.4) * 0.2])]), rod(SKIN, 0.06, 0.12, [0, 1.52, 0]), ball(SKIN, 0.185, [0, 1.68, 0.01], [0.95, 1.08, 0.95]),
      ball(WINE, 0.2, [0, 1.75, -0.05], [1, 0.9, 1]), ...glad(1.71, 0.15, 0.075, 0.048), ...smile(1.59, 0.155, 0.085), drum(BLACK, 0.2, 0.175, 0.3, [0.05, 2.02, 0], [0, 0, -0.22]), drum(BLACK, 0.3, 0.3, 0.035, [0.02, 1.88, 0], [0, 0, -0.22]), torus(TURQUOISE, 0.18, 0.035, [0.026, 1.92, 0], [Math.PI / 2, 0.22, 0]),
      // A tail of feathers, that is wider than she is.
      ...upTo(9, (i) => { const turn = (i - 4) * 0.33; return [ball(i % 2 ? TURQUOISE_PALE : WHITE, 0.17, [Math.sin(turn) * 0.62, 1.08 + Math.cos(turn) * 0.56, -0.28], [0.6, 1.9, 0.35]), ball(TURQUOISE, 0.11, [Math.sin(turn) * 0.84, 1.08 + Math.cos(turn) * 0.78, -0.27], [1, 1, 0.5])]; }),
      ...along([[-0.23, 1.42, 0], [-0.5, 1.46, 0.08], [-0.72, 1.66, 0.16]], 6, [0.055, 0.045], SKIN), ball(WHITE, 0.08, [-0.74, 1.7, 0.17]),
    ],
    glow: [],
    arm: arm([0.24, 1.42, 0], SKIN, WHITE, [rod(BLACK, 0.03, 1.1, [0, -0.52, 0.3], [Math.PI / 2, 0, 0]), ball(WHITE, 0.06, [0, -0.52, 0.86]), ball(WHITE, 0.055, [0, -0.52, -0.26])], 0.44),
  }),
  // There is a great deal of her, and all of it breathes in.
  unabridged_soprano: () => ({
    solid: [
      dome(WINE, 0.74, [0, 0.03, 0], [1, 1.35, 1]), ...upTo(10, (i) => along([[Math.sin(i * 0.628) * 0.2, 0.98, Math.cos(i * 0.628) * 0.2], [Math.sin(i * 0.628) * 0.64, 0.56, Math.cos(i * 0.628) * 0.64], [Math.sin(i * 0.628) * 0.77, 0.06, Math.cos(i * 0.628) * 0.77]], 6, [0.05, 0.075], WINE_DARK)), torus(GOLD, 0.77, 0.055, [0, 0.07, 0]),
      ball(WINE, 0.38, [0, 1.16, 0], [1.02, 0.86, 0.86]), ball(SKIN, 0.3, [0, 1.34, 0.07], [1.1, 0.62, 0.8]), ...upTo(9, (i) => [ball(WHITE, 0.05, [Math.sin((i - 4) * 0.3) * 0.27, 1.38 - Math.cos((i - 4) * 0.3) * 0.1, 0.1 + Math.cos((i - 4) * 0.3) * 0.23])]),
      ball(SKIN, 0.235, [0, 1.66, 0.02]), ball(BLACK, 0.105, [0, 1.58, 0.2], [0.9, 1.25, 0.6]), torus(PINK, 0.1, 0.032, [0, 1.58, 0.23], [0, 0, 0]), ...each(SIDES, (side) => [box(BLACK, [0.1, 0.03, 0.04], [side * 0.09, 1.72, 0.215], [0, 0, side * -0.3]), ball(PINK, 0.05, [side * 0.16, 1.63, 0.16], [1, 0.8, 0.5])]),
      // The hair was carried in after her.
      ball(GOLD, 0.29, [0, 1.86, -0.1], [1.1, 0.95, 1]), ball(GOLD, 0.24, [0, 2.12, -0.1]), ball(GOLD, 0.15, [0, 2.34, -0.1]), ...each(SIDES, (side) => [ball(GOLD, 0.15, [side * 0.27, 1.72, -0.08], [0.8, 1.2, 1]), ball(GOLD, 0.11, [side * 0.29, 1.5, -0.06])]), ball(PINK, 0.1, [0.2, 2.02, 0.08]), ball(TURQUOISE, 0.06, [0.24, 2.03, 0.15]),
      ...along([[-0.36, 1.24, 0.02], [-0.66, 1.16, 0.14], [-0.82, 1.38, 0.3]], 6, [0.1, 0.065], SKIN), ball(WINE_DARK, 0.09, [-0.83, 1.42, 0.32]),
    ],
    glow: [],
    arm: arm([0.36, 1.26, 0.02], SKIN, WINE_DARK, [], 0.44),
  }),

  // ---- Bosses --------------------------------------------------------------------
  // The tall one says how it starts.
  the_warm_up: () => ({
    solid: [
      ...each(SIDES, (side) => [box(TURQUOISE_DARK, [0.15, 0.66, 0.17], [side * 0.11, 0.38, 0]), ball(BLACK, 0.13, [side * 0.12, 0.06, 0.07], [0.85, 0.55, 1.7])]),
      drum(TURQUOISE, 0.24, 0.2, 0.82, [0, 1.08, 0]), box(WHITE, [0.17, 0.5, 0.05], [0, 1.22, 0.2]), ...each(SIDES, (side) => [box(TURQUOISE_DARK, [0.09, 0.62, 0.05], [side * 0.12, 1.18, 0.2], [0, 0, side * 0.16]), cone(PINK, 0.1, 0.17, [side * 0.09, 1.47, 0.22], [0, 0, side * Math.PI / 2])]), ball(PINK_DARK, 0.05, [0, 1.47, 0.24]),
      rod(SKIN, 0.07, 0.24, [0, 1.6, 0]), ball(SKIN, 0.19, [0, 1.84, 0.01], [0.82, 1.4, 0.9]), ball(BLACK, 0.18, [0, 2.0, -0.06], [0.9, 1, 1]), ball(BLACK, 0.14, [0.03, 2.13, 0.05], [1, 0.6, 1.1]), ...glad(1.9, 0.14, 0.075, 0.055), ...smile(1.7, 0.145, 0.095, 0.5),
      ...along([[-0.24, 1.42, 0], [-0.52, 1.24, 0.1], [-0.5, 1.0, 0.36]], 6, [0.075, 0.06], TURQUOISE), ball(WHITE, 0.095, [-0.5, 0.98, 0.4]),
    ],
    glow: [],
    arm: arm([0.26, 1.42, 0], TURQUOISE, WHITE, [torus(GOLD, 0.15, 0.04, [0, -0.62, 1.1], [0, Math.PI / 2, 0], Math.PI), rod(GOLD, 0.04, 1.3, [0, -0.62, 0.46], [Math.PI / 2, 0, 0])], 0.56),
  }),
  // The round one says how it ends, and falls over it.
  rest_of_the_act: () => ({
    solid: [
      ...each(SIDES, (side) => [box(PINK_DARK, [0.24, 0.24, 0.26], [side * 0.2, 0.2, 0]), ball(BLACK, 0.17, [side * 0.21, 0.07, 0.12], [0.95, 0.55, 1.6])]),
      ball(PINK, 0.56, [0, 0.72, 0], [1.08, 0.92, 0.96]), torus(PINK_DARK, 0.585, 0.05, [0, 0.66, 0]), ...each([-0.32, 0.32], (x) => [ball(PINK_PALE, 0.13, [x, 0.86, 0.4], [1, 1, 0.4]), ball(PINK_PALE, 0.13, [x * 0.9, 0.52, 0.43], [1, 1, 0.4])]), ball(WHITE, 0.27, [0, 0.9, 0.36], [0.8, 1.05, 0.55]),
      ...each(SIDES, (side) => [cone(TURQUOISE, 0.15, 0.25, [side * 0.14, 1.14, 0.42], [0, 0, side * Math.PI / 2])]), ball(TURQUOISE_DARK, 0.075, [0, 1.14, 0.45]),
      ball(SKIN, 0.31, [0, 1.42, 0.04], [1.1, 0.92, 1]), ...glad(1.5, 0.28, 0.125, 0.08), ...smile(1.3, 0.29, 0.17, 0.5), ...each(SIDES, (side) => [ball(PINK, 0.07, [side * 0.24, 1.38, 0.24], [1, 0.8, 0.5]), ball(CORAL, 0.13, [side * 0.33, 1.52, -0.02])]), drum(PINK_DARK, 0.13, 0.14, 0.14, [0.08, 1.76, 0.02], [0, 0, -0.25]), drum(PINK_DARK, 0.21, 0.21, 0.03, [0.06, 1.69, 0.02], [0, 0, -0.25]),
      ...along([[-0.5, 0.96, 0.02], [-0.78, 0.86, 0.16], [-0.72, 0.72, 0.42]], 6, [0.11, 0.09], PINK), ball(WHITE, 0.13, [-0.72, 0.7, 0.45]),
    ],
    glow: [],
    // One finger, very large, and pointing.
    arm: { at: [0.52, 0.98, 0.02], solid: [rod(PINK, 0.1, 0.36, [0, -0.16, 0]), ball(TURQUOISE, 0.27, [0, -0.4, 0.2], [0.55, 1, 1.1]), rod(TURQUOISE, 0.1, 0.46, [0, -0.3, 0.6], [Math.PI / 2, 0, 0]), ball(TURQUOISE, 0.1, [0, -0.3, 0.84]), ball(TURQUOISE, 0.1, [0, -0.16, 0.2])] },
  }),
  // He has been looking forward to this. He means it, too.
  the_other_host: () => ({
    solid: [
      ...each(SIDES, (side) => [box(WHITE, [0.21, 0.52, 0.24], [side * 0.15, 0.32, 0]), ball(GOLD, 0.15, [side * 0.16, 0.07, 0.09], [0.95, 0.6, 1.6])]),
      drum(PINK, 0.43, 0.38, 0.66, [0, 0.94, 0]), ball(PINK, 0.45, [0, 1.22, 0], [1.08, 0.62, 0.82]), drum(PINK_DARK, 0.4, 0.44, 0.09, [0, 0.62, 0]), box(WHITE, [0.24, 0.56, 0.06], [0, 1.04, 0.365], [-0.08, 0, 0]), ...each(SIDES, (side) => [box(TURQUOISE, [0.16, 0.62, 0.06], [side * 0.18, 1.06, 0.37], [-0.08, 0, side * 0.2]), box(TURQUOISE_DARK, [0.17, 0.05, 0.065], [side * 0.2, 1.24, 0.385], [0, 0, side * 0.5]), ball(GOLD, 0.17, [side * 0.47, 1.32, 0], [1.2, 0.45, 1.1])]),
      ...each(SIDES, (side) => [cone(GOLD, 0.13, 0.22, [side * 0.12, 1.37, 0.36], [0, 0, side * Math.PI / 2])]), ball(GOLD_DARK, 0.065, [0, 1.37, 0.39]), ...star(GOLD, 0.12, [-0.3, 1.14, 0.42]),
      ball(SKIN, 0.31, [0, 1.68, 0.02], [1, 1.05, 0.95]), ball(SKIN, 0.17, [0, 1.5, 0.12], [1.3, 0.7, 0.9]), ...glad(1.76, 0.25, 0.115, 0.072), ball(BLACK, 0.2, [0, 1.56, 0.24], [1.05, 0.52, 0.42]), box(WHITE, [0.32, 0.085, 0.05], [0, 1.6, 0.325]), box(WHITE, [0.24, 0.05, 0.05], [0, 1.51, 0.32]), ...each(SIDES, (side) => [box(GOLD_DARK, [0.14, 0.035, 0.04], [side * 0.12, 1.89, 0.27], [0, 0, side * -0.25])]),
      // The hair goes up, and then on.
      ball(GOLD, 0.32, [0, 1.92, -0.07], [1.04, 0.72, 1]), ball(GOLD, 0.24, [0.02, 2.1, 0.12], [1.35, 0.7, 1]), ball(CREAM, 0.13, [0.1, 2.18, 0.22], [1.7, 0.5, 0.8]), ...each(SIDES, (side) => [ball(GOLD, 0.11, [side * 0.29, 1.72, -0.02], [0.6, 1.3, 1])]),
      // One arm is out, for you.
      ...along([[-0.44, 1.26, 0.02], [-0.8, 1.2, 0.2], [-1.0, 1.42, 0.46]], 7, [0.13, 0.1], PINK), torus(WHITE, 0.1, 0.035, [-0.97, 1.38, 0.42], [0.8, 0.5, 0]), ball(WHITE, 0.14, [-1.03, 1.47, 0.52]), ...upTo(4, (i) => [rod(WHITE, 0.034, 0.17, [-1.12 + i * 0.06, 1.62, 0.57], [0.2, 0, 0.3 - i * 0.2])]),
    ],
    glow: [],
    arm: arm([0.46, 1.28, 0.02], PINK, WHITE, [ball(SILVER, 0.11, [0, -0.6, 0.34]), rod(BLACK, 0.05, 0.34, [0, -0.6, 0.12], [Math.PI / 2, 0, 0])], 0.5),
  }),
};

// ---- What stands on the stage ------------------------------------------------------

/** A custard pie, on its way down, a metre of it for each metre of its mark. */
export const custardPie = () => merged([drum(GOLD_DARK, 0.5, 0.38, 0.16, [0, 0.1, 0]), ball(0xffe27a, 0.46, [0, 0.18, 0], [1, 0.42, 1]), ...upTo(8, (i) => [ball(WHITE, 0.12, [Math.sin(i * 0.785) * 0.36, 0.26, Math.cos(i * 0.785) * 0.36])]), ball(CORAL, 0.1, [0, 0.42, 0])]);

/** The four things on the Wheel, each a shape of its own, facing +z with their middle at the origin: in the order of WHEEL in otherHost.js. */
const PRIZES = [
  // Refreshments: a tall glass with a straw in it.
  () => [drum(TURQUOISE, 0.17, 0.12, 0.34, [0, -0.02, 0.06]), box(WHITE, [0.045, 0.34, 0.045], [0.07, 0.24, 0.06], [0, 0, -0.3]), ball(CORAL, 0.08, [-0.1, 0.18, 0.1])],
  // Custard: a pie, from the side it arrives by.
  () => [paint(new THREE.CylinderGeometry(0.24, 0.24, 0.08, 16), GOLD_DARK, [0, 0, 0.04], [Math.PI / 2, 0, 0]), ball(0xffe27a, 0.19, [0, 0, 0.08], [1, 1, 0.4]), ball(CORAL, 0.06, [0, 0, 0.17])],
  // Once more, with feeling: a star.
  () => star(GOLD, 0.27, [0, 0, 0.07]),
  // The bucket.
  () => [drum(VIOLET, 0.21, 0.14, 0.3, [0, -0.04, 0.06]), torus(WHITE, 0.17, 0.02, [0, 0.1, 0.06], [0, 0, 0], Math.PI), ball(0x7ac8ff, 0.09, [0, -0.27, 0.1], [0.8, 1.2, 0.6])],
];
export const prize = (at) => merged(PRIZES[at]());

/** The Wheel, facing +z, its middle at the origin: quarter `i` of it is on top once it has gone `i` quarters round. */
export const theWheel = () => merged([
  paint(new THREE.CylinderGeometry(1.12, 1.12, 0.12, 40), GOLD_DARK, [0, 0, -0.02], [Math.PI / 2, 0, 0]),
  ...upTo(4, (i) => {
    const middle = -i * (Math.PI / 2);
    const quarter = paint(new THREE.CircleGeometry(1.02, 12, Math.PI / 4 + middle, Math.PI / 2), [CREAM, PINK, CREAM, PINK][i], [0, 0, 0.05]);
    const icon = PRIZES[i]();
    const out = new THREE.Matrix4().makeTranslation(0, 0.62, 0.06).premultiply(new THREE.Matrix4().makeRotationZ(middle)).multiply(new THREE.Matrix4().makeScale(1.15, 1.15, 1));
    for (const piece of icon) piece.applyMatrix4(out);
    return [quarter, ...icon];
  }),
  ...upTo(4, (i) => [box(GOLD_DARK, [0.05, 1.02, 0.04], [Math.sin(i * (Math.PI / 2) + Math.PI / 4) * 0.51, Math.cos(i * (Math.PI / 2) + Math.PI / 4) * 0.51, 0.06], [0, 0, -i * (Math.PI / 2) - Math.PI / 4])]),
  ...upTo(16, (i) => [ball(i % 2 ? WHITE : TURQUOISE, 0.06, [Math.sin(i * 0.3927) * 1.07, Math.cos(i * 0.3927) * 1.07, 0.05])]), ball(TURQUOISE, 0.16, [0, 0, 0.08], [1, 1, 0.6]),
]);
/** What holds the Wheel, with the pointer over it and the board of the dial over that. The middle of the Wheel is at WHEEL_UP. */
export const WHEEL_UP = 1.45;
export const wheelStand = () => merged([
  ...each(SIDES, (side) => [rod(TURQUOISE_DARK, 0.08, 3.1, [side * 1.3, 1.55, -0.12]), ball(PINK, 0.18, [side * 1.3, 0.12, -0.12], [1.3, 0.6, 1.3])]), box(TURQUOISE_DARK, [2.7, 0.12, 0.12], [0, 0.16, -0.12]),
  cone(CORAL, 0.15, 0.32, [0, WHEEL_UP + 1.2, 0.1], [Math.PI, 0, 0]), box(BLACK, [3.5, 0.98, 0.12], [0, 3.36, -0.12]), box(TURQUOISE_DARK, [3.62, 0.09, 0.18], [0, 3.88, -0.1]), box(TURQUOISE_DARK, [3.62, 0.09, 0.18], [0, 2.86, -0.1]), ...each(SIDES, (side) => [box(TURQUOISE_DARK, [0.09, 1.1, 0.18], [side * 1.8, 3.37, -0.1])]),
]);
/** A lamp of the dial: his are hearts, and yours are stars. */
export const hisLamp = () => merged([...each(SIDES, (side) => [ball(PINK, 0.125, [side * 0.085, 0.05, 0], [1, 1, 0.5])]), cone(PINK, 0.19, 0.27, [0, -0.11, 0], [Math.PI, 0, 0])]);
export const yourLamp = () => merged(star(GOLD, 0.26, [0, 0, 0]));
