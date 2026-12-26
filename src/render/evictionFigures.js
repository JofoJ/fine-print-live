// The monsters of the Eviction, as painted shapes, in the way of officeFigures.js.

import * as THREE from 'three';
import { arm, eyes } from './officeFigures.js';
import { ball, box, cone, paint, rod } from './paint.js';

const PAPER = 0xf4eedd;
const IRON = 0x626a7a;
const DARK = 0x3c4250;
const BRASS = 0xc89a48;
const WAX = 0xb8322e;
const OAK = 0x8a5a34;
const WALNUT = 0x5a3822;
const PINE = 0xc89a66;
const SHEET = 0xe6e2da;
const FOLD = 0xc6c0b8;
const ROBE = 0x6a2438;
const ERMINE = 0xf2ece2;
const BLACK = 0x1c1a22;

const torus = (color, radius, tube, at, turn = [Math.PI / 2, 0, 0], arc = Math.PI * 2) => paint(new THREE.TorusGeometry(radius, tube, 7, 22, arc), color, at, turn);
const drum = (color, top, bottom, height, at, turn) => paint(new THREE.CylinderGeometry(top, bottom, height, 16), color, at, turn);
/** Balls along a bend, from one point to another by way of a third. */
const neck = (color, from, by, to, [thick, thin], count = 7) => Array.from({ length: count }, (_, i) => {
  const t = i / (count - 1);
  const at = [0, 1, 2].map((k) => (1 - t) ** 2 * from[k] + 2 * t * (1 - t) * by[k] + t * t * to[k]);
  return ball(color, thick + (thin - thick) * t, at);
});
/** A drawer front with its two knobs, on whatever stands behind it. */
const drawer = (wide, tall, [x, y, z]) => [
  box(PINE, [wide, tall, 0.03], [x, y, z]), ...[-0.28, 0.28].map((side) => ball(BRASS, 0.028, [x + side * wide, y, z + 0.03])),
];

