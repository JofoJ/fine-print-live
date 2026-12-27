// The monsters of Holding Over, as painted shapes, in the way of officeFigures.js. The Receiver's people
// wear its red ribbon, whoever they were before; the show's machine and the Loose Ribbon need no telling.

import * as THREE from 'three';
import { arm, eyes, worker } from './officeFigures.js';
import { ball, box, cone, paint, rod } from './paint.js';
import { along } from './undertowFigures.js';

const RIBBON = 0xd2384c;
const RIBBON_DARK = 0x8e2434;
const FEATHER = 0xf0ece0;
const FEATHER_DARK = 0xc4beac;
const BEAK = 0xf09a34;
const BRASS = 0xd8a84c;
const BLACK = 0x15161c;
const CHARCOAL = 0x2a2c36;
const PAPER = 0xf4eedd;
const INK = 0x3a3c48;
const TURNIP = 0x9a4a8a;
const ROOT = 0xeae0cc;
const LEAF = 0x5a9a44;
const LEAF_DARK = 0x3e7434;
const SOIL = 0x5a4030;
const CRATE = 0xa8794a;
const CRATE_DARK = 0x7a5432;
const HIDE = 0x8a9a6c;
const HIDE_DARK = 0x66744e;
const LIVERY = 0x2c4a86;
const LIVERY_DARK = 0x1e3260;
const GHOST = 0xc4dcf4;
const GLOVE = 0xf6f4ee;
const COAT = 0x3a2c40;
const COAT_DARK = 0x281e2e;
const LIT = 0x9ae0ff;
const RED = 0xff5a5a;
const AMBER = 0xffc04a;

const each = (list, part) => list.flatMap(part);
const upTo = (count, part) => Array.from({ length: count }, (_, i) => i).flatMap(part);
const torus = (color, radius, tube, at, turn = [Math.PI / 2, 0, 0], arc = Math.PI * 2, sides = 18) => paint(new THREE.TorusGeometry(radius, tube, 6, sides, arc), color, at, turn);
const drum = (color, top, bottom, height, at, turn, sides = 14) => paint(new THREE.CylinderGeometry(top, bottom, height, sides), color, at, turn);
const ACROSS = [0, 0, Math.PI / 2];

/** A flat bow, with its knot at a point. */
const bow = ([x, y, z], size = 1, color = RIBBON) => [
  ball(color, 0.055 * size, [x, y, z]),
  ...each([-1, 1], (side) => [ball(color, 0.1 * size, [x + side * 0.11 * size, y + 0.03 * size, z], [1.1, 0.72, 0.36]), box(RIBBON_DARK, [0.05 * size, 0.2 * size, 0.02 * size], [x + side * 0.05 * size, y - 0.12 * size, z], [0, 0, side * 0.35])]),
];

/** A length of ribbon on its edge along a line of points, `wide` across. */
function band(points, count, wide, color) {
  const curve = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point)));
  return upTo(count, (i) => {
    const [from, to] = [curve.getPointAt(i / count), curve.getPointAt((i + 1) / count)];
    const flat = Math.hypot(to.x - from.x, to.z - from.z);
    const length = from.distanceTo(to) * 1.12;
    const geometry = new THREE.BoxGeometry(0.03, wide, length).rotateX(-Math.atan2(to.y - from.y, flat)).rotateY(Math.atan2(to.x - from.x, to.z - from.z));
    const middle = from.add(to).multiplyScalar(0.5);
    return [paint(geometry, typeof color === 'function' ? color(i) : color, [middle.x, middle.y, middle.z])];
  });
}

/** An open white glove at the end of a sleeve, its fingers this way up. */
const glove = ([x, y, z], turn = 0, size = 1) => [
  ball(GLOVE, 0.085 * size, [x, y, z], [1, 1.15, 0.6]),
  ...upTo(4, (i) => [box(GLOVE, [0.028 * size, 0.13 * size, 0.032 * size], [x + (i - 1.5) * 0.04 * size + Math.sin(turn) * -0.1 * size, y + Math.cos(turn) * 0.12 * size, z], [0, 0, turn + (1.5 - i) * 0.12])]),
];

