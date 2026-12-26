// Who is awake on the Long Way Round, for floorPeople.js, and the chair that one of them never sat in.
// Most of them are made on the figure of officeFigures.js. The fern and the ship's voice are not.

import * as THREE from 'three';
import { arm, eyes, worker } from './officeFigures.js';
import { ball, box, cone, paint, rod } from './paint.js';
import { along } from './undertowFigures.js';

const COPPER = 0xb06a3c;
const VERDIGRIS = 0x5f9a86;
const BRASS = 0xc99a3e;
const BRASS_DARK = 0x7e5c28;
const STEEL = 0x8c9296;
const DARK = 0x2c2a2e;
const CLAY = 0xb8603a;
const SOIL = 0x3a2a20;
const LEAF = 0x4f9a48;
const LEAF_DARK = 0x2f6a3c;
const LEAF_PALE = 0x8cc860;
const STRAW = 0xd8b45c;
const STRAW_DARK = 0xa8843c;
const PAPER = 0xf4eedd;
const LINEN = 0xe8e0cc;
const RED = 0xb8382e;
const LAMP = 0xffdc8a;
const FORWARD = [Math.PI / 2, 0, 0];

const upTo = (count, part) => Array.from({ length: count }, (_, i) => i).flatMap(part);
const ring = (color, radius, tube, at, turn = FORWARD, arc = Math.PI * 2) => paint(new THREE.TorusGeometry(radius, tube, 6, 18, arc), color, at, turn);
const drum = (color, top, bottom, height, at, turn, sides = 14) => paint(new THREE.CylinderGeometry(top, bottom, height, sides), color, at, turn);
/** Where a thing is that stands `far` out from the middle, `turn` round from the front. */
const round = (turn, far, y) => [Math.sin(turn) * far, y, Math.cos(turn) * far];
/** One frond of a fern: a stalk that goes out and over, with leaves down both sides of it. */
const frond = (turn, reach, height, color) => {
  const stalk = [round(turn, 0.04, 0.42), round(turn, reach * 0.45, 0.42 + height), round(turn, reach * 0.85, 0.42 + height * 0.9), round(turn, reach, 0.42 + height * 0.55)];
  const curve = new THREE.CatmullRomCurve3(stalk.map((at) => new THREE.Vector3(...at)));
  return [
    ...along(stalk, 7, [0.014, 0.006], LEAF_DARK),
    ...upTo(7, (i) => {
      const { x, y, z } = curve.getPointAt(0.24 + i * 0.115);
      const long = 0.17 - i * 0.016;
      return [-1, 1].map((side) => box(i % 2 ? color : LEAF, [long, 0.008, 0.05], [x + Math.cos(turn) * side * long * 0.48, y - 0.015, z - Math.sin(turn) * side * long * 0.48], [0, turn, side * -0.32]));
    }),
  ];
};

