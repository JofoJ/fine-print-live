// The furniture of Double Booked. What is No Strings' is stuffed, buttoned and round at every corner, in pink,
// milk and turquoise, and lit from inside. What is the village's is a lantern on a stick. What stands in the
// eight places is what each star has been given to be a star on.

import * as THREE from 'three';
import { HONEY, MILK, PINK, PINK_DEEP, TURQUOISE, TURQUOISE_DEEP, cushion, looseBalloon } from './bookedCountry.js';
import { ball, box, cone, paint, rod } from './paint.js';

const { PI, sin, cos } = Math;
const WOOD = 0x9a7048;
const WOOD_DARK = 0x573c28;
const STONE = 0x8d8a92;
const BRASS = 0xd8a23c;
const LEAF = 0x5a9440;
const LEAF_DARK = 0x3c6e34;
const BEAN = 0x86b84e;
const BEAN_PALE = 0xa8cc6c;
const LANTERN = 0xffb45a;
const PINK_LIT = 0xffb0dc;
const TURQUOISE_LIT = 0x9afff6;
const LYING = [PI / 2, 0, 0];
const upTo = (count, part) => Array.from({ length: count }, (_, i) => i).flatMap(part);
const tube = (color, top, bottom, height, at, turn, sides = 16) => paint(new THREE.CylinderGeometry(top, bottom, height, sides), color, at, turn);
const ring = (color, radius, thick, at, turn = [0, 0, 0], arc = PI * 2, sides = 22) => paint(new THREE.TorusGeometry(radius, thick, 6, sides, arc), color, at, turn);
const small = { round: 14, high: 8 };
const pad = (color, size, at, square = 0.45, turn) => cushion(color, size, at, { square, ...small, ...(turn && { turn }) });
/** Buttons on something stuffed, in a row. */
const buttons = (color, count, wide, [x, y, z]) => upTo(count, (i) => [ball(color, 0.035, [x + ((i + 0.5) / count - 0.5) * wide, y, z], [1, 1, 0.6])]);

/** A mushroom of a lamp, which glows at the seams. */
const mushroom = (cap, lit, deep) => () => ({
  solid: [pad(MILK, [0.56, 0.3, 0.56], [0, 0.13, 0], 0.3), tube(MILK, 0.1, 0.15, 1.1, [0, 0.72, 0]), cushion(cap, [0.96, 0.6, 0.96], [0, 1.52, 0], { square: 0.2, round: 18, high: 10 }), ball(deep, 0.07, [0, 1.83, 0]), ...upTo(5, (i) => [ball(MILK, 0.07, [sin(i * 1.26) * 0.36, 1.68, cos(i * 1.26) * 0.36], [1, 0.6, 1])])],
  glow: [tube(lit, 0.34, 0.24, 0.16, [0, 1.22, 0]), ring(lit, 0.475, 0.025, [0, 1.5, 0], LYING)],
});

