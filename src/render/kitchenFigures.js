// The monsters of The Giant's Kitchen, as painted shapes, in the way of officeFigures.js. They stand on pale
// scrubbed wood in evening sun, so each has one strong color, a dark edge to it, and a shape that is told from above.
// `bits` are what comes off one as it is hurt, the first of them first.

import * as THREE from 'three';
import { arm, eyes } from './officeFigures.js';
import { ball, box, cone, merged, paint, rod } from './paint.js';
import { along } from './undertowFigures.js';

const BLACK = 0x1a1620;
const WHITE = 0xfffaf0;
const FISH = 0x2f6fa8;
const FISH_DARK = 0x173c66;
const FISH_PALE = 0x9ad0f0;
const RED = 0xe0342c;
const RED_DARK = 0x9a1c20;
const OLIVE = 0x7a9a2a;
const WOOD = 0x9a5e30;
const PLUM = 0x6a3a9a;
const PLUM_DARK = 0x3a1c5c;
const LILAC = 0xb88ae8;
const SPOT = 0xffa42a;
const FUR = 0xe8d0f8;
const PEPPER = 0x3a2a2c;
const PEPPER_DARK = 0x1c1216;
const JELLY = 0xe8286c;
const JELLY_DARK = 0xa8124a;
const JELLY_PALE = 0xff7aa8;
const ENAMEL = 0x1f52b8;
const ENAMEL_DARK = 0x12285e;
const GINGER = 0xa85a22;
const GINGER_DARK = 0x6a3210;
const GREEN = 0x2f9a4a;
const STEEL = 0xc4ced8;
const STEEL_DARK = 0x4a5664;
const MOUSE = 0x7e6a5e;
const MOUSE_DARK = 0x4a3a34;
const PINK = 0xf49aa4;
const BRASS = 0xe0a83a;
const BRASS_DARK = 0x94641a;
const NAPKIN = 0x2f7ac0;
const CRUST = 0xe09a3c;
const CRUST_PALE = 0xf6c46a;
const CRUST_DARK = 0xa85e1c;
const FILLING = 0x8a1c2c;
const FILLING_PALE = 0xc83a48;
const BIRD = 0x22202e;

const TURN = Math.PI * 2;
const SIDES = [-1, 1];
const each = (list, part) => list.flatMap(part);
const upTo = (count, part) => Array.from({ length: count }, (_, i) => i).flatMap(part);
const torus = (color, radius, tube, at, turn = [Math.PI / 2, 0, 0], arc = TURN, sides = 20) => paint(new THREE.TorusGeometry(radius, tube, 6, sides, arc), color, at, turn);
const drum = (color, top, bottom, height, at, turn, sides = 16) => paint(new THREE.CylinderGeometry(top, bottom, height, sides), color, at, turn);
const plate = (color, radius, height, at, turn) => drum(color, radius, radius, height, at, turn, 24);
/** A wedge of something round, with its point at the middle, from one angle on by another. */
const wedge = (color, radius, height, at, from, by) => paint(new THREE.CylinderGeometry(radius, radius, height, 5, 1, false, from, by), color, at);
/** Two pale eyes with a dark middle, which read on something dark or something bright. */
const lookers = (y, z, apart, size) => each(SIDES, (side) => [ball(WHITE, size, [side * apart, y, z]), ball(BLACK, size * 0.55, [side * apart * 0.92, y - size * 0.1, z + size * 0.72])]);
const brows = (color, y, z, apart, wide, lean = 0.45) => each(SIDES, (side) => [box(color, [wide, wide * 0.28, 0.05], [side * apart, y, z], [0, 0, side * lean])]);

/** A slice of a pie: its crust, the edge of that, and what is in it. */
const slice = (from, by, radius, y) => [
  wedge(FILLING_PALE, radius * 0.97, 0.16, [0, y, 0], from, by), wedge(CRUST, radius, 0.1, [0, y + 0.13, 0], from, by),
  ball(CRUST_PALE, 0.1, [Math.sin(from + by * 0.28) * radius * 0.98, y + 0.15, Math.cos(from + by * 0.28) * radius * 0.98], [1.2, 0.85, 1.2]),
  ball(CRUST_DARK, 0.1, [Math.sin(from + by * 0.76) * radius * 0.98, y + 0.15, Math.cos(from + by * 0.76) * radius * 0.98], [1.2, 0.85, 1.2]),
  ball(CRUST_PALE, 0.075, [Math.sin(from + by / 2) * radius * 0.55, y + 0.17, Math.cos(from + by / 2) * radius * 0.55], [1.5, 0.4, 0.8]),
];

