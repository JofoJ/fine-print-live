// The monsters of Undertow, as painted shapes, in the way of officeFigures.js. All of them have been
// in the water for years, and most of them were something else in the church before that.

import * as THREE from 'three';
import { arm } from './officeFigures.js';
import { ball, box, cone, paint, rod } from './paint.js';

const ROBE = 0x3e625e;
const ROBE_WET = 0x274642;
const STONE = 0x93a596;
const STONE_DARK = 0x647668;
const SALT = 0xe8eee4;
const WEED = 0x4a7044;
const OAK = 0x74583c;
const OAK_DARK = 0x46362a;
const CRAB = 0xc8583c;
const CRAB_PALE = 0xe89a74;
const FISH = 0x3a4a6a;
const BELLY = 0xa8b4b0;
const BRASS = 0xc09244;
const BRASS_GREEN = 0x6a8a68;
const LEAF = 0xa8843c;
const LEAD = 0x30363a;
const IRON = 0x4a5254;
const SHELL = 0xb8a88c;
const SEA = 0x2f8a88;
const SEA_DEEP = 0x1f5c68;
const FOAM = 0xdcf2ea;
const FLAME = 0xffd88a;
const PALE = 0xb8fff0;
const SPARK = 0x8accff;

const upTo = (count, part) => Array.from({ length: count }, (_, i) => i).flatMap(part);
const torus = (color, radius, tube, at, turn = [Math.PI / 2, 0, 0], arc = Math.PI * 2) => paint(new THREE.TorusGeometry(radius, tube, 6, 20, arc), color, at, turn);
const drum = (color, top, bottom, height, at, turn, sides = 14) => paint(new THREE.CylinderGeometry(top, bottom, height, sides), color, at, turn);
/** A ball so small, or one of so many, that it needs few sides. */
const bead = (color, radius, at) => paint(new THREE.SphereGeometry(radius, 7, 5), color, at);
/** A limb along a line of points, from thick to thin, in `count` lengths. `color` may be by the length. */
export const along = (points, count, [thick, thin], color) => {
  const sides = 7;
  const curve = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point)));
  const tube = new THREE.TubeGeometry(curve, count, 1, sides);
  const { position } = tube.attributes;
  const [middle, from] = [new THREE.Vector3(), new THREE.Vector3()];
  for (let ring = 0; ring <= count; ring += 1) {
    curve.getPointAt(ring / count, middle);
    for (let i = ring * (sides + 1); i < (ring + 1) * (sides + 1); i += 1) {
      from.fromBufferAttribute(position, i).sub(middle).multiplyScalar(thick + (thin - thick) * (ring / count)).add(middle);
      position.setXYZ(i, from.x, from.y, from.z);
    }
  }
  const colorOf = (i) => (typeof color === 'function' ? color(i) : color);
  const painted = paint(tube, colorOf(0), [0, 0, 0]);
  const shade = new THREE.Color();
  for (let i = 0; i < position.count; i += 1) painted.attributes.color.setXYZ(i, ...shade.set(colorOf(Math.floor(i / (sides + 1)))).toArray());
  return [painted, bead(colorOf(count), thin, points.at(-1))];
};
const barnacles = (places) => places.map(([x, y, z, size = 0.06, turn]) => cone(SALT, size, size * 1.2, [x, y, z], turn));
/** A leg with a knee in it, from the body out to a side. */
const leg = (color, [x, y, z], out, reach, thick = 0.05) => {
  const [dx, dz] = [Math.cos(out), Math.sin(out)];
  const knee = [x + dx * reach * 0.55, y + 0.16, z + dz * reach * 0.55];
  const foot = [x + dx * reach, 0.02, z + dz * reach];
  return [...along([[x, y, z], knee, foot], 6, [thick, thick * 0.55], color)];
};

