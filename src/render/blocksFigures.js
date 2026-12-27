// The monsters of The Blocks, as painted shapes, in the way of officeFigures.js. A gang is told
// by its light: the Void Warranties are lit orange, Exact Change yellow and the Static Choir pink.

import * as THREE from 'three';
import { arm, eyes, worker } from './officeFigures.js';
import { ball, box, cone, paint, rod } from './paint.js';

const ORANGE = 0xff8a3a;
const COIN = 0xffd94a;
const PINK = 0xff5ad0;
const CYAN = 0x5ae8ff;
const STEEL = 0x9aa4b2;
const IRON = 0x4a505c;
const BLACK = 0x1a1a22;
const COAT = 0x3a3f52;
const LEATHER = 0x5a3428;
const SKIN = 0xd8a27c;
const CHROME = 0xd8e0ea;
const GOLD = 0xd8a63c;

const drum = (color, top, bottom, height, at, turn) => paint(new THREE.CylinderGeometry(top, bottom, height, 16), color, at, turn);
const torus = (color, radius, tube, at, turn = [Math.PI / 2, 0, 0], arc = Math.PI * 2) => paint(new THREE.TorusGeometry(radius, tube, 7, 22, arc), color, at, turn);
const FRONT = [Math.PI / 2, 0, 0];
/** A loudspeaker that faces +z. */
const speaker = (radius, [x, y, z]) => [drum(BLACK, radius, radius, 0.05, [x, y, z], FRONT), drum(IRON, radius * 0.72, radius * 0.4, 0.05, [x, y, z + 0.02], FRONT), ball(CHROME, radius * 0.3, [x, y, z + 0.04])];
/** A mechanical claw that hangs, from its wrist down. */
const claw = (y, z, size = 1) => [
  ball(CHROME, 0.09 * size, [0, y, z]),
  ...[0, 1, 2].map((i) => box(CHROME, [0.05 * size, 0.3 * size, 0.05 * size], [Math.sin(i * 2.1) * 0.12 * size, y - 0.16 * size, z + Math.cos(i * 2.1) * 0.12 * size], [Math.cos(i * 2.1) * 0.4, 0, -Math.sin(i * 2.1) * 0.4])),
];

