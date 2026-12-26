// The monsters of The Glasshouse, as painted shapes, in the way of officeFigures.js. What grows has a color
// of its own over the green, so that no two are taken for each other in the leaves; the ship's gardeners are
// cream and copper, and have been out in all weathers for three hundred years.

import * as THREE from 'three';
import { arm, eyes } from './officeFigures.js';
import { ball, box, cone, paint, rod } from './paint.js';
import { along } from './undertowFigures.js';

const LEAF = 0x5fa83e;
const LEAF_DARK = 0x35702f;
const LEAF_PALE = 0xa4d468;
const STEM = 0x4a8438;
// What stands in the leaves is not the color of the leaves: old wood, and ivy that has gone cream.
const VINE = 0xb88a5c;
const VINE_DARK = 0x7e5638;
const IVY = 0xf4ecc8;
const IVY_DARK = 0xd4d494;
const WOOD = 0x7a5a3a;
const SOIL = 0x5a4030;
const CLAY = 0xc8704a;
const CLAY_DARK = 0x98502f;
const CREAM = 0xe8e2d0;
const CREAM_DARK = 0xb8b09a;
const COPPER = 0xc87e4a;
const COPPER_DARK = 0x8a5230;
const STEEL = 0xb4c0c8;
const STEEL_DARK = 0x6a7680;
const BLACK = 0x1a1c20;
const VIOLET = 0x8a5ad0;
const BULB = 0xc88a4c;
const BULB_DARK = 0x94602f;
const SNAP = 0xf2683a;
const SNAP_DARK = 0xb83a24;
const THROAT = 0xffd05a;
const POPPY = 0xff4a56;
const POPPY_DARK = 0xd02c44;
const PINK = 0xff7ab8;
const PINK_DARK = 0xc83e84;
const MOUSTACHE = 0x7a8a5a;
const STRAW = 0xe0c070;
const APRON = 0x3e6a5a;
const LAMP = 0xffe08a;
const RED = 0xff5a5a;
const AMBER = 0xffc04a;
const COLD = 0x9ae0ff;

const each = (list, part) => list.flatMap(part);
const upTo = (count, part) => Array.from({ length: count }, (_, i) => i).flatMap(part);
const torus = (color, radius, tube, at, turn = [Math.PI / 2, 0, 0], arc = Math.PI * 2, sides = 18) => paint(new THREE.TorusGeometry(radius, tube, 6, sides, arc), color, at, turn);
const drum = (color, top, bottom, height, at, turn, sides = 14) => paint(new THREE.CylinderGeometry(top, bottom, height, sides), color, at, turn);
const ACROSS = [0, 0, Math.PI / 2];

/** Something flat with a point, a leaf or a petal, that grows out of a point: which way round, how far up it leans, how long and how wide. */
function blade(color, [x, y, z], turn, rise, length, wide) {
  const geometry = new THREE.SphereGeometry(0.5, 8, 6).scale(wide, 0.05, length).translate(0, 0, length / 2).rotateX(-rise).rotateY(turn);
  return paint(geometry, color, [x, y, z]);
}
/** So many of them all the way round. */
const ruff = (count, colors, at, rise, length, wide, from = 0) => upTo(count, (i) => [blade(colors[i % colors.length], at, from + (i / count) * Math.PI * 2, rise, length, wide)]);
/** A flower that looks forward: petals round a face, in the plane it looks out of. */
const facing = (count, colors, [x, y, z], length, wide, from = 0) => upTo(count, (i) => {
  const turn = from + (i / count) * Math.PI * 2;
  const geometry = new THREE.SphereGeometry(0.5, 8, 6).scale(wide, length, 0.07).translate(0, length / 2, 0).rotateX(0.18).rotateZ(turn);
  return [paint(geometry, colors[i % colors.length], [x, y, z])];
});

