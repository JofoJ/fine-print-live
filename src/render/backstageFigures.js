// The monsters of Backstage, as painted shapes, in the way of officeFigures.js. What the show is
// made with is timber, rope and iron; what was made for it has one good side.

import * as THREE from 'three';
import { arm, eyes, worker } from './officeFigures.js';
import { ball, box, cone, paint, rod } from './paint.js';

const TIMBER = 0xb08a5c;
const STRUT = 0x8a683f;
const CANVAS = 0xcfc2a4;
const IRON = 0x4e4a50;
const RUST = 0x7a4a38;
const STEEL = 0x98989e;
const CHROME = 0xd2d4d8;
const BLACK = 0x1c1a1e;
const BLACKS = 0x2a262c; // What a stagehand wears so as not to be there.
const ROPE = 0xc8a878;
const BRASS = 0xc89a48;
const VELVET = 0x9a2430;
const TUNGSTEN = 0xffc070;
const HOT = 0xff7a3a;
const TAN = 0xb8804e;
const GLASS = 0xbfe0e4;

const drum = (color, top, bottom, height, at, turn) => paint(new THREE.CylinderGeometry(top, bottom, height, 16), color, at, turn);
const torus = (color, radius, tube, at, turn = [Math.PI / 2, 0, 0], arc = Math.PI * 2) => paint(new THREE.TorusGeometry(radius, tube, 7, 22, arc), color, at, turn);
const FRONT = [Math.PI / 2, 0, 0];