/** What a piece of the pie looks like on the cloth, on its point: helpingsView.js. */
export const pieceOfPie = () => merged([
  wedge(BLACK, 1.16, 0.05, [0, 0.03, -0.62], -0.42, 0.84), wedge(FILLING_PALE, 1.04, 0.26, [0, 0.18, -0.55], -0.36, 0.72), wedge(FILLING, 1.06, 0.07, [0, 0.12, -0.55], -0.36, 0.72), wedge(CRUST, 1.1, 0.12, [0, 0.36, -0.55], -0.37, 0.74),
  ...[-0.26, 0, 0.26].map((x, i) => ball(i === 1 ? CRUST_PALE : CRUST_DARK, 0.15, [x, 0.38, 0.48 - Math.abs(x) * 0.25], [1, 0.8, 1])), ball(RED, 0.1, [0.02, 0.45, 0.05], [1, 0.6, 1]),
]);

/** One of the four, as it flies: along +z. */
export const blackbird = () => merged([
  ball(BIRD, 0.24, [0, 0, 0], [0.85, 0.8, 1.35]), ball(BIRD, 0.16, [0, 0.12, 0.3]), cone(SPOT, 0.07, 0.24, [0, 0.1, 0.52], [Math.PI / 2, 0, 0]), ...each(SIDES, (side) => [
    ball(WHITE, 0.045, [side * 0.09, 0.17, 0.4]), box(BIRD, [0.62, 0.05, 0.34], [side * 0.42, 0.1, -0.02], [0, side * 0.25, side * 0.4]), box(0x4a4866, [0.3, 0.045, 0.24], [side * 0.76, 0.26, -0.08], [0, side * 0.4, side * 0.55]),
  ]), box(BIRD, [0.2, 0.05, 0.36], [0, 0.02, -0.4]),
]);
/** One of many, on its way to the others. */
export const peppercorn = () => merged([ball(PEPPER, 0.3, [0, 0, 0]), ...each(SIDES, (side) => [ball(RED, 0.09, [side * 0.13, -0.28, 0.05]), ball(WHITE, 0.08, [side * 0.11, 0.08, 0.26]), ball(BLACK, 0.045, [side * 0.1, 0.07, 0.32])]), torus(PEPPER_DARK, 0.29, 0.04, [0, 0, 0], [0.4, 0, 0]), torus(PEPPER_DARK, 0.29, 0.04, [0, 0, 0], [0, 1.2, 0])]);
/** It was his left. */
export const breadArm = () => merged([box(GINGER, [0.62, 0.26, 0.22], [0, 0, 0]), ball(GINGER, 0.16, [0.32, 0, 0], [1, 0.9, 0.7]), box(GINGER_DARK, [0.66, 0.32, 0.12], [0, 0, 0]), box(WHITE, [0.05, 0.27, 0.24], [0.2, 0, 0]), ball(RED, 0.06, [-0.12, 0, 0.11])]);
/** A plate that rolls on its edge, along +z, about its own middle: hazardView.js lifts it. */
export const rollingPlate = () => merged([
  plate(WHITE, 0.78, 0.09, [0, 0, 0], [0, 0, Math.PI / 2]), ...each(SIDES, (side) => [torus(ENAMEL, 0.66, 0.055, [side * 0.045, 0, 0], [0, Math.PI / 2, 0]), torus(ENAMEL, 0.36, 0.03, [side * 0.05, 0, 0], [0, Math.PI / 2, 0]), ball(ENAMEL, 0.1, [side * 0.05, 0.18, 0.05], [0.3, 1, 1]), ball(ENAMEL, 0.08, [side * 0.05, -0.12, -0.08], [0.3, 1, 1])]),
  torus(ENAMEL_DARK, 0.78, 0.035, [0, 0, 0], [0, Math.PI / 2, 0]),
]);
/** A tumbler that comes down over somebody, mouth to the floor and one metre across. */
export const tumbler = () => merged([
  torus(FISH_PALE, 0.5, 0.045, [0, 0.03, 0]), torus(WHITE, 0.45, 0.035, [0, 0.95, 0]), drum(FISH_PALE, 0.44, 0.44, 0.06, [0, 0.93, 0]),
  ...upTo(10, (i) => [box(i % 2 ? WHITE : FISH_PALE, [0.035, 0.9, 0.035], [Math.sin(i * 0.628) * 0.475, 0.48, Math.cos(i * 0.628) * 0.475])]),
]);
/** The bowl of a spoon, one metre across, and as much of its handle as there is room for. */
export const greatSpoon = () => merged([
  ball(STEEL, 0.5, [0, 0.2, 0], [0.86, 0.36, 1.1]), torus(STEEL_DARK, 0.45, 0.035, [0, 0.26, 0]), ...along([[0, 0.3, -0.45], [0, 0.8, -0.8], [0, 1.9, -1.15]], 6, [0.075, 0.1], STEEL), ball(WHITE, 0.12, [0.14, 0.36, 0.16], [1.3, 0.4, 1.8]),
]);

