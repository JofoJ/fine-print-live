// Who lives on the worktop of the Giant's Kitchen, for floorPeople.js, and the crumb that five of them want back.
// The boards are pale, so everybody here is of a strong color or has a dark edge. The camera is high: a hat is worn
// on the back of the head, and nothing is held up before a face.

import * as THREE from 'three';
import { arm, eyes, worker } from './officeFigures.js';
import { ball, box, cone, paint, rod } from './paint.js';
import { along } from './undertowFigures.js';

const WOOD = 0xb87a40;
const WOOD_DARK = 0x6e4424;
const CHINA = 0xf2efe6;
const BLUE = 0x2f5fa8;
const STEEL = 0x9aa4ae;
const STEEL_DARK = 0x5e6872;
const BRASS = 0xc99a3e;
const GOLD = 0xf0b840;
const DARK = 0x2a262c;
const PAPER = 0xf4eedd;
const RED = 0xb8382e;
const CRUST = 0xa8642c;
const CRUST_DARK = 0x7a4420;
const CRUMB = 0xf0d6a0;
const SUGAR = 0xf0889e;
const SUGAR_DARK = 0xc85a78;
const SAND = 0xe0a040;
const FUR = 0x3c3e50;
const FUR_DARK = 0x272838;
const CREAM = 0xf0e8dc;
const FORWARD = [Math.PI / 2, 0, 0];

const upTo = (count, part) => Array.from({ length: count }, (_, i) => i).flatMap(part);
const ring = (color, radius, tube, at, turn = FORWARD, arc = Math.PI * 2) => paint(new THREE.TorusGeometry(radius, tube, 6, 18, arc), color, at, turn);
const drum = (color, top, bottom, height, at, turn, sides = 14) => paint(new THREE.CylinderGeometry(top, bottom, height, sides), color, at, turn);
/** A ball with sides enough for something this large. */
const mound = (color, radius, at, scale) => paint(new THREE.SphereGeometry(radius, 24, 16).scale(...scale), color, at);
/** A ball so small, or one of so many, that it needs few sides. */
const bead = (color, radius, at, scale = [1, 1, 1]) => paint(new THREE.SphereGeometry(radius, 6, 4).scale(...scale), color, at);
/** A mouth: a part of a ring, open side up for a smile and down for the other thing. */
const mouth = (color, wide, at, up = true) => ring(color, wide, 0.012, at, [0, 0, up ? Math.PI : 0], Math.PI);
/** Somebody smaller, or further along: every part of them at once. */
const placed = (parts, size, x, z, turn = 0) => parts.map((part) => part.scale(size, size, size).rotateY(turn).translate(x, 0, z));

/** One of the Underloafs, crust and all, with the arm that `worker` leaves out. */
const underloaf = ({ top, skin, hair, apron = null, wide = 1.1 }) => [
  ...worker({ skin, hair, top, legs: CRUST_DARK, wide }), box(top, [0.12, 0.48, 0.15], [0.3 * wide, 0.9, 0.04], [-0.25, 0, 0.08]), ball(skin, 0.07, [0.33 * wide, 0.64, 0.12]),
  ...(apron === null ? [] : [box(apron, [0.4, 0.5, 0.03], [0, 0.78, 0.155 * wide])]), ...eyes(DARK, 1.36, 0.165, 0.065, 0.026), ball(skin, 0.035, [0, 1.31, 0.18]), mouth(CRUST_DARK, 0.055, [0, 1.27, 0.165]),
];
/** A cap that was the end of a roll, on the back of the head. */
const rollCap = (color, at, size = 1) => [ball(color, 0.19 * size, at, [1.1, 0.75, 1.05]), ...[-0.07, 0, 0.07].map((x) => box(CRUMB, [0.02, 0.02, 0.18 * size], [at[0] + x * size, at[1] + 0.135 * size, at[2]], [0, 0.5, 0]))];