export const BACKSTAGE_FIGURES = {
  // A stack of iron with a rope through it, and somebody's opinion on the front.
  counterweight: () => ({
    solid: [
      ...[-0.2, 0.2].map((x) => box(IRON, [0.2, 0.22, 0.32], [x, 0.11, 0.02])), ...[0, 1, 2, 3, 4].map((i) => box(i % 2 ? RUST : 0x5c5054, [0.84 - (i === 4 ? 0.1 : 0), 0.21, 0.52], [((i * 7) % 3 - 1) * 0.02, 0.34 + i * 0.225, 0], [0, ((i * 5) % 3 - 1) * 0.05, 0])),
      box(BRASS, [0.5, 0.06, 0.02], [0, 0.56, 0.27]), rod(STEEL, 0.035, 1.5, [-0.3, 0.9, -0.2]), rod(STEEL, 0.035, 1.5, [0.3, 0.9, -0.2]), torus(IRON, 0.13, 0.04, [0, 1.52, 0], [0, 0, 0]), rod(ROPE, 0.035, 0.7, [0, 1.96, 0]),
      ...[0, 1, 2].map((i) => torus(ROPE, 0.085, 0.025, [0, 1.64 + i * 0.05, 0])), box(IRON, [0.16, 0.44, 0.18], [-0.52, 0.98, 0.06], [-0.4, 0, -0.15]), box(RUST, [0.26, 0.2, 0.28], [-0.56, 0.72, 0.18]),
    ],
    glow: [...[-0.17, 0.17].map((x) => box(HOT, [0.18, 0.055, 0.02], [x, 1.02, 0.27], [0, 0, x < 0 ? -0.3 : 0.3])), box(HOT, [0.4, 0.03, 0.02], [0, 0.78, 0.27])],
    arm: arm([0.52, 1.16, 0], IRON, RUST, [box(RUST, [0.32, 0.26, 0.34], [0, -0.52, 0.05]), box(BRASS, [0.33, 0.04, 0.35], [0, -0.44, 0.05])], 0.42),
  }),
  // A lamp on three legs that walk. It has never looked away.
  limelight: () => ({
    solid: [
      ...[0, 1, 2].map((i) => rod(BRASS, 0.03, 0.92, [Math.sin(i * 2.094) * 0.2, 0.42, Math.cos(i * 2.094) * 0.2], [Math.cos(i * 2.094) * 0.44, 0, -Math.sin(i * 2.094) * 0.44])), ball(IRON, 0.09, [0, 0.86, 0]), box(IRON, [0.62, 0.05, 0.08], [0, 0.94, 0]),
      ...[-0.3, 0.3].map((x) => box(IRON, [0.05, 0.42, 0.08], [x, 1.14, 0])), drum(BLACK, 0.27, 0.22, 0.56, [0, 1.26, 0.02], FRONT), torus(BRASS, 0.27, 0.03, [0, 1.26, 0.3], [0, 0, 0]), drum(IRON, 0.12, 0.16, 0.16, [0, 1.52, -0.12]),
      ...[[0, 0.36, 0], [0, -0.36, 0], [-0.36, 0, 1.57], [0.36, 0, 1.57]].map(([x, y, turn]) => box(BLACK, [0.42, 0.18, 0.02], [x, 1.26 + y, 0.36], [y === 0 ? 0 : -Math.sign(y) * 0.5, x === 0 ? 0 : Math.sign(x) * 0.5, turn])),
      ...[0, 1, 2].map((i) => box(BRASS, [0.2, 0.02, 0.03], [0, 1.5 + i * 0.05, -0.02])),
    ],
    glow: [drum(0xf4ffd8, 0.225, 0.225, 0.02, [0, 1.26, 0.315], FRONT), ball(0xffffff, 0.09, [0, 1.26, 0.33], [1, 1, 0.5])],
  }),
  // It is as tall as you are. It is nearly all there.
  stand_in: () => ({
    solid: [
      ...worker({ skin: CANVAS, hair: 0xb8aa88, top: BLACKS, legs: BLACKS, tall: 1.04 }), ...[0.78, 0.94, 1.1].map((y) => box(0xe8e0d0, [0.45, 0.025, 0.27], [0, y, 0])),
      // The face is a mirror, on a strap.
      drum(CHROME, 0.17, 0.17, 0.04, [0, 1.38, 0.15], FRONT), drum(0x8aa4b0, 0.145, 0.145, 0.03, [0, 1.38, 0.17], FRONT), box(BLACK, [0.37, 0.04, 0.37], [0, 1.42, 0]), box(0xe8e0d0, [0.26, 0.2, 0.015], [0.03, 0.72, 0.15], [0, 0, 0.06]), box(BLACK, [0.16, 0.04, 0.017], [0.03, 0.74, 0.152], [0, 0, 0.06]),
    ],
    glow: [box(0xd8f4ff, [0.03, 0.2, 0.01], [-0.05, 1.4, 0.19], [0, 0, 0.6]), box(0xd8f4ff, [0.02, 0.12, 0.01], [0.03, 1.36, 0.19], [0, 0, 0.6])],
    arm: arm([0.29, 1.1, 0], BLACKS, CANVAS, [rod(STEEL, 0.02, 0.3, [0, -0.52, 0.12], FRONT), box(0xe8e0d0, [0.2, 0.26, 0.015], [0, -0.44, 0.24], [-0.3, 0, 0])]),
  }),
  // Shut, it is a hatch. Open, it is standing up.
  trapdoor: () => ({
    solid: [
      box(TIMBER, [0.9, 1.2, 0.1], [0, 1.0, -0.12], [-0.12, 0, 0]), ...[-0.3, 0, 0.3].map((x) => box(STRUT, [0.02, 1.18, 0.02], [x, 1.0, -0.06], [-0.12, 0, 0])), ...[0.56, 1.44].map((y) => box(IRON, [0.92, 0.09, 0.13], [0, y, -0.12 - (y - 1) * 0.12], [-0.12, 0, 0])),
      box(BLACK, [0.8, 0.1, 0.7], [0, 0.06, 0.06]), ...[-0.42, 0.42].map((x) => box(TIMBER, [0.1, 0.14, 0.84], [x, 0.08, 0.06])), ...[-0.3, 0.46].map((z) => box(TIMBER, [0.94, 0.14, 0.1], [0, 0.08, z])),
      ...[-0.26, 0.26].map((x) => box(IRON, [0.12, 0.34, 0.12], [x, 0.3, -0.02])), torus(IRON, 0.12, 0.03, [0, 1.3, 0.02], [0, 0, 0]),
      // The teeth are pegs, and were for hanging coats on.
      ...[-0.3, -0.15, 0, 0.15, 0.3].map((x) => cone(CANVAS, 0.05, 0.16, [x, 0.74, 0.0], [Math.PI, 0, 0])), box(TIMBER, [0.1, 0.5, 0.1], [-0.52, 0.9, 0.1], [-0.6, 0, -0.1]), ball(IRON, 0.09, [-0.55, 0.68, 0.26]),
    ],
    glow: [...[-0.2, 0.2].map((x) => ball(TUNGSTEN, 0.07, [x, 1.12, -0.03], [1.4, 0.7, 0.4])), box(0x6a2a18, [0.7, 0.02, 0.58], [0, 0.12, 0.08])],
    arm: arm([0.52, 1.1, 0], TIMBER, IRON, [box(IRON, [0.08, 0.3, 0.08], [0, -0.52, 0.1], [0.5, 0, 0]), cone(IRON, 0.06, 0.18, [0, -0.62, 0.24], [1.9, 0, 0])], 0.4),
    folded: [box(TIMBER, [0.94, 0.08, 0.94], [0, 0.04, 0]), ...[-0.3, 0, 0.3].map((x) => box(STRUT, [0.02, 0.01, 0.92], [x, 0.085, 0])), ...[-0.34, 0.34].map((z) => box(IRON, [0.96, 0.03, 0.09], [0, 0.085, z])), torus(IRON, 0.1, 0.02, [0.24, 0.1, 0])],
  }),
  // The back half. It has been doing this for years and has never seen where they are going.
  pantomime_half: () => ({
    solid: [
      ...[-0.17, 0.17].flatMap((x) => [drum(TAN, 0.11, 0.13, 0.5, [x, 0.36, 0]), ball(0x8a5a34, 0.11, [x, 0.36, 0.05], [1, 0.8, 0.8]), box(BLACK, [0.2, 0.12, 0.3], [x, 0.06, 0.03])]), ball(TAN, 0.36, [0, 0.86, -0.02], [1.02, 0.95, 1.2]), ball(TAN, 0.27, [0, 0.98, 0.28], [1, 0.9, 1]),
      ...[[-0.2, 0.98, 0.2], [0.24, 0.8, 0.16], [0.08, 1.16, -0.1], [-0.26, 0.74, -0.14]].map(([x, y, z]) => ball(0x7a4a2a, 0.12, [x, y, z], [1, 0.8, 1])), torus(0xe8e0d0, 0.24, 0.035, [0, 0.98, 0.42], [0, 0, 0]), drum(BLACK, 0.22, 0.22, 0.02, [0, 0.98, 0.41], FRONT),
      ...[0, 1, 2, 3].map((i) => ball(i % 2 ? 0x5a3420 : 0x6e4228, 0.09 - i * 0.008, [0, 0.98 - i * 0.13, -0.46 - Math.sin(i) * 0.05], [0.9, 1.3, 0.9])), ...[-0.1, 0.02, 0.14].map((x) => box(STRUT, [0.02, 0.07, 0.01], [x, 1.21 - Math.abs(x) * 0.3, 0.12], [0.6, 0, 0.3])),
    ],
    glow: eyes(0xfff0b0, 1.0, 0.425, 0.085, 0.036),
  }),
  // Everything it is made of was made to be gone through.
  breakaway: () => ({
    solid: [
      ...[-0.12, 0.12].map((x) => box(TIMBER, [0.1, 0.56, 0.1], [x, 0.3, 0], [0, 0, x * 0.4])), box(GLASS, [0.46, 0.5, 0.26], [0, 0.84, 0]), ...[-0.14, 0.02, 0.15].map((x, i) => box(0xffffff, [0.015, 0.4, 0.012], [x, 0.84, 0.135], [0, 0, 0.5 - i * 0.5])),
      drum(GLASS, 0.11, 0.17, 0.32, [0, 1.3, 0]), drum(0x9ac8d0, 0.055, 0.07, 0.2, [0, 1.54, 0]), torus(CHROME, 0.06, 0.02, [0, 1.64, 0]), box(0xe8dcc8, [0.2, 0.14, 0.02], [0, 1.26, 0.155]),
      box(TIMBER, [0.09, 0.44, 0.09], [-0.32, 0.94, 0.05], [-0.4, 0, -0.2]), ...[[0.26, 1.1], [-0.27, 0.66]].map(([x, y]) => paint(new THREE.ConeGeometry(0.09, 0.24, 3).scale(1, 1, 0.25), GLASS, [x, y, 0.06], [0, 0, x * 3])),
    ],
    glow: [...eyes(0x5ae0f0, 1.36, 0.13, 0.05, 0.026), box(0x8adce8, [0.3, 0.02, 0.02], [0, 0.6, 0.135])],
    arm: arm([0.31, 1.06, 0], TIMBER, GLASS, [box(TIMBER, [0.34, 0.05, 0.3], [0, -0.52, 0.18]), ...[-0.13, 0.13].flatMap((x) => [0.06, 0.3].map((z) => box(STRUT, [0.045, 0.3, 0.045], [x, -0.36, z]))), box(TIMBER, [0.3, 0.3, 0.04], [0, -0.68, 0.32])]),
  }),
  // Iron, floor to ceiling, and very sure of itself in one direction.
  safety_curtain: () => ({
    solid: [
      ...[-0.34, 0.34].map((x) => box(BLACK, [0.24, 0.12, 0.42], [x, 0.06, 0])), ...[0, 1, 2, 3, 4, 5, 6].map((i) => box(i % 2 ? 0x8a3a34 : 0x9c463c, [1.12, 0.22, 0.12], [0, 0.26 + i * 0.22, 0.24])), ...[-0.58, 0.58].map((x) => box(IRON, [0.09, 1.7, 0.2], [x, 0.94, 0.2])),
      box(IRON, [1.26, 0.13, 0.24], [0, 1.82, 0.2]), box(0xe8dcc8, [0.72, 0.2, 0.02], [0, 0.94, 0.31]), ...[-0.24, -0.12, 0, 0.12, 0.24].map((x) => box(BLACK, [0.06, 0.11, 0.022], [x, 0.94, 0.312])),
      // From behind it is one person with their back to it, pushing.
      ball(BLACKS, 0.27, [0, 0.92, -0.08], [1.1, 1.2, 0.9]), ball(0xc89a78, 0.15, [0, 1.34, -0.12]), ball(0x4a3428, 0.16, [0, 1.4, -0.14], [1, 0.8, 1]), ...[-0.12, 0.12].map((x) => box(BLACKS, [0.16, 0.56, 0.18], [x, 0.34, -0.12])),
    ],
    glow: [...[-0.24, 0.24].map((x) => box(HOT, [0.2, 0.05, 0.02], [x, 1.42, 0.31])), box(TUNGSTEN, [1.06, 0.025, 0.02], [0, 0.13, 0.31])],
  }),
  // Half in one costume and half in another, for a show that opens tomorrow, and always has.
  dress_rehearsal: () => ({
    solid: [
      paint(new THREE.CylinderGeometry(0.24, 0.5, 0.74, 16, 1, false, 0, Math.PI), 0x2f6a78, [0, 0.42, 0]), paint(new THREE.CylinderGeometry(0.24, 0.42, 0.74, 16, 1, false, Math.PI, Math.PI), VELVET, [0, 0.42, 0]),
      box(0x2f6a78, [0.25, 0.54, 0.3], [0.125, 1.0, 0]), box(VELVET, [0.25, 0.54, 0.3], [-0.125, 1.0, 0]), box(BRASS, [0.03, 0.56, 0.31], [0, 1.0, 0]), ...[-0.32, 0.32].map((x) => ball(x < 0 ? VELVET : 0x2f6a78, 0.16, [x, 1.2, 0], [1.1, 0.8, 1])),
      ball(CANVAS, 0.18, [0, 1.47, 0.02], [0.95, 1.1, 0.95]),
      // Two masks: the one it is wearing, and the one it is wearing next.
      paint(new THREE.SphereGeometry(0.19, 14, 8, 0, Math.PI), 0xf0e8d8, [0, 1.47, 0.04]), box(BLACK, [0.11, 0.035, 0.02], [0, 1.39, 0.23], [0, 0, 0]), paint(new THREE.SphereGeometry(0.16, 14, 8, 0, Math.PI), 0xe0b04a, [0.26, 1.64, -0.06], [0, 0.7, -0.4]),
      torus(0xe8e0d0, 0.2, 0.05, [0, 1.27, 0]), ...[-0.12, 0, 0.12].map((x, i) => cone(BRASS, 0.05, 0.2 + (i === 1 ? 0.08 : 0), [x, 1.72, -0.02])), box(VELVET, [0.13, 0.42, 0.15], [-0.4, 1.0, 0.08], [-0.6, 0, -0.1]), box(0xf4eedd, [0.3, 0.38, 0.03], [-0.42, 0.86, 0.3], [-0.6, 0.2, 0]),
      ...[0, 1, 2].map((i) => box(CANVAS, [0.05, 0.02, 0.06], [0.2, 0.86 + i * 0.12, 0.16])),
    ],
    glow: [...eyes(HOT, 1.5, 0.215, 0.07, 0.032), ...eyes(0x7ad8e8, 1.66, 0.1, 0.05, 0.02).map((eye) => eye.translate(0.29, 0, 0)), torus(TUNGSTEN, 0.46, 0.014, [0, 0.08, 0])],
    arm: arm([0.4, 1.2, 0], 0x2f6a78, CANVAS, [rod(BRASS, 0.022, 0.2, [0, -0.52, 0.06], FRONT), box(CHROME, [0.045, 0.1, 0.86], [0, -0.52, 0.58]), torus(BRASS, 0.09, 0.02, [0, -0.52, 0.16], [0, 0, 0])], 0.46),
  }),
  // An apron with forty pockets. There is something of yours in several of them.
  prop_master: () => ({
    solid: [
      ...[-0.15, 0.15].flatMap((x) => [box(0x3a3440, [0.21, 0.54, 0.25], [x, 0.31, 0]), box(BLACK, [0.22, 0.1, 0.36], [x, 0.05, 0.05])]), ball(0x4a4452, 0.4, [0, 0.96, 0], [1.02, 1.05, 0.84]), box(0x4a4452, [0.72, 0.36, 0.38], [0, 1.16, 0]),
      box(0x9a6a3c, [0.64, 0.86, 0.06], [0, 0.82, 0.34], [-0.06, 0, 0]), ...[-0.2, 0, 0.2].flatMap((x) => [0.58, 0.82, 1.04].map((y) => box(0x845830, [0.17, 0.16, 0.03], [x, y, 0.385 - (y - 0.8) * 0.06]))), ...[-0.2, 0.2].map((x) => box(0x9a6a3c, [0.06, 0.4, 0.42], [x, 1.26, 0.02])),
      // What is in the pockets, by floor: a red pen, a whistle, a striped bat, a bookmark, a baggage tag, a dragon's tooth.
      rod(0xd83a3a, 0.014, 0.18, [-0.24, 0.96, 0.41], [0, 0, 0.2]), torus(BRASS, 0.035, 0.014, [-0.2, 1.15, 0.38], [0, 0, 0]), rod(0xf0e0c0, 0.024, 0.2, [0.02, 0.98, 0.41]), box(VELVET, [0.04, 0.16, 0.012], [0.18, 0.96, 0.41]), box(0x58c8e8, [0.07, 0.11, 0.012], [0.21, 1.16, 0.385], [0, 0, 0.3]), cone(0xf4eedd, 0.03, 0.12, [0, 1.17, 0.385]),
      ball(0xd0a080, 0.19, [0, 1.52, 0.03], [1, 1.08, 1]), paint(new THREE.ConeGeometry(0.17, 0.26, 10).scale(1, 1, 0.6), 0xd8d4cc, [0, 1.38, 0.12], [Math.PI, 0, 0]), ball(0xd8d4cc, 0.16, [0, 1.54, -0.07]), drum(BLACKS, 0.2, 0.2, 0.09, [0, 1.67, -0.01]), box(BLACKS, [0.26, 0.03, 0.16], [0, 1.64, 0.2]),
      ...[-0.075, 0.075].map((x) => torus(BRASS, 0.055, 0.012, [x, 1.54, 0.22], [0, 0, 0])), box(0x4a4452, [0.16, 0.46, 0.19], [-0.48, 1.08, 0.08], [-0.5, 0, -0.12]), ball(0xd0a080, 0.09, [-0.5, 0.86, 0.24]), box(TIMBER, [0.34, 0.46, 0.025], [-0.46, 0.94, 0.36], [-0.5, 0.2, 0]), box(0xf4eedd, [0.28, 0.38, 0.03], [-0.46, 0.945, 0.375], [-0.5, 0.2, 0]),
      // And on his back, what would not go in a pocket.
      box(STRUT, [0.6, 0.7, 0.05], [0, 1.1, -0.36]), rod(STEEL, 0.03, 1.1, [-0.2, 1.42, -0.42], [0, 0, 0.18]), ball(0xfff0cc, 0.07, [-0.3, 1.98, -0.42]), drum(0xc8984a, 0.18, 0.18, 0.05, [0.16, 1.22, -0.42], FRONT), cone(0x7a9a4e, 0.13, 0.44, [0.24, 1.6, -0.42], [0, 0, -0.3]), torus(ROPE, 0.17, 0.035, [-0.08, 0.92, -0.42], [0, 0, 0]),
    ],
    glow: [...[-0.075, 0.075].map((x) => drum(TUNGSTEN, 0.044, 0.044, 0.01, [x, 1.54, 0.225], FRONT)), ball(TUNGSTEN, 0.085, [-0.3, 1.98, -0.42]), box(HOT, [0.2, 0.02, 0.012], [-0.46, 1.03, 0.36], [-0.5, 0.2, 0])],
    // A yard and a bit of brass-bound rule, folded out.
    arm: arm([0.48, 1.24, 0], 0x4a4452, 0xd0a080, [box(0xe8c878, [0.07, 0.03, 0.62], [0, -0.54, 0.34]), box(0xe8c878, [0.07, 0.03, 0.6], [0.03, -0.51, 0.9], [0, 0.12, 0]), ...[0.05, 0.64, 1.18].map((z) => box(BRASS, [0.09, 0.045, 0.05], [z > 1 ? 0.06 : 0, -0.525, z]))], 0.48),
  }),
};
