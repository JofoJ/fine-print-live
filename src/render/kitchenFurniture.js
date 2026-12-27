// The furniture of the Giant's Kitchen, which is what was left out on a worktop. All of it is a giant's: the wood
// is scrubbed, the china is blue and white, the copper is kept up, and everything has been used.
//
// The covers are not here but in kitchenCovers.js, as each of them is drawn by itself. At the end are the
// things of a giant's own size. They are nobody's to touch: what is tall stands north or west of the floor, and
// what is not lies below it, so that none of it is ever between the camera and whoever is fighting.

import * as THREE from 'three';
import { LIDS } from '../world/floors/theGiantsKitchen.js';
import { box, paint } from './paint.js';

const WOOD = 0xc89a62;
const WOOD_PALE = 0xdcb888;
const WOOD_DARK = 0x8a5e38;
const CHINA = 0xf2efe6;
const BLUE = 0x2f5fa8;
const BLUE_DARK = 0x1e3c74;
const COPPER = 0xc8703c;
const COPPER_DARK = 0x8e4826;
const STEEL = 0xc4ccd2;
const STEEL_DARK = 0x7c868e;
const PAPER = 0xf4ecd6;
const INK = 0x4a4038;
const RED = 0xc8402e;
const GREEN = 0x5c8a3c;
const CRUST = 0xb87838;
const CRUMB = 0xecd2a0;
const BUTTER = 0xf4d878;
const CHEESE = 0xeebe4c;
const IRON = 0x2e2c30;
const FLAME = 0xffd890;
const SPICES = [0xb8431f, 0xd8942a, 0x7c8a3a, 0x8a4a2a, 0xe0b84a, 0x5a3424];
const CLOTHS = [0x7a2c34, 0x2f4a6a, 0x4a6a48, 0xb8862e, 0x6a4a70];
const THREADS = [0xc8402e, 0x2f5fa8, 0xe0a02c, 0x4a8a5c];

const LYING = [Math.PI / 2, 0, 0];
const ACROSS = [0, 0, Math.PI / 2];
const FLAT = [-Math.PI / 2, 0, 0];
const each = (list, part) => list.flatMap(part);
const upTo = (count, part) => Array.from({ length: count }, (_, i) => i).flatMap(part);
// As many sides as can be seen at its size, and no more.
const ball = (color, radius, at, scale = [1, 1, 1]) => {
  const [around, down] = radius < 0.08 ? [5, 3] : radius < 0.2 ? [6, 4] : radius < 0.55 ? [9, 5] : radius < 1 ? [14, 9] : [18, 12];
  return paint(new THREE.SphereGeometry(radius, around, down).scale(...scale), color, at);
};
const disc = (color, high, low, height, at, turn, sides = 16) => paint(new THREE.CylinderGeometry(high, low, height, sides), color, at, turn);
const rod = (color, radius, height, at, turn) => disc(color, radius, radius, height, at, turn, radius < 0.04 ? 5 : radius < 0.1 ? 7 : 12);
const cone = (color, radius, height, at, turn) => paint(new THREE.ConeGeometry(radius, height, radius < 0.15 ? 6 : 12), color, at, turn);
const ring = (color, radius, thick, at, turn = LYING, arc = Math.PI * 2, sides = 20) => paint(new THREE.TorusGeometry(radius, thick, thick < 0.05 ? 3 : 5, sides, arc), color, at, turn);
const flat = (color, radius, at, sides = 20) => paint(new THREE.CircleGeometry(radius, sides), color, at, FLAT);
const sheet = (color, [width, depth], [x, y, z], turn = 0) => paint(new THREE.PlaneGeometry(width, depth), color, [x, y, z], [-Math.PI / 2, 0, turn]);
/** A shape turned on a wheel: `[radius, height]` from the foot up. */
const turned = (color, points, at, sides = 20) => paint(new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), sides), color, at);
const tube = (color, thick, points, steps = 12, sides = 5) => paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((at) => new THREE.Vector3(...at))), steps, thick, sides), color, [0, 0, 0]);
/** What stops more or less at random, and always at the same place. */
const some = (i, n = 0) => { const at = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453; return at - Math.floor(at); };

/** A plate on its edge, facing south, `wide` across. */
const plateUp = (x, z, wide, n = 0) => [
  disc(CHINA, wide / 2, wide / 2, 0.07, [x, wide / 2 + 0.06, z], [Math.PI / 2 - 0.14, 0, 0], 20),
  ring(BLUE, wide * 0.41, 0.035, [x, wide / 2 + 0.06, z + 0.05], [-0.14, 0, 0], undefined, 22), ring(n % 2 ? BLUE : BLUE_DARK, wide * 0.27, 0.018, [x, wide / 2 + 0.06, z + 0.06], [-0.14, 0, 0], undefined, 18),
  ...upTo(5, (i) => [ball(BLUE, wide * 0.05, [x + Math.sin(i * 1.257 + n) * wide * 0.14, wide / 2 + 0.06 + Math.cos(i * 1.257 + n) * wide * 0.14, z + 0.06], [1, 1, 0.3])]),
];
const jar = (x, z, tall, wide, spice, n) => [
  disc(spice, wide, wide, tall * 0.66, [x, tall * 0.35, z], undefined, 12), disc(0xe8ece6, wide * 1.02, wide * 1.02, tall * 0.14, [x, tall * 0.74, z], undefined, 12), disc(n % 2 ? WOOD : WOOD_DARK, wide * 0.92, wide * 0.92, tall * 0.18, [x, tall * 0.9, z], undefined, 12),
  box(PAPER, [wide * 1.1, tall * 0.26, 0.02], [x, tall * 0.38, z + wide * 0.99]), box(n % 2 ? RED : BLUE_DARK, [wide * 0.8, 0.05, 0.012], [x, tall * 0.42, z + wide * 1.015]), box(INK, [wide * 0.56, 0.03, 0.012], [x, tall * 0.34, z + wide * 1.015]),
];
const bookOn = (color, [w, h, d], at, turn = 0) => {
  const [x, y, z] = at;
  const put = (part) => part.rotateY(turn).translate(x, y, z);
  return [put(box(color, [w, 0.05, d], [0, h - 0.025, 0])), put(box(color, [w, 0.05, d], [0, 0.025, 0])), put(box(color, [w, h, 0.06], [0, h / 2, -d / 2 + 0.03])), put(box(PAPER, [w - 0.12, h - 0.1, d - 0.12], [0, h / 2, 0.02]))];
};
const crumb = (i, n, wide, deep) => {
  const size = 0.05 + some(i, n) * 0.13;
  return box(i % 3 ? CRUMB : CRUST, [size * 1.3, size, size], [(some(i + 9, n) - 0.5) * wide, size / 2, (some(i + 31, n) - 0.5) * deep], [some(i, 3), some(i, 4) * 3, 0]);
};