export const HOLDING_FIGURES = {
  // It has a badge. Nothing about it needed one.
  deputized_goose: () => ({
    solid: [
      ball(FEATHER, 0.36, [0, 0.56, -0.12], [0.86, 0.82, 1.25]), cone(FEATHER_DARK, 0.17, 0.42, [0, 0.72, -0.6], [-1.15, 0, 0]),
      ...each([-1, 1], (side) => [ball(FEATHER_DARK, 0.26, [side * 0.27, 0.62, -0.16], [0.4, 0.78, 1.3]), rod(BEAK, 0.035, 0.32, [side * 0.13, 0.18, -0.06]), box(BEAK, [0.17, 0.035, 0.26], [side * 0.13, 0.03, 0.03])]),
      ...along([[0, 0.72, 0.2], [0, 1.02, 0.36], [0, 1.32, 0.22], [0, 1.52, 0.26]], 12, [0.15, 0.09], FEATHER), ball(FEATHER, 0.15, [0, 1.56, 0.3], [0.9, 0.9, 1.15]),
      cone(BEAK, 0.075, 0.26, [0, 1.53, 0.54], [Math.PI / 2, 0, 0]), box(0xb86a1c, [0.09, 0.012, 0.18], [0, 1.505, 0.53]),
      // The cap that came with the badge, a size too small.
      drum(LIVERY_DARK, 0.13, 0.1, 0.09, [0, 1.71, 0.25]), box(BLACK, [0.17, 0.02, 0.1], [0, 1.67, 0.37], [0.25, 0, 0]),
      ...band([[-0.24, 0.92, 0.12], [-0.06, 0.78, 0.36], [0.16, 0.56, 0.32], [0.3, 0.44, 0.06]], 8, 0.09, RIBBON),
    ],
    glow: [...eyes(RED, 1.6, 0.41, 0.1, 0.03), ball(BRASS, 0.075, [0.02, 0.76, 0.4], [1, 1, 0.4]), ball(BRASS, 0.03, [0, 1.72, 0.37])],
  }),
  // The label says turnip. The face was there all the time.
  misfiled_turnip: () => ({
    solid: [
      ball(TURNIP, 0.42, [0, 0.76, 0], [1, 0.82, 0.96]), ball(ROOT, 0.405, [0, 0.62, 0], [0.98, 0.84, 0.94]), cone(ROOT, 0.2, 0.36, [0, 0.24, 0], [Math.PI, 0, 0]),
      // What it stands on, and holds on with.
      ...each([-1, 1], (side) => [...along([[side * 0.1, 0.32, 0], [side * 0.22, 0.16, 0.05], [side * 0.26, 0.03, 0.14]], 6, [0.07, 0.03], ROOT), ...along([[side * 0.36, 0.66, 0.02], [side * 0.58, 0.72, 0.14], [side * 0.62, 0.95, 0.2]], 7, [0.06, 0.025], ROOT), ...along([[side * 0.58, 0.78, 0.15], [side * 0.72, 0.84, 0.2]], 3, [0.03, 0.015], ROOT)]),
      ...upTo(6, (i) => [box(i % 2 ? LEAF : LEAF_DARK, [0.15, 0.56, 0.025], [Math.sin(i * 1.05) * 0.14, 1.32, Math.cos(i * 1.05) * 0.14], [Math.cos(i * 1.05) * 0.42, i * 1.05, -Math.sin(i * 1.05) * 0.42])]),
      ball(0x2a1420, 0.13, [0, 0.62, 0.36], [0.85, 1.25, 0.4]), ...each([-0.05, 0.05], (x) => [box(ROOT, [0.045, 0.05, 0.03], [x, 0.74, 0.41])]), ...each([-1, 1], (side) => [box(RIBBON_DARK, [0.17, 0.035, 0.04], [side * 0.15, 0.97, 0.33], [0, 0, side * 0.45])]),
      box(PAPER, [0.17, 0.12, 0.015], [0.32, 1.06, 0.2], [0, 0.5, -0.3]), box(RIBBON, [0.02, 0.14, 0.02], [0.24, 1.14, 0.14], [0, 0, 0.7]),
    ],
    glow: eyes(AMBER, 0.86, 0.36, 0.14, 0.05),
    folded: [
      drum(SOIL, 0.34, 0.52, 0.12, [0, 0.05, 0], undefined, 11), ball(SOIL, 0.12, [0.36, 0.06, 0.2]), ball(SOIL, 0.09, [-0.38, 0.05, -0.12]), ball(TURNIP, 0.27, [0, 0.08, 0], [1, 0.62, 1]),
      ...upTo(6, (i) => [box(i % 2 ? LEAF : LEAF_DARK, [0.14, 0.46, 0.025], [Math.sin(i * 1.05) * 0.15, 0.42, Math.cos(i * 1.05) * 0.15], [Math.cos(i * 1.05) * 0.55, i * 1.05, -Math.sin(i * 1.05) * 0.55])]),
      rod(CRATE_DARK, 0.018, 0.4, [0.42, 0.2, 0.16]), box(PAPER, [0.26, 0.15, 0.02], [0.42, 0.4, 0.17]),
    ],
  }),
  // Everything on its back is somebody's.
  careful_porter: () => ({
    solid: [
      ...worker({ skin: 0xc99a74, hair: 0x5a4a3c, top: 0x6a5038, legs: 0x3e3a34, tall: 1.08, wide: 1.3 }),
      box(PAPER, [0.44, 0.62, 0.02], [0, 0.78, 0.185]), box(RIBBON, [0.62, 0.07, 0.38], [0, 1.0, 0]), drum(0x4a4238, 0.2, 0.22, 0.12, [0, 1.63, -0.01]), box(0x4a4238, [0.3, 0.025, 0.16], [0, 1.58, 0.2]), box(0x6a4a34, [0.2, 0.06, 0.06], [0, 1.4, 0.17]),
      // The load, which goes up a good way past its hat.
      box(CRATE, [0.74, 0.52, 0.46], [0, 0.98, -0.44]), ...each([0.78, 1.18], (y) => [box(CRATE_DARK, [0.78, 0.06, 0.5], [0, y, -0.44])]), box(0x7a8aa0, [0.56, 0.4, 0.4], [0.05, 1.46, -0.42], [0, 0.18, 0]), box(BRASS, [0.12, 0.05, 0.02], [0.02, 1.6, -0.2], [0, 0.18, 0]),
      drum(0x8a5a6a, 0.2, 0.2, 0.26, [-0.08, 1.8, -0.42]), drum(CRATE, 0.13, 0.09, 0.2, [-0.08, 2.02, -0.42]), ball(LEAF, 0.16, [-0.08, 2.2, -0.42], [1, 0.8, 1]),
      ...each([-0.3, 0.3], (x) => [box(RIBBON_DARK, [0.05, 1.12, 0.03], [x, 1.18, -0.2])]), ...bow([0.3, 1.62, -0.19], 0.9),
    ],
    glow: eyes(AMBER, 1.47, 0.17, 0.07, 0.03),
    arm: arm([0.4, 1.22, 0], 0x6a5038, GLOVE, [box(CRATE, [0.3, 0.24, 0.26], [0, -0.6, 0.18]), box(RIBBON, [0.31, 0.04, 0.27], [0, -0.6, 0.18]), box(RIBBON, [0.04, 0.25, 0.27], [0, -0.6, 0.18])], 0.52),
  }),
  // A hat, a long coat, and a number. They are never the same number, and it is never yours.
  next_in_line: () => ({
    solid: [
      ...worker({ skin: 0xb9a08c, hair: 0x3a3230, top: 0x5c6a72, legs: 0x3a434a, tall: 1.05, wide: 0.94 }),
      drum(0x5c6a72, 0.2, 0.31, 0.62, [0, 0.52, -0.01], undefined, 10), ...each([1.08, 0.92, 0.76], (y) => [ball(BRASS, 0.02, [0, y, 0.15])]), box(RIBBON, [0.1, 0.48, 0.02], [-0.16, 0.96, 0.145], [0, 0, -0.1]),
      drum(BLACK, 0.27, 0.27, 0.025, [0, 1.52, 0]), ball(BLACK, 0.185, [0, 1.56, 0], [1, 0.95, 1]), torus(RIBBON, 0.175, 0.022, [0, 1.56, 0]), box(0x3a3230, [0.15, 0.035, 0.03], [0, 1.33, 0.165]),
      box(CRATE_DARK, [0.36, 0.26, 0.12], [-0.33, 0.42, 0.14]), torus(BLACK, 0.06, 0.014, [-0.33, 0.57, 0.14], [0, 0, 0], Math.PI),
    ],
    glow: [...eyes(RED, 1.42, 0.155, 0.06, 0.026)],
    arm: arm([0.27, 1.14, 0], 0x5c6a72, GLOVE, [box(PAPER, [0.3, 0.38, 0.02], [0.02, -0.56, 0.2], [-0.25, 0, 0]), box(RIBBON, [0.04, 0.2, 0.012], [-0.05, -0.55, 0.215], [-0.25, 0, 0]), box(RIBBON, [0.12, 0.035, 0.012], [0.08, -0.465, 0.195], [-0.25, 0, 0]), box(RIBBON, [0.035, 0.18, 0.012], [0.09, -0.56, 0.217], [-0.25, 0, -0.3])]),
  }),
  // Two panes and one page. It is lit from inside, and the words go up it whether they are read or not.
  the_autocue: () => ({
    solid: [
      ...upTo(3, (i) => [rod(CHARCOAL, 0.035, 0.96, [Math.sin(i * 2.094) * 0.27, 0.44, Math.cos(i * 2.094) * 0.27], [Math.cos(i * 2.094) * -0.52, 0, Math.sin(i * 2.094) * 0.52]), drum(BLACK, 0.08, 0.08, 0.06, [Math.sin(i * 2.094) * 0.5, 0.08, Math.cos(i * 2.094) * 0.5], ACROSS)]),
      rod(0x8a929c, 0.055, 0.7, [0, 0.98, 0]), box(CHARCOAL, [0.34, 0.12, 0.3], [0, 1.22, 0]), box(BLACK, [0.36, 0.34, 0.6], [0, 1.52, -0.2]), rod(0x8a929c, 0.1, 0.12, [0, 1.52, 0.14], [Math.PI / 2, 0, 0]),
      // The hood the page is read under, and two reels like ears.
      box(CHARCOAL, [0.98, 0.72, 0.05], [0, 1.56, 0.36], [-0.14, 0, 0]), box(BLACK, [1.04, 0.05, 0.36], [0, 1.96, 0.42], [0.1, 0, 0]), ...each([-1, 1], (side) => [box(BLACK, [0.05, 0.74, 0.3], [side * 0.51, 1.57, 0.44]), drum(0x8a929c, 0.17, 0.17, 0.06, [side * 0.17, 1.84, -0.24], ACROSS), torus(BLACK, 0.17, 0.02, [side * 0.21, 1.84, -0.24], [0, Math.PI / 2, 0])]),
      ...along([[0, 1.4, -0.48], [0.2, 0.9, -0.6], [0.12, 0.3, -0.44], [0.3, 0.04, -0.56]], 10, [0.03, 0.03], BLACK),
    ],
    glow: [
      ...upTo(5, (i) => [box(i === 2 ? AMBER : LIT, [[0.7, 0.54, 0.74, 0.44, 0.62][i], 0.05, 0.012], [[-0.03, -0.11, 0, -0.16, -0.07][i], 1.8 - i * 0.115, 0.425 - i * 0.016], [-0.14, 0, 0])]),
      ball(RED, 0.045, [0.4, 2.02, 0.5]), ...eyes(LIT, 1.52, 0.205, 0.0, 0.05).slice(0, 1),
    ],
  }),
  // It has brought flowers. It always brings flowers.
  sincere_regret: () => ({
    solid: [
      ...each([-1, 1], (side) => [drum(CHARCOAL, 0.19, 0.17, 0.5, [side * 0.24, 0.3, 0]), box(BLACK, [0.27, 0.13, 0.42], [side * 0.25, 0.07, 0.06])]),
      ball(CHARCOAL, 0.56, [0, 0.94, 0], [1.06, 0.94, 0.86]), ball(PAPER, 0.4, [0, 0.98, 0.2], [0.72, 1, 0.75]), box(BLACK, [0.11, 0.46, 0.03], [0, 0.95, 0.5], [0.06, 0, 0]), ...each([-1, 1], (side) => [ball(BLACK, 0.09, [side * 0.09, 1.22, 0.47], [1, 0.62, 0.5]), ball(CHARCOAL, 0.27, [side * 0.52, 1.24, 0], [1, 0.9, 0.95])]),
      // The head hangs. It has practised.
      ball(HIDE, 0.32, [0, 1.52, 0.2], [1, 0.95, 0.95]), ball(HIDE_DARK, 0.2, [0, 1.42, 0.38], [1.15, 0.6, 0.8]), ball(HIDE_DARK, 0.075, [0, 1.52, 0.51]), ...each([-1, 1], (side) => [ball(HIDE, 0.11, [side * 0.35, 1.56, 0.16], [0.6, 1.2, 0.7]), cone(PAPER, 0.045, 0.14, [side * 0.13, 1.44, 0.52]), box(HIDE_DARK, [0.17, 0.05, 0.07], [side * 0.13, 1.68, 0.44], [0, 0, side * -0.42])]),
      ball(0x3a3a2c, 0.15, [0, 1.8, 0.1], [1.4, 0.4, 1.1]),
      // The other hand has the hat off, and holds it over where a heart would be.
      ...along([[-0.6, 1.2, 0.04], [-0.76, 0.9, 0.2], [-0.42, 0.86, 0.5]], 8, [0.15, 0.12], CHARCOAL), ball(HIDE, 0.13, [-0.36, 0.88, 0.54]), drum(BLACK, 0.17, 0.17, 0.24, [-0.24, 0.94, 0.6], [1.35, 0, 0]), drum(BLACK, 0.27, 0.27, 0.03, [-0.24, 0.92, 0.5], [1.35, 0, 0]), torus(RIBBON, 0.172, 0.022, [-0.24, 0.93, 0.54], [-0.2, 0, 0]),
    ],
    glow: [...eyes(AMBER, 1.59, 0.475, 0.12, 0.034), ball(LIT, 0.034, [0.15, 1.49, 0.49], [0.8, 1.5, 0.8])],
    arm: arm([0.62, 1.28, 0.04], CHARCOAL, HIDE, [
      ball(CHARCOAL, 0.15, [0, -0.2, 0], [1, 1.5, 1]), ball(HIDE, 0.14, [0, -0.62, 0.02]), cone(PAPER, 0.2, 0.42, [0, -0.52, 0.24], [Math.PI - 0.5, 0, 0]),
      ...upTo(7, (i) => [ball([RIBBON, 0xf0c04a, 0xe08ab0][i % 3], 0.085, [Math.sin(i * 0.9) * (i ? 0.14 : 0), -0.26 + (i % 2) * 0.05, 0.38 + Math.cos(i * 0.9) * (i ? 0.13 : 0)]), box(LEAF, [0.05, 0.2, 0.02], [Math.sin(i * 0.9 + 0.4) * 0.17, -0.33, 0.32 + Math.cos(i * 0.9 + 0.4) * 0.14], [0.3, i * 0.9, 0])]),
    ], 0.56),
  }),
  // It rears as a bow does that somebody has pulled one end of.
  loose_ribbon: () => ({
    solid: [
      ...band([[-0.62, 0.1, -0.42], [-0.2, 0.1, -0.6], [0.42, 0.1, -0.34], [0.52, 0.12, 0.22], [0.06, 0.14, 0.46], [-0.42, 0.18, 0.2], [-0.34, 0.24, -0.26], [0.16, 0.34, -0.36], [0.36, 0.56, 0], [0.04, 0.82, 0.22], [-0.24, 1.08, 0], [0, 1.34, -0.14], [0.04, 1.56, 0.12]], 56, 0.2, (i) => (i % 8 < 5 ? RIBBON : PAPER)),
      ball(RIBBON_DARK, 0.13, [0.04, 1.6, 0.2]), ...each([-1, 1], (side) => [ball(RIBBON, 0.24, [0.04 + side * 0.27, 1.72, 0.14], [1.15, 0.72, 0.42]), ball(RIBBON_DARK, 0.13, [0.04 + side * 0.29, 1.72, 0.2], [1.15, 0.6, 0.42]), ...band([[0.04 + side * 0.06, 1.54, 0.26], [0.04 + side * 0.2, 1.3, 0.42], [0.04 + side * 0.16, 1.06, 0.36], [0.04 + side * 0.34, 0.86, 0.5]], 9, 0.12, RIBBON), cone(PAPER, 0.07, 0.16, [0.04 + side * 0.36, 0.8, 0.52], [Math.PI, 0, side * 0.3])]),
    ],
    glow: [...eyes(AMBER, 1.63, 0.325, 0.065, 0.032).map((geometry) => geometry.translate(0.04, 0, 0))],
  }),
  // The coat has one owner at a time. The other has a hand on it already.
  second_in_possession: () => ({
    solid: [
      drum(LIVERY, 0.25, 0.44, 0.92, [0, 0.62, 0], undefined, 12), box(LIVERY, [0.6, 0.5, 0.36], [0, 1.16, 0]), box(PAPER, [0.2, 0.42, 0.02], [0, 1.16, 0.185]), ...each([-1, 1], (side) => [ball(BRASS, 0.13, [side * 0.35, 1.38, 0], [1.2, 0.5, 1.1]), ...upTo(4, (i) => [ball(BRASS, 0.027, [side * 0.16, 1.32 - i * 0.15, 0.19])]), box(LIVERY_DARK, [0.14, 0.74, 0.06], [side * 0.28, 0.56, -0.3], [0.24, 0, side * 0.14])]),
      ...bow([0, 1.36, 0.22], 0.8), box(LIVERY, [0.15, 0.5, 0.17], [-0.4, 1.12, 0.12], [-0.5, 0, -0.18]), ...glove([-0.46, 0.92, 0.3], 0.3, 0.95),
      // The one who has it, and his hat.
      ball(GHOST, 0.2, [0, 1.62, 0.02], [0.95, 1.15, 0.95]), box(LIVERY_DARK, [0.52, 0.06, 0.4], [0, 1.82, 0], [0.05, 0, 0]), ball(LIVERY_DARK, 0.18, [0, 1.86, 0], [1, 0.7, 1]), torus(BRASS, 0.22, 0.018, [0, 1.84, 0]),
      // The one who is next, over his shoulder, in a hat just like it.
      ball(GHOST, 0.18, [0.44, 2.0, -0.2], [0.95, 1.15, 0.95]), ...along([[0.44, 1.92, -0.2], [0.42, 1.66, -0.32], [0.26, 1.36, -0.4], [0.32, 1.0, -0.5]], 9, [0.16, 0.03], GHOST), box(LIVERY_DARK, [0.46, 0.055, 0.36], [0.44, 2.18, -0.22], [0.05, -0.2, -0.12]), ball(LIVERY_DARK, 0.16, [0.44, 2.22, -0.22], [1, 0.7, 1]), ...glove([0.24, 1.46, 0.05], 1.2, 0.85), ...along([[0.42, 1.78, -0.2], [0.44, 1.58, -0.02], [0.28, 1.47, 0.04]], 5, [0.05, 0.04], GHOST),
    ],
    glow: [...eyes(LIT, 1.64, 0.2, 0.075, 0.036), ball(AMBER, 0.034, [0.37, 2.02, -0.025]), ball(AMBER, 0.034, [0.51, 2.02, -0.025]), box(LIT, [0.1, 0.02, 0.02], [0, 1.53, 0.2])],
    arm: arm([0.4, 1.36, 0.02], LIVERY, GLOVE, [box(BRASS, [0.14, 0.05, 0.16], [0, -0.42, 0]), rod(CRATE_DARK, 0.035, 1.1, [0, -0.5, 0.2], [0.35, 0, 0]), ball(BRASS, 0.075, [0, 0.03, 0.39]), drum(BRASS, 0.05, 0.02, 0.1, [0, -1.0, 0.02])]),
  }),
  // Tall, a coat, a clipboard. Everything else about it is hands.
  the_receiver: () => ({
    solid: [
      drum(COAT, 0.24, 0.4, 1.12, [0, 0.62, 0], undefined, 12), box(COAT, [0.56, 0.62, 0.34], [0, 1.4, 0]), box(COAT_DARK, [0.03, 1.4, 0.02], [0, 0.88, 0.32], [-0.13, 0, 0]), ...each([-1, 1], (side) => [ball(COAT, 0.15, [side * 0.29, 1.66, 0], [1.1, 0.8, 1]), box(COAT_DARK, [0.13, 0.42, 0.03], [side * 0.1, 1.48, 0.18], [0, 0, side * 0.28]), box(BLACK, [0.17, 0.08, 0.32], [side * 0.13, 0.04, 0.12])]),
      box(PAPER, [0.12, 0.3, 0.02], [0, 1.56, 0.178]), ...bow([0, 1.68, 0.2], 0.75), ball(RIBBON, 0.09, [-0.2, 1.5, 0.19], [1, 1, 0.4]), ...each([-0.03, 0.03], (x) => [box(RIBBON, [0.04, 0.2, 0.015], [-0.2 + x, 1.36, 0.19], [0, 0, x * 5])]),
      rod(0xe4dccc, 0.075, 0.2, [0, 1.8, 0]), ball(0xe4dccc, 0.18, [0, 2.0, 0.02], [0.86, 1.28, 0.9]), drum(BLACK, 0.17, 0.155, 0.34, [0, 2.36, 0]), drum(BLACK, 0.29, 0.29, 0.03, [0, 2.2, 0]), torus(RIBBON, 0.162, 0.03, [0, 2.24, 0]), ...each([-1, 1], (side) => [box(0x8a8478, [0.09, 0.018, 0.02], [side * 0.065, 2.1, 0.17], [0, 0, side * 0.18])]),
      // The hands. Each comes out of the back of the coat and has been asked not to touch.
      ...each([-1, 1], (side) => each([[[0.44, 1.86], [0.74, 2.1], [0.84, 2.34], 0.1], [[0.52, 1.52], [0.8, 1.6], [0.88, 1.86], 0.3], [[0.5, 1.2], [0.76, 1.08], [0.86, 1.26], 0.6], [[0.44, 0.9], [0.64, 0.62], [0.8, 0.66], 1.1]], ([a, b, c, turn]) => [
        ...along([[side * 0.16, 1.45, -0.14], [side * a[0], a[1], -0.24], [side * b[0], b[1], -0.1], [side * c[0], c[1], 0.02]], 9, [0.07, 0.05], COAT_DARK), drum(PAPER, 0.06, 0.06, 0.04, [side * c[0], c[1] - 0.01, 0.02], [0, 0, side * -turn]), ...glove([side * (c[0] + Math.sin(turn) * 0.09), c[1] + Math.cos(turn) * 0.09, 0.02], side * -turn, 0.95),
      ])),
      box(COAT, [0.12, 0.5, 0.14], [-0.34, 1.42, 0.12], [-0.6, 0, -0.1]), box(COAT, [0.12, 0.12, 0.4], [-0.3, 1.2, 0.36], [0, 0.5, 0]), box(CRATE_DARK, [0.34, 0.46, 0.03], [-0.12, 1.28, 0.52], [-0.45, 0, 0]), box(PAPER, [0.29, 0.38, 0.01], [-0.12, 1.29, 0.54], [-0.45, 0, 0]), box(BRASS, [0.14, 0.05, 0.03], [-0.12, 1.47, 0.46], [-0.45, 0, 0]), ...upTo(4, (i) => [box(INK, [0.2, 0.018, 0.008], [-0.12, 1.4 - i * 0.065, 0.504 + i * 0.03], [-0.45, 0, 0])]),
    ],
    glow: [...eyes(RED, 2.03, 0.165, 0.062, 0.028), torus(RED, 0.055, 0.009, [0, 1.94, 0.165], [0, 0, Math.PI], Math.PI, 10)],
    arm: arm([0.36, 1.62, 0.04], COAT, GLOVE, [box(PAPER, [0.13, 0.05, 0.15], [0, -0.5, 0]), rod(BLACK, 0.02, 0.32, [0, -0.6, 0.12], [1.1, 0, 0]), cone(BRASS, 0.022, 0.07, [0, -0.68, 0.28], [2.0, 0, 0])], 0.56),
  }),
};
