// Who is on board, for floorPeople.js. None of them was meant to be here today.

import * as THREE from 'three';
import { arm, eyes, worker } from './officeFigures.js';
import { ball, box, cone, paint, rod } from './paint.js';
import { along } from './undertowFigures.js';

const WHITE = 0xe6e0d0;
const CREAM = 0xc8bfa4;
const GREY = 0x7c7a74;
const DARK = 0x2c2e36;
const ORANGE = 0xe0702a;
const FOIL = 0xd8a84c;
const PAPER = 0xf4eedd;
const LEAF = 0x4f8a44;
const TOMATO = 0xd8402c;
const SCREEN = 0x9fffd0;

const ring = (color, radius, tube, at, turn = [Math.PI / 2, 0, 0], arc = Math.PI * 2) => paint(new THREE.TorusGeometry(radius, tube, 6, 18, arc), color, at, turn);
const FORWARD = [Math.PI / 2, 0, 0];
/** A flight suit's patches: where it has been, and one for turning up. */
const patches = [box(0x4a7ab0, [0.08, 0.08, 0.015], [-0.13, 1.03, 0.14]), box(FOIL, [0.08, 0.06, 0.015], [0.13, 1.04, 0.14])];

export const ORBIT_PEOPLE = {
  // The wheel of a door that is not to be opened is worn as others wear a tie.
  f11_attendant: () => ({
    solid: [
      ...worker({ skin: 0xc48a64, hair: 0x4a3428, top: ORANGE, legs: ORANGE, tall: 1.02, wide: 1.08 }), ...patches, box(DARK, [0.5, 0.06, 0.3], [0, 0.64, 0]), rod(WHITE, 0.2, 0.1, [0, 1.52, 0]), box(WHITE, [0.3, 0.03, 0.16], [0, 1.48, 0.18]),
      ring(GREY, 0.17, 0.025, [0, 0.9, 0.2], [0, 0, 0]), ...[0, 1, 2].map((i) => rod(GREY, 0.015, 0.32, [0, 0.9, 0.2], [0, 0, i * 1.047])), rod(DARK, 0.012, 0.5, [-0.1, 1.12, 0.12], [0, 0, 0.35]), rod(DARK, 0.012, 0.5, [0.1, 1.12, 0.12], [0, 0, -0.35]),
    ],
    glow: [box(SCREEN, [0.06, 0.05, 0.02], [0, 1.53, 0.2])],
    arm: arm([0.32, 1.1, 0], ORANGE, 0xc48a64, [box(DARK, [0.05, 0.02, 0.26], [0, -0.52, 0.16]), box(PAPER, [0.28, 0.2, 0.02], [0, -0.52, 0.3], [-0.5, 0, 0]), box(TOMATO, [0.2, 0.05, 0.01], [0, -0.5, 0.318], [-0.5, 0, 0])]),
  }),
  // One of six. She has brought the other five's luggage, and their helmets.
  f11_relief: () => ({
    solid: [
      ...worker({ skin: 0x8a5a3e, hair: 0x221c20, top: 0x3a5a8a, legs: 0x3a5a8a, tall: 0.96 }), ...patches, ball(0x221c20, 0.1, [0, 1.46, -0.16]), box(ORANGE, [0.46, 0.05, 0.28], [0, 0.62, 0]),
      // A tower of packs on her back, each with a name on it.
      ...[0, 1, 2].flatMap((i) => [box([CREAM, 0x5a7a6a, 0x8a4a4a][i], [0.5 - i * 0.05, 0.3, 0.3], [(i % 2) * 0.04, 0.78 + i * 0.32, -0.32]), box(PAPER, [0.18, 0.07, 0.01], [(i % 2) * 0.04, 0.8 + i * 0.32, -0.476])]),
      ...[[-0.46, 0.17, 0.14], [-0.62, 0.17, -0.2], [0.5, 0.17, 0.24], [-0.52, 0.46, -0.04]].flatMap(([x, y, z]) => [ball(WHITE, 0.17, [x, y, z]), ball(0x3a4a62, 0.14, [x, y, z + 0.06], [1, 0.8, 0.9])]),
    ],
    glow: [],
    arm: arm([0.28, 1.02, 0], 0x3a5a8a, 0x8a5a3e, [ball(WHITE, 0.17, [0.02, -0.62, 0.08]), ball(0x3a4a62, 0.14, [0.02, -0.62, 0.14], [1, 0.8, 0.9])]),
  }),
  // A face on a screen on a trolley. What you see is what it said some time ago.
  f11_ground: () => ({
    solid: [
      ...[0, 1, 2, 3].map((i) => box(DARK, [0.07, 0.05, 0.42], [Math.sin(i * 1.571 + 0.78) * 0.18, 0.08, Math.cos(i * 1.571 + 0.78) * 0.18], [0, i * 1.571 + 0.78, 0])), ...[0, 1, 2, 3].map((i) => ball(DARK, 0.055, [Math.sin(i * 1.571 + 0.78) * 0.36, 0.055, Math.cos(i * 1.571 + 0.78) * 0.36])),
      rod(GREY, 0.045, 1.0, [0, 0.56, 0]), box(CREAM, [0.4, 0.24, 0.3], [0, 0.42, -0.02]), box(CREAM, [0.86, 0.72, 0.28], [0, 1.34, -0.03]), box(DARK, [0.74, 0.58, 0.04], [0, 1.36, 0.11]), box(ORANGE, [0.88, 0.05, 0.3], [0, 1.72, -0.03]),
      rod(GREY, 0.012, 0.42, [-0.26, 1.92, -0.06], [0, 0, 0.35]), rod(GREY, 0.012, 0.42, [0.26, 1.92, -0.06], [0, 0, -0.35]), box(DARK, [0.5, 0.04, 0.04], [0, 1.0, 0.13]), ...along([[0, 0.34, -0.16], [0.2, 0.1, -0.3], [-0.1, 0.03, -0.46], [0.24, 0.03, -0.6]], 9, [0.025, 0.025], DARK),
      box(PAPER, [0.3, 0.12, 0.01], [0, 0.42, 0.135]),
    ],
    glow: [
      box(0x14506a, [0.68, 0.52, 0.01], [0, 1.36, 0.135]), ball(0x8ad8f0, 0.13, [0, 1.38, 0.13], [1, 1.2, 0.2]), box(0x8ad8f0, [0.42, 0.12, 0.01], [0, 1.16, 0.142]), ring(0xd8f4ff, 0.15, 0.016, [0, 1.4, 0.15], [0, 0, 0], Math.PI), ...eyes(0x0c2c3c, 1.41, 0.165, 0.05, 0.02),
      box(0xffb648, [0.18, 0.03, 0.01], [-0.22, 1.58, 0.145]), box(0x14506a, [0.68, 0.012, 0.012], [0, 1.3, 0.16]),
    ],
    arm: arm([0.46, 1.24, 0], GREY, DARK, [box(CREAM, [0.05, 0.2, 0.09], [0, -0.5, 0.08], [0.4, 0, 0])], 0.36),
  }),
  // The line goes from his belt to the floor, twice round his own boot, and is tied in a bow.
  f11_gardener: () => ({
    solid: [
      ...worker({ skin: 0xe8c4a4, hair: 0xb8b0a4, top: 0xb4c8a0, legs: 0x5a6a4a, tall: 1.0, wide: 1.12 }), box(0x5a6a4a, [0.4, 0.62, 0.03], [0, 0.74, 0.16]), box(0x3a4a30, [0.26, 0.14, 0.03], [0, 0.6, 0.18]), ball(0xb8b0a4, 0.12, [0, 1.22, 0.1], [1, 0.9, 0.6]),
      rod(CREAM, 0.34, 0.025, [0, 1.47, 0]), ball(CREAM, 0.19, [0, 1.49, 0], [1, 0.72, 1]), ring(ORANGE, 0.19, 0.02, [0, 1.5, 0]),
      ...along([[0.24, 0.66, 0.06], [0.52, 0.5, 0.16], [0.62, 0.1, 0.02], [0.4, 0.03, -0.3], [0.0, 0.04, -0.42], [-0.44, 0.03, -0.2]], 16, [0.026, 0.026], (i) => (i % 2 ? ORANGE : WHITE)), ring(GREY, 0.08, 0.02, [-0.5, 0.05, -0.18]),
      box(CREAM, [0.34, 0.2, 0.26], [-0.34, 0.66, 0.24]), ...[[-0.44, 0.24], [-0.32, 0.18], [-0.24, 0.28], [-0.36, 0.32]].map(([x, z]) => ball(TOMATO, 0.075, [x, 0.79, z])), ball(LEAF, 0.05, [-0.28, 0.86, 0.22], [1.6, 0.4, 1]),
    ],
    glow: [],
    arm: arm([0.33, 1.08, 0], 0xb4c8a0, 0xe8c4a4, [ball(TOMATO, 0.095, [0, -0.56, 0.12]), cone(LEAF, 0.05, 0.05, [0, -0.46, 0.12])]),
  }),
  // In the bag up to the chest already, with the mask pushed up, waiting for it to be quiet.
  f11_sleeper: () => ({
    solid: [
      paint(new THREE.CapsuleGeometry(0.31, 0.62, 5, 14), 0x4a5a86, [0, 0.62, 0]), ...[0.34, 0.6, 0.86].map((y) => ring(0x36446a, 0.31, 0.025, [0, y, 0])), box(FOIL, [0.03, 0.66, 0.02], [0.08, 0.66, 0.31]), ring(0xd8b8a0, 0.27, 0.05, [0, 1.08, 0]),
      box(PAPER, [0.42, 0.24, 0.24], [0, 1.16, 0]), ball(0xd8a888, 0.17, [0, 1.36, 0.02], [0.95, 1.1, 0.95]), ball(0x8a4a2a, 0.185, [0, 1.42, -0.03], [1, 0.85, 1]), ...[0, 1, 2].map((i) => cone(0x8a4a2a, 0.045, 0.16, [-0.09 + i * 0.09, 1.58, -0.04], [0, 0, 0.5 - i * 0.5])),
      box(0x8a5a9a, [0.32, 0.08, 0.05], [0, 1.47, 0.14], [-0.3, 0, 0]), ball(WHITE, 0.17, [0.02, 1.32, -0.24], [1.6, 1, 0.6]), ...[-0.06, 0.06].map((x) => box(DARK, [0.07, 0.012, 0.02], [x, 1.37, 0.175])),
    ],
    glow: [],
    arm: arm([0.3, 1.0, 0.04], PAPER, 0xd8a888, [rod(WHITE, 0.055, 0.11, [0, -0.46, 0.12]), ring(WHITE, 0.035, 0.012, [0.07, -0.46, 0.12], [0, 0, 0])], 0.36),
  }),
};

/** What one of them asks for, for findView.js: it is the first there has been, and it has a label. */
export const ORBIT_THINGS = {
  first_tomato: () => ({
    solid: [
      ball(TOMATO, 0.2, [0, 0.18, 0], [1.08, 0.88, 1.08]), ...[0, 1, 2, 3, 4].map((i) => box(LEAF, [0.05, 0.015, 0.17], [Math.sin(i * 1.257) * 0.07, 0.36, Math.cos(i * 1.257) * 0.07], [0.25, i * 1.257, 0])), rod(LEAF, 0.014, 0.1, [0, 0.4, 0]),
      box(PAPER, [0.17, 0.09, 0.012], [0.17, 0.42, 0], [0, 0.3, 0.2]), rod(CREAM, 0.006, 0.18, [0.08, 0.42, 0], [0, 0, 1.4]),
    ],
    glow: [],
  }),
};