export const GLASSHOUSE_FIGURES = {
  // A robot with a cardigan on. It was given the cardigan as well, and that it does wear.
  f13_retired: () => ({
    solid: [
      ...worker({ skin: VERDIGRIS, hair: COPPER, top: 0x8a7a5a, legs: COPPER, tall: 1.0, wide: 1.04 }), box(0x74654a, [0.03, 0.5, 0.02], [0, 0.9, 0.145]), ...[0.76, 0.9, 1.04].map((y) => ball(BRASS, 0.022, [0.04, y, 0.15])), box(LEAF_DARK, [0.4, 0.34, 0.02], [0, 0.62, 0.15]),
      box(COPPER, [0.24, 0.1, 0.06], [0, 1.25, 0.15]), ...[-0.07, 0, 0.07].map((x) => box(BRASS_DARK, [0.015, 0.08, 0.01], [x, 1.25, 0.185])), ring(BRASS, 0.055, 0.012, [-0.065, 1.36, 0.17], [0, 0, 0]), ring(BRASS, 0.055, 0.012, [0.065, 1.36, 0.17], [0, 0, 0]),
      // Worn on the back of the head: seen from as high as here, a brim over the eyes is all there is of a face.
      drum(STRAW, 0.26, 0.28, 0.025, [0, 1.47, -0.1], [-0.55, 0, 0]), ball(STRAW, 0.17, [0, 1.5, -0.08], [1, 0.75, 1]), ring(LEAF_DARK, 0.17, 0.018, [0, 1.49, -0.1], [Math.PI / 2 - 0.55, 0, 0]), ...along([[0.1, 1.5, 0.12], [0.16, 1.66, 0.12], [0.12, 1.76, 0.16]], 5, [0.012, 0.006], LEAF), ball(LEAF_PALE, 0.04, [0.15, 1.77, 0.16], [1.5, 0.5, 1]),
      // A pot under the other arm, for as soon as this one is done.
      drum(CLAY, 0.11, 0.08, 0.17, [-0.34, 0.74, 0.14]), ball(SOIL, 0.09, [-0.34, 0.82, 0.14], [1, 0.3, 1]), ...along([[-0.34, 0.82, 0.14], [-0.35, 0.94, 0.15]], 3, [0.012, 0.008], LEAF), ...[-1, 1].map((side) => ball(LEAF_PALE, 0.045, [-0.35 + side * 0.05, 0.96, 0.15], [1.3, 0.35, 0.8])),
    ],
    glow: [...eyes(LAMP, 1.36, 0.17, 0.065, 0.032)],
    arm: arm([0.31, 1.08, 0], 0x8a7a5a, COPPER, [rod(RED, 0.022, 0.14, [0, -0.52, 0.1], FORWARD), box(STEEL, [0.09, 0.02, 0.17], [0, -0.52, 0.25])]),
  }),
  // Small, very clean, and in a hat that was meant for its next size up.
  f13_under: () => ({
    solid: [
      ...upTo(2, (i) => [rod(STEEL, 0.03, 0.2, [i ? 0.11 : -0.11, 0.2, 0]), box(LEAF_DARK, [0.15, 0.12, 0.26], [i ? 0.11 : -0.11, 0.06, 0.04])]), paint(new THREE.CapsuleGeometry(0.22, 0.2, 5, 14), LINEN, [0, 0.5, 0]), box(LEAF_DARK, [0.34, 0.3, 0.03], [0, 0.46, 0.215]), box(PAPER, [0.15, 0.07, 0.01], [0.05, 0.56, 0.235]),
      ball(LINEN, 0.23, [0, 0.96, 0], [1, 0.9, 0.95]), box(DARK, [0.3, 0.17, 0.05], [0, 0.96, 0.2]), rod(STEEL, 0.05, 0.08, [0, 0.76, 0]),
      drum(STRAW, 0.36, 0.39, 0.03, [0, 1.08, -0.15], [-0.62, 0, 0.08]), ball(STRAW, 0.225, [0, 1.11, -0.12], [1, 0.8, 1]), ring(RED, 0.225, 0.02, [0, 1.12, -0.16], [Math.PI / 2 - 0.62, 0.08, 0]),
      box(STEEL, [0.08, 0.3, 0.09], [-0.27, 0.5, 0.05], [-0.3, 0, -0.15]), ball(LINEN, 0.06, [-0.3, 0.35, 0.1]), ...upTo(4, (i) => box(PAPER, [0.05, 0.09, 0.008], [-0.3 + i * 0.012, 0.27 - i * 0.012, 0.16 + i * 0.012], [0, 0, i * 0.25])),
    ],
    glow: [...eyes(0x9aff9a, 0.98, 0.225, 0.075, 0.038), box(0x9aff9a, [0.1, 0.014, 0.01], [0, 0.905, 0.228])],
    arm: arm([0.27, 0.62, 0.02], STEEL, LINEN, [rod(RED, 0.022, 0.12, [0, -0.33, 0.08], FORWARD), box(STEEL, [0.07, 0.016, 0.13], [0, -0.33, 0.2]), rod(STRAW_DARK, 0.032, 0.05, [0, -0.33, 0.28], FORWARD)], 0.28),
  }),
  // A fern in a pot on a stool, with its papers in order.
  f13_fern: () => ({
    solid: [
      ...upTo(3, (i) => rod(BRASS_DARK, 0.018, 0.2, round(i * 2.094 + 0.5, 0.15, 0.1))), drum(BRASS_DARK, 0.21, 0.21, 0.03, [0, 0.2, 0]), drum(CLAY, 0.17, 0.12, 0.2, [0, 0.32, 0]), ring(CLAY, 0.17, 0.022, [0, 0.41, 0]), drum(SOIL, 0.15, 0.15, 0.02, [0, 0.41, 0]),
      ...upTo(9, (i) => frond(i * 0.698 + 0.2, 0.5 + (i % 3) * 0.07, 0.3 + (i % 2) * 0.16, i % 3 ? LEAF : LEAF_PALE)), ...upTo(5, (i) => frond(i * 1.257, 0.26, 0.56 + (i % 2) * 0.08, LEAF_PALE)),
      // One that is still curled up.
      ...along([[0, 0.42, 0.05], [0.02, 0.74, 0.12], [0.03, 0.94, 0.15]], 6, [0.013, 0.01], LEAF_PALE), ring(LEAF_PALE, 0.035, 0.011, [0.03, 0.965, 0.18], [0, Math.PI / 2, 0]),
      box(0x7a2a3a, [0.13, 0.18, 0.02], [-0.1, 0.13, 0.27], [-0.25, 0.2, 0]), box(BRASS, [0.05, 0.05, 0.006], [-0.098, 0.15, 0.282], [-0.25, 0.2, 0]), box(PAPER, [0.09, 0.08, 0.008], [-0.115, 0.245, 0.24], [-0.25, 0.2, 0.1]),
      drum(PAPER, 0.045, 0.035, 0.07, [0.26, 0.05, 0.2]), drum(0x8a5a30, 0.038, 0.038, 0.008, [0.26, 0.083, 0.2]), ring(PAPER, 0.022, 0.007, [0.31, 0.05, 0.2], [0, 0, 0]), drum(PAPER, 0.075, 0.06, 0.012, [0.26, 0.008, 0.2]),
    ],
    glow: [],
  }),
  // A speaking tube, as ships have: polished every day by nobody, with a small light for each deck.
  f13_ship: () => ({
    solid: [
      drum(BRASS_DARK, 0.3, 0.36, 0.1, [0, 0.05, 0]), drum(0x3a5a5a, 0.13, 0.17, 0.78, [0, 0.48, 0]), ...[0.2, 0.48, 0.76].map((y) => ring(BRASS, 0.16, 0.02, [0, y, 0])), ...along([[0, 0.84, 0], [0, 1.16, -0.05], [0, 1.4, -0.03], [0, 1.44, 0.12]], 10, [0.09, 0.085], BRASS),
      paint(new THREE.CylinderGeometry(0.29, 0.085, 0.3, 20, 1, true), BRASS, [0, 1.44, 0.26], FORWARD), paint(new THREE.CylinderGeometry(0.07, 0.275, 0.28, 20, 1, true).scale(1, -1, 1), BRASS_DARK, [0, 1.44, 0.262], FORWARD), ring(BRASS, 0.29, 0.022, [0, 1.44, 0.41], [0, 0, 0]), ball(DARK, 0.08, [0, 1.44, 0.16]),
      // The stopper hangs on its chain. It has not been in for four hundred years.
      ...upTo(6, (i) => ball(BRASS, 0.013, [0.2 + i * 0.012, 1.24 - i * 0.05, 0.3 - i * 0.02])), ball(BRASS_DARK, 0.055, [0.27, 0.9, 0.19], [1, 1.2, 1]), ...along([[-0.12, 0.7, 0], [-0.32, 0.66, -0.04], [-0.38, 0.3, -0.08], [-0.42, 0.02, -0.2]], 9, [0.03, 0.03], VERDIGRIS), ...along([[0.12, 0.56, -0.04], [0.3, 0.5, -0.1], [0.34, 0.2, -0.14], [0.44, 0.02, -0.24]], 9, [0.025, 0.025], COPPER),
      box(PAPER, [0.17, 0.11, 0.012], [0, 0.62, 0.155], [-0.05, 0, 0]),
    ],
    glow: [ball(0xbfe8ff, 0.055, [0, 1.44, 0.25]), ...upTo(5, (i) => ball(i === 4 ? 0x3a5a6a : 0xbfe8ff, 0.02, [-0.08 + i * 0.04, 0.36, 0.155]))],
  }),
  // Two hundred years of one hat, a line at a time, and a man at the bottom of it.
  f13_hat: () => ({
    solid: [
      ...worker({ skin: 0xd8a888, hair: 0xe8e4dc, top: 0x6a86a8, legs: 0x6a86a8, tall: 0.9 }), ...[0.68, 0.84, 1.0].map((y) => box(LINEN, [0.45, 0.025, 0.265], [0, y, 0])), ball(0xe8e4dc, 0.13, [0, 1.06, 0.1], [0.9, 1.3, 0.6]),
      // It goes round and round, wider and wider, and then droops down his back.
      ...upTo(7, (i) => ring([0xc85a4a, 0xe0b04a, 0x5a9a78, 0x5a7ab0, 0x8a5a9a, 0xd88a5a, 0x7ab0a8][i], [0.2, 0.26, 0.31, 0.33, 0.31, 0.26, 0.19][i], 0.062, [(i % 2) * 0.015, 1.28 + i * 0.085, -0.03 - i * 0.012])),
      ball(0xe0b04a, 0.2, [0, 1.86, -0.12], [1, 0.6, 1]), ...along([[0, 1.9, -0.12], [0.16, 2.02, -0.3], [0.3, 1.6, -0.44], [0.24, 0.9, -0.42], [0.36, 0.2, -0.46], [0.6, 0.07, -0.2]], 22, [0.14, 0.075], (i) => [0xc85a4a, 0xe0b04a, 0x5a9a78, 0x5a7ab0, 0x8a5a9a][Math.floor(i / 2) % 5]), ball(LINEN, 0.11, [0.66, 0.1, -0.12]),
      box(PAPER, [0.12, 0.06, 0.01], [0.12, 0.94, 0.138]),
    ],
    glow: [],
    arm: arm([0.29, 0.98, 0], 0x6a86a8, 0xd8a888, [...[-0.03, 0.05].map((x) => rod(BRASS, 0.009, 0.36, [x, -0.5, 0.14], [1.2, 0, x * 6])), ball(0xc85a4a, 0.08, [0.02, -0.56, 0.2])]),
  }),
  // Everything on her is ready, and has been since before anybody was up.
  f13_cook: () => ({
    solid: [
      ...worker({ skin: 0x8a5a3e, hair: 0x2a2220, top: 0xe0a848, legs: 0x5a4a5a, tall: 0.97, wide: 1.18 }), box(PAPER, [0.42, 0.66, 0.03], [0, 0.72, 0.17]), box(PAPER, [0.26, 0.2, 0.03], [0, 1.08, 0.165]), box(RED, [0.18, 0.12, 0.035], [0.08, 0.66, 0.175]), ball(0x2a2220, 0.1, [0, 1.48, -0.1]), drum(PAPER, 0.18, 0.17, 0.1, [0, 1.46, 0]), ball(PAPER, 0.22, [0, 1.56, -0.01], [1.05, 0.55, 1.05]),
      // A trolley: a pile of plates, a rack of toast, and a bell too small to wake anybody.
      box(STEEL, [0.62, 0.03, 0.34], [-0.62, 0.66, 0.26]), box(STEEL, [0.62, 0.03, 0.34], [-0.62, 0.26, 0.26]), ...[[-0.9, 0.12], [-0.34, 0.12], [-0.9, 0.4], [-0.34, 0.4]].flatMap(([x, z]) => [rod(STEEL, 0.015, 0.62, [x, 0.36, z]), ball(DARK, 0.04, [x, 0.04, z])]),
      ...upTo(7, (i) => drum(i % 2 ? PAPER : 0xd8d4cc, 0.13, 0.1, 0.022, [-0.76, 0.69 + i * 0.024, 0.26])), ...upTo(5, (i) => box(0xc88a48, [0.02, 0.13, 0.12], [-0.54 + i * 0.045, 0.75, 0.2])), ball(BRASS, 0.045, [-0.42, 0.72, 0.34], [1, 1.1, 1]), ...upTo(6, (i) => ball(0xf2dcc0, 0.045, [-0.82 + (i % 3) * 0.1, 0.31, 0.2 + Math.floor(i / 3) * 0.1], [1, 1.25, 1])),
    ],
    glow: [],
    arm: arm([0.34, 1.05, 0], 0xe0a848, 0x8a5a3e, [drum(DARK, 0.15, 0.13, 0.03, [0, -0.52, 0.28]), rod(DARK, 0.016, 0.22, [0, -0.51, 0.08], FORWARD), ball(PAPER, 0.09, [0, -0.5, 0.28], [1.15, 0.2, 1]), ball(0xf0a830, 0.04, [0.01, -0.485, 0.28], [1, 0.6, 1])]),
  }),
  // The arms only go out.
  f13_scarecrow: () => ({
    solid: [
      rod(BRASS_DARK, 0.04, 1.3, [0, 0.65, -0.04]), rod(BRASS_DARK, 0.03, 1.36, [0, 1.12, -0.04], [0, 0, Math.PI / 2]), box(0x6a4a7a, [0.46, 0.52, 0.26], [0, 0.94, 0]), box(0x54385f, [0.5, 0.16, 0.28], [0, 0.66, 0]), box(0xd8a040, [0.13, 0.13, 0.02], [-0.1, 0.88, 0.135], [0, 0, 0.2]), box(0x5a9a78, [0.1, 0.11, 0.02], [0.13, 1.02, 0.135], [0, 0, -0.15]),
      box(0x6a4a7a, [0.42, 0.17, 0.18], [-0.4, 1.12, -0.02]), box(0x6a4a7a, [0.42, 0.17, 0.18], [0.4, 1.12, -0.02]), ...upTo(10, (i) => cone(i % 2 ? STRAW : STRAW_DARK, 0.018, 0.2, [(i < 5 ? -1 : 1) * 0.68, 1.12 + ((i % 5) - 2) * 0.03, -0.02], [((i % 5) - 2) * 0.3, 0, (i < 5 ? 1 : -1) * Math.PI / 2])), ...upTo(12, (i) => cone(i % 2 ? STRAW : STRAW_DARK, 0.022, 0.22, round(i * 0.524, 0.17, 0.52), [Math.PI, 0, 0])),
      ball(0xd8c090, 0.2, [0, 1.4, 0], [1, 1.08, 0.95]), ring(STRAW_DARK, 0.13, 0.03, [0, 1.21, 0]), ring(DARK, 0.09, 0.01, [0, 1.38, 0.175], [0.15, 0, Math.PI], Math.PI), ...[-0.07, 0.07].flatMap((x) => [box(DARK, [0.06, 0.012, 0.01], [x, 1.45, 0.185], [0, 0, 0.785]), box(DARK, [0.06, 0.012, 0.01], [x, 1.45, 0.185], [0, 0, -0.785])]), cone(0xd8702c, 0.028, 0.12, [0, 1.4, 0.23], FORWARD),
      drum(DARK, 0.3, 0.32, 0.025, [0, 1.56, -0.01], [0.05, 0, -0.1]), cone(DARK, 0.18, 0.34, [0.02, 1.72, -0.02], [0, 0, -0.16]), ring(0xd8a040, 0.165, 0.018, [0, 1.59, -0.01]),
      // One of the crows was knitted, by somebody who was sorry for it.
      ball(0x3a3a4a, 0.07, [0.52, 1.27, -0.02], [0.9, 0.9, 1.3]), ball(0x3a3a4a, 0.045, [0.52, 1.35, 0.05]), cone(0xe0b04a, 0.016, 0.05, [0.52, 1.35, 0.11], FORWARD), ball(PAPER, 0.01, [0.49, 1.365, 0.085]), ball(PAPER, 0.01, [0.55, 1.365, 0.085]),
    ],
    glow: [],
  }),
  // The size of a cat, with a key in its back, standing on the air as if it were late.
  f13_bee: () => ({
    solid: [
      ...upTo(5, (i) => ball(i % 2 ? DARK : BRASS, [0.17, 0.22, 0.24, 0.2, 0.13][i], [0, 1.0 - i * 0.015, 0.18 - i * 0.13], [1, 1, 0.62])), cone(STEEL, 0.03, 0.14, [0, 0.93, -0.46], [-Math.PI / 2, 0, 0]), ball(BRASS, 0.18, [0, 1.06, 0.34]), ball(LINEN, 0.17, [0, 1.12, 0.2], [1.15, 0.8, 0.6]),
      ...[-0.09, 0.09].flatMap((x) => [ball(DARK, 0.075, [x, 1.09, 0.44], [0.8, 1.1, 0.7]), ...along([[x * 0.6, 1.2, 0.4], [x, 1.36, 0.48], [x * 1.5, 1.38, 0.58]], 5, [0.01, 0.008], DARK), ball(BRASS, 0.024, [x * 1.5, 1.38, 0.59])]),
      ...upTo(6, (i) => { const [side, z] = [i % 2 ? 1 : -1, 0.2 - Math.floor(i / 2) * 0.14]; return along([[side * 0.12, 0.86, z], [side * 0.24, 0.76, z], [side * 0.2, 0.62, z + 0.03]], 4, [0.016, 0.01], DARK); }),
      // The key, and the bag with one day's pollen in it. The dent is from a wall.
      rod(STEEL, 0.016, 0.16, [0, 1.3, -0.06]), ring(STEEL, 0.05, 0.016, [-0.055, 1.42, -0.06], [0, 0, 0]), ring(STEEL, 0.05, 0.016, [0.055, 1.42, -0.06], [0, 0, 0]), box(0x8a5a3a, [0.1, 0.14, 0.17], [-0.25, 0.86, 0.02]), ball(0xf0c838, 0.07, [-0.25, 0.94, 0.02], [0.8, 0.6, 1.1]),
      // What holds it up: a stalk of wire with a leaf on the end, so that it need not be seen to stop.
      ...along([[0, 0.8, -0.04], [0.05, 0.4, -0.08], [0, 0.03, -0.04]], 6, [0.012, 0.016], STEEL), drum(LEAF_DARK, 0.16, 0.18, 0.03, [0, 0.015, -0.04]),
    ],
    glow: [
      ...[-1, 1].flatMap((side) => [ball(0x6fa8c8, 0.15, [side * 0.33, 1.22, 0.05], [1.25, 0.04, 0.5]), ball(0x5a8cb0, 0.1, [side * 0.3, 1.2, -0.12], [1.25, 0.04, 0.5])]), ...[-0.09, 0.09].map((x) => ball(0xffe08a, 0.022, [x * 1.15, 1.12, 0.49])),
    ],
  }),
};