export const KITCHEN_FIGURES = {
  // All five, as if for a photograph. The baby is held up so that it can see.
  f14_family: () => ({
    solid: [
      ...underloaf({ top: 0x3a7a6a, skin: 0xe0aa7c, hair: 0x8a8a90, apron: CREAM }), ball(0x8a8a90, 0.1, [0, 1.52, -0.12]), ring(0x3a7a6a, 0.12, 0.03, [0, 1.17, 0.02]), ...rollCap(CRUST, [0, 1.52, -0.1], 0.9),
      ...placed([...underloaf({ top: 0x9a3e34, skin: 0xd8a070, hair: 0x5a3420, wide: 1.32 }), ...rollCap(CRUST_DARK, [0, 1.5, -0.08], 1.1), box(0x5a3420, [0.2, 0.05, 0.05], [0, 1.255, 0.17])], 1.08, -0.62, -0.3, 0.2),
      ...placed([...underloaf({ top: 0xd09a30, skin: 0xe0aa7c, hair: 0xa8562a }), ...[-1, 1].map((side) => ball(0xa8562a, 0.08, [side * 0.19, 1.34, -0.04], [0.8, 1.7, 0.8])), ...rollCap(CRUST, [0, 1.51, -0.1], 0.8)], 0.74, 0.56, 0.02, -0.15),
      ...placed([...underloaf({ top: 0x3e62a0, skin: 0xd8a070, hair: 0x5a3420, wide: 1.2 }), ...rollCap(CRUST_DARK, [0.03, 1.51, -0.1], 0.85)], 0.56, -0.34, 0.34, 0.1),
      // Little Heel, in a crust with the crumb taken out.
      ball(CRUST, 0.17, [0.25, 0.94, 0.24], [0.85, 1.1, 0.8]), ball(0xe8b890, 0.115, [0.25, 1.05, 0.31]), ball(CRUST_DARK, 0.11, [0.25, 1.12, 0.26], [1.05, 0.7, 1]), ...[-0.04, 0.04].map((x) => ball(DARK, 0.018, [0.25 + x, 1.06, 0.415])),
    ],
    glow: [],
  }),
  // The same apron and the same hat as in the Glasshouse, a coat over her arm, and a notebook.
  f14_cook: () => ({
    solid: [
      ...worker({ skin: 0x8a5a3e, hair: 0x2a2220, top: 0xe0a848, legs: 0x5a4a5a, tall: 0.97, wide: 1.18 }), box(PAPER, [0.42, 0.66, 0.03], [0, 0.72, 0.17]), box(PAPER, [0.26, 0.2, 0.03], [0, 1.08, 0.165]), box(RED, [0.18, 0.12, 0.035], [0.08, 0.66, 0.175]), ball(0x2a2220, 0.1, [0, 1.46, -0.12]),
      drum(PAPER, 0.18, 0.17, 0.1, [0, 1.47, -0.05], [-0.25, 0, 0]), ball(PAPER, 0.22, [0, 1.57, -0.08], [1.05, 0.55, 1.05]), ball(0x8a5a3e, 0.034, [0, 1.27, 0.18]), mouth(0x5a2f22, 0.06, [0, 1.235, 0.165]),
      // The notebook, open, and too full to shut. Held low.
      box(BLUE, [0.38, 0.02, 0.27], [-0.2, 0.82, 0.31], [0.6, 0, 0]), ...[-1, 1].map((side) => box(PAPER, [0.17, 0.035, 0.24], [-0.2 + side * 0.09, 0.84, 0.32], [0.6, 0, side * -0.06])), ...upTo(3, (i) => box(0x8a8478, [0.12, 0.004, 0.012], [-0.29, 0.885 - i * 0.03, 0.295 + i * 0.045], [0.6, 0, 0])),
      ...upTo(3, (i) => box([GOLD, RED, 0x4f9a48][i], [0.05, 0.004, 0.07], [-0.3 + i * 0.11, 0.735, 0.435 + i * 0.01], [0.6, 0.2 * i, 0])), box(0x6a4a7a, [0.2, 0.44, 0.1], [-0.42, 0.6, 0.1], [0, 0, -0.06]),
      // Her bag, with a loaf out of the top.
      box(WOOD_DARK, [0.34, 0.26, 0.2], [0.46, 0.13, -0.16]), ring(WOOD_DARK, 0.1, 0.016, [0.46, 0.27, -0.16], [0, 0, 0], Math.PI), ball(CRUST, 0.09, [0.52, 0.29, -0.16], [1.7, 0.8, 0.8]),
    ],
    glow: [...eyes(0xfff6e0, 1.33, 0.165, 0.065, 0.03), ...eyes(DARK, 1.33, 0.19, 0.065, 0.014)],
    arm: arm([0.34, 1.05, 0], 0xe0a848, 0x8a5a3e, [rod(GOLD, 0.016, 0.24, [0, -0.5, 0.14], [1.1, 0, 0.2]), cone(DARK, 0.016, 0.04, [-0.025, -0.555, 0.25], [2.0, 0, 0.2])]),
  }),
  // The bowl of it is the face. The shawl was somebody's oven cloth.
  f14_spoon: () => ({
    solid: [
      drum(WOOD, 0.075, 0.1, 1.2, [0, 0.62, 0]), ball(WOOD, 0.12, [0, 0.07, 0], [1.1, 0.6, 1.1]), mound(WOOD_DARK, 0.36, [0, 1.68, -0.05], [0.94, 1.3, 0.46]), mound(WOOD, 0.33, [0, 1.68, 0.03], [0.94, 1.32, 0.42]),
      // What it has been in, and how far up.
      ball(0x8a2f3a, 0.1, [0.12, 2.0, 0.07], [1.5, 0.7, 0.8]), ball(0x8a2f3a, 0.05, [0.19, 1.9, 0.115], [1, 1.4, 0.6]),
      drum(0x7a3a6a, 0.13, 0.36, 0.44, [0, 1.02, 0]), drum(GOLD, 0.36, 0.38, 0.05, [0, 0.79, 0]), ...upTo(12, (i) => rod(GOLD, 0.012, 0.09, [Math.sin(i * 0.524) * 0.37, 0.73, Math.cos(i * 0.524) * 0.37])), ball(BRASS, 0.05, [0, 1.17, 0.19]),
      // Eyelids, a nose for it, and a smile that knows.
      ...[-0.12, 0.12].map((x) => ball(WOOD_DARK, 0.074, [x, 1.79, 0.145], [1.05, 0.62, 0.7])), ball(0x9a5c2c, 0.052, [0, 1.68, 0.19], [0.8, 1.3, 1]), mouth(DARK, 0.09, [0.02, 1.55, 0.155]), ...[-0.2, 0.2].map((x) => ball(0xd0684a, 0.05, [x, 1.62, 0.125], [1.2, 0.7, 0.5])),
      box(0x7a3a6a, [0.12, 0.42, 0.13], [-0.32, 0.98, 0.1], [-0.5, 0, -0.3]), ball(WOOD, 0.065, [-0.36, 0.78, 0.24]),
    ],
    glow: [...eyes(0xfff6e0, 1.755, 0.165, 0.12, 0.052), ...eyes(DARK, 1.75, 0.21, 0.108, 0.022)],
    arm: arm([0.3, 1.14, 0.06], 0x7a3a6a, WOOD, [], 0.36),
  }),
  // The front of it: a chin on two paws, and a good deal of shoulder. It is not all here.
  f14_cat: () => ({
    solid: [
      mound(FUR, 1, [0, 0.82, -0.5], [1.16, 0.84, 0.78]), ...[-0.24, 0.06, 0.36].map((z, i) => ring(FUR_DARK, 0.97 - i * 0.1, 0.05, [0, 0.82 + i * 0.03, -0.62 + z * 0.55], [0.12, 0, 0], Math.PI)),
      mound(FUR, 0.6, [0, 0.98, 0.28], [1.14, 0.88, 0.82]), mound(CREAM, 0.27, [0, 0.79, 0.7], [1.25, 0.72, 0.6]), ball(SUGAR_DARK, 0.062, [0, 0.93, 0.86], [1.3, 0.8, 0.7]), ...[-1, 1].map((side) => ring(FUR_DARK, 0.085, 0.014, [side * 0.085, 0.81, 0.855], [0, 0, Math.PI], Math.PI)),
      // Ears, one of them listening.
      ...[-1, 1].flatMap((side) => [cone(FUR, 0.25, 0.46, [side * 0.42, 1.52, 0.2], [0.05, side > 0 ? 0.5 : 0, side * -0.26]), cone(SUGAR, 0.15, 0.31, [side * 0.415, 1.5, 0.3], [0.05, side > 0 ? 0.5 : 0, side * -0.26])]),
      // The lids are most of the way down.
      ...[-1, 1].flatMap((side) => [paint(new THREE.SphereGeometry(0.15, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.52).scale(1.15, 0.85, 0.7), FUR_DARK, [side * 0.27, 1.1, 0.7], [0.5, side * 0.3, 0]), ...upTo(3, (i) => rod(CREAM, 0.007, 0.62, [side * 0.56, 0.82 + (i - 1) * 0.07, 0.72], [0, side * 0.35, Math.PI / 2 + side * (i - 1) * 0.16]))]),
      ...[-0.16, 0, 0.16].map((x) => box(FUR_DARK, [0.06, 0.02, 0.26], [x, 1.47 - Math.abs(x) * 0.12, 0.44], [0.62, 0, 0])),
      // Two paws, one over the edge. The collar, which it has never been asked to give back.
      ...[-1, 1].flatMap((side) => [mound(FUR, 0.24, [side * 0.5, 0.2, 0.58], [0.95, 0.72, 1.5]), mound(CREAM, 0.2, [side * 0.5, 0.17, 0.84], [1.1, 0.75, 0.9]), ...[-0.08, 0.08].map((x) => box(0xa89c90, [0.014, 0.1, 0.05], [side * 0.5 + x, 0.2, 1.005]))]),
      ring(RED, 0.55, 0.055, [0, 0.68, 0.16], [0.35, 0, 0]), drum(BRASS, 0.1, 0.1, 0.03, [0.32, 0.4, 0.62], [1.4, 0, 0.3]),
    ],
    glow: [...[-1, 1].map((side) => ball(0xf0c83a, 0.12, [side * 0.27, 1.07, 0.715], [1.15, 0.72, 0.7])), ...[-1, 1].map((side) => ball(0x10101a, 0.05, [side * 0.27, 1.055, 0.785], [0.5, 1.1, 0.6]))],
  }),
  // It has been tipped back a little, to see who it is. The bib is eleven seasons old.
  f14_thimble: () => ({
    solid: [
      drum(STEEL, 0.36, 0.53, 0.94, [0, 1.0, -0.12], [-0.34, 0, 0], 20), mound(STEEL, 0.36, [0, 1.44, -0.277], [1, 0.42, 1]), ring(BRASS, 0.53, 0.05, [0, 0.55, 0.04], [Math.PI / 2 - 0.34, 0, 0]), ring(STEEL_DARK, 0.475, 0.018, [0, 0.76, -0.035], [Math.PI / 2 - 0.34, 0, 0]),
      // The dimples of it, all round.
      ...upTo(4, (tier) => upTo(9, (i) => {
        const [turn, up, out] = [(i - 4 + (tier % 2) * 0.5) * 0.36, 0.3 - tier * 0.17, 0.392 + tier * 0.031];
        const [y, z] = [up * -1 + 0.04, Math.cos(turn) * out];
        return bead(STEEL_DARK, 0.032, [Math.sin(turn) * out, 1.0 + y * -Math.cos(0.34) + z * Math.sin(0.34), -0.12 + y * Math.sin(0.34) + z * Math.cos(0.34)], [1, 1, 0.5]);
      })),
      ball(DARK, 0.4, [0, 0.42, -0.08], [1.05, 0.7, 1]), ball(0xd89a6c, 0.2, [0, 0.45, 0.3], [0.95, 1, 0.95]), ball(0xd8d0c4, 0.13, [0, 0.35, 0.36], [1.2, 0.8, 0.8]), ball(0xc07a50, 0.036, [0, 0.45, 0.5]), ...eyes(CREAM, 0.51, 0.455, 0.075, 0.05), ...eyes(DARK, 0.51, 0.497, 0.07, 0.022),
      box(0xe0702c, [0.34, 0.26, 0.12], [0, 0.16, 0.26]), box(CREAM, [0.17, 0.15, 0.02], [0, 0.17, 0.33]), ...[-0.025, 0.045].map((x) => box(DARK, [0.02, 0.09, 0.01], [x, 0.17, 0.343])),
      ...[-1, 1].flatMap((side) => [box(0x4a5a6a, [0.14, 0.13, 0.36], [side * 0.24, 0.08, 0.4], [0, side * 0.25, 0]), box(0x5a3a28, [0.15, 0.2, 0.09], [side * 0.29, 0.11, 0.6], [0, side * 0.25, 0]), ...upTo(3, (i) => ball(0xd89a6c, 0.032, [side * (0.27 + i * 0.05), 0.71 - i * 0.012, 0.53 - i * 0.035], [1, 1.6, 1]))]),
    ],
    glow: [],
  }),
  // China, on a stand. One hand is on a little crooked, and the join has been gilded.
  f14_plate: () => ({
    solid: [
      drum(CHINA, 0.4, 0.44, 0.09, [0, 0.045, 0], undefined, 22), ring(GOLD, 0.41, 0.014, [0, 0.09, 0]), ...upTo(5, (i) => ball(0x4f9a6a, 0.05, [Math.sin(i * 1.3 + 0.6) * 0.33, 0.1, Math.cos(i * 1.3 + 0.6) * 0.33], [1.2, 0.5, 1])),
      drum(BLUE, 0.13, 0.37, 0.72, [0, 0.46, 0], undefined, 20), drum(CHINA, 0.38, 0.39, 0.07, [0, 0.13, 0], undefined, 20), ...upTo(10, (i) => bead(CHINA, 0.034, [Math.sin(i * 0.628) * 0.3, 0.36, Math.cos(i * 0.628) * 0.3])), ...upTo(7, (i) => bead(GOLD, 0.02, [Math.sin(i * 0.898) * 0.235, 0.56, Math.cos(i * 0.898) * 0.235])),
      box(CHINA, [0.24, 0.42, 0.02], [0, 0.53, 0.245], [-0.32, 0, 0]), drum(0xd05a70, 0.17, 0.125, 0.32, [0, 0.96, 0], undefined, 16), ...[0.88, 0.97, 1.06].map((y) => box(CHINA, [0.12, 0.018, 0.02], [0, y, 0.155 + (y - 0.88) * 0.1])), rod(0xfaeee4, 0.05, 0.12, [0, 1.16, 0]),
      ball(0xfaeee4, 0.18, [0, 1.32, 0.02], [0.95, 1.08, 0.95]), ball(0x6a3e22, 0.185, [0, 1.38, -0.05], [1, 0.9, 1]), ...[-1, 1].flatMap((side) => upTo(3, (i) => ball(0x6a3e22, 0.055, [side * 0.185, 1.3 - i * 0.075, 0.03]))),
      drum(CHINA, 0.25, 0.27, 0.022, [0, 1.41, -0.14], [-0.95, 0, 0], 20), ring(BLUE, 0.262, 0.016, [0, 1.41, -0.14], [Math.PI / 2 - 0.95, 0, 0]), ...[-1, 1].map((side) => ball(BLUE, 0.05, [side * 0.05, 1.145, 0.12], [1.3, 0.8, 0.6])),
      ...eyes(BLUE, 1.34, 0.185, 0.068, 0.026), ...[-1, 1].map((side) => ball(0xe88a90, 0.04, [side * 0.105, 1.275, 0.155], [1.1, 0.8, 0.5])), ball(RED, 0.022, [0, 1.235, 0.185], [1.4, 0.7, 0.7]),
      box(0xd05a70, [0.1, 0.27, 0.11], [-0.22, 0.98, 0.05], [-0.5, 0, -0.35]), rod(0xfaeee4, 0.036, 0.2, [-0.27, 0.84, 0.19], [-1.1, 0, 0]), ring(GOLD, 0.04, 0.012, [-0.27, 0.885, 0.27], [0.4, 0, 0]), ball(0xfaeee4, 0.05, [-0.285, 0.9, 0.325], [1.3, 0.7, 1]),
      // The crook, which stands by itself.
      rod(GOLD, 0.017, 1.16, [0.36, 0.68, 0.12]), ring(GOLD, 0.085, 0.017, [0.445, 1.26, 0.12], [0, 0, 0], Math.PI * 1.2),
    ],
    glow: [],
    arm: arm([0.21, 1.08, 0.02], 0xd05a70, 0xfaeee4, [], 0.3),
  }),
  // Pressed in two halves, with string for a tail. Up on its back feet, so as to be taken for somebody.
  f14_sugar: () => ({
    solid: [
      mound(SUGAR, 0.32, [0, 0.4, -0.02], [0.95, 1.22, 0.92]), ball(SUGAR, 0.24, [0, 0.88, 0.05], [1, 0.95, 1.1]), cone(SUGAR, 0.13, 0.22, [0, 0.85, 0.33], FORWARD), ball(RED, 0.042, [0, 0.86, 0.44]), ring(SUGAR_DARK, 0.315, 0.012, [0, 0.44, -0.02], [0, Math.PI / 2, 0]),
      ...[-1, 1].flatMap((side) => [ball(SUGAR, 0.14, [side * 0.2, 1.1, -0.03], [1, 1.05, 0.4]), ball(SUGAR_DARK, 0.095, [side * 0.2, 1.1, 0.02], [1, 1.05, 0.35]), ball(SUGAR, 0.12, [side * 0.17, 0.06, 0.12], [0.9, 0.55, 1.5]), ball(DARK, 0.04, [side * 0.1, 0.94, 0.25]), ball(CREAM, 0.013, [side * 0.09, 0.955, 0.285]), ...upTo(2, (i) => rod(CREAM, 0.006, 0.24, [side * 0.17, 0.84 + i * 0.04, 0.34], [0, 0, Math.PI / 2 + side * (i - 0.5) * 0.4]))]),
      mouth(SUGAR_DARK, 0.04, [0, 0.785, 0.33], false), ball(SUGAR, 0.06, [-0.2, 0.56, 0.25], [0.9, 0.8, 1.4]), ring(BLUE, 0.215, 0.03, [0, 0.72, 0.03], [Math.PI / 2 - 0.15, 0, 0]), ...[-1, 1].map((side) => ball(BLUE, 0.065, [side * 0.075, 0.7, 0.25], [1.2, 0.8, 0.5])),
      ...along([[0, 0.14, -0.26], [0.18, 0.05, -0.5], [0.46, 0.04, -0.42], [0.58, 0.05, -0.16], [0.5, 0.05, 0.02]], 14, [0.022, 0.022], (i) => (i % 2 ? PAPER : 0xb8a888)),
    ],
    glow: [],
    arm: { at: [0.2, 0.62, 0.12], solid: [ball(SUGAR, 0.06, [0, -0.06, 0.1], [0.9, 0.8, 1.6])] },
  }),
  // Four minutes, in a frame, in a hat. The collar is up, though it is quite dry in here.
  f14_tea: () => ({
    solid: [
      drum(WOOD_DARK, 0.33, 0.35, 0.08, [0, 0.3, 0], undefined, 18), drum(WOOD_DARK, 0.33, 0.33, 0.07, [0, 1.42, 0], undefined, 18), ...[2.4, 3.9, 5.4].map((turn) => rod(WOOD, 0.03, 1.08, [Math.sin(turn * 1.0) * 0.28, 0.86, Math.cos(turn) * 0.28 - 0.04])),
      mound(0xa8ccd4, 0.27, [0, 1.13, 0], [1, 0.98, 1]), mound(0xa8ccd4, 0.27, [0, 0.6, 0], [1, 0.98, 1]), ball(0xa8ccd4, 0.08, [0, 0.865, 0]), cone(SAND, 0.2, 0.2, [0, 0.46, 0.06]), ball(SAND, 0.215, [0, 0.45, 0.075], [1, 0.45, 1]),
      // The coat. It was cut for an egg.
      drum(0x9a7a50, 0.35, 0.41, 0.42, [0, 0.62, -0.03], undefined, 16), box(PAPER, [0.12, 0.38, 0.02], [0, 0.63, 0.365]), ...[-1, 1].flatMap((side) => [box(0x7e6240, [0.2, 0.27, 0.05], [side * 0.17, 0.89, 0.26], [-0.25, side * 0.5, side * -0.3]), box(DARK, [0.15, 0.27, 0.17], [side * 0.14, 0.14, 0.02]), box(0x1c1a1e, [0.17, 0.08, 0.27], [side * 0.14, 0.04, 0.07])]), box(DARK, [0.09, 0.2, 0.025], [0, 0.72, 0.375]), drum(WOOD_DARK, 0.4, 0.415, 0.055, [0, 0.55, -0.03], undefined, 16), box(BRASS, [0.09, 0.08, 0.02], [0.05, 0.55, 0.385]),
      // Eyebrows, a jaw, and a toothpick.
      ...[-1, 1].map((side) => box(DARK, [0.12, 0.035, 0.03], [side * 0.1, 1.255, 0.255], [0, side * 0.3, side * 0.28])), box(DARK, [0.13, 0.018, 0.02], [0.01, 1.03, 0.265], [0, 0, 0.1]), rod(WOOD, 0.01, 0.13, [0.1, 1.03, 0.31], [1.1, 0.5, 0]),
      drum(0x4a4438, 0.36, 0.37, 0.03, [0, 1.47, -0.12], [-0.42, 0, 0.1], 20), drum(0x4a4438, 0.2, 0.24, 0.24, [0.01, 1.58, -0.17], [-0.42, 0, 0.1]), drum(DARK, 0.238, 0.246, 0.06, [0, 1.5, -0.135], [-0.42, 0, 0.1]), box(0x9a7a50, [0.13, 0.42, 0.15], [-0.4, 0.68, 0.08], [-0.35, 0, -0.16]), ball(DARK, 0.065, [-0.43, 0.47, 0.17]),
    ],
    glow: [...eyes(0xfff6e0, 1.17, 0.245, 0.1, 0.045), ...eyes(DARK, 1.165, 0.283, 0.095, 0.02)],
    arm: arm([0.4, 0.9, 0.02], 0x9a7a50, DARK, [box(PAPER, [0.13, 0.17, 0.02], [0, -0.44, 0.1], [-0.6, 0, 0])], 0.38),
  }),
};