export const GLASSHOUSE_FIGURES = {
  // Four arms, and no idea of personal space.
  the_climber: () => ({
    solid: [
      ...along([[0, 0.05, 0], [0.12, 0.5, 0.06], [-0.1, 0.95, 0], [0.04, 1.4, 0.06]], 14, [0.17, 0.1], VINE), ...along([[0.14, 0.05, -0.08], [-0.14, 0.5, 0.02], [0.14, 1.0, 0.06], [0, 1.4, 0]], 14, [0.1, 0.07], VINE_DARK),
      ...upTo(5, (i) => along([[0, 0.12, 0], [Math.sin(i * 1.257) * 0.34, 0.12, Math.cos(i * 1.257) * 0.34], [Math.sin(i * 1.257 + 0.3) * 0.6, 0.03, Math.cos(i * 1.257 + 0.3) * 0.6]], 6, [0.07, 0.025], VINE)),
      // It holds them out, with a curl at the end of each.
      ...each([-1, 1], (side) => [
        ...along([[side * 0.06, 1.05, 0.04], [side * 0.46, 1.3, 0.1], [side * 0.78, 1.05, 0.34], [side * 0.72, 0.8, 0.52], [side * 0.58, 0.92, 0.5]], 14, [0.07, 0.03], VINE),
        blade(IVY, [side * 0.44, 1.28, 0.1], side * 0.5, 0.7, 0.34, 0.2), blade(IVY_DARK, [side * 0.7, 1.14, 0.28], side * 1.9, 0.4, 0.3, 0.18),
      ]),
      ...ruff(6, [IVY, IVY_DARK], [0, 0.62, 0], 0.35, 0.42, 0.24, 0.4), ...ruff(5, [IVY_DARK, IVY], [0, 1.18, 0], 0.75, 0.36, 0.22), ball(VINE, 0.21, [0, 1.52, 0.06], [1, 1.1, 0.95]),
      ...ruff(6, [VIOLET, 0xb48af0], [0, 1.66, 0.02], 0.85, 0.32, 0.2), box(BLACK, [0.16, 0.035, 0.03], [0, 1.44, 0.255]),
    ],
    glow: [...eyes(AMBER, 1.54, 0.25, 0.08, 0.036), ball(LAMP, 0.055, [0, 1.76, 0.02])],
  }),
  // It is mostly bulb. What is not bulb is grievance.
  delayed_bulb: () => ({
    solid: [
      ball(BULB, 0.4, [0, 0.48, 0], [1, 0.95, 1]), cone(BULB, 0.27, 0.42, [0, 0.93, 0]), ...upTo(7, (i) => [blade(i % 2 ? BULB_DARK : 0xe0aa6a, [Math.sin(i * 0.9) * 0.36, 0.3, Math.cos(i * 0.9) * 0.36], i * 0.9 + Math.PI, 1.25, 0.7, 0.12)]),
      ...upTo(7, (i) => along([[Math.sin(i * 0.9) * 0.2, 0.18, Math.cos(i * 0.9) * 0.2], [Math.sin(i * 0.9) * 0.36, 0.08, Math.cos(i * 0.9) * 0.36], [Math.sin(i * 0.9) * 0.46, 0.02, Math.cos(i * 0.9) * 0.46]], 4, [0.04, 0.015], CREAM)),
      ...each([-1, 1], (side) => [blade(side < 0 ? LEAF : LEAF_PALE, [side * 0.05, 1.04, 0], side * 1.3, 1.0, 0.58, 0.2), box(BULB_DARK, [0.16, 0.035, 0.04], [side * 0.13, 0.72, 0.33], [0, 0, side * -0.42])]), cone(LEAF_PALE, 0.07, 0.36, [0, 1.22, 0]),
      box(BLACK, [0.2, 0.05, 0.03], [0, 0.42, 0.395]), ...each([-0.05, 0.05], (x) => [box(CREAM, [0.045, 0.045, 0.03], [x, 0.44, 0.405])]), ball(SOIL, 0.09, [-0.24, 0.72, 0.2], [1, 0.6, 1]),
    ],
    glow: eyes(AMBER, 0.6, 0.365, 0.13, 0.05),
  }),
  // The jaw is the flower. There was a warning about this on the back.
  full_snapdragon: () => ({
    solid: [
      ...along([[0, 0.04, -0.12], [0.05, 0.42, -0.26], [-0.02, 0.86, -0.22], [0, 1.2, -0.02]], 12, [0.18, 0.12], STEM), ...ruff(7, [LEAF, LEAF_DARK], [0, 0.12, -0.1], 0.35, 0.72, 0.3), ...ruff(4, [LEAF_PALE, LEAF], [0, 0.66, -0.24], 0.5, 0.42, 0.22, 0.5),
      // Two lips, wide open, and what it keeps behind them.
      ball(SNAP, 0.4, [0, 1.52, 0.1], [1.05, 0.62, 1.15]), ball(SNAP_DARK, 0.3, [0, 1.36, 0.16], [1, 0.4, 1]), ball(SNAP, 0.34, [0, 1.1, 0.2], [1.05, 0.42, 1.25]), ball(0x6a1414, 0.27, [0, 1.24, 0.16], [1, 0.45, 1]),
      ...each([-0.2, -0.07, 0.07, 0.2], (x) => [cone(CREAM, 0.035, 0.13, [x, 1.32, 0.48 - Math.abs(x) * 0.4], [Math.PI, 0, 0]), cone(CREAM, 0.032, 0.11, [x * 0.9, 1.24, 0.53 - Math.abs(x) * 0.4])]),
      ...each([-1, 1], (side) => [blade(SNAP, [side * 0.22, 1.66, 0], side * 1.0, 0.75, 0.48, 0.34), blade(THROAT, [side * 0.12, 1.72, -0.06], side * 0.5 + Math.PI, 0.8, 0.44, 0.26)]),
      ...upTo(3, (i) => [ball(i === 1 ? SNAP : THROAT, 0.09, [Math.sin(i * 2.1) * 0.2, 0.56 + i * 0.14, -0.24 + Math.cos(i * 2.1) * 0.16], [0.9, 1.2, 0.9])]),
    ],
    glow: [...eyes(LAMP, 1.66, 0.42, 0.17, 0.052), ball(0xff9a3a, 0.14, [0, 1.22, 0.24], [1.1, 0.5, 1])],
  }),
  // Its head is too heavy for it, and it is about to be too heavy for you.
  nodding_poppy: () => ({
    solid: [
      ...along([[0, 0.04, 0], [-0.08, 0.6, -0.12], [0, 1.22, -0.16], [0.02, 1.62, 0.06], [0.02, 1.5, 0.3]], 16, [0.1, 0.07], LEAF_PALE), ...ruff(6, [LEAF_PALE, IVY_DARK], [0, 0.08, 0], 0.45, 0.62, 0.17), ...each([-1, 1], (side) => [blade(LEAF, [0, 0.78, -0.12], side * 1.25, 0.5, 0.6, 0.18), blade(LEAF_PALE, [0, 1.02, -0.15], side * 1.9, 0.3, 0.4, 0.14)]),
      ...facing(5, [POPPY, 0xff8a80], [0.02, 1.4, 0.34], 0.5, 0.46, 0.3), ...facing(5, [POPPY_DARK, POPPY], [0.02, 1.4, 0.29], 0.56, 0.4, 0.94), ball(BLACK, 0.185, [0.02, 1.4, 0.38], [1, 1, 0.55]),
      // Two lids, most of the way down, and the seed head it keeps for later.
      ...each([-1, 1], (side) => [ball(POPPY_DARK, 0.062, [0.02 + side * 0.075, 1.455, 0.47], [1.15, 0.55, 0.6])]), ...along([[0, 0.5, -0.08], [0.24, 0.86, -0.2], [0.3, 1.14, -0.24]], 7, [0.035, 0.03], STEM), ball(LEAF_PALE, 0.115, [0.3, 1.24, -0.24], [1, 1.2, 1]), drum(BULB_DARK, 0.12, 0.07, 0.05, [0.3, 1.38, -0.24]),
    ],
    glow: [...upTo(10, (i) => [ball(0xfff0c8, 0.03, [0.02 + Math.sin(i * 0.628) * 0.21, 1.4 + Math.cos(i * 0.628) * 0.21, 0.42])]), ...each([-1, 1], (side) => [ball(0xd8b0ff, 0.045, [0.02 + side * 0.075, 1.415, 0.478], [1, 0.6, 0.6])])],
  }),
  // A tidy machine with one idea.
  the_pruner: () => ({
    solid: [
      ...each([-1, 1], (side) => [...along([[side * 0.14, 0.78, 0], [side * 0.3, 0.46, -0.12], [side * 0.22, 0.08, 0.06]], 7, [0.055, 0.045], STEEL_DARK), box(CREAM_DARK, [0.14, 0.07, 0.3], [side * 0.22, 0.045, 0.1]), ball(COPPER, 0.085, [side * 0.29, 0.47, -0.1])]),
      drum(CREAM, 0.27, 0.2, 0.5, [0, 1.02, 0]), torus(COPPER, 0.265, 0.03, [0, 1.24, 0]), torus(COPPER_DARK, 0.205, 0.028, [0, 0.79, 0]), box(LEAF_DARK, [0.2, 0.12, 0.02], [0, 1.02, 0.235]), rod(STEEL_DARK, 0.06, 0.16, [0, 1.34, 0]),
      ball(CREAM, 0.21, [0, 1.52, 0.02], [1.1, 0.85, 1]), box(BLACK, [0.32, 0.11, 0.06], [0, 1.53, 0.195]), blade(LEAF_PALE, [0.02, 1.68, 0], 0.6, 1.2, 0.3, 0.14),
      // The short arm is for holding the end that comes off.
      ...along([[-0.26, 1.16, 0], [-0.44, 0.94, 0.12], [-0.34, 0.86, 0.4]], 7, [0.05, 0.04], STEEL_DARK), ...each([-1, 1], (side) => [box(COPPER, [0.03, 0.14, 0.05], [-0.34 + side * 0.05, 0.86, 0.46], [0.4, 0, side * 0.3])]), ...along([[-0.34, 0.8, 0.46], [-0.4, 0.96, 0.52], [-0.36, 1.12, 0.5]], 4, [0.02, 0.015], WOOD), blade(LEAF, [-0.37, 1.08, 0.5], 0.8, 0.6, 0.2, 0.12),
    ],
    glow: eyes(RED, 1.53, 0.225, 0.075, 0.034),
    arm: {
      at: [0.28, 1.16, 0],
      solid: [
        rod(STEEL_DARK, 0.05, 0.42, [0, -0.2, 0.04], [-0.2, 0, 0]), ball(COPPER, 0.09, [0, -0.44, 0.1]),
        // Two long blades that meet at a bolt.
        ...each([-1, 1], (side) => [box(STEEL, [0.055, 0.86, 0.13], [side * 0.1, -0.84, 0.24], [-0.26, 0, side * 0.2]), box(CREAM, [0.018, 0.84, 0.05], [side * 0.075, -0.85, 0.31], [-0.26, 0, side * 0.2]), torus(COPPER_DARK, 0.09, 0.024, [side * 0.09, -0.3, 0.14], [0, 0, 0])]), rod(COPPER, 0.055, 0.2, [0, -0.52, 0.14], [Math.PI / 2, 0, 0]),
      ],
    },
  }),
  // Forty litres, on two legs that were meant for twenty.
  heavy_can: () => ({
    solid: [
      ...each([-1, 1], (side) => [drum(STEEL_DARK, 0.1, 0.13, 0.32, [side * 0.24, 0.2, -0.02]), box(COPPER_DARK, [0.26, 0.1, 0.4], [side * 0.24, 0.05, 0.05])]),
      drum(COPPER, 0.42, 0.52, 0.86, [0, 0.78, 0], undefined, 18), ...each([[0.4, 0.51], [0.78, 0.475], [1.17, 0.43]], ([y, radius]) => [torus(COPPER_DARK, radius, 0.032, [0, y, 0])]), ball(COPPER, 0.4, [0, 1.2, -0.04], [1, 0.42, 1]), drum(COPPER_DARK, 0.22, 0.25, 0.1, [0, 1.36, -0.1]), ball(0x3a90b8, 0.2, [0, 1.38, -0.1], [1, 0.3, 1]),
      // The spout and its rose, which it points with.
      ...along([[0, 0.62, 0.4], [0, 0.86, 0.66], [0, 1.24, 0.84]], 8, [0.12, 0.075], COPPER), drum(COPPER_DARK, 0.2, 0.09, 0.17, [0, 1.32, 0.9], [0.55, 0, 0]), ...upTo(6, (i) => [ball(BLACK, 0.022, [Math.sin(i * 1.047) * 0.11, 1.41 - Math.cos(i * 1.047) * 0.055, 0.95 + Math.cos(i * 1.047) * 0.09])]),
      torus(COPPER_DARK, 0.4, 0.05, [0, 1.12, -0.42], [0, Math.PI / 2, 0], Math.PI * 1.1), ...each([-1, 1], (side) => [ball(0x5a9a78, 0.1, [side * 0.38, 0.6, 0.26], [1, 1.3, 0.3])]), box(CREAM, [0.3, 0.2, 0.03], [0, 0.6, 0.485], [-0.12, 0, 0]), ...each([0.64, 0.58], (y) => [box(STEEL_DARK, [0.22, 0.02, 0.034], [0, y, 0.49], [-0.12, 0, 0])]),
      blade(LEAF, [0.2, 1.28, 0.02], 0.9, 0.8, 0.34, 0.18),
    ],
    glow: [...eyes(COLD, 0.98, 0.425, 0.16, 0.055)],
  }),
  // A long pole, a hood for a lamp, and no more light than it can help.
  the_dimmer: () => ({
    solid: [
      drum(0x3e4658, 0.14, 0.36, 0.92, [0, 0.52, 0], undefined, 12), drum(0x2c3240, 0.37, 0.4, 0.1, [0, 0.07, 0], undefined, 12), ...each([-1, 1], (side) => [box(0x2c3240, [0.15, 0.1, 0.24], [side * 0.14, 0.04, 0.14])]), torus(COPPER_DARK, 0.17, 0.028, [0, 0.92, 0]), ball(0x3e4658, 0.23, [0, 1.06, 0], [1.2, 0.62, 0.9]),
      // For a head, a lamp it has never lit.
      drum(STEEL_DARK, 0.15, 0.11, 0.08, [0, 1.22, 0]), ball(0x566070, 0.17, [0, 1.4, 0], [1, 1.1, 1]), ...upTo(4, (i) => [rod(BLACK, 0.014, 0.36, [Math.sin(i * 1.571 + 0.785) * 0.165, 1.4, Math.cos(i * 1.571 + 0.785) * 0.165])]), cone(0x3e4658, 0.27, 0.22, [0, 1.68, 0]), ball(COPPER_DARK, 0.045, [0, 1.81, 0]),
      ...each([0.72, 0.5], (y) => [ball(COPPER, 0.024, [0, y, 0.24 + (0.92 - y) * 0.14])]), box(0x2c3240, [0.12, 0.42, 0.14], [-0.28, 0.86, 0.06], [-0.4, 0, -0.14]), torus(COPPER_DARK, 0.07, 0.013, [-0.32, 0.56, 0.16], [0, 0, 0]), ...each([-0.03, 0.03], (x) => [box(COPPER, [0.02, 0.12, 0.012], [-0.32 + x, 0.46, 0.16], [0, 0, x * 5])]),
    ],
    glow: eyes(0xb8a0ff, 1.42, 0.155, 0.065, 0.032),
    arm: arm([0.27, 1.04, 0.02], 0x2c3240, STEEL_DARK, [rod(WOOD, 0.026, 1.8, [0, -0.02, 0.12]), drum(COPPER_DARK, 0.03, 0.15, 0.2, [0, 0.92, 0.12]), torus(COPPER, 0.15, 0.018, [0, 0.82, 0.12]), torus(COPPER, 0.07, 0.016, [0.08, 0.7, 0.12], [0, 0, 0], Math.PI * 1.4)], 0.44),
  }),

  // ---- Bosses ---------------------------------------------------------------
  // It has the hat, the apron and the trowel. The rest of it is ship.
  head_gardener: () => ({
    solid: [
      ...each([-1, 1], (side) => [drum(CREAM_DARK, 0.09, 0.11, 0.46, [side * 0.17, 0.32, 0]), ball(COPPER, 0.105, [side * 0.17, 0.55, 0]), box(0x3a5a44, [0.2, 0.2, 0.36], [side * 0.17, 0.1, 0.05])]),
      drum(CREAM, 0.36, 0.28, 0.66, [0, 0.98, 0], undefined, 16), torus(COPPER, 0.35, 0.03, [0, 1.28, 0]), box(APRON, [0.5, 0.74, 0.05], [0, 0.84, 0.31], [0.06, 0, 0]), box(0x2c4e42, [0.34, 0.2, 0.05], [0, 0.72, 0.345], [0.06, 0, 0]), torus(APRON, 0.31, 0.03, [0, 0.98, 0]),
      // What is in the pocket is alive, and has a name.
      ...each([-0.09, 0.02, 0.11], (x, i) => [rod(STEM, 0.014, 0.18, [x, 0.88, 0.365]), ball([PINK, THROAT, 0xb48af0][i], 0.045, [x, 0.98 + (i % 2) * 0.03, 0.37])]),
      ...each([-1, 1], (side) => [ball(COPPER, 0.15, [side * 0.42, 1.22, 0]), ball(LEAF_DARK, 0.17, [side * 0.42, 1.32, -0.02], [1.1, 0.5, 1]), blade(LEAF, [side * 0.44, 1.34, 0], side * 1.3, 0.3, 0.34, 0.18), blade(LEAF_PALE, [side * 0.4, 1.36, -0.06], side * 2.4, 0.5, 0.28, 0.14)]),
      drum(CREAM_DARK, 0.09, 0.11, 0.12, [0, 1.36, 0]), ball(CREAM, 0.23, [0, 1.58, 0.01], [1, 1.02, 0.95]), box(COPPER_DARK, [0.2, 0.025, 0.03], [0, 1.47, 0.215]), ball(COPPER, 0.045, [0, 1.55, 0.23]), ...each([-1, 1], (side) => [ball(MOUSTACHE, 0.075, [side * 0.075, 1.5, 0.225], [1.4, 0.5, 0.5])]),
      drum(STRAW, 0.46, 0.5, 0.035, [0, 1.74, 0], undefined, 20), drum(STRAW, 0.2, 0.25, 0.2, [0, 1.84, 0], undefined, 16), torus(POPPY, 0.235, 0.026, [0, 1.78, 0]), ball(PINK, 0.06, [0.18, 1.82, 0.16]), blade(LEAF, [0.2, 1.8, 0.12], 1.3, 0.4, 0.2, 0.1),
      // A pot in the other hand. It has not put it down in years.
      ...along([[-0.42, 1.2, 0], [-0.58, 0.98, 0.1], [-0.42, 0.88, 0.42]], 7, [0.07, 0.055], CREAM_DARK), drum(CLAY, 0.16, 0.11, 0.22, [-0.4, 0.98, 0.5]), torus(CLAY_DARK, 0.16, 0.025, [-0.4, 1.09, 0.5]), rod(STEM, 0.016, 0.24, [-0.4, 1.2, 0.5]), ...facing(6, [0xb48af0], [-0.4, 1.34, 0.5], 0.13, 0.09), ball(THROAT, 0.04, [-0.4, 1.34, 0.53]),
    ],
    glow: eyes(0x9af08a, 1.62, 0.21, 0.085, 0.036),
    arm: arm([0.44, 1.2, 0], CREAM_DARK, COPPER, [rod(WOOD, 0.04, 0.36, [0, -0.56, 0.22], [Math.PI / 2, 0, 0]), rod(STEEL_DARK, 0.026, 0.2, [0, -0.56, 0.48], [Math.PI / 2, 0, 0]), blade(STEEL, [0, -0.56, 0.52], 0, 0, 0.66, 0.36), blade(CREAM, [0, -0.53, 0.56], 0, 0, 0.5, 0.05)], 0.5),
  }),
  // One flower, the size of a room's opinion of itself.
  the_perennial: () => ({
    solid: [
      ...along([[0, 0, 0], [0.09, 0.5, -0.1], [-0.05, 1.0, -0.14], [0, 1.5, 0]], 14, [0.26, 0.17], STEM), ...along([[-0.16, 0.04, -0.06], [0.16, 0.52, 0.04], [-0.12, 1.04, 0.02], [0.08, 1.44, -0.06]], 14, [0.09, 0.06], LEAF_DARK),
      ...ruff(8, [LEAF_DARK, LEAF], [0, 0.1, 0], 0.28, 0.92, 0.42), ...ruff(6, [LEAF, LEAF_PALE], [0, 0.34, 0], 0.72, 0.72, 0.32, 0.3), ...upTo(6, (i) => [cone(CREAM, 0.03, 0.12, [Math.sin(i * 1.05) * 0.19, 0.55 + i * 0.14, Math.cos(i * 1.05) * 0.19], [Math.cos(i * 1.05) * 1.3, 0, -Math.sin(i * 1.05) * 1.3])]),
      // The face of it, and three rows of petals round that.
      ...facing(9, [PINK, 0xff9acc], [0, 1.82, 0.1], 0.78, 0.44), ...facing(9, [PINK_DARK, 0xe85aa0], [0, 1.82, 0.04], 0.86, 0.4, 0.35), ...facing(8, [0xffc4e0, PINK], [0, 1.82, 0.18], 0.52, 0.3, 0.2), ball(0x8a4a1c, 0.3, [0, 1.82, 0.2], [1, 1, 0.55]), ...upTo(12, (i) => [ball(THROAT, 0.04, [Math.sin(i * 0.5236) * 0.28, 1.82 + Math.cos(i * 0.5236) * 0.28, 0.29])]),
      ball(0x2a0c18, 0.12, [0, 1.7, 0.335], [1.35, 0.6, 0.4]), ...each([-0.09, -0.03, 0.03, 0.09], (x) => [cone(CREAM, 0.022, 0.07, [x, 1.735, 0.385], [Math.PI, 0, 0])]), ...each([-1, 1], (side) => [box(0x5a2c10, [0.13, 0.03, 0.04], [side * 0.11, 1.99, 0.345], [0, 0, side * -0.35])]),
      // Two leaves it has the use of.
      ...each([-1, 1], (side) => [...along([[0, 0.96, -0.08], [side * 0.36, 1.12, 0.04], [side * 0.62, 0.98, 0.26]], 7, [0.07, 0.045], STEM), blade(LEAF_PALE, [side * 0.56, 1.0, 0.2], side * 0.75, 0.15, 0.5, 0.3)]),
    ],
    glow: [...eyes(LAMP, 1.9, 0.355, 0.115, 0.048)],
  }),
};