/** What one of them asks for, for findView.js. The label is still on. */
export const GLASSHOUSE_THINGS = {
  deckchair: () => {
    const [front, back] = [0.5, -0.56];
    const canvas = [[0.03, 0.33, 0.24], [-0.02, 0.22, 0.06], [-0.05, 0.22, -0.1], [-0.02, 0.33, -0.24], [0.02, 0.48, -0.35], [0.03, 0.62, -0.44]];
    return {
      solid: [
        ...[-0.24, 0.24].flatMap((x) => [rod(STRAW_DARK, 0.018, 0.92, [x, 0.36, -0.1], [back - 0.42, 0, 0]), rod(STRAW_DARK, 0.018, 0.62, [x * 0.9, 0.19, -0.06], [front + 0.72, 0, 0])]),
        rod(STRAW_DARK, 0.018, 0.5, [0, 0.35, 0.25], [0, 0, Math.PI / 2]), rod(STRAW_DARK, 0.018, 0.5, [0, 0.64, -0.46], [0, 0, Math.PI / 2]), rod(STRAW_DARK, 0.016, 0.48, [0, 0.05, -0.3], [0, 0, Math.PI / 2]),
        // The cloth hangs in the frame, in stripes.
        ...canvas.slice(1).flatMap(([, y, z], i) => {
          const [, y0, z0] = canvas[i];
          return upTo(5, (stripe) => box(stripe % 2 ? PAPER : 0x4a9a72, [0.086, 0.012, Math.hypot(y - y0, z - z0) + 0.012], [-0.172 + stripe * 0.086, (y + y0) / 2, (z + z0) / 2], [Math.atan2(y - y0, z0 - z), 0, 0]));
        }),
        box(PAPER, [0.12, 0.08, 0.01], [0.3, 0.52, -0.42], [0, 0.4, 0.3]), rod(RED, 0.006, 0.1, [0.26, 0.58, -0.44], [0, 0, 0.6]),
      ],
      glow: [],
    };
  },
};