/** What one of them asks for, for findView.js: a crumb as good as the day that it was put by. */
export const KITCHEN_THINGS = {
  raisin_crumb: () => ({
    solid: [
      ball(CRUMB, 0.24, [0, 0.24, 0], [1.15, 0.85, 1]), ball(CRUMB, 0.17, [-0.19, 0.19, 0.08]), ball(0xe4c488, 0.16, [0.19, 0.2, -0.07]), ball(0xe4c488, 0.13, [0.06, 0.38, -0.09]), ball(CRUMB, 0.12, [-0.08, 0.36, 0.1]),
      ball(CRUST, 0.2, [0.02, 0.13, -0.16], [1.3, 0.7, 0.6]), ...[[0.12, 0.08, 0.2], [-0.27, 0.1, -0.07], [0.27, 0.32, 0.03]].map((at) => ball(CRUMB, 0.055, at)),
      ball(0x4a1f34, 0.105, [0.05, 0.36, 0.17], [1.15, 0.85, 0.9]), ...[-0.05, 0.02].map((x) => box(0x2e1020, [0.012, 0.012, 0.13], [0.07 + x, 0.445, 0.17], [0, 0.3, 0])),
    ],
    glow: [ball(0xffffff, 0.016, [0.09, 0.43, 0.24])],
  }),
};