export const KITCHEN_FIGURES = {
  // A bottle top for a shield, a cherry stick for a lance. He is entirely serious.
  knighted_silverfish: () => ({
    solid: [
      ...upTo(6, (i) => [ball(i % 2 ? FISH : FISH_PALE, 0.36 - i * 0.045, [0, 0.4 - i * 0.035, 0.2 - i * 0.21], [1.12, 0.78, 0.8]), torus(FISH_DARK, 0.36 - i * 0.045, 0.026, [0, 0.4 - i * 0.035, 0.12 - i * 0.21], [0, 0, 0])]),
      ...each([-0.4, 0, 0.4], (off) => along([[off * 0.15, 0.2, -0.95], [off * 0.7, 0.2, -1.05], [off * 1.1, 0.34, -1.07]], 5, [0.04, 0.018], FISH_DARK)),
      ...each(SIDES, (side) => upTo(3, (i) => along([[side * 0.26, 0.3, 0.2 - i * 0.26], [side * 0.5, 0.3, 0.24 - i * 0.28], [side * 0.56, 0.02, 0.28 - i * 0.3]], 4, [0.045, 0.028], FISH_DARK))),
      // Its head, up, in half a walnut.
      ball(FISH_PALE, 0.27, [0, 0.78, 0.34], [1, 1.05, 1]), ball(WOOD, 0.3, [0, 0.92, 0.3], [1, 0.72, 1.05]), torus(0x5a3216, 0.29, 0.035, [0, 0.87, 0.31]), box(0x5a3216, [0.045, 0.1, 0.56], [0, 1.12, 0.3]), cone(RED, 0.07, 0.42, [0, 1.32, 0.18], [-0.5, 0, 0]), ball(RED, 0.09, [0, 1.16, 0.26]),
      ...each(SIDES, (side) => along([[side * 0.12, 0.9, 0.52], [side * 0.34, 1.1, 0.66], [side * 0.46, 1.0, 0.9]], 6, [0.028, 0.014], FISH_DARK)), ...lookers(0.77, 0.58, 0.1, 0.065),
      plate(RED, 0.27, 0.07, [-0.46, 0.5, 0.36], [Math.PI / 2, 0, 0.1]), ...upTo(10, (i) => [ball(RED_DARK, 0.05, [-0.46 + Math.sin(i * 0.628) * 0.27, 0.5 + Math.cos(i * 0.628) * 0.27, 0.36])]), plate(WHITE, 0.15, 0.03, [-0.46, 0.5, 0.41], [Math.PI / 2, 0, 0]),
    ],
    glow: [],
    arm: { at: [0.36, 0.62, 0.2], solid: [rod(FISH_DARK, 0.05, 0.26, [0, -0.1, 0.02]), rod(WOOD, 0.036, 1.5, [0, -0.2, 0.22], [Math.PI / 2, 0, 0]), cone(WHITE, 0.045, 0.2, [0, -0.2, 1.02], [Math.PI / 2, 0, 0]), ball(OLIVE, 0.13, [0, -0.2, 0.62], [1, 1, 1.25]), ball(RED, 0.05, [0, -0.2, 0.79])] },
  }),
  // Most of it is wing, and all of it is hope.
  larder_moth: () => ({
    hovers: true,
    solid: [
      ball(PLUM, 0.2, [0, 0.62, -0.16], [0.9, 0.9, 1.7]), ...each([0, -0.18, -0.36], (z) => [torus(PLUM_DARK, 0.185 + z * 0.1, 0.022, [0, 0.62, z], [0, 0, 0])]), ball(FUR, 0.25, [0, 0.78, 0.16], [1.15, 0.9, 0.95]), ball(LILAC, 0.2, [0, 0.98, 0.3]),
      ...each(SIDES, (side) => [
        // Two pairs, laid back, with an eye on each that is not one.
        paint(new THREE.SphereGeometry(0.5, 10, 7).scale(1.16, 0.07, 0.95), PLUM_DARK, [side * 0.5, 0.86, 0.02], [0, side * 0.45, side * 0.26]), paint(new THREE.SphereGeometry(0.5, 10, 7).scale(1.0, 0.09, 0.8), LILAC, [side * 0.49, 0.87, 0.03], [0, side * 0.45, side * 0.26]),
        paint(new THREE.SphereGeometry(0.5, 10, 7).scale(0.9, 0.07, 0.72), PLUM_DARK, [side * 0.4, 0.74, -0.42], [0, side * -0.5, side * 0.2]), paint(new THREE.SphereGeometry(0.5, 10, 7).scale(0.76, 0.09, 0.58), FUR, [side * 0.4, 0.75, -0.42], [0, side * -0.5, side * 0.2]),
        ball(PLUM_DARK, 0.2, [side * 0.6, 0.96, 0.02], [1, 0.28, 1]), ball(SPOT, 0.14, [side * 0.6, 0.99, 0.02], [1, 0.36, 1]), ball(BLACK, 0.065, [side * 0.6, 1.03, 0.03], [1, 0.4, 1]),
        ...along([[side * 0.07, 1.12, 0.36], [side * 0.2, 1.36, 0.46], [side * 0.4, 1.46, 0.6]], 6, [0.045, 0.02], PLUM_DARK), ball(WHITE, 0.1, [side * 0.12, 1.0, 0.44]), ball(BLACK, 0.06, [side * 0.12, 1.02, 0.52]),
      ]),
    ],
    glow: [],
  }),
  // One of them is not much. There is never one of them.
  loose_peppercorn: () => ({
    spins: true,
    solid: [
      ball(PEPPER, 0.33, [0, 0.42, 0]), ...upTo(9, (i) => along([[Math.sin(i * 0.7) * 0.1, 0.75, Math.cos(i * 0.7) * 0.1], [Math.sin(i * 0.7 + 0.35) * 0.35, 0.48, Math.cos(i * 0.7 + 0.35) * 0.35], [Math.sin(i * 0.7) * 0.2, 0.12, Math.cos(i * 0.7) * 0.2]], 5, [0.04, 0.05], i % 3 ? PEPPER_DARK : 0x5c4240)),
      ...each(SIDES, (side) => [rod(PEPPER_DARK, 0.05, 0.16, [side * 0.13, 0.08, 0.02]), ball(RED, 0.1, [side * 0.13, 0.05, 0.08], [0.9, 0.6, 1.4])]), rod(0x6a5a2a, 0.035, 0.14, [0, 0.8, 0], [0.3, 0, 0.2]),
      ...lookers(0.5, 0.31, 0.115, 0.085), ...brows(RED, 0.6, 0.36, 0.115, 0.17, -0.5), box(WHITE, [0.17, 0.045, 0.03], [0, 0.32, 0.325]),
    ],
    glow: [],
  }),
  // It was turned out of the mould a little early, and so was the look on its face.
  unset_jelly: () => ({
    solid: [
      plate(WHITE, 0.78, 0.05, [0, 0.03, 0]), torus(ENAMEL, 0.72, 0.03, [0, 0.06, 0]), drum(JELLY_DARK, 0.6, 0.68, 0.16, [0, 0.13, 0]),
      ...upTo(10, (i) => [ball(i % 2 ? JELLY : JELLY_DARK, 0.2, [Math.sin(i * 0.628) * 0.46, 0.38, Math.cos(i * 0.628) * 0.46], [1, 1.7, 1])]), drum(JELLY, 0.42, 0.55, 0.62, [0, 0.42, 0]), torus(JELLY_DARK, 0.42, 0.05, [0, 0.74, 0]),
      ...upTo(7, (i) => [ball(i % 2 ? JELLY_PALE : JELLY, 0.17, [Math.sin(i * 0.898) * 0.27, 0.86, Math.cos(i * 0.898) * 0.27], [1, 1.1, 1])]), ball(JELLY, 0.27, [0, 1.0, 0], [1, 0.7, 1]), ball(WHITE, 0.15, [0, 1.17, 0], [1.3, 0.6, 1.3]), ball(RED, 0.12, [0, 1.3, 0]), ...along([[0, 1.38, 0], [0.05, 1.52, 0], [0.14, 1.6, 0]], 4, [0.02, 0.016], GREEN),
      ...lookers(0.58, 0.61, 0.17, 0.115), ball(BLACK, 0.09, [0, 0.36, 0.65], [1.1, 0.8, 0.5]), ...brows(JELLY_DARK, 0.77, 0.6, 0.18, 0.18, 0.4),
    ],
    glow: [],
  }),
  // It holds itself in front of itself. There is not much else to it.
  unattached_lid: () => ({
    solid: [
      ...each(SIDES, (side) => [rod(STEEL_DARK, 0.06, 0.34, [side * 0.2, 0.2, -0.06]), box(BLACK, [0.2, 0.1, 0.34], [side * 0.2, 0.05, 0.02])]),
      // The lid itself, up on its edge, with the handle where a nose would be.
      plate(ENAMEL_DARK, 0.76, 0.1, [0, 0.92, 0], [Math.PI / 2 - 0.1, 0, 0]), torus(STEEL, 0.75, 0.05, [0, 0.92, 0.02], [-0.1, 0, 0]), paint(new THREE.SphereGeometry(0.7, 20, 8, 0, TURN, 0, Math.PI / 2).scale(1, 0.34, 1), ENAMEL, [0, 0.92, 0.05], [Math.PI / 2 - 0.1, 0, 0]),
      rod(STEEL_DARK, 0.07, 0.14, [0, 0.95, 0.32], [Math.PI / 2 - 0.1, 0, 0]), ball(BLACK, 0.14, [0, 0.96, 0.42], [1, 1, 0.75]), torus(0x4a86e8, 0.52, 0.02, [0, 0.93, 0.21], [-0.1, 0, 0]),
      ...each(SIDES, (side) => [ball(WHITE, 0.12, [side * 0.26, 1.16, 0.24], [1, 1.1, 0.5]), ball(BLACK, 0.06, [side * 0.24, 1.14, 0.3], [1, 1.1, 0.5]), ...along([[side * 0.7, 0.8, -0.05], [side * 0.86, 0.6, 0.02], [side * 0.7, 0.46, 0.16]], 5, [0.06, 0.05], STEEL_DARK), ball(WHITE, 0.08, [side * 0.7, 0.44, 0.18])]), ...brows(BLACK, 1.33, 0.22, 0.26, 0.24, -0.25), box(WHITE, [0.3, 0.05, 0.04], [0, 0.63, 0.27]),
      ...upTo(7, (i) => [ball(FISH_PALE, 0.022, [Math.sin(i * 2.4) * 0.5, 0.92 + Math.cos(i * 2.4) * 0.5, 0.2])]),
    ],
    glow: [],
  }),
  // Two arms and a leg are spoken for.
  bitter_gingerbread: () => ({
    solid: [
      box(GINGER, [0.46, 0.62, 0.2], [0, 0.72, 0]), box(GINGER_DARK, [0.52, 0.68, 0.12], [0, 0.72, -0.04]), ...each(SIDES, (side) => [box(GINGER, [0.21, 0.46, 0.2], [side * 0.15, 0.24, 0], [0, 0, side * 0.12]), box(GINGER_DARK, [0.27, 0.48, 0.12], [side * 0.15, 0.23, -0.04], [0, 0, side * 0.12]), box(WHITE, [0.22, 0.04, 0.03], [side * 0.17, 0.13, 0.11], [0, 0, side * 0.12])]),
      plate(GINGER, 0.37, 0.2, [0, 1.3, 0], [Math.PI / 2, 0, 0]), plate(GINGER_DARK, 0.42, 0.12, [0, 1.3, -0.04], [Math.PI / 2, 0, 0]), ...each([[0.9, RED], [0.72, GREEN], [0.54, RED]], ([y, color]) => [ball(color, 0.065, [0, y, 0.12], [1, 1, 0.6])]),
      // The smile was iced on. The rest of the face is its own.
      ...along([[-0.17, 1.2, 0.11], [0, 1.09, 0.12], [0.17, 1.2, 0.11]], 8, [0.028, 0.028], WHITE), ...each(SIDES, (side) => [ball(WHITE, 0.075, [side * 0.13, 1.35, 0.11], [1, 1, 0.5]), ball(BLACK, 0.04, [side * 0.12, 1.34, 0.145])]), ...brows(WHITE, 1.47, 0.115, 0.14, 0.2, -0.5), ...along([[-0.2, 1.02, 0.1], [-0.07, 0.98, 0.12], [0.07, 1.02, 0.12], [0.2, 0.98, 0.1]], 8, [0.022, 0.022], WHITE),
    ],
    bits: [
      [box(GINGER, [0.5, 0.2, 0.19], [0.42, 0.98, 0], [0, 0, 0.4]), box(GINGER_DARK, [0.52, 0.26, 0.12], [0.42, 0.98, -0.04], [0, 0, 0.4]), box(WHITE, [0.04, 0.2, 0.03], [0.58, 1.05, 0.11], [0, 0, 0.4])],
      [box(GINGER, [0.5, 0.2, 0.19], [-0.42, 0.98, 0], [0, 0, -0.4]), box(GINGER_DARK, [0.52, 0.26, 0.12], [-0.42, 0.98, -0.04], [0, 0, -0.4]), box(WHITE, [0.04, 0.2, 0.03], [-0.58, 1.05, 0.11], [0, 0, -0.4])],
      [ball(GINGER, 0.16, [0.26, 1.58, 0], [1, 0.9, 0.6]), ball(WHITE, 0.07, [0.27, 1.6, 0.09], [1, 1, 0.5]), ball(RED, 0.09, [0.12, 1.66, 0.02])],
    ],
    glow: [],
  }),
  // It has a day off coming. It has had it coming for eleven years.
  overworked_whisk: () => ({
    spins: true,
    solid: [
      // Head down, on its wires, with the handle for a body.
      ...upTo(6, (i) => along([[Math.sin(i * 1.047) * 0.08, 0.92, Math.cos(i * 1.047) * 0.08], [Math.sin(i * 1.047) * 0.44, 0.44, Math.cos(i * 1.047) * 0.44], [Math.sin(i * 1.047) * 0.3, 0.12, Math.cos(i * 1.047) * 0.3], [0, 0.04, 0]], 9, [0.04, 0.036], i % 2 ? STEEL : STEEL_DARK)),
      torus(STEEL_DARK, 0.43, 0.024, [0, 0.42, 0]), drum(STEEL_DARK, 0.13, 0.1, 0.16, [0, 0.94, 0]), drum(RED, 0.17, 0.135, 0.72, [0, 1.36, 0]), drum(RED_DARK, 0.19, 0.19, 0.08, [0, 1.06, 0]), ball(RED, 0.18, [0, 1.74, 0], [1, 0.7, 1]), torus(STEEL, 0.09, 0.026, [0, 1.92, 0], [0, 0, 0]),
      ...lookers(1.5, 0.15, 0.08, 0.072), ...each(SIDES, (side) => [ball(RED_DARK, 0.076, [side * 0.08, 1.54, 0.152], [1.05, 0.62, 1.02]), ...along([[side * 0.15, 1.28, 0], [side * 0.42, 1.2, 0.08], [side * 0.5, 0.98, 0.2]], 6, [0.045, 0.04], STEEL_DARK), ball(WHITE, 0.085, [side * 0.5, 0.94, 0.22])]), box(WHITE, [0.12, 0.035, 0.03], [0, 1.31, 0.155]),
      ball(WHITE, 0.17, [0.2, 0.16, 0.26], [1.3, 0.7, 1.1]), ball(WHITE, 0.13, [-0.26, 0.2, 0.12], [1.2, 0.7, 1]),
    ],
    glow: [],
  }),

  // ---- Bosses ----------------------------------------------------------------
  // The helmet has drained a great many peas. He does not discuss it.
  resident_mouse: () => ({
    solid: [
      ball(MOUSE, 0.46, [0, 0.56, -0.08], [1, 1.05, 1.02]), ball(0xd8c4b0, 0.36, [0, 0.55, 0.14], [0.86, 1, 0.8]), ...each(SIDES, (side) => [ball(MOUSE_DARK, 0.2, [side * 0.26, 0.2, 0.02], [0.9, 1, 1.3]), ball(PINK, 0.11, [side * 0.26, 0.06, 0.28], [1, 0.5, 1.7])]),
      ...along([[0, 0.3, -0.46], [0.34, 0.12, -0.72], [0.62, 0.2, -0.56], [0.86, 0.42, -0.62]], 14, [0.07, 0.025], PINK),
      // A checked napkin, worn as a cloak.
      box(NAPKIN, [0.82, 0.72, 0.06], [0, 0.72, -0.5], [0.24, 0, 0]), ...each([-0.27, 0, 0.27], (x) => [box(WHITE, [0.07, 0.725, 0.065], [x, 0.72, -0.502], [0.24, 0, 0])]), ...each([-0.18, 0.12], (y) => [box(WHITE, [0.825, 0.07, 0.066], [0, 0.74 + y, -0.505 + y * 0.24], [0.24, 0, 0])]), torus(NAPKIN, 0.32, 0.07, [0, 1.02, -0.06]), ball(BRASS, 0.09, [0, 1.0, 0.27]),
      ball(MOUSE, 0.33, [0, 1.28, 0.1], [1, 0.95, 1.05]), cone(MOUSE, 0.22, 0.42, [0, 1.2, 0.46], [Math.PI / 2, 0, 0]), ball(PINK, 0.075, [0, 1.22, 0.68]), ...each(SIDES, (side) => [
        ball(MOUSE_DARK, 0.25, [side * 0.38, 1.6, -0.06], [1, 1, 0.35]), ball(PINK, 0.18, [side * 0.38, 1.6, 0.01], [1, 1, 0.3]), ball(WHITE, 0.095, [side * 0.15, 1.36, 0.37]), ball(BLACK, 0.06, [side * 0.145, 1.355, 0.45]),
        ...each([-0.12, 0.1], (lean) => [rod(BLACK, 0.012, 0.44, [side * 0.28, 1.18 + lean * 0.4, 0.52], [0, side * 0.3, Math.PI / 2 + side * lean])]), ball(WHITE, 0.05, [side * 0.035, 1.07, 0.56], [0.7, 1.3, 0.6]),
      ]),
      // Half a colander, and he has cut the holes for his ears himself.
      paint(new THREE.SphereGeometry(0.37, 16, 7, 0, TURN, 0, Math.PI / 2).scale(1, 0.9, 1), RED, [0, 1.42, 0.04]), torus(RED_DARK, 0.37, 0.045, [0, 1.43, 0.04]), ...upTo(12, (i) => [ball(BLACK, 0.032, [Math.sin(i * 0.5236) * 0.33, 1.56 + (i % 2) * 0.08, 0.04 + Math.cos(i * 0.5236) * 0.33 * (i % 2 ? 0.9 : 1)])]), ...each(SIDES, (side) => [torus(RED_DARK, 0.09, 0.028, [side * 0.46, 1.44, 0.04], [Math.PI / 2, 0, 0])]), ball(BRASS, 0.07, [0, 1.78, 0.04]),
      // The thimble, for the other arm.
      ...along([[-0.36, 0.86, 0], [-0.56, 0.74, 0.16], [-0.5, 0.7, 0.36]], 6, [0.1, 0.075], MOUSE), drum(BRASS, 0.2, 0.28, 0.42, [-0.5, 0.7, 0.5], [Math.PI / 2, 0, 0]), torus(BRASS_DARK, 0.28, 0.035, [-0.5, 0.7, 0.3], [0, 0, 0]), ball(BRASS, 0.2, [-0.5, 0.7, 0.7], [1, 1, 0.5]), ...upTo(8, (i) => [ball(BRASS_DARK, 0.028, [-0.5 + Math.sin(i * 0.785) * 0.235, 0.7 + Math.cos(i * 0.785) * 0.235, 0.52])]),
    ],
    glow: [],
    arm: arm([0.4, 0.96, 0.02], MOUSE, PINK, [
      rod(STEEL, 0.042, 1.3, [0, -0.5, 0.42], [Math.PI / 2, 0, 0]), box(STEEL, [0.34, 0.06, 0.14], [0, -0.5, 1.08]), ...each([-0.14, -0.047, 0.047, 0.14], (x) => [box(STEEL, [0.045, 0.05, 0.42], [x, -0.5, 1.32]), cone(STEEL_DARK, 0.03, 0.1, [x, -0.5, 1.56], [Math.PI / 2, 0, 0])]), ball(BRASS, 0.075, [0, -0.5, -0.24]),
    ], 0.42),
  }),
  // It is the pie, the dish, and what was under the crust.
  second_helping: () => ({
    solid: [
      drum(ENAMEL, 0.98, 0.76, 0.42, [0, 0.27, 0], undefined, 28), torus(ENAMEL_DARK, 0.98, 0.06, [0, 0.47, 0], undefined, TURN, 32), drum(WHITE, 0.905, 0.875, 0.07, [0, 0.31, 0], undefined, 28), ...each(SIDES, (side) => [torus(ENAMEL_DARK, 0.12, 0.04, [side * 0.92, 0.42, 0])]), ...each(SIDES, (side) => [ball(ENAMEL_DARK, 0.16, [side * 0.42, 0.06, 0.3], [1, 0.6, 1.2]), ball(ENAMEL_DARK, 0.16, [side * 0.42, 0.06, -0.36], [1, 0.6, 1.2])]),
      plate(FILLING, 0.92, 0.1, [0, 0.48, 0]), ...upTo(9, (i) => [ball(i % 3 ? FILLING_PALE : 0xf0b040, 0.11, [Math.sin(i * 2.4) * (0.3 + (i % 3) * 0.2), 0.53, Math.cos(i * 2.4) * (0.3 + (i % 3) * 0.2)], [1.2, 0.6, 1])]),
      // The middle of the crust stays on to the last: it is where the face is.
      drum(CRUST, 0.42, 0.58, 0.44, [0, 0.76, 0]), ball(CRUST_PALE, 0.42, [0, 0.98, 0], [1, 0.5, 1]), torus(CRUST_DARK, 0.56, 0.05, [0, 0.58, 0]), ...lookers(0.93, 0.43, 0.2, 0.125), ...brows(CRUST_DARK, 1.12, 0.42, 0.2, 0.26, -0.45),
      ball(FILLING, 0.2, [0, 0.68, 0.51], [1.4, 0.52, 0.5]), ...each([-0.14, 0, 0.14], (x) => [cone(CRUST_PALE, 0.05, 0.11, [x, 0.745, 0.58 - Math.abs(x) * 0.25], [Math.PI, 0, 0])]),
      // Somebody has had the lid up, from the inside.
      ball(BIRD, 0.17, [0.06, 1.24, -0.1]), ball(BIRD, 0.13, [0.06, 1.4, -0.02]), cone(SPOT, 0.05, 0.18, [0.06, 1.39, 0.15], [Math.PI / 2, 0, 0]), ...each(SIDES, (side) => [ball(WHITE, 0.035, [0.06 + side * 0.07, 1.44, 0.07]), box(CRUST_DARK, [0.2, 0.05, 0.16], [0.06 + side * 0.2, 1.17, -0.1], [0, 0, side * 0.7])]),
    ],
    bits: upTo(9, (i) => [slice(0.35 + ((i * 4) % 9) * (TURN / 9), TURN / 9 - 0.05, 0.99, 0.57)]),
    glow: [],
  }),
};