export const BOOKED_SHAPES = Object.freeze({
  // ---- The village's ----------------------------------------------------------
  // Cut from a hedge this evening, with a jam jar on it.
  stickLantern: (n) => {
    const lean = ((n % 5) - 2) * 0.03;
    return {
      solid: [rod(n % 2 ? WOOD : 0xb08a5c, 0.05, 1.9, [0, 0.95, 0], [lean, 0, lean]), rod(WOOD, 0.028, 0.46, [0.17, 1.84, 0], [0, 0, 1.2]), tube(WOOD_DARK, 0.12, 0.15, 0.06, [0.34, 1.74, 0]), tube(0x2b2c36, 0.11, 0.11, 0.04, [0.34, 1.4, 0]), ...[0, 1, 2, 3].map((i) => rod(0x2b2c36, 0.012, 0.32, [0.34 + sin(i * PI / 2) * 0.12, 1.57, cos(i * PI / 2) * 0.12])), ...upTo(3, (i) => [box(STONE, [0.16, 0.12, 0.16], [sin(i * 2.1) * 0.12, 0.05, cos(i * 2.1) * 0.12], [0, i, 0])])],
      glow: [tube(LANTERN, 0.095, 0.095, 0.27, [0.34, 1.56, 0], undefined, 10)],
    };
  },

  // ---- What each star has to be a star on ---------------------------------------
  // A post with a number and a wind-vane: where in the line each sheep is to be.
  flockPost: (n) => ({
    solid: [rod(MILK, 0.07, 1.05, [0, 0.52, 0]), pad(PINK, [0.44, 0.2, 0.44], [0, 0.08, 0]), ball(PINK, 0.12, [0, 1.12, 0]), tube(TURQUOISE, 0.24, 0.24, 0.06, [0, 0.82, 0.1], LYING), ...upTo(1 + (n % 3), (i) => [box(MILK, [0.04, 0.2, 0.02], [(i - (n % 3) / 2) * 0.09, 0.82, 0.14])])],
    glow: [ring(TURQUOISE_LIT, 0.24, 0.022, [0, 0.82, 0.12])],
  }),
  // A round of boards that goes round, with the shaft of the mill up the middle of it. It is laid flush.
  millTurntable: () => ({
    solid: [
      tube(WOOD_DARK, 2.42, 2.42, 0.02, [0, 0.0, 0], undefined, 36), ...upTo(12, (i) => [box(i % 2 ? 0xa97f54 : 0x8c6540, [0.5, 0.008, 1.72], [sin(i * PI / 6) * 1.36, 0.014, cos(i * PI / 6) * 1.36], [0, (i * PI) / 6, 0])]), ring(BRASS, 2.36, 0.03, [0, 0.014, 0], LYING, PI * 2, 36), ring(WOOD_DARK, 0.62, 0.04, [0, 0.02, 0], LYING),
      tube(WOOD, 0.2, 0.3, 2.3, [0, 1.15, 0], undefined, 8), ...[0.5, 1.5].map((y) => ring(0x2b2c36, 0.27 - y * 0.03, 0.035, [0, y, 0], LYING)), tube(BRASS, 0.52, 0.52, 0.14, [0, 2.16, 0], undefined, 12), ...upTo(12, (i) => [box(BRASS, [0.1, 0.13, 0.16], [sin(i * PI / 6) * 0.57, 2.16, cos(i * PI / 6) * 0.57], [0, (i * PI) / 6, 0])]), ball(PINK, 0.2, [0, 2.4, 0]),
    ],
    glow: upTo(16, (i) => [ball(i % 2 ? PINK_LIT : HONEY, 0.055, [sin(i * PI / 8) * 2.36, 0.05, cos(i * PI / 8) * 2.36])]),
  }),
  // One bean. It has been polished, and there are ribbons on the canes that are holding it up.
  greatBean: () => ({
    solid: [
      ...upTo(7, (i) => { const along = (i - 3) * 1.22; return [cushion(i % 2 ? BEAN : BEAN_PALE, [1.62, 1.5 - Math.abs(i - 3) * 0.17, 1.42 - Math.abs(i - 3) * 0.13], [along, 0.86 + Math.abs(i - 3) ** 2 * 0.05, 0], { square: 0.1, round: 16, high: 10 })]; }),
      cone(LEAF_DARK, 0.24, 0.8, [-4.3, 1.5, 0], [0, 0, 1.1]), rod(LEAF_DARK, 0.07, 0.8, [-4.5, 1.75, 0], [0, 0, 0.5]), ...[-1, 1].map((s) => ball(LEAF, 0.42, [-4.0, 1.75, s * 0.34], [1.3, 0.2, 0.8])),
      ...[-2.9, 0, 2.9].flatMap((x) => [-1, 1].flatMap((s) => [rod(WOOD, 0.05, 2.1, [x + s * 0.1, 0.98, s * 0.42], [s * 0.34, 0, 0])])), ...[-2.9, 0, 2.9].flatMap((x, i) => [box([PINK, MILK, TURQUOISE][i], [0.5, 0.18, 0.05], [x, 1.98, 0.1], [0, 0, 0.2]), box([PINK, MILK, TURQUOISE][i], [0.08, 0.4, 0.04], [x + 0.14, 1.74, 0.16], [0, 0, 0.2])]),
      ...upTo(9, (i) => [ball(0x5a3e2a, 0.24, [(i - 4) * 0.98, 0.03, (i % 2 ? 1 : -1) * 0.5], [1.6, 0.6, 1])]),
    ],
    glow: [...upTo(5, (i) => [ball(0xe8ffc0, 0.09, [(i - 2) * 1.5, 1.52 - Math.abs(i - 2) * 0.05, 0.3], [2, 0.5, 0.6])])],
  }),
  // A boulder with a cushion on it, and flowers, and a flask. Whoever sits here is nervous.
  trollSeat: () => ({
    solid: [cushion(0x7c7a88, [1.7, 1.0, 1.5], [0, 0.4, 0], { square: 0.3, round: 12, high: 7 }), cushion(0x9390a0, [0.7, 0.6, 0.6], [-0.58, 0.24, 0.46], { square: 0.3, round: 10, high: 6 }), pad(PINK, [1.2, 0.3, 1], [0, 0.98, 0]), ...buttons(PINK_DEEP, 3, 0.7, [0, 1.02, 0.49]), tube(TURQUOISE, 0.1, 0.1, 0.34, [0.62, 1.04, 0.3]), ...upTo(5, (i) => [rod(LEAF, 0.015, 0.4, [-0.6 + i * 0.05, 0.72, 0.52], [0.2, 0, (i - 2) * 0.14]), ball([0xf4ead2, 0xe8a0c0, HONEY][i % 3], 0.075, [-0.66 + i * 0.08, 0.94, 0.56])])],
    glow: [],
  }),
  // Three steps up, a cushion on each, and a stand for the words, which are not being used.
  crierSteps: () => ({
    solid: [...[[1.84, 0], [1.34, 1], [0.84, 2]].flatMap(([size, i]) => [pad([MILK, PINK, TURQUOISE][i], [size, 0.4, size], [0, 0.18 + i * 0.3, 0], 0.7)]), rod(BRASS, 0.03, 0.9, [0.62, 1.0, 0.62]), box(WOOD, [0.44, 0.03, 0.32], [0.62, 1.46, 0.62], [0.6, 0, 0]), box(0xf6f0e0, [0.34, 0.012, 0.24], [0.62, 1.49, 0.63], [0.6, 0, 0]), ...upTo(3, (i) => [box(0xf6f0e0, [0.26, 0.012, 0.2], [-0.7 + i * 0.5, 0.02, 0.86 - (i % 2) * 0.1], [0, i, 0])])],
    glow: [ring(HONEY, 0.9, 0.025, [0, 0.03, 0], LYING)],
  }),
  // Seven drums, a gong and a cymbal for a band of five. The other four are to one side, with a triangle.
  drumStand: () => {
    const drum = (color, r, h, [x, y, z]) => [tube(color, r, r, h, [x, y + h / 2, z], undefined, 18), tube(MILK, r * 0.97, r * 0.97, 0.02, [x, y + h + 0.01, z], undefined, 18), ...[0.03, h - 0.03].map((up) => ring(BRASS, r + 0.01, 0.03, [x, y + up, z], LYING))];
    return {
      solid: [
        tube(PINK_DEEP, 2.3, 2.36, 0.3, [0, 0.15, 0], undefined, 32), tube(MILK, 2.2, 2.2, 0.02, [0, 0.31, 0], undefined, 32), tube(PINK, 1.5, 1.5, 0.02, [0, 0.32, 0], undefined, 28),
        ...drum(TURQUOISE, 0.7, 0.9, [0, 0.32, 0.5]), ...drum(PINK, 0.46, 0.7, [-1.25, 0.32, 0.4]), ...drum(PINK, 0.46, 0.7, [1.25, 0.32, 0.4]), ...drum(TURQUOISE_DEEP, 0.36, 0.55, [-0.95, 0.32, -0.7]), ...drum(TURQUOISE_DEEP, 0.36, 0.55, [0.95, 0.32, -0.7]), ...drum(0xe8b84a, 0.26, 0.4, [-0.62, 0.32, 1.42]), ...drum(0xe8b84a, 0.26, 0.4, [0.66, 0.32, 1.42]),
        ...[-1, 1].map((s) => rod(BRASS, 0.05, 2.2, [s * 0.75, 1.4, -1.4])), rod(BRASS, 0.05, 1.6, [0, 2.48, -1.4], [0, 0, PI / 2]), tube(BRASS, 0.62, 0.62, 0.05, [0, 1.75, -1.4], LYING, 24), ball(BRASS, 0.14, [0, 1.75, -1.36], [1, 1, 0.5]), rod(BRASS, 0.025, 1.5, [1.55, 1.05, -0.4]), tube(0xf0cc60, 0.4, 0.42, 0.02, [1.55, 1.8, -0.4], [0.2, 0, 0.12], 20),
      ],
      glow: upTo(18, (i) => [ball(i % 2 ? TURQUOISE_LIT : HONEY, 0.055, [sin(i * PI / 9) * 2.3, 0.3, cos(i * PI / 9) * 2.3])]),
    };
  },

  // ---- Backstage ----------------------------------------------------------------
  // Everybody's size, and it stretches.
  costumeRail: (n) => ({
    solid: [...[-0.82, 0.82].flatMap((x) => [rod(MILK, 0.035, 1.6, [x, 0.8, 0]), pad(PINK, [0.2, 0.14, 0.52], [x, 0.07, 0])]), rod(MILK, 0.035, 1.64, [0, 1.58, 0], [0, 0, PI / 2]), ...upTo(6, (i) => [pad([PINK, TURQUOISE, MILK, HONEY, PINK_DEEP, TURQUOISE_DEEP][(i + n) % 6], [0.24, 0.9 + (i % 3) * 0.1, 0.44], [(i - 2.5) * 0.25, 1.06 - (i % 3) * 0.05, 0], 0.5)])],
    glow: [],
  }),
  // A glass that says something nice. There are bulbs round it, and a note stuck to it in somebody's hand.
  dressingTable: (n) => ({
    solid: [pad(MILK, [1.72, 0.3, 0.7], [0, 0.72, 0], 0.6), ...[-0.66, 0.66].map((x) => tube(PINK, 0.12, 0.16, 0.62, [x, 0.31, 0])), cushion(PINK, [1.36, 1.0, 0.16], [0, 1.42, -0.2], { square: 0.5, round: 18, high: 10 }), cushion(0xbfe8f0, [1.12, 0.78, 0.1], [0, 1.42, -0.15], { square: 0.5, round: 18, high: 8 }), box(0xf6f0e0, [0.16, 0.16, 0.012], [0.36, 1.62, -0.08], [0, 0, 0.1]), ball(PINK_DEEP, 0.1, [-0.5, 0.92, 0.1]), tube(TURQUOISE, 0.06, 0.06, 0.2, [0.3 + (n % 3) * 0.1, 0.95, 0.12]), tube(HONEY, 0.08, 0.08, 0.1, [-0.2, 0.9, 0.16])],
    glow: upTo(10, (i) => { const turn = (i / 9 - 0.5) * PI * 1.2; return [ball(0xffe4c0, 0.055, [sin(turn) * 0.72, 1.44 + cos(turn) * 0.5, -0.1])]; }),
  }),
  // What the balloons are filled with. It does not say what it is, only that it is lovely.
  balloonTank: (n) => ({
    solid: [cushion([TURQUOISE, TURQUOISE, MILK][n % 3], [0.6, 1.2, 0.6], [0, 0.62, 0], { square: 0.4, ...small }), tube(BRASS, 0.07, 0.09, 0.2, [0, 1.28, 0]), ring(PINK, 0.1, 0.03, [0, 1.42, 0]), ...[[0.12, 2.0, -0.1, PINK], [-0.24, 1.82, 0.12, HONEY]].flatMap(([x, y, z, color]) => looseBalloon([x, y, z], 0.42, color, 10))],
    glow: [ring(TURQUOISE_LIT, 0.29, 0.02, [0, 0.62, 0], LYING)],
  }),
  // It is only ever pointed at the sky.
  confettiCannon: () => ({
    solid: [pad(PINK, [0.76, 0.36, 0.76], [0, 0.16, 0], 0.3), tube(MILK, 0.28, 0.18, 0.86, [0, 0.68, 0.08], [0.4, 0, 0]), ring(PINK_DEEP, 0.28, 0.05, [0, 1.07, 0.25], [PI / 2 + 0.4, 0, 0]), ...upTo(7, (i) => [box([PINK, TURQUOISE, HONEY, MILK][i % 4], [0.09, 0.02, 0.07], [sin(i * 2.4) * 0.5, 0.02, cos(i * 2.4) * 0.5], [0, i, 0])])],
    glow: [tube(HONEY, 0.23, 0.23, 0.02, [0, 1.06, 0.24], [0.4, 0, 0])],
  }),
  // You are to sit in it. Getting out of it is not gone into.
  softSeat: (n) => {
    const color = [PINK, TURQUOISE, MILK][n % 3];
    return { solid: [pad(color, [0.84, 0.5, 0.84], [0, 0.24, 0], 0.3), pad(color, [0.8, 0.6, 0.3], [0, 0.56, -0.26], 0.3), ...buttons(PINK_DEEP, 3, 0.5, [0, 0.62, -0.1])], glow: [] };
  },

  // ---- The stage ------------------------------------------------------------------
  // Twelve prizes on it, and you may have whichever you like, which nobody has ever believed.
  prizeWheel: () => ({
    solid: [
      pad(MILK, [2.4, 0.4, 0.62], [0, 0.18, 0], 0.6), ...[-1, 1].map((s) => rod(MILK, 0.07, 1.7, [s * 0.34, 0.96, -0.1], [0, 0, s * 0.2])),
      ...upTo(12, (i) => [paint(new THREE.CircleGeometry(1.06, 4, (i * PI) / 6, PI / 6), [PINK, MILK, TURQUOISE, HONEY][i % 4], [0, 1.62, 0.1])]), tube(PINK_DEEP, 1.12, 1.12, 0.08, [0, 1.62, 0.04], LYING, 36), ball(BRASS, 0.13, [0, 1.62, 0.14]), cone(PINK_DEEP, 0.12, 0.3, [0, 2.86, 0.14], [PI, 0, 0]),
    ],
    glow: upTo(12, (i) => [ball(HONEY, 0.05, [sin((i * PI) / 6) * 1.1, 1.62 + cos((i * PI) / 6) * 1.1, 0.12])]),
  }),
  // The applause: three marks for them and three for you, on either side of nothing. The hand is somebody else's to move.
  applauseDial: () => ({
    solid: [
      pad(MILK, [2.7, 0.44, 0.56], [0, 0.2, 0], 0.6), ...[-1, 1].map((s) => rod(BRASS, 0.07, 1.4, [s * 1.0, 1.0, -0.1])), paint(new THREE.CylinderGeometry(1.42, 1.42, 0.12, 32, 1, false, -PI / 2, PI).rotateX(PI / 2).rotateZ(PI), PINK_DEEP, [0, 1.5, 0]),
      paint(new THREE.CircleGeometry(1.3, 24, 0, PI), MILK, [0, 1.52, 0.07]), ...upTo(3, (i) => [paint(new THREE.RingGeometry(0.72, 1.18, 6, 1, PI / 2 + 0.1 + i * 0.47, 0.4), PINK, [0, 1.52, 0.08]), paint(new THREE.RingGeometry(0.72, 1.18, 6, 1, PI / 2 - 0.5 - i * 0.47, 0.4), TURQUOISE, [0, 1.52, 0.08])]), ball(BRASS, 0.12, [0, 1.56, 0.1]),
    ],
    glow: upTo(9, (i) => { const turn = (i / 8 - 0.5) * PI; return [ball(HONEY, 0.055, [sin(turn) * 1.38, 1.52 + cos(turn) * 1.38, 0.08])]; }),
  }),
  // Everything on it has a bow, and none of it has a price.
  prizeHeap: () => {
    const gift = (color, bow, [w, h, d], [x, y, z], turn = 0) => [box(color, [w, h, d], [x, y + h / 2, z], [0, turn, 0]), box(bow, [w * 0.18, h + 0.02, d + 0.02], [x, y + h / 2, z], [0, turn, 0]), box(bow, [w + 0.02, h + 0.02, d * 0.18], [x, y + h / 2, z], [0, turn, 0]), ...[-1, 1].map((s) => ball(bow, 0.11, [x + s * 0.1, y + h + 0.06, z], [1.2, 0.7, 0.8]))];
    return {
      solid: [
        ...gift(PINK, MILK, [1.0, 0.8, 0.9], [-1.1, 0, -0.1], 0.2), ...gift(TURQUOISE, HONEY, [1.2, 0.6, 1.0], [0.2, 0, 0], -0.15), ...gift(HONEY, PINK_DEEP, [0.8, 1.0, 0.8], [1.3, 0, -0.2], 0.3), ...gift(MILK, PINK, [0.8, 0.6, 0.7], [-0.5, 0.7, -0.2], -0.3), ...gift(PINK_DEEP, TURQUOISE, [0.6, 0.5, 0.6], [0.5, 0.6, -0.1], 0.5),
        // A bear as big as a door. It is the only one of them that anybody has asked for.
        cushion(0xc08a5a, [0.9, 1.0, 0.8], [0.0, 1.7, -0.3], { square: 0.15, ...small }), ball(0xc08a5a, 0.4, [0, 2.4, -0.24]), ...[-1, 1].flatMap((s) => [ball(0xc08a5a, 0.14, [s * 0.3, 2.74, -0.28]), ball(0xc08a5a, 0.19, [s * 0.48, 1.86, 0.02], [1, 1.6, 1]), ball(0x2b2c36, 0.045, [s * 0.14, 2.46, 0.13])]), ball(0xe8c49a, 0.17, [0, 2.3, 0.1], [1, 0.8, 0.8]), ball(0x2b2c36, 0.05, [0, 2.36, 0.24]), box(PINK, [0.4, 0.14, 0.06], [0, 2.08, 0.14]),
        ...looseBalloon([1.5, 2.5, -0.3], 0.6, PINK, 12), ...looseBalloon([-1.4, 2.1, -0.2], 0.5, TURQUOISE, 12),
      ],
      glow: [ball(HONEY, 0.1, [-1.1, 1.0, 0.36]), ball(PINK_LIT, 0.09, [1.3, 1.2, 0.2])],
    };
  },

  // ---- Their two lamps: each is a shape as well as a colour -------------------------
  pinkLamp: mushroom(PINK, PINK_LIT, PINK_DEEP),
  // Three balls, one on the next, like something that has been scooped.
  turquoiseLamp: () => ({
    solid: [pad(MILK, [0.56, 0.3, 0.56], [0, 0.13, 0], 0.3), tube(MILK, 0.09, 0.13, 0.7, [0, 0.55, 0]), ball(TURQUOISE_DEEP, 0.09, [0, 1.98, 0])],
    glow: [ball(TURQUOISE_LIT, 0.3, [0, 1.06, 0]), ball(TURQUOISE, 0.24, [0, 1.46, 0]), ball(TURQUOISE_LIT, 0.18, [0, 1.78, 0])],
  }),
});