export const BLOCKS_FIGURES = {
  // ---- The Void Warranties: parts nobody made for them, and the light where it leaks.
  aftermarket: () => ({
    solid: [
      ...worker({ skin: SKIN, hair: 0x2a2a30, top: LEATHER, legs: COAT, wide: 1.3, tall: 1.02 }),
      box(STEEL, [0.44, 0.24, 0.3], [0.34, 1.14, 0], [0, 0, -0.25]), box(ORANGE, [0.2, 0.1, 0.02], [0.34, 1.14, 0.16], [0, 0, -0.25]), box(IRON, [0.36, 0.44, 0.22], [0, 0.92, -0.24]), rod(CHROME, 0.05, 0.4, [-0.14, 1.28, -0.28]), rod(CHROME, 0.05, 0.32, [0.12, 1.24, -0.28]),
      // The third and the fourth.
      box(STEEL, [0.13, 0.4, 0.13], [-0.5, 1.16, 0.06], [-0.9, 0, -0.5]), ball(IRON, 0.1, [-0.6, 1.0, 0.24]), box(IRON, [0.1, 0.32, 0.1], [-0.6, 0.9, 0.36], [-0.4, 0, 0]), box(0xb8925a, [0.34, 0.24, 0.26], [0.52, 0.78, 0.1], [0, 0.3, 0]), box(0xf0e8d8, [0.2, 0.02, 0.08], [0.52, 0.91, 0.1], [0, 0.3, 0]),
    ],
    glow: [box(ORANGE, [0.22, 0.05, 0.02], [0, 1.4, 0.185]), rod(ORANGE, 0.036, 0.03, [-0.14, 1.49, -0.28]), rod(ORANGE, 0.036, 0.03, [0.12, 1.41, -0.28]), ball(ORANGE, 0.05, [-0.6, 1.0, 0.34])],
    arm: arm([0.46, 1.16, 0], STEEL, IRON, [box(IRON, [0.34, 0.3, 0.34], [0, -0.62, 0.05]), ...[-0.1, 0, 0.1].map((x) => box(CHROME, [0.07, 0.09, 0.08], [x, -0.62, 0.25]))], 0.5),
  }),
  tinkerer: () => ({
    solid: [
      ...worker({ skin: 0xb88a68, hair: 0xe0d8c4, top: 0xc87a3a, legs: COAT, tall: 0.88 }), box(LEATHER, [0.4, 0.5, 0.03], [0, 0.66, 0.15]),
      box(IRON, [0.46, 0.54, 0.24], [0, 0.9, -0.24]), ...[-0.14, 0.14].map((x) => rod(CHROME, 0.02, 0.5, [x, 1.36, -0.24], [0, 0, x])), box(STEEL, [0.08, 0.3, 0.04], [-0.24, 1.2, -0.3], [0, 0, 0.4]), torus(CHROME, 0.08, 0.025, [0.28, 1.18, -0.28], [0, 0, 0]),
      drum(BLACK, 0.085, 0.085, 0.07, [-0.075, 1.2, 0.17], FRONT), drum(BLACK, 0.085, 0.085, 0.07, [0.075, 1.2, 0.17], FRONT),
    ],
    glow: [...eyes(ORANGE, 1.2, 0.21, 0.075, 0.05), ball(ORANGE, 0.045, [-0.18, 1.62, -0.24]), ball(ORANGE, 0.045, [0.18, 1.62, -0.24])],
    arm: arm([0.29, 0.98, 0], 0xc87a3a, 0xb88a68, [rod(BLACK, 0.035, 0.18, [0, -0.5, 0.08], FRONT), rod(CHROME, 0.016, 0.28, [0, -0.5, 0.28], FRONT), ball(0xfff0c0, 0.035, [0, -0.5, 0.43])], 0.44),
  }),
  extended_warranty: () => ({
    solid: [
      ...worker({ skin: 0x8a9098, hair: BLACK, top: 0x6a2f2a, legs: IRON, wide: 1.28, tall: 1.06 }),
      box(CHROME, [0.5, 0.38, 0.1], [0, 1.02, 0.17]), torus(IRON, 0.13, 0.03, [0, 1.02, 0.23], [0, 0, 0]), box(0x6a2f2a, [0.66, 0.9, 0.06], [0, 0.7, -0.22], [0.12, 0, 0]), ...[-0.4, 0.4].map((x) => ball(CHROME, 0.17, [x, 1.2, 0], [1, 0.7, 1])),
      // The certificate, laminated, on a chain.
      box(0xf4eedd, [0.24, 0.32, 0.02], [0.16, 0.68, 0.24], [0, 0, -0.1]), box(GOLD, [0.08, 0.08, 0.025], [0.2, 0.6, 0.245]),
    ],
    glow: [ball(ORANGE, 0.1, [0, 1.02, 0.22], [1, 1, 0.5]), ...eyes(ORANGE, 1.42, 0.17, 0.075, 0.035)],
    arm: arm([0.45, 1.18, 0], CHROME, IRON, [rod(IRON, 0.05, 0.86, [0, -0.52, 0.34], FRONT), torus(STEEL, 0.13, 0.05, [0, -0.52, 0.82], [0, Math.PI / 2, 0], 4.4)], 0.5),
  }),
  factory_reset: () => ({
    solid: [
      ...[-0.17, 0.17].flatMap((x) => [box(IRON, [0.22, 0.56, 0.26], [x, 0.34, 0]), box(BLACK, [0.26, 0.12, 0.4], [x, 0.06, 0.05]), drum(CHROME, 0.08, 0.08, 0.28, [x, 0.36, 0], [0, 0, Math.PI / 2])]),
      box(STEEL, [0.82, 0.62, 0.46], [0, 0.94, 0]), box(IRON, [0.88, 0.1, 0.5], [0, 1.22, 0]), box(BLACK, [0.4, 0.34, 0.03], [0, 0.94, 0.235]), ...[-0.44, 0.44].map((x) => ball(LEATHER, 0.2, [x, 1.18, 0])),
      box(CHROME, [0.34, 0.3, 0.32], [0, 1.46, 0.02]), box(IRON, [0.38, 0.07, 0.36], [0, 1.62, 0.02]), ...[-0.2, 0.2].map((x) => rod(CHROME, 0.055, 0.5, [x, 1.4, -0.3], [-0.2, 0, 0])),
      // Both of these are lefts.
      box(LEATHER, [0.18, 0.5, 0.2], [-0.54, 0.92, 0.12], [-0.5, 0, 0]), box(STEEL, [0.24, 0.26, 0.28], [-0.54, 0.62, 0.28]), box(STEEL, [0.14, 0.44, 0.16], [-0.62, 1.2, -0.12], [0.5, 0, -0.7]), box(IRON, [0.22, 0.2, 0.22], [-0.8, 1.0, -0.2]),
      // The jar he keeps them in.
      drum(0x8ab0a8, 0.09, 0.09, 0.2, [0.36, 0.62, 0.2]), drum(GOLD, 0.095, 0.095, 0.04, [0.36, 0.74, 0.2]),
    ],
    glow: [box(ORANGE, [0.26, 0.06, 0.02], [0, 1.47, 0.19]), ball(0xff4a2a, 0.12, [0, 0.94, 0.25], [1, 1, 0.45]), ...[-0.2, 0.2].map((x) => rod(ORANGE, 0.04, 0.04, [x, 1.66, -0.35], [-0.2, 0, 0]))],
    arm: arm([0.54, 1.16, 0], STEEL, IRON, [box(IRON, [0.4, 0.34, 0.4], [0, -0.66, 0.06]), box(ORANGE, [0.42, 0.05, 0.42], [0, -0.56, 0.06]), ...[-0.12, 0, 0.12].map((x) => box(CHROME, [0.08, 0.1, 0.1], [x, -0.68, 0.3]))], 0.52),
  }),

  // ---- Exact Change: machines, and what they do for coins.
  vendetta: () => ({
    solid: [
      ...[-0.26, 0.26].map((x) => box(BLACK, [0.2, 0.16, 0.36], [x, 0.08, 0])), box(0xb8303a, [0.98, 1.66, 0.62], [0, 0.98, 0]), box(0x7a1f2a, [1.02, 0.1, 0.66], [0, 1.8, 0]), box(BLACK, [0.62, 1.0, 0.03], [-0.13, 1.16, 0.31]),
      ...[0.8, 1.08, 1.36].flatMap((y, i) => [box(STEEL, [0.58, 0.03, 0.06], [-0.13, y, 0.33]), ...[-0.3, -0.13, 0.04].map((x, k) => drum([CYAN, COIN, 0x7ae08a][(i + k) % 3], 0.055, 0.055, 0.17, [x, y + 0.11, 0.34]))]),
      box(BLACK, [0.7, 0.2, 0.05], [-0.08, 0.42, 0.31]), box(CHROME, [0.16, 0.24, 0.03], [0.34, 1.0, 0.32]),
    ],
    glow: [box(COIN, [0.8, 0.13, 0.02], [0, 1.7, 0.325]), ...[-0.24, 0.0].map((x) => box(0xff4a2a, [0.17, 0.05, 0.02], [x - 0.01, 1.55, 0.335], [0, 0, x < -0.1 ? -0.35 : 0.35])), ...[0, 1, 2].map((i) => box(COIN, [0.1, 0.035, 0.02], [0.34, 1.34 - i * 0.07, 0.325]))],
    arm: arm([0.56, 1.2, 0], IRON, STEEL, [drum(0x7ae08a, 0.1, 0.1, 0.28, [0, -0.6, 0.06])], 0.46),
  }),
  expired_meter: () => ({
    solid: [
      drum(IRON, 0.2, 0.3, 0.12, [0, 0.06, 0]), rod(STEEL, 0.07, 1.06, [0, 0.62, 0]), box(IRON, [0.44, 0.44, 0.3], [0, 1.32, 0]), paint(new THREE.CylinderGeometry(0.22, 0.22, 0.3, 16, 1, false, -Math.PI / 2, Math.PI), IRON, [0, 1.54, 0], [Math.PI / 2, Math.PI, Math.PI]),
      box(BLACK, [0.32, 0.16, 0.02], [0, 1.52, 0.155]), box(CHROME, [0.05, 0.11, 0.03], [0.1, 1.22, 0.16]), ...[-0.3, 0.3].map((x) => box(STEEL, [0.24, 0.07, 0.07], [x, 1.3, 0.04], [0, 0, x < 0 ? 0.5 : -0.5])),
      // The clamp it means for you.
      torus(COIN, 0.19, 0.045, [-0.44, 1.06, 0.1], [0, 0.5, 0], 4.6),
    ],
    glow: [box(0xff4a2a, [0.27, 0.1, 0.02], [0, 1.52, 0.165]), ...eyes(COIN, 1.34, 0.16, 0.09, 0.034)],
    arm: arm([0.38, 1.24, 0], STEEL, IRON, [box(0xf4eedd, [0.2, 0.3, 0.015], [0, -0.42, 0.08], [0.3, 0, 0])], 0.32),
  }),
  keep_the_change: () => ({
    solid: [
      ...[-0.3, 0.3].map((x) => box(BLACK, [0.2, 0.14, 0.4], [x, 0.07, 0.02])), box(0xe8ecf0, [1.04, 1.16, 0.8], [0, 0.72, 0]), box(0xb8c4d0, [1.08, 0.24, 0.84], [0, 1.4, 0]), torus(CHROME, 0.34, 0.06, [0, 0.72, 0.41], [0, 0, 0]), drum(0x2a5a8a, 0.31, 0.31, 0.04, [0, 0.72, 0.41], FRONT),
      ...[[-0.12, 0.66, 0xd85a6a], [0.1, 0.62, COIN], [0.02, 0.84, 0xf0f0f0]].map(([x, y, color]) => ball(color, 0.1, [x, y, 0.42], [1.2, 0.8, 0.4])), box(CHROME, [0.3, 0.12, 0.03], [0.28, 1.4, 0.43]), box(BLACK, [0.12, 0.05, 0.02], [0.28, 1.4, 0.45]),
      box(STEEL, [0.14, 0.5, 0.16], [-0.6, 0.86, 0.06], [-0.4, 0, -0.2]), box(CHROME, [0.24, 0.22, 0.26], [-0.66, 0.6, 0.18]),
    ],
    glow: [torus(CYAN, 0.27, 0.022, [0, 0.72, 0.44], [0, 0, 0]), ...[-0.34, -0.18].map((x) => box(COIN, [0.1, 0.07, 0.02], [x, 1.42, 0.43]))],
    arm: arm([0.6, 1.12, 0], STEEL, CHROME, [box(CHROME, [0.28, 0.26, 0.3], [0, -0.58, 0.05])], 0.46),
  }),
  out_of_order: () => ({
    solid: [
      ...[-0.34, 0.34].map((x) => box(BLACK, [0.24, 0.16, 0.5], [x, 0.08, 0])), box(0x5a2f8a, [1.16, 0.62, 0.86], [0, 0.46, 0]), ...[-0.54, 0.54].flatMap((x) => [-0.38, 0.38].map((z) => box(CHROME, [0.07, 0.86, 0.07], [x, 1.18, z]))), box(0x2a3050, [1.0, 0.86, 0.04], [0, 1.18, -0.36]), box(0x5a2f8a, [1.2, 0.26, 0.9], [0, 1.72, 0]),
      // What nobody has won.
      ...[[-0.3, 0.1, 0xff8ab0], [0.02, -0.05, CYAN], [0.3, 0.12, 0x9ae06a], [-0.1, 0.24, COIN]].map(([x, z, color]) => ball(color, 0.17, [x, 0.9, z])), rod(CHROME, 0.02, 0.26, [0, 1.5, 0]), ...claw(1.36, 0, 0.8),
      box(CHROME, [0.4, 0.12, 0.16], [0.2, 0.72, 0.46]), rod(BLACK, 0.025, 0.16, [0.28, 0.84, 0.46]), ball(0xff4a4a, 0.05, [0.28, 0.94, 0.46]),
      box(0xf4eedd, [0.44, 0.24, 0.02], [-0.14, 1.08, 0.42], [0, 0, 0.14]), box(BLACK, [0.32, 0.03, 0.01], [-0.14, 1.12, 0.435], [0, 0, 0.14]), box(BLACK, [0.26, 0.03, 0.01], [-0.13, 1.05, 0.435], [0, 0, 0.14]),
    ],
    glow: [box(COIN, [1.0, 0.13, 0.02], [0, 1.73, 0.46]), ...[-0.22, 0.22].map((x) => ball(0xff4a2a, 0.07, [x, 1.44, 0.4], [1.3, 0.8, 0.4])), ...[-0.4, -0.2, 0].map((x) => box(PINK, [0.1, 0.1, 0.02], [x, 0.5, 0.44])), ...[-0.61, 0.61].map((x) => box(CYAN, [0.02, 0.5, 0.05], [x, 0.46, 0.2]))],
    arm: { at: [0.66, 1.4, 0], solid: [box(CHROME, [0.1, 0.6, 0.1], [0, -0.3, 0]), ...claw(-0.62, 0.02, 1.5)] },
  }),

  // ---- The Static Choir: robes, and whatever they are plugged into.
  backup_singer: () => ({
    solid: [
      paint(new THREE.ConeGeometry(0.36, 1.12, 14), 0x4a2a6a, [0, 0.56, 0]), box(0x4a2a6a, [0.4, 0.4, 0.26], [0, 0.98, 0]), box(0xe8d8f0, [0.42, 0.08, 0.28], [0, 1.16, 0]), ball(0xc89878, 0.16, [0, 1.34, 0.02]), ball(BLACK, 0.18, [0, 1.42, -0.04], [1.05, 0.85, 1]),
      torus(IRON, 0.19, 0.025, [0, 1.4, 0], [0, 0, 0], Math.PI), ...[-0.19, 0.19].map((x) => drum(PINK, 0.075, 0.075, 0.06, [x, 1.36, 0], [0, 0, Math.PI / 2])), box(0x4a2a6a, [0.13, 0.4, 0.15], [-0.27, 1.0, 0.1], [-0.8, 0, 0]), ball(0xc89878, 0.065, [-0.27, 0.92, 0.3]),
    ],
    glow: [ball(PINK, 0.055, [0, 1.28, 0.165], [1, 1.3, 0.5]), ...eyes(PINK, 1.37, 0.165, 0.06, 0.024), torus(PINK, 0.3, 0.012, [0, 0.2, 0])],
    arm: arm([0.26, 1.14, 0], 0x4a2a6a, 0xc89878, [rod(BLACK, 0.026, 0.2, [0, -0.46, 0.06], [0.5, 0, 0]), ball(CHROME, 0.055, [0, -0.36, 0.11])], 0.42),
  }),
  feedback: () => ({
    solid: [
      ...[-0.3, 0.3].flatMap((x) => [-0.2, 0.2].map((z) => drum(BLACK, 0.08, 0.08, 0.08, [x, 0.08, z], [0, 0, Math.PI / 2]))), box(0x2a2a36, [0.9, 0.84, 0.6], [0, 0.56, 0]), box(0x34343f, [0.8, 0.66, 0.54], [0.03, 1.32, 0], [0, 0.08, 0]), box(0x2a2a36, [0.56, 0.32, 0.44], [-0.05, 1.82, 0], [0, -0.14, 0]),
      ...speaker(0.31, [0, 0.56, 0.31]), ...speaker(0.24, [0.03, 1.32, 0.29]), ...[-0.18, 0.08].flatMap((x) => speaker(0.1, [x, 1.82, 0.235])),
      // The one cable.
      ...[0, 1, 2, 3, 4].map((i) => ball(0xff9a3a, 0.055, [0.46 + Math.sin(i * 1.2) * 0.09, 0.62 - i * 0.13, -0.2 - i * 0.07], [1, 1.2, 1.6])),
    ],
    glow: [torus(PINK, 0.32, 0.022, [0, 0.56, 0.345], [0, 0, 0]), torus(PINK, 0.25, 0.018, [0.03, 1.32, 0.325], [0, 0, 0]), ...[0, 1, 2, 3].map((i) => box([0x7ae08a, 0x7ae08a, COIN, 0xff4a4a][i], [0.05, 0.05, 0.02], [0.26 + i * 0.04 - 0.02 * i, 0.9 + i * 0.03, 0.305]))],
  }),
  opening_act: () => ({
    solid: [
      ...worker({ skin: 0xe0b898, hair: 0xb8b4c0, top: 0x2a6a8a, legs: BLACK, tie: PINK, tall: 1.04 }), box(0x2a6a8a, [0.5, 0.3, 0.08], [0, 0.56, -0.13]), ...[-0.24, 0.24].map((x) => box(CYAN, [0.16, 0.06, 0.24], [x, 1.18, 0])), cone(0xb8b4c0, 0.12, 0.34, [0, 1.6, 0.06], [0.7, 0, 0]),
      // He brought his own spotlight.
      rod(IRON, 0.02, 0.84, [-0.34, 1.5, -0.18], [0, 0, 0.12]), drum(BLACK, 0.12, 0.08, 0.18, [-0.38, 1.92, -0.1], [1.1, 0, 0]),
    ],
    glow: [drum(0xfff4c0, 0.1, 0.1, 0.02, [-0.38, 1.88, -0.015], [1.1, 0, 0]), ...eyes(PINK, 1.4, 0.17), ...[0, 1, 2].map((i) => ball(PINK, 0.022, [0.12, 0.76 + i * 0.12, 0.14]))],
    arm: arm([0.3, 1.14, 0], 0x2a6a8a, 0xe0b898, [rod(BLACK, 0.03, 0.24, [0, -0.52, 0.08], [0.7, 0, 0]), ball(CHROME, 0.075, [0, -0.42, 0.18])]),
  }),
  headliner: () => ({
    solid: [
      paint(new THREE.ConeGeometry(0.44, 1.0, 18), 0xc02a8a, [0, 0.5, 0]), box(0xc02a8a, [0.38, 0.46, 0.25], [0, 0.98, 0]), box(BLACK, [0.4, 0.06, 0.27], [0, 0.78, 0]), ball(0xa8745a, 0.16, [0, 1.38, 0.02]), ball(0xf0e8ff, 0.24, [0, 1.52, -0.06], [1.2, 1.1, 1]), ...[-0.24, 0.24].map((x) => ball(0xf0e8ff, 0.14, [x, 1.36, -0.08], [0.8, 1.4, 0.8])),
      // The collar is a horn, and works as one.
      paint(new THREE.CylinderGeometry(0.52, 0.16, 0.36, 18, 1, true, Math.PI * 0.62, Math.PI * 0.76), GOLD, [0, 1.3, -0.04]), ...[-0.3, 0.3].flatMap((x) => speaker(0.13, [x, 1.12, 0.1])), box(0xc02a8a, [0.12, 0.44, 0.14], [-0.28, 1.08, 0.12], [-1.1, 0, 0.3]), ball(0xa8745a, 0.065, [-0.34, 1.1, 0.36]),
    ],
    glow: [...eyes(CYAN, 1.4, 0.17, 0.065, 0.03), torus(PINK, 0.42, 0.022, [0, 0.12, 0]), torus(PINK, 0.33, 0.016, [0, 0.34, 0]), torus(PINK, 0.23, 0.014, [0, 0.56, 0]), ...[-0.1, 0, 0.1].map((x) => ball(0xfff4c0, 0.02, [x, 1.1, 0.14]))],
    arm: arm([0.27, 1.18, 0], 0xc02a8a, 0xa8745a, [rod(GOLD, 0.025, 1.3, [0, -0.44, 0.1]), ball(CHROME, 0.085, [0, 0.26, 0.1]), drum(BLACK, 0.2, 0.22, 0.05, [0, -1.02, 0.1])], 0.44),
  }),

  // ---- Nobody's.
  stringer: () => ({
    hovers: true,
    solid: [
      box(IRON, [0.42, 0.28, 0.46], [0, 1.18, 0]), box(COIN, [0.44, 0.05, 0.48], [0, 1.3, 0]), drum(BLACK, 0.17, 0.13, 0.26, [0, 1.16, 0.32], FRONT), drum(CHROME, 0.18, 0.18, 0.04, [0, 1.16, 0.44], FRONT),
      ...[-1, 1].flatMap((side) => [-0.18, 0.2].flatMap((z) => [box(STEEL, [0.26, 0.04, 0.05], [side * 0.32, 1.26, z]), drum(0xb8c8d8, 0.19, 0.19, 0.012, [side * 0.46, 1.32, z]), rod(BLACK, 0.03, 0.08, [side * 0.46, 1.28, z])])),
      box(BLACK, [0.2, 0.14, 0.08], [0, 1.4, 0.16]), rod(BLACK, 0.014, 0.4, [0.14, 1.5, -0.16], [-0.3, 0, 0]), box(0xf4eedd, [0.2, 0.26, 0.015], [-0.05, 0.9, 0.1], [0.2, 0.3, 0]),
    ],
    glow: [drum(0xb8f0ff, 0.11, 0.11, 0.02, [0, 1.16, 0.465], FRONT), box(0xfffbe0, [0.16, 0.09, 0.02], [0, 1.4, 0.205]), ball(0xff3a3a, 0.035, [0.15, 1.27, 0.24]), ball(0xff3a3a, 0.025, [0.14, 1.69, -0.22])],
  }),
  // He owns the coat, the tower and the rain.
  kingpin: () => ({
    solid: [
      ...[-0.14, 0.14].flatMap((x) => [box(0x1c1c2c, [0.2, 0.52, 0.24], [x, 0.3, 0]), box(BLACK, [0.2, 0.09, 0.34], [x, 0.045, 0.05])]), ball(0x24243a, 0.44, [0, 0.92, 0.02], [1.05, 1.0, 0.86]), box(0x24243a, [0.86, 0.36, 0.42], [0, 1.18, 0]), box(0xf0ece4, [0.22, 0.44, 0.04], [0, 1.08, 0.36], [-0.16, 0, 0]), box(GOLD, [0.08, 0.36, 0.03], [0, 1.06, 0.4], [-0.16, 0, 0]),
      ...[-0.16, 0.16].map((x) => box(GOLD, [0.06, 0.5, 0.03], [x, 1.08, 0.365], [-0.16, 0, x * 1.4])), ball(0xc8987a, 0.2, [0, 1.52, 0.04], [1, 1.05, 1]), box(BLACK, [0.3, 0.05, 0.05], [0, 1.45, 0.22]), drum(0x1c1c2c, 0.34, 0.34, 0.035, [0, 1.66, 0.02]), drum(0x1c1c2c, 0.2, 0.23, 0.22, [0, 1.78, 0.01]), torus(GOLD, 0.225, 0.022, [0, 1.71, 0.01]),
      // The coat, over the shoulders. Nobody has seen his other arm, and somebody has asked.
      ...[-0.46, 0.46].map((x) => ball(0x7a1f3a, 0.2, [x, 1.26, -0.04], [1.1, 0.8, 1])), box(0x7a1f3a, [0.98, 1.1, 0.07], [0, 0.72, -0.34], [0.14, 0, 0]), box(0xe8dcc8, [0.7, 0.13, 0.2], [0, 1.36, -0.2]), box(0x7a1f3a, [0.15, 0.8, 0.3], [-0.54, 0.86, -0.12]),
    ],
    glow: [box(COIN, [0.13, 0.05, 0.02], [-0.08, 1.55, 0.235]), box(COIN, [0.13, 0.05, 0.02], [0.08, 1.55, 0.235]), ball(0xff7a3a, 0.03, [0.1, 1.42, 0.34]), ball(COIN, 0.035, [0, 1.12, 0.425])],
    arm: arm([0.52, 1.22, 0], 0x24243a, 0xc8987a, [rod(BLACK, 0.035, 1.12, [0, -0.62, 0.14]), ball(GOLD, 0.085, [0, -0.05, 0.14]), drum(GOLD, 0.045, 0.03, 0.08, [0, -1.16, 0.14])], 0.46),
  }),
};