export const EVICTION_FIGURES = {
  bailiff: () => ({
    solid: [
      ...[-0.15, 0.15].flatMap((x) => [box(DARK, [0.2, 0.3, 0.22], [x, 0.44, 0]), box(IRON, [0.22, 0.28, 0.24], [x, 0.2, 0]), box(DARK, [0.24, 0.09, 0.36], [x, 0.05, 0.05]), ball(BRASS, 0.06, [x, 0.36, 0.12])]),
      box(IRON, [0.6, 0.54, 0.4], [0, 0.9, 0]), box(DARK, [0.62, 0.08, 0.42], [0, 0.62, 0]), ...[-0.4, 0.4].map((x) => ball(IRON, 0.19, [x, 1.14, 0], [1, 0.85, 1])), ...[-0.4, 0.4].map((x) => torus(BRASS, 0.17, 0.02, [x, 1.09, 0])),
      // The tabard has the seal on it, and the helmet has a door knocker for a chin.
      box(WAX, [0.4, 0.74, 0.02], [0, 0.78, 0.215]), drum(BRASS, 0.11, 0.11, 0.03, [0, 0.96, 0.235], [Math.PI / 2, 0, 0]),
      drum(IRON, 0.19, 0.22, 0.34, [0, 1.42, 0]), ball(IRON, 0.19, [0, 1.59, 0], [1, 0.6, 1]), box(BLACK, [0.3, 0.05, 0.06], [0, 1.46, 0.18]), box(DARK, [0.035, 0.3, 0.05], [0, 1.38, 0.215]), torus(BRASS, 0.075, 0.018, [0, 1.27, 0.25], [0.2, 0, 0]),
      // The list, which goes on.
      box(IRON, [0.14, 0.4, 0.16], [-0.4, 0.92, 0.12], [-0.7, 0, 0]), rod(OAK, 0.03, 0.4, [-0.36, 0.86, 0.36], [0, 0, Math.PI / 2]), box(PAPER, [0.32, 0.62, 0.015], [-0.36, 0.55, 0.38]),
      ...[0, 1, 2, 3, 4].map((i) => box(0x8a8478, [0.22, 0.015, 0.005], [-0.36, 0.78 - i * 0.1, 0.392])),
    ],
    glow: eyes(0xff7a3a, 1.46, 0.215, 0.07, 0.026),
    arm: arm([0.44, 1.1, 0], IRON, DARK, [rod(OAK, 0.035, 0.72, [0, -0.5, 0.26], [Math.PI / 2, 0, 0]), box(DARK, [0.2, 0.24, 0.2], [0, -0.5, 0.64]), torus(BRASS, 0.12, 0.028, [0, -0.5, 0.78], [0, 0, 0])], 0.44),
  }),
  // It is on one leg whenever nobody is looking.
  process_server: () => ({
    solid: [
      ...[-0.08, 0.08].flatMap((x) => [rod(0xc8883a, 0.022, 0.62, [x, 0.33, 0]), ball(0xc8883a, 0.036, [x, 0.36, 0]), ...[-0.35, 0, 0.35].map((turn) => box(0xc8883a, [0.025, 0.02, 0.18], [x + Math.sin(turn) * 0.07, 0.02, 0.07], [0, turn, 0]))]),
      ball(0x8ea2b8, 0.27, [0, 0.82, -0.04], [0.85, 0.95, 1.3]), ball(0xe8ecf0, 0.2, [0, 0.8, 0.12], [0.8, 1.1, 0.9]), ...[-0.22, 0.22].map((x) => paint(new THREE.SphereGeometry(0.24, 10, 8).scale(0.3, 0.8, 1.35), 0x5c7088, [x, 0.86, -0.12], [0.25, 0, 0])),
      cone(0x4a5a70, 0.11, 0.34, [0, 0.74, -0.44], [-Math.PI / 2 - 0.3, 0, 0]), ...neck(0xe8ecf0, [0, 0.98, 0.16], [0, 1.2, 0.46], [0, 1.52, 0.12], [0.1, 0.075], 9),
      ball(0xe8ecf0, 0.13, [0, 1.6, 0.14], [0.9, 0.9, 1.15]), box(0x2c3648, [0.05, 0.05, 0.3], [0.09, 1.65, 0.06], [0.2, 0, 0]), box(0x2c3648, [0.05, 0.05, 0.3], [-0.09, 1.65, 0.06], [0.2, 0, 0]), cone(0xe0a83a, 0.048, 0.5, [0, 1.56, 0.48], [Math.PI / 2 + 0.08, 0, 0]),
      // The hat, and what is in the beak.
      drum(BLACK, 0.2, 0.2, 0.025, [0, 1.72, 0.1], [-0.1, 0, 0]), drum(BLACK, 0.135, 0.125, 0.27, [0, 1.86, 0.08], [-0.1, 0, 0]), drum(WAX, 0.132, 0.132, 0.05, [0, 1.76, 0.095], [-0.1, 0, 0]),
      box(PAPER, [0.3, 0.2, 0.02], [0, 1.44, 0.62], [0.15, 0, 0]), box(OAK, [0.08, 0.7, 0.03], [0.02, 0.92, 0.24], [-0.5, 0, 0.7]), box(OAK, [0.14, 0.24, 0.26], [-0.32, 0.62, 0.02]), box(PAPER, [0.05, 0.1, 0.2], [-0.32, 0.77, 0.02]),
    ],
    glow: [...eyes(0xffd84a, 1.63, 0.25, 0.09, 0.026), ball(0xff5a4a, 0.035, [0, 1.42, 0.637], [1, 1, 0.4])],
  }),
  // Two wardrobes, a chest of drawers and a carpet, and all of them somebody's.
  removal_golem: () => ({
    solid: [
      ...[-0.24, 0.24].flatMap((x) => [box(WALNUT, [0.32, 0.5, 0.34], [x, 0.27, 0]), ...drawer(0.24, 0.14, [x, 0.38, 0.18]), ...drawer(0.24, 0.14, [x, 0.19, 0.18])]),
      box(OAK, [0.92, 0.78, 0.5], [0, 0.94, 0]), box(WALNUT, [1.0, 0.07, 0.56], [0, 1.35, 0]), box(WALNUT, [0.98, 0.06, 0.54], [0, 0.56, 0]), box(WALNUT, [0.02, 0.7, 0.02], [0, 0.94, 0.26]),
      ...[-0.23, 0.23].map((x) => box(PINE, [0.36, 0.6, 0.02], [x, 0.94, 0.26])), ...[-0.06, 0.06].map((x) => ball(BRASS, 0.03, [x, 0.94, 0.29])),
      box(PINE, [0.46, 0.34, 0.36], [0, 1.57, 0.02]), box(OAK, [0.52, 0.05, 0.42], [0, 1.76, 0.02]), box(BLACK, [0.3, 0.07, 0.02], [0, 1.48, 0.2]),
      // Rope, a lampshade, and the arm that does not swing.
      ...[0.74, 1.14].map((y) => box(0xd8c498, [0.95, 0.035, 0.53], [0, y, 0])), drum(0xe0c070, 0.1, 0.2, 0.22, [0.1, 1.9, 0], [0, 0, 0.18]), box(WALNUT, [0.24, 0.72, 0.28], [-0.62, 1.0, 0.06], [-0.25, 0, -0.12]), box(OAK, [0.28, 0.2, 0.32], [-0.68, 0.6, 0.16], [-0.25, 0, -0.12]),
    ],
    glow: [...eyes(0x8affc8, 1.62, 0.205, 0.11, 0.045), box(0xfff0a8, [0.12, 0.02, 0.12], [0.1, 1.79, 0])],
    arm: arm([0.6, 1.26, 0], WALNUT, OAK, [rod(0x9a3a4a, 0.13, 1.1, [0, -0.56, 0.4], [Math.PI / 2, 0, 0]), ...[0.0, 0.4, 0.8].map((z) => torus(0xe0c070, 0.132, 0.015, [0, -0.56, z], [0, 0, 0]))], 0.5),
    rocks: true,
  }),
  flat_packed: () => ({
    // Before anybody comes there is a neat pile, and the sheet with the pictures on it.
    folded: [
      ...[0, 1, 2, 3].map((i) => box(i % 2 ? PINE : OAK, [0.9 - i * 0.05, 0.07, 0.62 - i * 0.03], [i * 0.01, 0.04 + i * 0.075, 0], [0, i * 0.04, 0])), box(PAPER, [0.34, 0.012, 0.44], [0.1, 0.32, 0.02], [0, 0.3, 0]),
      ...[-0.05, 0.05, 0.13].map((z) => box(0x8a8478, [0.2, 0.004, 0.02], [0.1, 0.33, z], [0, 0.3, 0])), rod(IRON, 0.014, 0.2, [-0.26, 0.32, 0.1], [Math.PI / 2, 0, 0.5]), box(WAX, [0.07, 0.32, 0.64], [-0.36, 0.17, 0]),
    ],
    solid: [
      ...[[-0.3, 0.2], [0.3, 0.2], [-0.3, -0.2], [0.26, -0.16]].map(([x, z], i) => rod(OAK, 0.045, 0.3, [x, 0.16, z], [0, 0, (i % 2 ? -1 : 1) * 0.15])), box(PINE, [0.84, 0.4, 0.06], [0, 0.52, 0.27], [0.06, 0, 0.03]), box(OAK, [0.84, 0.4, 0.06], [0, 0.5, -0.27]),
      ...[-0.42, 0.42].map((x) => box(OAK, [0.06, 0.42, 0.52], [x, 0.51, 0], [0, 0, x * 0.2])), box(WALNUT, [0.8, 0.05, 0.54], [0, 0.36, 0]), box(0x3a1420, [0.72, 0.04, 0.48], [0, 0.66, 0]),
      // The lid is on by one hinge.
      box(PINE, [0.92, 0.09, 0.62], [0.03, 1.02, -0.2], [-0.75, 0, 0.07]), box(OAK, [0.92, 0.12, 0.05], [0.03, 1.21, 0.0], [-0.75, 0, 0.07]), ...[-0.34, 0.34].map((x) => box(BRASS, [0.07, 0.42, 0.02], [x, 0.52, 0.31])),
      ...[-0.32, -0.19, -0.06, 0.07, 0.2, 0.33].flatMap((x, i) => [cone(ERMINE, 0.045, 0.16, [x, 0.78, 0.24]), cone(ERMINE, 0.04, 0.14, [x + 0.03, 1.05 - i * 0.008, 0.05], [Math.PI - 0.6, 0, 0])]),
      box(0xc84a5a, [0.2, 0.04, 0.42], [0.02, 0.7, 0.36], [0.35, 0, 0]), box(PINE, [0.1, 0.5, 0.05], [-0.56, 0.5, 0.1], [0, 0, 0.5]),
    ],
    glow: [...eyes(0xffc83a, 0.95, 0.03, 0.16, 0.05), ball(0xff5a4a, 0.03, [0, 0.56, 0.32])],
    arm: arm([0.48, 0.62, 0.05], PINE, OAK, [rod(IRON, 0.03, 0.5, [0, -0.32, 0.26], [Math.PI / 2, 0, 0]), rod(IRON, 0.03, 0.18, [0, -0.24, 0.5])], 0.26),
  }),
  // It is an armchair, or it was.
  dust_sheet: () => ({
    hovers: true,
    solid: [
      paint(new THREE.CylinderGeometry(0.26, 0.6, 1.0, 14), SHEET, [0, 0.56, 0]), ball(SHEET, 0.3, [0, 1.2, 0], [1, 1.15, 0.9]), ...[-0.4, 0.4].map((x) => ball(SHEET, 0.2, [x, 0.8, 0.1], [0.9, 0.9, 1.3])),
      ...Array.from({ length: 12 }, (_, i) => ball(i % 2 ? SHEET : FOLD, 0.13, [Math.sin((i / 12) * Math.PI * 2) * 0.55, 0.1 + (i % 3) * 0.03, Math.cos((i / 12) * Math.PI * 2) * 0.55], [1, 1.3, 1])),
      ...[-0.36, -0.12, 0.14, 0.38].map((x, i) => box(FOLD, [0.035, 0.7 - (i % 2) * 0.16, 0.05], [x, 0.5, 0.46 - Math.abs(x) * 0.35], [-0.3, 0, x * 0.4])),
      ...[-0.1, 0.1].map((x) => ball(BLACK, 0.07, [x, 1.24, 0.235], [0.8, 1.3, 0.5])), ball(BLACK, 0.06, [0, 1.06, 0.26], [1.1, 0.8, 0.4]),
      box(PINE, [0.24, 0.16, 0.015], [0.24, 0.72, 0.4], [-0.2, 0.3, 0.12]), box(WAX, [0.16, 0.025, 0.006], [0.242, 0.74, 0.41], [-0.2, 0.3, 0.12]),
    ],
    glow: eyes(0x9ae0ff, 1.25, 0.275, 0.1, 0.026),
  }),
  distressed_chair: () => ({
    solid: [
      ...[[-0.22, 0.2], [0.22, 0.2], [-0.22, -0.2], [0.22, -0.2]].flatMap(([x, z]) => [rod(WALNUT, 0.035, 0.42, [x, 0.22, z]), ball(WALNUT, 0.052, [x, 0.03, z])]), box(OAK, [0.54, 0.07, 0.5], [0, 0.45, 0]), box(WAX, [0.46, 0.08, 0.42], [0, 0.51, 0.01]),
      ...[-0.23, 0.23].flatMap((x) => [rod(WALNUT, 0.036, 0.84, [x, 0.88, -0.22], [-0.1, 0, 0]), ball(BRASS, 0.05, [x, 1.32, -0.27])]), box(OAK, [0.44, 0.2, 0.05], [0, 1.14, -0.24], [-0.1, 0, 0]), box(OAK, [0.44, 0.1, 0.05], [0, 0.84, -0.21], [-0.1, 0, 0]),
      ...[-0.1, 0.1].map((x) => rod(OAK, 0.02, 0.3, [x, 0.98, -0.225], [-0.1, 0, 0])), ...[-0.27, 0.27].flatMap((x) => [box(WALNUT, [0.06, 0.05, 0.42], [x, 0.74, -0.02]), rod(WALNUT, 0.026, 0.26, [x, 0.6, 0.16]), ball(WALNUT, 0.055, [x, 0.75, 0.2])]),
      // Its lot number.
      box(PAPER, [0.13, 0.2, 0.012], [0.16, 0.68, 0.24], [0.15, 0, 0.2]), rod(0xd8c498, 0.006, 0.16, [0.2, 0.8, 0.2], [0.3, 0, 0.3]),
    ],
    glow: [...eyes(0xff6a4a, 1.16, -0.2, 0.1, 0.034), box(0xff6a4a, [0.18, 0.025, 0.01], [0, 1.08, -0.205], [-0.1, 0, 0])],
    rocks: true,
  }),
  auction_gavel: () => ({
    hovers: true,
    solid: [
      drum(WALNUT, 0.34, 0.38, 0.12, [0, 0.12, 0]), torus(BRASS, 0.36, 0.022, [0, 0.12, 0]), rod(OAK, 0.05, 0.76, [0, 0.72, -0.12], [-0.12, 0, 0]), ball(OAK, 0.085, [0, 0.36, -0.08]), ...[0.56, 0.7].map((y) => torus(BRASS, 0.056, 0.014, [0, y, -0.11])),
      drum(WALNUT, 0.27, 0.27, 0.62, [0, 1.26, -0.1], [Math.PI / 2, 0, Math.PI / 2]), ...[-0.24, 0.24].map((x) => drum(BRASS, 0.285, 0.285, 0.06, [x, 1.26, -0.1], [0, 0, Math.PI / 2])), ...[-0.36, 0.36].map((x) => drum(OAK, 0.25, 0.2, 0.1, [x, 1.26, -0.1], [0, 0, (x < 0 ? 1 : -1) * Math.PI / 2])),
      // Whoever has been bidding is still holding these up.
      ...[[-0.52, 0.78, 0.3], [0.54, 0.92, -0.25], [0.44, 0.52, 0.4]].flatMap(([x, y, turn]) => [rod(PINE, 0.018, 0.26, [x, y - 0.2, 0.12], [0, 0, turn]), drum(PAPER, 0.13, 0.13, 0.02, [x - Math.sin(turn) * 0.18, y, 0.12], [Math.PI / 2, 0, 0]), box(WAX, [0.03, 0.12, 0.01], [x - Math.sin(turn) * 0.18, y, 0.135])]),
    ],
    glow: [...eyes(0xffb03a, 1.32, 0.17, 0.1, 0.04), box(0xffb03a, [0.2, 0.03, 0.02], [0, 1.18, 0.16])],
  }),

  // ---- Bosses ----
  // Three legs, as anything that has to be level has, and one eye.
  the_surveyor: () => ({
    solid: [
      ...[0, 1, 2].flatMap((i) => {
        const turn = (i / 3) * Math.PI * 2 + Math.PI / 3;
        const [x, z] = [Math.sin(turn), Math.cos(turn)];
        return [rod(OAK, 0.045, 0.94, [x * 0.24, 0.44, z * 0.24], [-z * 0.42, 0, x * 0.42]), cone(BRASS, 0.05, 0.16, [x * 0.43, 0.07, z * 0.43], [Math.PI, 0, 0])];
      }),
      drum(BRASS, 0.17, 0.2, 0.1, [0, 0.88, 0]), rod(BRASS, 0.01, 0.4, [0, 0.62, 0]), cone(BRASS, 0.05, 0.14, [0, 0.38, 0], [Math.PI, 0, 0]),
      // A long coat with a great many pockets, and the stakes for the next visit on its back.
      drum(0xd8a832, 0.24, 0.4, 0.66, [0, 1.1, 0]), box(0xd8a832, [0.62, 0.2, 0.32], [0, 1.42, 0]), box(0x8a6418, [0.03, 0.6, 0.02], [0, 1.1, 0.34], [-0.2, 0, 0]), ...[-0.18, 0.18].flatMap((x) => [box(0xb88a22, [0.15, 0.13, 0.03], [x, 1.0, 0.34], [-0.2, 0, 0]), box(0xb88a22, [0.13, 0.1, 0.03], [x, 1.24, 0.28], [-0.2, 0, 0])]),
      ...[-0.2, -0.07, 0.07, 0.2].map((x, i) => box(PINE, [0.05, 0.86, 0.05], [x, 1.42 + (i % 2) * 0.06, -0.24], [0.1, 0, x * 0.7])), ...[-0.2, 0.07].map((x) => box(WAX, [0.055, 0.1, 0.055], [x * 1.25, 1.8, -0.27], [0.1, 0, x * 0.7])),
      rod(DARK, 0.06, 0.16, [0, 1.58, 0]), box(IRON, [0.09, 0.4, 0.14], [-0.21, 1.78, 0]), box(IRON, [0.09, 0.4, 0.14], [0.21, 1.78, 0]), drum(BRASS, 0.13, 0.13, 0.5, [0, 1.8, 0.04], [Math.PI / 2, 0, 0]), drum(BLACK, 0.165, 0.14, 0.12, [0, 1.8, 0.32], [Math.PI / 2, 0, 0]),
      drum(BRASS, 0.18, 0.18, 0.03, [-0.27, 1.8, 0], [0, 0, Math.PI / 2]), rod(0x9ad8c0, 0.03, 0.26, [0, 1.98, 0], [0, 0, Math.PI / 2]), drum(DARK, 0.34, 0.34, 0.025, [0, 2.04, -0.02]), drum(DARK, 0.18, 0.2, 0.16, [0, 2.12, -0.02]),
      box(0xd8a832, [0.13, 0.5, 0.15], [-0.36, 1.2, 0.1], [-0.45, 0, -0.1]), drum(WAX, 0.15, 0.15, 0.09, [-0.4, 0.96, 0.26], [Math.PI / 2, 0, 0.2]), box(0xf4e04a, [0.05, 0.42, 0.012], [-0.42, 0.72, 0.32]),
    ],
    glow: [ball(0x7affd8, 0.115, [0, 1.8, 0.37], [1, 1, 0.45]), ball(0xffffff, 0.035, [0.035, 1.835, 0.42]), ball(0xff5a3a, 0.03, [0, 0.31, 0])],
    // Its rod is in feet, and none of them is anybody's in particular.
    arm: arm([0.36, 1.44, 0], 0xd8a832, DARK, Array.from({ length: 7 }, (_, i) => box(i % 2 ? ERMINE : WAX, [0.07, 0.07, 0.24], [0, -0.52, -0.3 + i * 0.24])), 0.46),
  }),
  // A very large robe, and somebody in it who has not been sleeping.
  the_undersigned: () => ({
    solid: [
      paint(new THREE.CylinderGeometry(0.3, 0.72, 1.16, 18), ROBE, [0, 0.58, -0.02]), ...Array.from({ length: 16 }, (_, i) => ball(ERMINE, 0.1, [Math.sin((i / 16) * Math.PI * 2) * 0.7, 0.08, Math.cos((i / 16) * Math.PI * 2) * 0.7 - 0.02])),
      ...[0.35, 1.1, 2.0, 2.9, 3.9, 4.7, 5.6].map((turn) => ball(BLACK, 0.03, [Math.sin(turn) * 0.77, 0.12, Math.cos(turn) * 0.77 - 0.02])),
      box(0x4a1626, [0.14, 1.1, 0.04], [0, 0.58, 0.49], [-0.35, 0, 0]), ...[0.3, 0.55, 0.8].map((y) => ball(BRASS, 0.04, [0, y, 0.66 - y * 0.35])),
      // The train goes on behind, and there is writing on the lining.
      ...[0, 1, 2].map((i) => box(i % 2 ? 0x5a1c30 : ROBE, [0.9 - i * 0.08, 0.06, 0.2], [0, 0.05 - i * 0.005, -0.68 - i * 0.18])), ...[-1, 1].flatMap((side) => [0, 1, 2].map((i) => ball(ERMINE, 0.075, [side * (0.45 - i * 0.04), 0.06, -0.68 - i * 0.18]))), box(ERMINE, [0.72, 0.08, 0.08], [0, 0.05, -1.13]),
      ball(ERMINE, 0.42, [0, 1.24, -0.02], [1.15, 0.5, 0.95]), ...[-0.3, -0.12, 0.1, 0.28].map((x, i) => ball(BLACK, 0.026, [x, 1.27 - (i % 2) * 0.09, 0.36 - Math.abs(x) * 0.25])), torus(BRASS, 0.25, 0.028, [0, 1.3, 0.12], [1.05, 0, 0]), drum(WAX, 0.075, 0.075, 0.03, [0, 1.12, 0.4], [Math.PI / 2 - 0.2, 0, 0]),
      ball(0xd8c0b0, 0.2, [0, 1.6, 0.06], [0.9, 1.15, 0.95]), ball(0xe8e4dc, 0.19, [0, 1.42, 0.14], [0.85, 0.95, 0.7]), ...[-0.17, 0.17].map((x) => ball(0xe8e4dc, 0.11, [x, 1.54, -0.02], [0.7, 1.7, 1])), ...[-0.08, 0.08].map((x) => box(0xe8e4dc, [0.1, 0.03, 0.03], [x, 1.7, 0.24], [0, 0, x * -3])),
      ...[-0.08, 0.08].map((x) => ball(0x5a4048, 0.045, [x, 1.62, 0.215], [1, 1, 0.5])),
      // The crown has slipped, and nobody has said.
      drum(BRASS, 0.23, 0.21, 0.13, [0.03, 1.83, 0.02], [0, 0, -0.16]), ...Array.from({ length: 7 }, (_, i) => cone(BRASS, 0.05, 0.2, [0.05 + Math.sin((i / 7) * Math.PI * 2) * 0.21, 1.97 - Math.sin((i / 7) * Math.PI * 2) * 0.034, 0.02 + Math.cos((i / 7) * Math.PI * 2) * 0.21], [0, 0, -0.16])),
      // The lease: one end in the hand, and the other somewhere under the train.
      box(ROBE, [0.2, 0.56, 0.24], [-0.46, 1.0, 0.16], [-0.8, 0, -0.12]), box(ERMINE, [0.24, 0.1, 0.27], [-0.48, 0.82, 0.38], [-0.8, 0, -0.12]), rod(OAK, 0.035, 0.52, [-0.42, 0.86, 0.52], [0, 0, Math.PI / 2]), box(PAPER, [0.42, 0.86, 0.015], [-0.42, 0.45, 0.6], [-0.12, 0, 0]), box(PAPER, [0.42, 0.015, 0.28], [-0.42, 0.03, 0.8], [0, 0.12, 0]),
      ...[0, 1, 2, 3, 4, 5].map((i) => box(0x8a8478, [0.3, 0.018, 0.005], [-0.42, 0.76 - i * 0.12, 0.572 + i * 0.0145], [-0.12, 0, 0])),
    ],
    glow: [...eyes(0xffe9b0, 1.62, 0.245, 0.08, 0.026), ...Array.from({ length: 7 }, (_, i) => ball(i % 2 ? 0xff5a6a : 0x7ac8ff, 0.03, [0.03 + Math.sin((i / 7) * Math.PI * 2 + 0.4) * 0.225, 1.83, 0.02 + Math.cos((i / 7) * Math.PI * 2 + 0.4) * 0.225])), box(0xff5a4a, [0.24, 0.02, 0.006], [-0.42, 0.1, 0.655], [-0.12, 0, 0])],
    // The pen it was signed with. It has been kept sharp.
    arm: arm([0.46, 1.24, 0.04], ROBE, 0xd8c0b0, [
      box(ERMINE, [0.2, 0.1, 0.22], [0, -0.46, 0]), rod(ERMINE, 0.025, 1.5, [0, -0.56, 0.36], [Math.PI / 2 - 0.1, 0, 0]), cone(BLACK, 0.045, 0.24, [0, -0.64, 1.2], [Math.PI / 2, 0, 0]),
      ...[-1, 1].flatMap((side) => [0, 1, 2, 3, 4].map((i) => box(i % 2 ? 0xf8f4ec : 0xd8c8d8, [0.16 + i * 0.02, 0.02, 0.2], [side * (0.08 + i * 0.008), -0.5 + i * 0.012, 0.36 - i * 0.17], [0, side * -0.5, 0]))),
    ], 0.48),
  }),
};