/** How big the kettle is, against what it is drawn at. It is the biggest that the camera can see all of from the Shelf. */
export const KETTLE = 0.62;
const small = (share, pieces) => pieces.map((piece) => piece.scale(share, share, share));

export const KITCHEN_SHAPES = {
  // ---- Light ------------------------------------------------------------------
  // One of last year's, stood in a drop of its own wax.
  birthdayCandle: (n) => {
    const color = [0xe88a9a, 0x7aaad8, 0xf0c050, 0x8ac088][n % 4];
    return {
      solid: [disc(0xf6ead0, 0.17, 0.23, 0.07, [0, 0.035, 0], undefined, 10), rod(0xf6ead0, 0.075, 1.05, [0, 0.56, 0]), ...upTo(5, (i) => [box(color, [0.11, 0.05, 0.165], [0, 0.18 + i * 0.2, 0], [0.5, i * 0.7, 0])]), rod(IRON, 0.014, 0.1, [0, 1.13, 0])],
      glow: [ball(FLAME, 0.085, [0, 1.25, 0], [0.8, 1.5, 0.8]), ball(0xff9a3a, 0.05, [0, 1.17, 0], [1, 1, 1])],
    };
  },

  // ---- What there is in a fight ------------------------------------------------
  // Pale, and a little hollow in the middle from three hundred years of onions.
  choppingBoard: () => ({
    solid: [
      sheet(0x7c5a3a, [5.36, 4.96], [0, 0.01, 0]), sheet(0xb09674, [5.06, 4.66], [0, 0.013, 0]), ...upTo(5, (i) => [sheet(0x9c8262, [5.06, 0.05], [0, 0.015, -1.88 + i * 0.94])]),
      ...upTo(9, (i) => [sheet(0x94795a, [0.5 + some(i, 2) * 0.9, 0.03], [(some(i, 5) - 0.5) * 3.4, 0.016, (some(i, 7) - 0.5) * 3.2], some(i, 1) * 3)]),
      paint(new THREE.RingGeometry(2.24, 2.32, 40), 0x86684a, [0, 0.017, 0], FLAT), flat(0x4a3422, 0.17, [2.22, 0.018, -2.02], 14),
    ],
    glow: [],
  }),
  // A plate that a pond would fit in, and a fork and a knife, for one. It is what the last fight is fought on.
  placeSetting: (n, { width, depth }) => {
    const [halfX, halfZ] = [width / 2, depth / 2];
    // Where it was folded in the press: a soft dip, with a dark side to it and a light one.
    const crease = (along, at) => [[0.8, 0.003, 0, 0x9a9486], [0.11, 0.004, -0.06, 0x837d70], [0.12, 0.004, 0.07, 0xb8b2a4]].map(([wide, y, off, color]) => (
      along ? sheet(color, [width - 0.2, wide], [0, y, at + off]) : sheet(color, [wide, depth - 0.2], [at + off, y, 0])));
    const border = (inset, wide, color) => [-1, 1].flatMap((side) => [
      sheet(color, [width - inset * 2 + wide, wide], [0, 0.005, side * (halfZ - inset)]), sheet(color, [wide, depth - inset * 2 - wide], [side * (halfX - inset), 0.005, 0]),
    ]);
    return {
      solid: [
        ...each([-7, 0, 7], (x) => crease(false, x)), ...each([-3.7, 3.7], (z) => crease(true, z)), ...border(1.3, 0.34, 0x5c78a4), ...border(1.75, 0.1, 0x7c92b4),
        flat(0x8e887c, 5.2, [0.06, 0.006, 0.1], 48), flat(0xd8d6ce, 5.1, [0, 0.007, 0], 48), ...[[4.5, 4.86, BLUE], [4.2, 4.28, 0x6c90c4], [3.36, 3.42, 0x9ab0cc]].map(([from, to, color]) => paint(new THREE.RingGeometry(from, to, 48), color, [0, 0.009, 0], FLAT)),
        ...upTo(16, (i) => [paint(new THREE.CircleGeometry(0.2, 10).scale(1, 1.7, 1), 0x6c90c4, [Math.sin(i * 0.3927) * 3.8, 0.009, Math.cos(i * 0.3927) * 3.8], [-Math.PI / 2, 0, i * 0.3927])]),
      ],
      glow: [],
    };
  },
  // What it is laid with, each about as long as a tree is tall. The fork's points and the knife's lie to the north.
  tableFork: () => ({
    solid: [
      ...[-0.57, -0.19, 0.19, 0.57].flatMap((x) => [box(STEEL, [0.2, 0.2, 2.1], [x, 0.42, -3], [0.06, 0, 0]), ball(STEEL, 0.1, [x, 0.48, -4.06], [1, 1, 1.8])]),
      box(STEEL, [1.36, 0.24, 0.7], [0, 0.38, -1.7]), ball(STEEL, 0.6, [0, 0.36, -1.2], [1, 0.34, 1.1]), box(STEEL, [0.3, 0.24, 3], [0, 0.42, 0.3], [-0.03, 0, 0]),
      box(STEEL, [0.62, 0.24, 2.3], [0, 0.46, 2.7]), ball(STEEL, 0.5, [0, 0.46, 3.84], [1, 0.4, 0.9]), box(0xe8eef0, [0.09, 0.03, 4.6], [-0.1, 0.59, 1.6]), box(STEEL_DARK, [0.34, 0.03, 1.5], [0.04, 0.585, 3]),
    ],
    glow: [],
  }),
  tableKnife: () => ({
    solid: [
      box(STEEL, [0.96, 0.14, 5], [0, 0.34, -1.6], [0, 0, 0.1]), ball(STEEL, 0.48, [0, 0.34, -4.1], [1, 0.2, 1.36]), box(0xe8eef0, [0.1, 0.05, 5.4], [-0.45, 0.31, -1.7]), box(STEEL_DARK, [0.14, 0.2, 4.8], [0.44, 0.4, -1.5]),
      box(COPPER_DARK, [0.86, 0.5, 0.3], [0, 0.36, 1.04]), box(0xe6d6b4, [0.8, 0.5, 3.1], [0, 0.36, 2.7]), ball(0xe6d6b4, 0.5, [0, 0.36, 4.24], [0.8, 0.5, 0.9]), ...[1.7, 3.6].map((z) => ball(COPPER, 0.13, [0, 0.62, z], [1, 0.4, 1])),
    ],
    glow: [],
  }),
  soupSpoon: () => ({
    solid: [
      ball(STEEL, 1, [-2, 0.36, 0], [1.3, 0.36, 0.74]), ball(0x98a4ac, 0.9, [-2.02, 0.56, 0], [1.24, 0.2, 0.66]), ball(0xe8eef0, 0.2, [-2.5, 0.73, -0.2], [2, 0.2, 0.7]),
      box(STEEL, [2.6, 0.22, 0.28], [0.4, 0.46, 0], [0, 0, 0.03]), box(STEEL, [1.6, 0.22, 0.58], [2.2, 0.5, 0]), ball(STEEL, 0.46, [2.92, 0.5, 0], [0.9, 0.4, 0.92]), box(0xe8eef0, [3.4, 0.03, 0.08], [1.2, 0.62, -0.08]),
    ],
    glow: [],
  }),
  // Half full. Above the water one sees only its edges.
  waterGlass: () => ({
    solid: [
      disc(0xc8dce2, 0.98, 0.92, 0.34, [0, 0.17, 0], undefined, 12), disc(0x8cb8ca, 1.08, 0.98, 2.1, [0, 1.38, 0], undefined, 12), flat(0xc4e2ea, 1.07, [0, 2.44, 0], 12), ring(0xecf6f8, 1.07, 0.045, [0, 2.44, 0], LYING, undefined, 12),
      ...upTo(6, (i) => { const turn = i * 1.047 + 0.3; return [tube(0xdcecf0, 0.045, [[Math.sin(turn) * 0.97, 0.3, Math.cos(turn) * 0.97], [Math.sin(turn) * 1.12, 2.4, Math.cos(turn) * 1.12], [Math.sin(turn) * 1.2, 4, Math.cos(turn) * 1.2]], 3, 4)]; }),
      ring(0xecf6f8, 1.2, 0.07, [0, 4, 0], LYING, undefined, 24),
    ],
    glow: [],
  }),
  tableCandle: () => ({
    solid: [
      turned(STEEL, [[0.86, 0], [0.88, 0.12], [0.5, 0.34], [0.2, 0.6], [0.3, 0.84], [0.2, 1.06], [0.56, 1.34], [0.62, 1.42], [0.4, 1.44]], [0, 0, 0], 14), ring(STEEL_DARK, 0.88, 0.05, [0, 0.12, 0], LYING, undefined, 14),
      disc(0xf6ead0, 0.36, 0.4, 2.9, [0, 2.88, 0], undefined, 12), flat(0xfff2cc, 0.35, [0, 4.335, 0], 12), rod(IRON, 0.04, 0.3, [0, 4.46, 0]),
      ...upTo(5, (i) => { const [turn, long] = [i * 1.3, 0.5 + some(i, 5) * 1]; return [ball(0xfdf4de, 0.11, [Math.sin(turn) * 0.38, 4.3 - long / 2, Math.cos(turn) * 0.38], [1, long * 4.6, 1])]; }),
    ],
    glow: [ball(FLAME, 0.2, [0, 4.86, 0], [0.8, 1.9, 0.8]), ball(0xff9a3a, 0.13, [0, 4.64, 0])],
  }),
  // Linen, rolled, with a ring to keep it so. The ring has somebody's initial on it, worn nearly flat.
  rolledNapkin: () => ({
    solid: [
      disc(0xe4dfd2, 0.56, 0.6, 5.4, [0, 0.56, 0], ACROSS, 12), ...each([-2.3, -2.02, 2.02, 2.3], (x) => [disc(0x5c78a4, 0.605, 0.605, 0.1, [x, 0.56, 0], ACROSS, 12)]), ...each([-2.71, 2.71], (x) => [ring(0xb0a898, 0.36, 0.05, [x, 0.56, 0], [0, Math.PI / 2, 0], undefined, 10), ring(0xb0a898, 0.16, 0.05, [x, 0.56, 0], [0, Math.PI / 2, 0], undefined, 8)]),
      box(0xcfc8b8, [5.2, 0.05, 0.1], [0, 1.02, 0.36], [0.7, 0, 0]), disc(STEEL, 0.66, 0.66, 0.7, [0, 0.7, 0], ACROSS, 16), ...each([-0.35, 0.35], (x) => [ring(STEEL_DARK, 0.66, 0.045, [x, 0.7, 0], [0, Math.PI / 2, 0], undefined, 16)]), box(STEEL_DARK, [0.3, 0.02, 0.05], [0, 1.37, 0]), box(STEEL_DARK, [0.05, 0.02, 0.3], [0, 1.37, 0]),
    ],
    glow: [],
  }),
  // The coil of a ring, cold. ringView.js lights it.
  hobRing: () => ({ solid: [flat(0x6c6a70, 1.98, [0, 0.006, 0], 32), flat(0x8c8a90, 1.86, [0, 0.009, 0], 32), ...[0.4, 0.85, 1.3, 1.72].map((r) => paint(new THREE.RingGeometry(r - 0.13, r, 32), 0x4c4a50, [0, 0.013, 0], FLAT)), flat(STEEL, 0.17, [0, 0.014, 0], 14)], glow: [] }),
  sinkPuddle: (n) => ({
    solid: [
      ...[[0, 0, 1.24, 1.48], [-0.8, -0.3, 0.98, 1.1], [0.85, 0.3, 0.98, 1.08]].map(([x, z, r, wide], i) => paint(new THREE.CircleGeometry(r, 22).scale(wide * 0.86, 1, 1), 0x86b4c8, [x, 0.006 + i * 0.001, z], FLAT)),
      paint(new THREE.CircleGeometry(0.86, 18).scale(1.6, 0.7, 1), 0xa2ccd8, [0.05, 0.011, -0.1], FLAT), sheet(0xe6f6f8, [0.9, 0.05], [-0.5, 0.014, -0.7], 0.2), sheet(0xe6f6f8, [0.4, 0.04], [0.2, 0.014, -0.86], 0.1),
      ...LIDS.flatMap(({ x, z, radius }, i) => [disc(i ? COPPER : STEEL, radius - 0.03, radius, 0.05, [x, 0.03, z], undefined, 20), paint(new THREE.RingGeometry(radius * 0.69, radius * 0.75, 16), i ? COPPER_DARK : STEEL_DARK, [x, 0.058, z], FLAT)]), ...upTo(3, (i) => [ball(0xb8dce6, 0.07, [Math.sin(i * 2.2 + n) * 1.7, 0.02, 1.2 - i * 0.1], [1.3, 0.4, 1])]),
    ],
    glow: [],
  }),

  // ---- The Spice Rack ----------------------------------------------------------
  spiceJars: (n) => ({ solid: upTo(4, (i) => jar(-1.08 + i * 0.72, 0, 1.9 + ((n + i * 2) % 3) * 0.26, 0.33, SPICES[(n + i) % 6], n + i)), glow: [] }),
  pepperMill: () => ({
    solid: [turned(WOOD_DARK, [[0.66, 0], [0.68, 0.24], [0.5, 0.5], [0.44, 1.1], [0.56, 1.6], [0.5, 1.78], [0.24, 1.9]], [0, 0, 0]), turned(WOOD, [[0.24, 1.9], [0.52, 2.0], [0.6, 2.3], [0.42, 2.66], [0.1, 2.76]], [0, 0, 0]), ball(COPPER, 0.15, [0, 2.86, 0]), ring(COPPER, 0.5, 0.035, [0, 0.5, 0])],
    glow: [],
  }),
  spiltPepper: (n) => ({ solid: [...[[0, 0, 0.8], [0.34, 0.3, 0.5], [-0.4, 0.2, 0.46]].map(([x, z, r], i) => flat(i ? 0x8a7c6c : 0x74685a, r, [x, 0.005 + i * 0.002, z], 11)), ...upTo(12, (i) => [ball(i % 3 ? 0x4a3e34 : 0x2e2824, 0.05 + some(i, n) * 0.04, [(some(i, n + 2) - 0.5) * 1.7, 0.03, (some(i, n + 5) - 0.5) * 1.6])])], glow: [] }),

  // ---- The Cutlery Drawer --------------------------------------------------------
  drawerDivider: () => ({ solid: [box(WOOD_PALE, [3.94, 0.94, 0.26], [0, 0.47, 0]), box(WOOD, [3.98, 0.07, 0.32], [0, 0.96, 0])], glow: [] }),
  lyingSpoon: () => ({
    solid: [ball(STEEL, 0.5, [-0.92, 0.2, 0], [1, 0.4, 0.66]), ball(0x98a4ac, 0.42, [-0.92, 0.29, 0], [1, 0.3, 0.6]), box(STEEL, [1.5, 0.09, 0.14], [0.2, 0.26, 0], [0, 0, 0.05]), box(STEEL, [0.62, 0.09, 0.27], [1.08, 0.31, 0], [0, 0, 0.04]), ball(STEEL_DARK, 0.09, [1.2, 0.36, 0], [1.4, 0.4, 1])],
    glow: [],
  }),
  lyingFork: () => ({
    solid: [...[-0.21, -0.07, 0.07, 0.21].map((z) => box(STEEL, [0.66, 0.07, 0.075], [-1.05, 0.27, z], [0, 0, -0.1])), box(STEEL, [0.42, 0.1, 0.52], [-0.58, 0.24, 0]), box(STEEL, [1.34, 0.09, 0.14], [0.26, 0.24, 0]), box(STEEL, [0.56, 0.1, 0.27], [1.08, 0.25, 0]), ball(STEEL_DARK, 0.09, [1.2, 0.31, 0], [1.4, 0.4, 1])],
    glow: [],
  }),
  lyingKnife: () => ({ solid: [box(STEEL, [1.72, 0.3, 0.09], [-0.56, 0.2, 0], [0.5, 0, 0]), box(0xe8eef0, [1.66, 0.05, 0.03], [-0.56, 0.09, 0.1]), box(COPPER_DARK, [0.13, 0.32, 0.3], [0.34, 0.2, 0]), box(0xe6d6b4, [1.02, 0.28, 0.32], [0.9, 0.2, 0]), ...[0.62, 1.14].map((x) => ball(COPPER, 0.05, [x, 0.35, 0], [1, 0.4, 1]))], glow: [] }),

  // ---- The Fruit Bowl --------------------------------------------------------------
  bigOrange: (n) => ({
    solid: [ball(0xf08c22, 1.38, [0, 1.3, 0], [1, 0.95, 1]), ...upTo(12, (i) => { const [turn, up] = [i * 2.4 + n, 0.12 + (i % 5) * 0.2]; return [ball(0xd87414, 0.06, [Math.sin(turn) * 1.36 * Math.cos(up), 1.3 + 1.29 * Math.sin(up), Math.cos(turn) * 1.36 * Math.cos(up)])]; }), disc(GREEN, 0.14, 0.2, 0.1, [0, 2.62, 0], undefined, 6), paint(new THREE.CircleGeometry(0.5, 8).scale(1, 0.44, 1), GREEN, [0.42, 2.74, 0.1], [-1.2, 0.2, 0.3])],
    glow: [],
  }),
  bigApple: (n) => ({ solid: [turned(n % 2 ? 0xc8342a : 0x9ab83c, [[0.24, 0], [0.62, 0.12], [0.88, 0.7], [0.86, 1.14], [0.56, 1.5], [0.2, 1.5], [0.04, 1.32]], [0, 0, 0], 18), rod(WOOD_DARK, 0.045, 0.5, [0.03, 1.58, 0], [0, 0, -0.18]), paint(new THREE.CircleGeometry(0.32, 8).scale(1, 0.42, 1), GREEN, [0.32, 1.74, 0.02], [-1.1, 0.1, 0.3])], glow: [] }),
  plumPile: (n) => ({ solid: [[-0.42, 0.42, 0.2], [0.42, 0.42, 0.26], [0.02, 0.42, -0.46], [0.02, 1.02, 0.02]].flatMap(([x, y, z], i) => [ball((i + n) % 3 ? 0x5c3468 : 0x7a3a5c, 0.44, [x, y, z]), ball(0x9a7aa8, 0.12, [x - 0.12, y + 0.36, z + 0.1], [1.4, 0.3, 1])]), glow: [] }),
  bigBanana: () => ({ solid: [tube(0xf0cc48, 0.27, [[-1.24, 0.5, 0.06], [-0.7, 0.3, 0.02], [0, 0.26, -0.04], [0.7, 0.32, 0], [1.2, 0.56, 0.08]], 12, 6), disc(WOOD_DARK, 0.1, 0.14, 0.22, [1.3, 0.64, 0.09], [0, 0, -0.9], 6), ball(0x5c4428, 0.15, [-1.28, 0.53, 0.06])], glow: [] }),

  // ---- The Cookery Books ---------------------------------------------------------------
  cookeryPile: (n) => ({ solid: upTo(4, (i) => bookOn(CLOTHS[(n + i) % 5], [2.7 - i * 0.16, 0.42, 1.76 - i * 0.1], [some(i, n) * 0.1, i * 0.43, 0], (some(i, n + 1) - 0.5) * 0.14)), glow: [] }),
  standingBooks: (n) => ({
    solid: upTo(5, (i) => { const [x, tall] = [-1.15 + i * 0.575, 2.3 + ((n + i * 3) % 4) * 0.2]; const color = CLOTHS[(n + i * 2) % 5]; return [box(color, [0.55, tall, 0.84], [x, tall / 2, 0]), box(PAPER, [0.42, 0.04, 0.72], [x, tall + 0.01, -0.03]), ...[0.32, 0.72, 0.8].map((y) => box(0xd8b050, [0.56, 0.05, 0.02], [x, tall * y, 0.425])), box(PAPER, [0.36, tall * 0.2, 0.02], [x, tall * 0.55, 0.425])]; }),
    glow: [],
  }),
  // One she knows by heart, propped where she can see it.
  recipeCard: () => ({
    solid: [box(PAPER, [2.6, 1.6, 0.04], [0, 0.86, -0.04], [-0.24, 0, 0]), box(RED, [2.3, 0.04, 0.012], [0, 1.42, -0.14], [-0.24, 0, 0]), ...upTo(5, (i) => [box(INK, [1.5 + some(i, 2) * 0.7, 0.045, 0.012], [-0.1 + some(i, 4) * 0.1, 1.24 - i * 0.2, -0.095 + i * 0.049], [-0.24, 0, 0])]), box(WOOD, [0.3, 0.44, 0.34], [-0.7, 0.2, 0]), box(WOOD, [0.3, 0.44, 0.34], [0.7, 0.2, 0])],
    glow: [],
  }),

  // ---- The Draining Board ----------------------------------------------------------------
  plateRack: (n) => ({ solid: [...[-0.32, 0.32].flatMap((z) => [box(WOOD, [3.8, 0.12, 0.1], [0, 0.14, z]), box(WOOD, [3.8, 0.1, 0.08], [0, 1.1, z])]), ...upTo(6, (i) => each([-0.32, 0.32], (z) => [box(WOOD, [0.08, 1.1, 0.08], [-1.8 + i * 0.72, 0.6, z])])), ...upTo(4, (i) => { const x = -1.44 + i * 0.72 + (i > 1 ? 0.72 : 0); return [disc(CHINA, 1, 1, 0.07, [x, 1.16, 0], [0, 0, Math.PI / 2 - 0.12], 14).scale(1, 1, 0.42), disc((n + i) % 2 ? BLUE : BLUE_DARK, 0.84, 0.84, 0.085, [x, 1.16, 0], [0, 0, Math.PI / 2 - 0.12], 14).scale(1, 1, 0.42)]; })], glow: [] }),
  bigSponge: (n) => ({ solid: [box(0xf0c84c, [2.54, 0.62, 0.86], [0, 0.31, 0]), box(0x4c8a58, [2.56, 0.16, 0.88], [0, 0.7, 0]), ...upTo(10, (i) => [ball(0xc89a2e, 0.06 + some(i, n) * 0.04, [(some(i, n + 2) - 0.5) * 2.2, 0.14 + some(i, n + 3) * 0.36, 0.43], [1, 1, 0.3])]), ...upTo(4, (i) => [ball(0xe8f4f8, 0.13, [(some(i, n + 4) - 0.5) * 2, 0.8, (some(i, 6) - 0.5) * 0.6])])], glow: [] }),

  // ---- The Cold Shelf ----------------------------------------------------------------------
  milkJug: () => ({
    solid: [turned(CHINA, [[0.5, 0], [0.56, 0.1], [0.8, 0.6], [0.78, 1.1], [0.5, 1.7], [0.52, 2.1], [0.62, 2.3]], [0, 0, 0]), flat(0xfcfaf0, 0.54, [0, 2.16, 0]), ring(BLUE, 0.8, 0.045, [0, 0.62, 0]), ring(BLUE, 0.79, 0.03, [0, 1.02, 0]), ring(CHINA, 0.5, 0.08, [0.7, 1.45, 0], [0, 0, -1.4], 3, 12), cone(CHINA, 0.2, 0.4, [-0.62, 2.2, 0], [0, 0, 0.9])],
    glow: [],
  }),
  butterPat: () => ({ solid: [box(CHINA, [2.86, 0.12, 1.72], [0, 0.06, 0]), ...each([-0.8, 0.8], (z) => [box(BLUE, [2.86, 0.03, 0.05], [0, 0.125, z])]), box(BUTTER, [2.1, 0.7, 1.1], [0.06, 0.47, 0]), box(0xfae8a0, [2.12, 0.03, 1.12], [0.06, 0.83, 0]), box(BUTTER, [0.16, 0.62, 1.08], [-1.16, 0.34, 0.04], [0, 0, 1.2])], glow: [] }),
  cheeseWedge: () => {
    const side = new THREE.Shape([new THREE.Vector2(-1.35, -0.8), new THREE.Vector2(1.35, -0.62), new THREE.Vector2(1.35, 0.8)]);
    const cut = new THREE.ExtrudeGeometry(side, { depth: 0.94, bevelEnabled: false });
    return { solid: [paint(cut, CHEESE, [0, 0.98, 0], [Math.PI / 2, 0, 0]), box(0xc86a2a, [0.08, 0.96, 1.42], [1.37, 0.49, 0.09]), ...[[0.4, 0.985, -0.1, 0.2], [0.9, 0.985, 0.3, 0.14], [-0.3, 0.985, -0.36, 0.12]].map(([x, y, z, r]) => flat(0xc8922a, r, [x, y, z], 10)), ball(0xc8922a, 0.17, [0.86, 0.52, 0.55], [1, 1, 0.5]), ball(0xc8922a, 0.12, [0.1, 0.36, 0.14], [1, 1, 0.5])], glow: [] };
  },

  // ---- The Dresser and the two safe rooms -----------------------------------------------------
  bestPlates: (n) => ({ solid: [...plateUp(-0.76, -0.08, 1.46, n), ...plateUp(0.76, -0.08, 1.46, n + 1), box(WOOD_DARK, [2.9, 0.13, 0.13], [0, 0.065, 0.12]), box(WOOD_DARK, [2.9, 0.09, 0.5], [0, 0.045, -0.12])], glow: [] }),
  sugarBowl: () => ({ solid: [turned(CHINA, [[0.42, 0], [0.5, 0.08], [0.88, 0.5], [0.9, 0.84], [0.82, 0.96]], [0, 0, 0]), ring(BLUE, 0.88, 0.04, [0, 0.72, 0]), flat(0xe8e4d8, 0.8, [0, 0.9, 0], 16), ...[[0, 1.02, 0], [0.34, 1, 0.26], [-0.32, 1, 0.22], [0.1, 1, -0.4], [0.04, 1.3, 0.06]].map(([x, y, z], i) => box(0xfcfaf4, [0.34, 0.3, 0.34], [x, y, z], [0, i * 0.8, 0]))], glow: [] }),
  breadCrust: (n) => ({ solid: [ball(CRUST, 0.96, [0, 0.52, 0], [1.42, 0.62, 0.84]), ball(CRUMB, 0.8, [0.72, 0.48, 0.12], [0.66, 0.68, 0.84]), ...upTo(3, (i) => [box(0xd89c54, [0.13, 0.05, 1.0], [-0.72 + i * 0.42, 1.06 - Math.abs(i - 1) * 0.04, 0], [0, 0.4, 0.2 - i * 0.16])]), ...upTo(5, (i) => [crumb(i, n, 2.8, 1.7)])], glow: [] }),

  // ---- All over ---------------------------------------------------------------------------------
  cottonReel: (n) => ({ solid: [disc(WOOD_PALE, 0.76, 0.76, 0.16, [0, 0.08, 0], undefined, 18), disc(THREADS[n % 4], 0.6, 0.6, 0.94, [0, 0.62, 0], undefined, 18), ...upTo(4, (i) => [ring(THREADS[n % 4], 0.6, 0.04, [0, 0.28 + i * 0.22, 0], [Math.PI / 2 + 0.05, 0, 0], undefined, 14)]), disc(WOOD_PALE, 0.76, 0.76, 0.16, [0, 1.16, 0], undefined, 18), flat(WOOD_DARK, 0.16, [0, 1.245, 0], 12)], glow: [] }),
  matchbox: (n) => ({ solid: [box(n % 2 ? 0xd8a23c : 0x3a6a9a, [1.5, 0.48, 0.82], [-0.08, 0.24, 0]), box(PAPER, [0.9, 0.012, 0.56], [-0.08, 0.487, 0]), box(RED, [0.5, 0.014, 0.3], [-0.08, 0.49, 0]), box(0x5c4434, [1.5, 0.3, 0.02], [-0.08, 0.24, 0.415]), box(WOOD_PALE, [0.24, 0.34, 0.7], [0.76, 0.2, 0]), ...[-0.2, 0, 0.2].map((z) => ball(RED, 0.055, [0.82, 0.4, z]))], glow: [] }),
  clothesPeg: () => ({ solid: [box(WOOD_PALE, [1.76, 0.14, 0.18], [0, 0.18, -0.12], [0, 0.07, 0]), box(WOOD_PALE, [1.76, 0.14, 0.18], [0, 0.18, 0.12], [0, -0.07, 0]), ring(STEEL_DARK, 0.17, 0.04, [0.1, 0.18, 0], [0, Math.PI / 2, 0], undefined, 12), box(STEEL_DARK, [0.34, 0.05, 0.42], [0.1, 0.28, 0])], glow: [] }),
  saltCellar: (n) => ({ solid: [turned(n % 2 ? CHINA : 0xdce4e8, [[0.62, 0], [0.66, 0.1], [0.56, 1.1], [0.44, 1.5]], [0, 0, 0], 8), turned(STEEL, [[0.48, 1.5], [0.48, 1.66], [0.3, 1.92], [0.02, 2]], [0, 0, 0], 12), ring(BLUE, 0.6, 0.04, [0, 0.5, 0]), ...upTo(5, (i) => [ball(IRON, 0.04, [Math.sin(i * 1.257) * 0.17, 1.96, Math.cos(i * 1.257) * 0.17])])], glow: [] }),
  // A slate in a wooden frame, propped up. The courses are in chalk, and there is room to cross them off.
  menuBoard: () => ({
    solid: [box(WOOD_DARK, [2.74, 2.7, 0.1], [0, 1.44, -0.12], [-0.1, 0, 0]), box(0x2c3634, [2.44, 2.4, 0.03], [0, 1.45, -0.06], [-0.1, 0, 0]), ...each([-1.1, 1.1], (x) => [box(WOOD_DARK, [0.12, 0.3, 0.5], [x, 0.13, 0.02])]), box(0xf0ece0, [1.3, 0.12, 0.012], [0, 2.4, -0.13], [-0.1, 0, 0]), ...upTo(7, (i) => [box(i % 2 ? 0xd8d4c8 : 0xe8d89a, [1.1 + some(i, 3) * 0.7, 0.065, 0.012], [-0.14 + some(i, 8) * 0.12, 2.08 - i * 0.24, -0.1 + i * 0.0245], [-0.1, 0, 0])]), rod(0xf4f0e4, 0.05, 0.4, [0.8, 0.31, 0.12], ACROSS)],
    glow: [],
  }),

  // On the ground: nobody trips on any of it.
  crumbs: (n) => ({ solid: upTo(9, (i) => [crumb(i, n, 1.9, 1.9)]), glow: [] }),
  looseString: (n) => ({ solid: [tube(0xe0cc9c, 0.05, upTo(7, (i) => [[-2.4 + i * 0.8, 0.05, Math.sin(i * 1.7 + n) * 0.32]]), 22, 4)], glow: [] }),
  teaTowel: () => ({ solid: [sheet(0xe8e2d2, [3.9, 2.84], [0, 0.007, 0]), ...each([-1.28, -1.12, 1.12, 1.28], (z) => [sheet(z % 1 > 0.2 || z % 1 < -0.2 ? BLUE : 0x7a9ac8, [3.9, 0.07], [0, 0.011, z])]), ...each([-1.76, -1.6, 1.6, 1.76], (x) => [sheet(0x7a9ac8, [0.06, 2.84], [x, 0.012, 0])])], glow: [] }),
  // From the worktop to the table, flat, with the edge away from whoever goes over it.
  breadKnife: () => ({ solid: [sheet(0xc2cad0, [1.96, 5], [0, 0.008, 0]), sheet(0xdce2e6, [0.36, 5], [-0.56, 0.012, 0]), ...upTo(9, (i) => [sheet(0xaab4bc, [0.24, 0.24], [0.96, 0.013, -2.2 + i * 0.55], 0.785)])], glow: [] }),

  // ---- Of a giant's own size -------------------------------------------------------------------------
  // The top itself: boards a hand wide, and cupboards under the two sides of it that can be seen.
  worktop: (n, { width, depth }) => {
    const [half, deep, UNDER] = [width / 2, depth / 2, -17.4];
    const boards = Math.round(depth / 2.6);
    const knob = (radius, at) => paint(new THREE.SphereGeometry(radius, 6, 3), COPPER, at); // Never seen from nearer than 15 metres.
    const front = (long, at, turn) => {
      const doors = Math.max(1, Math.round(long / 7));
      const wide = long / doors;
      const place = (part) => part.rotateY(turn).translate(...at);
      return [place(box(0x9a744a, [long, 0.7, 0.3], [0, -0.42, 0.06])), place(box(0x5a7a88, [long, 16.6, 0.1], [0, -9, -0.12])), ...upTo(doors, (i) => {
        const x = -long / 2 + (i + 0.5) * wide;
        return [place(box(0x86a4ac, [wide - 0.5, 11.4, 0.14], [x, -9.6, 0])), place(box(0x749299, [wide - 2, 9.6, 0.1], [x, -9.6, 0.06])), place(box(0x86a4ac, [wide - 0.5, 2.1, 0.14], [x, -2.3, 0])), place(knob(0.34, [x + (i % 2 ? -1 : 1) * (wide / 2 - 0.9), -5.4, 0.3])), place(knob(0.3, [x, -2.3, 0.3]))];
      })];
    };
    return {
      solid: [...upTo(boards, (i) => [paint(new THREE.PlaneGeometry(width, depth / boards - 0.06), [0xb09068, 0xa88860, 0xb89870, 0xac8c64][(i * 5 + n) % 4], [0, -0.07, -deep + (i + 0.5) * (depth / boards)], FLAT)]), sheet(0x5e4630, [width, depth], [0, -0.1, 0]), ...front(width, [0, 0, deep], 0), ...front(depth, [half, 0, 0], Math.PI / 2), sheet(0x3a3028, [width, depth], [0, UNDER, 0])],
      glow: [],
    };
  },
  // The wall behind it, in tiles a stride across. One in a few is a picture. A piece is fourteen metres long.
  tiledWall: (n) => ({
    solid: [box(0xb8b4a4, [14, 6.4, 0.2], [0, 3.1, -0.16]), ...upTo(4, (row) => upTo(9, (i) => {
      const [x, y] = [-6.22 + i * 1.555, 0.78 + row * 1.555];
      const odd = (i * 7 + row * 11 + n) % 6;
      return [paint(new THREE.PlaneGeometry(1.46, 1.46), odd === 2 ? 0xd8e2ec : row === 3 ? 0x6a8ec0 : 0xf0ece0, [x, y, 0]), ...(odd === 2 && row < 3 ? [paint(new THREE.RingGeometry(0.34, 0.44, 12), BLUE, [x, y, 0.012]), paint(new THREE.CircleGeometry(0.2, 6), BLUE_DARK, [x, y, 0.012])] : [])];
    })), box(CHINA, [14, 0.24, 0.34], [0, 6.4, -0.06]), box(BLUE, [14, 0.07, 0.02], [0, 6.4, 0.12])],
    glow: [],
  }),
  // The one enormous window, over the sink, with the sun going down in it, and the taps.
  sinkWindow: () => ({
    solid: [
      box(CHINA, [17.4, 0.5, 1.5], [0, 0.66, 0]), box(0xb8b4a4, [17, 0.6, 0.2], [0, 0.2, -0.3]), ...[-8.2, 8.2].map((x) => box(CHINA, [0.7, 12, 0.6], [x, 6.6, -0.4])), box(CHINA, [17.1, 0.7, 0.6], [0, 12.4, -0.4]), ...[-2.7, 2.7].map((x) => box(CHINA, [0.36, 11.4, 0.4], [x, 6.6, -0.4])), box(CHINA, [16, 0.36, 0.4], [0, 4.5, -0.4]), box(CHINA, [16, 0.36, 0.4], [0, 8.4, -0.4]),
      ...each([-9.1, 9.1], (x) => upTo(3, (i) => [box(i % 2 ? 0xc84a3a : 0xe8e0cc, [0.8, 11.4, 0.24], [x + (i - 1) * 0.7, 6.8, 0.1 + (i % 2) * 0.16])])), rod(COPPER, 0.13, 20.6, [0, 12.8, 0.4], ACROSS),
      // Two pots of herbs on the sill, and the tap.
      ...each([-6.6, 6.7], (x) => [disc(0xb8683c, 0.6, 0.46, 1.1, [x, 1.4, 0.1]), ...upTo(6, (i) => [paint(new THREE.SphereGeometry(0.44, 6, 4), i % 2 ? GREEN : 0x7aa850, [x + Math.sin(i * 1.05) * 0.42, 2.3 + (i % 3) * 0.26, 0.1 + Math.cos(i * 1.05) * 0.34])])]),
      tube(COPPER, 0.3, [[0, 0, 0.9], [0, 2.4, 0.9], [0, 3.4, 1.2], [0, 3.2, 1.9], [0, 2.7, 2.1]], 16, 8), ...each([-1.6, 1.6], (x) => [rod(COPPER_DARK, 0.2, 1, [x, 0.5, 0.9]), box(CHINA, [1, 0.22, 0.22], [x, 1.1, 0.9]), box(CHINA, [0.22, 0.22, 1], [x, 1.1, 0.9])]),
    ],
    // The sky a while before eight, from the hills up. The sun is low, and is going down behind the tap.
    glow: [
      ...[[0xf8a058, 0, 1.6], [0xf8b670, 1.6, 1.7], [0xf6ca90, 3.3, 2.4], [0xdcd2b8, 5.7, 5.6]].map(([color, y, tall]) => paint(new THREE.PlaneGeometry(15.8, tall), color, [0, 0.9 + y + tall / 2, -0.62])),
      paint(new THREE.CircleGeometry(1.15, 28), 0xfff4d0, [-4.4, 3.3, -0.6]), ...[[-5, 5, 1.1], [0.6, 6.4, 1.4], [6, 4.4, 0.9]].map(([x, wide, tall], i) => paint(new THREE.CircleGeometry(1, 20, 0, Math.PI).scale(wide * 0.6, tall, 1), i === 1 ? 0x7a6e78 : 0x9a7a6c, [x * 0.86, 0.94, -0.58 + i * 0.004])),
    ],
  }),
  // On the back ring, and nearly there.
  greatKettle: () => ({
    solid: small(KETTLE, [
      disc(IRON, 4.4, 4.6, 0.3, [0, 0.1, 0], undefined, 28), turned(COPPER, [[3.6, 0.3], [4.6, 0.7], [4.9, 1.9], [4.5, 3.6], [3.4, 5], [1.9, 5.7]], [0, 0, 0], 32), ring(COPPER_DARK, 4.78, 0.13, [0, 1.3, 0], undefined, undefined, 32), turned(COPPER, [[1.9, 5.7], [1.5, 6.1], [0.5, 6.4], [0.02, 6.5]], [0, 0, 0], 24), ring(COPPER_DARK, 1.92, 0.12, [0, 5.72, 0]), ball(IRON, 0.5, [0, 6.9, 0]),
      tube(COPPER, 0.62, [[3.9, 2.2, 1.2], [5.4, 3.2, 1.7], [6, 4.8, 1.9], [7.1, 5.6, 2.2]], 14, 10), tube(IRON, 0.3, [[-3.3, 4.6, 0], [-3.2, 7.4, 0], [0, 9.2, 0], [3.2, 7.4, 0], [3.3, 4.6, 0]], 20, 8), tube(WOOD_DARK, 0.44, [[-1.9, 8.55, 0], [0, 9.22, 0], [1.9, 8.55, 0]], 8, 8),
    ]),
    glow: small(KETTLE, [ring(0xff9a4a, 4.75, 0.12, [0, 0.16, 0], undefined, undefined, 28)]),
  }),
  // Pans and a ladle on hooks, high up over the fruit.
  utensilRail: () => ({
    solid: [rod(COPPER, 0.14, 15, [0, 9.4, 0.6], ACROSS), ...[-5.4, -0.6, 4.6].flatMap((x, i) => [rod(STEEL_DARK, 0.07, 0.8, [x, 9, 0.6]), box(i % 2 ? STEEL_DARK : COPPER_DARK, [0.42, 2.3, 0.2], [x, 7.5, 0.6]), ...(i === 1 ? [ball(STEEL, 1, [x, 5.7, 0.8], [1, 0.7, 0.8])] : [disc(COPPER, 1.9 - i * 0.2, 1.9 - i * 0.2, 0.7, [x, 4.6, 0.7], LYING, 24), disc(COPPER_DARK, 1.6 - i * 0.2, 1.6 - i * 0.2, 0.06, [x, 4.6, 1.08], LYING, 24)])]), ...[-2.9, 2.2].flatMap((x) => [rod(STEEL_DARK, 0.06, 0.7, [x, 9, 0.6]), box(WOOD, [0.3, 3.2, 0.16], [x, 7.1, 0.6]), ball(WOOD, 0.62, [x, 5.2, 0.6], [1, 1.3, 0.36])])],
    glow: [],
  }),
  // The back of the dresser, with the shelf over this one, and the plates that are never used.
  dresserBack: () => ({
    solid: [
      box(0x4a7086, [21, 9.4, 0.3], [0, 4.5, -0.3]), ...upTo(9, (i) => [box(0x3c5e72, [0.07, 9.2, 0.02], [-9.2 + i * 2.3, 4.5, -0.14])]), box(0x86a4ac, [21.6, 0.42, 1.5], [0, 5.3, 0.3]), box(0x86a4ac, [22, 0.7, 1.5], [0, 9.3, 0.2]), ...each([-10.4, 10.4], (x) => [box(0x86a4ac, [0.7, 9.4, 1.4], [x, 4.5, 0.2])]),
      ...upTo(5, (i) => plateUp(-7.6 + i * 3.8, 0.35, 3.1, i).map((part) => part.translate(0, 5.45, 0))), ...upTo(6, (i) => [rod(COPPER, 0.06, 0.4, [-8.6 + i * 3.4, 4.9, 0.8]), disc(CHINA, 0.62, 0.44, 0.9, [-8.6 + i * 3.4, 4.3, 0.8], [0, 0, 0.4], 14), ring(BLUE, 0.56, 0.045, [-8.68 + i * 3.4, 4.5, 0.8], [Math.PI / 2, 0.4, 0], undefined, 14)]),
    ],
    glow: [],
  }),
  // The table, under its cloth, and what has been laid. All of it is lower than the floor it is the edge of.
  dinnerTable: () => {
    const hem = (long, at, turn) => { const folds = Math.round(long / 1.7); return upTo(folds, (i) => [box(i % 2 ? 0xe6e0d2 : 0xf6f2e8, [long / folds + 0.03, 6 + (i % 3) * 0.3, 0.22], [-long / 2 + (i + 0.5) * (long / folds), -3.2, (i % 2) * 0.2]).rotateY(turn).translate(...at)]); };
    return {
      solid: [box(0xe8e2d4, [29.6, 0.3, 23.6], [0, -0.25, 0]), ...hem(29.6, [0, 0, 11.9], 0), ...hem(23.6, [14.9, 0, 0], Math.PI / 2), ...each([-12, 12], (x) => each([-9, 9], (z) => [box(WOOD_DARK, [1.8, 15, 1.8], [x, -10, z])]))],
      glow: [],
    };
  },
  // One lamp, on a long flex. It hangs a little to the side of where it lights, as nobody would see the pie for it.
  tableLamp: () => ({
    solid: [rod(IRON, 0.05, 2.3, [0, 12.1, 0]), disc(COPPER, 0.3, 1.9, 1.3, [0, 10, 0], undefined, 24), disc(COPPER_DARK, 0.34, 0.4, 0.5, [0, 10.8, 0]), ring(CHINA, 1.9, 0.08, [0, 9.36, 0], undefined, undefined, 24)],
    glow: [ball(0xfff0c0, 0.62, [0, 9.36, 0]), disc(0xffd890, 1.7, 1.7, 0.04, [0, 9.4, 0], undefined, 24)],
  }),
  // The back of a chair pushed in at the table, a long way down.
  tuckedChair: () => ({ solid: [box(WOOD, [5.4, 0.7, 6.4], [0, -9.6, 0]), ball(RED, 2.4, [0, -9.2, 0], [1.06, 0.2, 1.2]), ...each([-2.4, 2.4], (x) => each([-2.8, 2.8], (z) => [box(WOOD_DARK, [0.6, 8, 0.6], [x, -13.6, z])]))], glow: [] }),
};