export const UNDERTOW_FIGURES = {
  // Dripping, and devout. The hood has gone the way a wet hood goes.
  damp_acolyte: () => ({
    solid: [
      drum(ROBE, 0.17, 0.42, 1.0, [0, 0.5, 0], undefined, 11), drum(ROBE_WET, 0.41, 0.47, 0.2, [0, 0.1, 0], undefined, 11), ball(ROBE, 0.25, [0, 1.02, 0], [1.2, 0.8, 0.9]), box(LEAF, [0.12, 0.9, 0.02], [0, 0.62, 0.32], [-0.24, 0, 0]),
      ball(ROBE, 0.23, [0, 1.3, -0.02], [1, 1.12, 1]), ball(0x0e1c1c, 0.17, [0, 1.28, 0.1], [0.85, 1, 0.75]),
      // The peak of it, which hangs over in front and drips.
      ...along([[0, 1.46, -0.06], [0, 1.78, -0.12], [0, 1.88, 0.14], [0, 1.68, 0.3]], 9, [0.16, 0.035], ROBE), box(ROBE, [0.14, 0.4, 0.17], [-0.3, 0.92, 0.1], [-0.7, 0, -0.1]), ball(BELLY, 0.065, [-0.24, 0.78, 0.3]),
      ...[[-0.3, 0.3, 0.22], [0.22, 0.24, 0.34], [0.06, 0.2, -0.4]].map(([x, y, z]) => box(WEED, [0.07, 0.42, 0.03], [x, y, z], [0, x * 3, 0])), drum(ROBE_WET, 0.56, 0.6, 0.02, [0, 0.01, 0.04]),
    ],
    glow: [ball(PALE, 0.03, [-0.06, 1.3, 0.225]), ball(PALE, 0.03, [0.06, 1.3, 0.225]), ball(0x7ad8d0, 0.035, [0, 1.58, 0.3], [0.8, 1.4, 0.8])],
    arm: arm([0.3, 1.06, 0.04], ROBE, BELLY, [
      rod(OAK_DARK, 0.028, 1.7, [0, -0.16, 0.12]), torus(LEAF, 0.17, 0.028, [0, 0.82, 0.12], [0, 0, 0]), ball(WEED, 0.05, [0, 0.62, 0.12]), ball(0x6ad0c8, 0.085, [0, 0.82, 0.12], [0.9, 1.2, 0.9]),
    ], 0.42),
  }),
  // It outgrew the last one. A font is roomy, holy, and seldom asked for.
  rehoused_hermit: () => {
    const font = (at, turn) => {
      const parts = [
        drum(STONE, 0.5, 0.28, 0.42, [0, 0.42, 0], undefined, 8), torus(STONE_DARK, 0.47, 0.055, [0, 0.64, 0]), drum(STONE_DARK, 0.17, 0.22, 0.3, [0, 0.1, 0], undefined, 8), drum(STONE, 0.3, 0.36, 0.12, [0, -0.08, 0], undefined, 8),
        ...upTo(4, (i) => [box(LEAF, [0.14, 0.18, 0.03], [Math.sin(i * 1.571 + 0.39) * 0.4, 0.44, Math.cos(i * 1.571 + 0.39) * 0.4], [0, i * 1.571 + 0.39, 0])]), ...barnacles([[0.34, 0.68, 0.32, 0.08], [0.2, 0.68, 0.44], [-0.4, 0.68, -0.2, 0.09]]),
      ];
      const turned = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn)).setPosition(...at);
      for (const part of parts) part.applyMatrix4(turned);
      return parts;
    };
    const claw = (side, size) => [
      ...along([[side * 0.3, 0.42, 0.3], [side * 0.62, 0.5, 0.44], [side * 0.5, 0.46, 0.68]], 5, [0.09, 0.08], CRAB), ball(CRAB, 0.19 * size, [side * 0.46, 0.48, 0.76], [0.85, 0.75, 1.15]),
      cone(CRAB_PALE, 0.09 * size, 0.34 * size, [side * 0.46 - 0.07 * size, 0.52, 0.9], [Math.PI / 2, 0, 0.1]), cone(CRAB, 0.07 * size, 0.28 * size, [side * 0.46 + 0.1 * size, 0.46, 0.89], [Math.PI / 2, 0, -0.2]),
    ];
    return {
      solid: [
        ...font([0, 0.58, -0.22], [-1.0, 0, 0]), ball(CRAB, 0.36, [0, 0.42, 0.18], [1.05, 0.62, 0.95]), ball(CRAB_PALE, 0.24, [0, 0.34, 0.36], [1.1, 0.6, 0.8]),
        ...[0.35, -0.12, -0.6].flatMap((out) => [...leg(CRAB, [0.24, 0.36, 0.12], out, 0.72), ...leg(CRAB, [-0.24, 0.36, 0.12], Math.PI - out, 0.72)]), ...claw(1, 1.25), ...claw(-1, 0.9),
        ...[-0.13, 0.13].flatMap((x) => [rod(CRAB_PALE, 0.025, 0.3, [x, 0.72, 0.4], [0.2, 0, -x]), ball(0x1a1c1e, 0.065, [x * 1.2, 0.88, 0.43])]),
      ],
      glow: [ball(0xfff0c0, 0.025, [-0.14, 0.9, 0.485]), ball(0xfff0c0, 0.025, [0.17, 0.9, 0.485])],
      // Mouth down, with nobody in. The tips of two claws say otherwise.
      folded: [
        ...font([0, 0.72, 0], [Math.PI, 0, 0]), ...[-0.2, 0.2].map((x) => cone(CRAB_PALE, 0.07, 0.3, [x, 0.05, 0.56], [Math.PI / 2, 0, -x])), ...[-0.5, 0.5].map((x) => cone(CRAB, 0.05, 0.24, [x, 0.05, 0.2], [Math.PI / 2, 0, x > 0 ? -1.2 : 1.2])),
      ],
    };
  },
  // The candle is lit. What is behind it would rather not be.
  votive_angler: () => ({
    solid: [
      ball(FISH, 0.48, [0, 0.82, -0.1], [0.92, 0.92, 1.12]), ball(BELLY, 0.38, [0, 0.62, 0.06], [0.9, 0.7, 1.05]), ball(0x1a1418, 0.34, [0, 0.74, 0.28], [1, 0.62, 0.72]), torus(FISH, 0.35, 0.07, [0, 0.76, 0.32], [0.2, 0, 0]).scale(1, 0.8, 1),
      ...upTo(7, (i) => [cone(SALT, 0.032, 0.2, [(i - 3) * 0.1, 0.62 + Math.abs(i - 3) * 0.035, 0.44], [0.1, 0, 0]), ...(i % 2 ? [cone(SALT, 0.028, 0.17, [(i - 3) * 0.1, 0.9 - Math.abs(i - 3) * 0.03, 0.46], [Math.PI, 0, 0])] : [])]),
      ...along([[0, 0.82, -0.5], [0, 0.86, -0.72], [0, 0.94, -0.84]], 4, [0.2, 0.09], FISH), box(FISH, [0.04, 0.5, 0.2], [0, 1.08, -0.92], [0.6, 0, 0]), box(FISH, [0.04, 0.4, 0.18], [0, 0.72, -0.9], [-0.6, 0, 0]),
      ...[-1, 1].map((side) => box(0x54688a, [0.42, 0.03, 0.26], [side * 0.54, 0.66, -0.14], [0, side * 0.5, side * -0.5])), ...[0, 1, 2].map((i) => cone(0x54688a, 0.06, 0.3, [0, 1.3 - i * 0.06, -0.2 - i * 0.18], [-0.5, 0, 0])),
      // The rod that grew out of its head, and what it holds out at the end of the line.
      ...along([[0, 1.22, 0.1], [0, 1.78, 0.16], [0, 1.98, 0.56], [0, 1.8, 0.86]], 11, [0.045, 0.02], 0x54688a), rod(LEAD, 0.008, 0.34, [0, 1.6, 0.87]), drum(LEAF, 0.09, 0.05, 0.05, [0, 1.38, 0.87]), drum(0xeee2c4, 0.045, 0.05, 0.16, [0, 1.48, 0.87]),
    ],
    glow: [cone(FLAME, 0.05, 0.16, [0, 1.64, 0.87]), ball(0xffb050, 0.035, [0, 1.6, 0.87]), ball(0xe8f0a0, 0.05, [-0.3, 1.02, 0.22]), ball(0xe8f0a0, 0.05, [0.3, 1.02, 0.22])],
    hovers: true,
  }),
  // It took the rope's place some years ago. Whoever rang it last has not been asked how that went.
  live_bell_rope: () => {
    const sally = [0xb84a4a, 0xe8e4d4, 0x3a5a9a];
    return {
      solid: [
        torus(0x5a6a4a, 0.36, 0.1, [0, 0.1, 0]), torus(0x6a7a54, 0.28, 0.1, [0.02, 0.26, 0.02]),
        ...along([[0.24, 0.32, 0], [0.1, 0.62, -0.26], [0, 1.1, -0.2], [0, 1.6, -0.02], [0, 1.78, 0.26]], 16, [0.12, 0.115], (i) => (i >= 6 && i <= 11 ? sally[i % 3] : 0x6a7a54)),
        ...upTo(3, (i) => [torus(sally[i], 0.155, 0.045, [0, 0.98 + i * 0.16, -0.21 + i * 0.05], [1.3, 0, 0])]),
        ball(0x6a7a54, 0.15, [0, 1.8, 0.36], [0.95, 0.75, 1.3]), box(0x52623e, [0.2, 0.035, 0.32], [0, 1.67, 0.46], [0.4, 0, 0]), ...[-0.05, 0.05].map((x) => cone(SALT, 0.02, 0.09, [x, 1.72, 0.56], [Math.PI, 0, 0])), ...along([[0, 1.86, 0.2], [0, 1.72, -0.12], [0, 1.4, -0.28]], 5, [0.05, 0.05], 0x8a9a5c),
        // The other end of it, held up behind, with the bell on.
        ...along([[-0.34, 0.12, -0.1], [-0.6, 0.3, -0.3], [-0.62, 0.84, -0.4]], 7, [0.09, 0.04], 0x6a7a54), drum(BRASS, 0.07, 0.2, 0.26, [-0.62, 1.0, -0.4]), torus(BRASS_GREEN, 0.19, 0.03, [-0.62, 0.87, -0.4]), ball(IRON, 0.05, [-0.62, 0.84, -0.4]),
      ],
      glow: [
        ball(0xf0ffb0, 0.032, [-0.09, 1.86, 0.46]), ball(0xf0ffb0, 0.032, [0.09, 1.86, 0.46]), ...[[0.12, 0.72, -0.12], [-0.13, 1.3, -0.1], [0.12, 1.56, 0.06], [0.3, 0.4, 0.22]].map(([x, y, z], i) => box(SPARK, [0.02, 0.2, 0.02], [x, y, z], [i, 0, i % 2 ? 0.8 : -0.8])),
      ],
    };
  },
  // One of four. It knows one note, and so do the others, and they are not the same note.
  limpet_choir: () => ({
    solid: [
      drum(SHELL, 0.05, 0.44, 0.46, [0, 0.68, -0.1], [-0.42, 0, 0], 11), torus(0x8a7a62, 0.42, 0.04, [0, 0.48, -0.01], [Math.PI / 2 - 0.42, 0, 0]), ...upTo(9, (i) => {
        const turn = (i / 9) * Math.PI * 2;
        const ridge = box(i % 2 ? 0x94846a : SALT, [0.05, 0.5, 0.03], [0, 0, 0.24], [-0.7, 0, 0]);
        ridge.rotateY(turn);
        ridge.rotateX(-0.42);
        return [ridge.translate(0, 0.68, -0.1)];
      }),
      ball(0xd8a08c, 0.3, [0, 0.4, 0.1], [1.05, 0.72, 0.9]), ball(0x2a1418, 0.13, [0, 0.42, 0.34], [0.9, 1.1, 0.5]), torus(0xf0c0ac, 0.13, 0.035, [0, 0.42, 0.37], [0, 0, 0]),
      // The ruff is the choir's, and is starched with salt.
      ...upTo(10, (i) => [ball(SALT, 0.075, [Math.sin((i / 10) * 6.283) * 0.26, 0.17, 0.06 + Math.cos((i / 10) * 6.283) * 0.24], [1, 0.5, 1])]), drum(0x8a2c3a, 0.2, 0.3, 0.16, [0, 0.08, 0.04]),
    ],
    glow: [ball(0xfff0b0, 0.03, [-0.13, 0.55, 0.31]), ball(0xfff0b0, 0.03, [0.13, 0.55, 0.31]), ball(0xff9a8a, 0.05, [0, 0.4, 0.4], [1, 1, 0.3])],
  }),
  // It came out of the west wall one evening with the light behind it, and did not go back in.
  rose_window: () => {
    const panes = [0xc84a6a, 0x3a7ac8, 0xd8a03a, 0x3aa07a, 0x8a5ac8, 0xc86a3a];
    // A pane of the dome: a gore of a sphere between two leads.
    const pane = (i, from, to, color) => paint(new THREE.SphereGeometry(0.6, 3, 3, (i / 12) * Math.PI * 2 + 0.05, Math.PI / 6 - 0.1, from, to - from).scale(1, 0.72, 1), color, [0, 1.1, 0]);
    return {
      solid: [
        torus(LEAD, 0.61, 0.05, [0, 1.1, 0]), torus(LEAD, 0.42, 0.03, [0, 1.41, 0]), torus(LEAF, 0.2, 0.035, [0, 1.52, 0]), ball(LEAD, 0.55, [0, 1.1, 0], [1, 0.68, 1]),
        ...upTo(12, (i) => [paint(new THREE.TorusGeometry(0.6, 0.02, 5, 8, Math.PI / 2).scale(1, 0.72, 1), LEAD, [0, 1.1, 0], [0, (i / 12) * Math.PI * 2 + Math.PI / 2, 0])]),
        ...upTo(8, (i) => {
          const turn = (i / 8) * Math.PI * 2;
          const [x, z] = [Math.sin(turn) * 0.46, Math.cos(turn) * 0.46];
          return along([[x, 1.05, z], [x * 1.25, 0.72, z * 1.25], [x * 0.85, 0.42, z * 0.85], [x * 1.2, 0.12, z * 1.2]], 6, [0.045, 0.02], i % 2 ? 0x8ac0c0 : 0xc0a0c8);
        }),
      ],
      glow: [
        ...upTo(12, (i) => [pane(i, 0.42, 0.86, panes[i % 6]), pane(i, 0.94, 1.46, panes[(i * 5 + 2) % 6])]), ball(0xfff0c0, 0.16, [0, 1.52, 0], [1, 0.5, 1]), ball(0xffe0a0, 0.13, [0, 0.98, 0], [1, 1.5, 1]),
      ],
      hovers: true,
    };
  },
  // End on, it is a pew with something to say and a run up.
  barnacled_pew: () => ({
    solid: [
      box(OAK, [0.5, 0.1, 1.84], [0.06, 0.52, -0.04]), box(OAK, [0.08, 0.62, 1.84], [-0.24, 0.86, -0.04], [0, 0, 0.12]), box(OAK_DARK, [0.12, 0.08, 1.88], [-0.28, 1.18, -0.04]),
      // The end of the pew, which is the face of it.
      ...[0.88, -0.98].flatMap((z) => [box(OAK_DARK, [0.72, 1.06, 0.1], [0, 0.66, z]), ball(OAK_DARK, 0.14, [-0.18, 1.3, z], [0.8, 1.3, 0.6]), ball(OAK_DARK, 0.08, [-0.18, 1.5, z]), box(OAK, [0.52, 0.5, 0.03], [0, 0.72, z + (z > 0 ? 0.06 : -0.06)])]),
      ...[[0.3, 0.72], [-0.28, 0.72], [0.3, -0.76], [-0.28, -0.76]].flatMap(([x, z], i) => [box(OAK_DARK, [0.12, 0.34, 0.14], [x, 0.17, z], [i % 2 ? 0.3 : -0.3, 0, 0]), ball(SALT, 0.09, [x, 0.05, z + (i % 2 ? -0.05 : 0.05)], [1, 0.6, 1.2])]),
      box(0x16100e, [0.46, 0.18, 0.04], [0, 0.42, 0.94]), ...upTo(5, (i) => [cone(SALT, 0.045, 0.15, [-0.18 + i * 0.09, 0.47 - (i % 2) * 0.1, 0.97], [i % 2 ? 0 : Math.PI, 0, 0])]),
      ...barnacles([[0.2, 0.62, 0.5, 0.11], [0.08, 0.62, 0.3, 0.08], [0.22, 0.6, 0.12, 0.07], [0.1, 0.62, -0.5, 0.12], [0.24, 0.6, -0.34, 0.08], [-0.28, 1.27, 0.4, 0.09], [-0.28, 1.27, -0.2, 0.12], [-0.28, 1.26, -0.4, 0.07]]),
      ...barnacles([[-0.38, 0.9, 0.3, 0.1, [0, 0, 1.4]], [-0.38, 0.76, 0.1, 0.08, [0, 0, 1.4]], [-0.38, 0.94, -0.5, 0.11, [0, 0, 1.4]]]), box(WEED, [0.44, 0.03, 0.34], [0.1, 0.58, -0.1]), box(WEED, [0.03, 0.4, 0.22], [0.32, 0.42, -0.1]),
    ],
    glow: [ball(0xffc070, 0.06, [-0.14, 0.82, 0.97]), ball(0xffc070, 0.06, [0.14, 0.82, 0.97]), ...[[0.2, 0.69, 0.5], [0.1, 0.7, -0.5], [-0.28, 1.35, -0.2]].map((at) => ball(0x9ae8c0, 0.03, at))],
    rocks: true,
  }),
  // Brass, riveted, and let down on a chain to see what there was. It has seen.
  diving_oracle: () => ({
    solid: [
      drum(BRASS, 0.5, 0.74, 1.24, [0, 0.96, 0], undefined, 18), ball(BRASS, 0.5, [0, 1.56, 0], [1, 0.72, 1]), torus(BRASS_GREEN, 0.74, 0.08, [0, 0.36, 0]), torus(BRASS_GREEN, 0.53, 0.045, [0, 1.52, 0]), torus(BRASS_GREEN, 0.64, 0.035, [0, 0.86, 0]),
      ...upTo(12, (i) => [bead(0xe0b860, 0.035, [Math.sin(i * 0.5236) * 0.72, 0.52, Math.cos(i * 0.5236) * 0.72])]),
      // The window it looks out of, one at each side, and the lead that keeps it down.
      torus(BRASS_GREEN, 0.3, 0.07, [0, 1.14, 0.56], [-0.18, 0, 0]), ...[-1, 1].flatMap((side) => [torus(BRASS_GREEN, 0.17, 0.05, [side * 0.6, 1.16, 0.06], [0, Math.PI / 2, 0]), box(IRON, [0.24, 0.3, 0.34], [side * 0.74, 0.2, 0.2])]), ...[0, 1, 2].map((i) => rod(BRASS_GREEN, 0.018, 0.54, [(i - 1) * 0.16, 1.14, 0.63], [-0.18, 0, 0])),
      ...[-0.44, 0, 0.44].map((x) => box(IRON, [0.2, 0.26, 0.2], [x, 0.18, -0.6])), torus(IRON, 0.14, 0.045, [0, 2.0, 0], [0, 0, 0]),
      // Up the chain goes, and out of the picture.
      ...upTo(5, (i) => [torus(IRON, 0.1, 0.034, [0, 2.16 + i * 0.15, 0], [0, i % 2 ? 0 : Math.PI / 2, 0])]), rod(0x7a5a3a, 0.035, 0.8, [-0.3, 1.94, -0.2], [0.3, 0, 0.5]), ...along([[0, 0.3, 0.1], [0.2, 0.1, 0.3], [-0.1, 0.04, 0.5]], 6, [0.09, 0.03], 0x8a6a9a), ...along([[0, 0.3, 0], [-0.3, 0.1, 0.1], [-0.4, 0.04, 0.44]], 6, [0.09, 0.03], 0x8a6a9a),
      ...barnacles([[0.3, 1.86, 0.2, 0.07], [0.44, 1.74, 0.1, 0.08], [-0.5, 0.94, 0.42, 0.08, [1.2, 0, 0]]]), box(WEED, [0.2, 0.5, 0.04], [0.56, 0.56, 0.5], [0, 0.8, 0]),
    ],
    glow: [
      paint(new THREE.CircleGeometry(0.29, 20), 0x4ac8a0, [0, 1.14, 0.575], [-0.18, 0, 0]), ball(0xf4ffd8, 0.13, [0, 1.16, 0.56], [1, 1, 0.5]), ball(0x12302c, 0.055, [0, 1.16, 0.64]), ...[-1, 1].map((side) => paint(new THREE.CircleGeometry(0.16, 16), 0x4ac8a0, [side * 0.61, 1.16, 0.06], [0, side * Math.PI / 2, 0])),
    ],
    arm: { at: [0.62, 1.42, 0.1], solid: [...upTo(6, (i) => [torus(IRON, 0.075, 0.028, [0, -0.08 - i * 0.12, 0], [0, i % 2 ? 0 : Math.PI / 2, 0])]), rod(IRON, 0.045, 0.3, [0, -0.88, 0]), torus(IRON, 0.18, 0.05, [0, -1.06, 0.04], [0, Math.PI / 2, 0], Math.PI).rotateX(0), ball(IRON, 0.07, [0, -0.78, 0])] },
    hovers: true,
  }),
  // She has had this town twice a day for years. What she is wearing on her head was the skyline.
  the_high_tide: () => ({
    solid: [
      // A skirt of three waves, each breaking over the one below.
      drum(SEA_DEEP, 0.5, 0.92, 0.5, [0, 0.25, 0], undefined, 18), torus(FOAM, 0.9, 0.07, [0, 0.07, 0]), drum(SEA, 0.36, 0.7, 0.46, [0, 0.62, 0], undefined, 16), torus(FOAM, 0.68, 0.045, [0, 0.42, 0]), drum(0x46a8a0, 0.2, 0.5, 0.5, [0, 0.98, 0], undefined, 14), torus(FOAM, 0.48, 0.035, [0, 0.76, 0]),
      ball(SEA, 0.24, [0, 1.34, 0], [1.15, 1.15, 0.8]), ball(0x46a8a0, 0.2, [0, 1.54, 0], [1.5, 0.55, 0.85]), rod(0x5ab8b0, 0.07, 0.2, [0, 1.68, 0.01]), ball(0x6ac8bc, 0.18, [0, 1.88, 0.03], [0.85, 1.1, 0.9]),
      // Hair that never stops falling.
      ...[-0.2, -0.07, 0.07, 0.2].flatMap((x, i) => along([[x * 0.8, 2.0, -0.06], [x * 1.5, 1.7, -0.24], [x * 2.1, 1.1, -0.36], [x * 3, 0.6, -0.62]], 10, [0.09, 0.06], i % 2 ? SEA_DEEP : SEA)), ball(FOAM, 0.08, [-0.6, 0.56, -0.62]), ball(FOAM, 0.08, [0.6, 0.56, -0.62]), ball(FOAM, 0.07, [0.2, 0.56, -0.64]),
      ...along([[-0.28, 1.52, 0.02], [-0.5, 1.22, 0.16], [-0.42, 1.0, 0.42]], 7, [0.085, 0.05], 0x5ab8b0),
      // The crown: a steeple, a bow, a lamp post, a chimney and the arm of a signpost, each with its foot in the water.
      torus(LEAF, 0.23, 0.045, [0, 2.06, 0]), box(STONE, [0.14, 0.26, 0.14], [0, 2.24, -0.16]), paint(new THREE.ConeGeometry(0.12, 0.42, 4), 0x5a6a6a, [0, 2.58, -0.16], [0, Math.PI / 4, 0]), box(LEAF, [0.02, 0.14, 0.02], [0, 2.84, -0.16]), box(LEAF, [0.09, 0.02, 0.02], [0, 2.85, -0.16]),
      box(0x8a4a3e, [0.1, 0.34, 0.16], [0.21, 2.26, -0.04], [0, 0, -0.35]), cone(0x8a4a3e, 0.09, 0.2, [0.29, 2.46, -0.04], [0, 0, -0.35]), rod(IRON, 0.018, 0.46, [-0.2, 2.3, 0.02], [0, 0, 0.25]), box(0x9a5a48, [0.1, 0.24, 0.1], [0.14, 2.2, 0.15], [0.3, 0, -0.2]), box(0xe8e0cc, [0.26, 0.07, 0.02], [-0.12, 2.34, 0.17], [0, 0, 0.2]), rod(OAK, 0.018, 0.3, [-0.06, 2.2, 0.17]),
    ],
    glow: [ball(PALE, 0.034, [-0.065, 1.91, 0.18]), ball(PALE, 0.034, [0.065, 1.91, 0.18]), ball(FLAME, 0.06, [-0.26, 2.55, 0.02]), box(FLAME, [0.04, 0.06, 0.01], [0, 2.26, -0.085])],
    arm: { at: [0.3, 1.54, 0.04], solid: [...along([[0, 0, 0], [0.1, -0.36, 0.04], [0, -0.72, 0.1]], 8, [0.09, 0.06], 0x5ab8b0), ...along([[0, -0.76, 0.1], [0, -0.96, 0.24], [0, -0.9, 0.46], [0, -0.7, 0.46]], 8, [0.12, 0.05], SEA), ...[[0, -0.66, 0.44], [0.07, -0.72, 0.5], [-0.07, -0.72, 0.5]].map((at) => ball(FOAM, 0.06, at))] },
  }),
};
