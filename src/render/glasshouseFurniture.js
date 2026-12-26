// The furniture of the Glasshouse. The iron is green and was put up by people; the pots are clay, and so is a
// good deal else. What grows has had centuries to itself, and goes over the edge of whatever it was put in.
//
// The lamps are not here: growthView.js draws all of them. The ribs of the nave and the dome
// of the last room are `naveRib` and `gardenDome`: they stand on the far sides of what they are over, or are thin
// enough to see whoever is under them.

import * as THREE from 'three';
import { LEAVES } from '../world/floors/theGlasshouse.js';
import { box, paint } from './paint.js';

const IRON = 0x3f6a52;
const IRON_DARK = 0x243c30;
const BRASS = 0xc8963c;
const CLAY = 0xb8683c;
const CLAY_DARK = 0x8a4a2a;
const WOOD = 0x8a6440;
const WOOD_DARK = 0x5e432c;
const SOIL = 0x3c2c20;
const LEAF = 0x4c8a48;
const LEAF_DARK = 0x2f6238;
const LEAF_PALE = 0x86b45c;
const PAPER = 0xeee6cc;
const STEEL = 0xa4b0b0;
const STEEL_DARK = 0x56646a;
const STONE = 0x8c9a8c;
const POD = 0x9cf0b8;
const SPORE = 0x86e0ff;
const VIOLET = 0xb89aff;
const EMBER = 0xffa04a;
const FROST = 0xc4ecff;
const BLOSSOM = 0xf4a8c4;
const PETALS = [0xf2708a, 0xf4c84c, 0xe8e4f4, 0xa878d8, 0xf08a4a];

// There are thousands of leaves, caps and petals here, and most are the size of a thumb: a shape has as many
// sides as can be seen at its size, and no more.
const ball = (color, radius, at, scale = [1, 1, 1]) => {
  const [around, down] = radius < 0.12 ? [5, 3] : radius < 0.24 ? [6, 3] : radius < 0.4 ? [7, 4] : [12, 8];
  return paint(new THREE.SphereGeometry(radius, around, down).scale(...scale), color, at);
};
/** A leaf or a petal: five sides over and five under. */
const petal = (color, radius, at, scale) => paint(new THREE.SphereGeometry(radius, 5, 2).scale(...scale), color, at);
const rod = (color, radius, height, at, turn) => paint(new THREE.CylinderGeometry(radius, radius, height, radius < 0.03 ? 4 : radius < 0.07 ? 6 : 12), color, at, turn);
const cone = (color, radius, height, at, turn) => paint(new THREE.ConeGeometry(radius, height, radius < 0.12 ? 5 : 10), color, at, turn);

const each = (list, part) => list.flatMap(part);
const upTo = (count, part) => Array.from({ length: count }, (_, i) => i).flatMap(part);
const disc = (color, top, bottom, height, at, turn, sides = 14) => paint(new THREE.CylinderGeometry(top, bottom, height, sides), color, at, turn);
const ring = (color, radius, thick, at, turn = [0, 0, 0], arc = Math.PI * 2, sides = 20) => paint(new THREE.TorusGeometry(radius, thick, thick < 0.05 ? 4 : 6, sides, arc), color, at, turn);
const flat = (color, radius, at, sides = 18) => paint(new THREE.CircleGeometry(radius, sides), color, at, FLAT);
const tube = (color, thick, points, steps = 12) => paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((at) => new THREE.Vector3(...at))), steps, thick, thick < 0.1 ? 4 : 6), color, [0, 0, 0]);
const LYING = [Math.PI / 2, 0, 0];
const ACROSS = [0, 0, Math.PI / 2];
const FLAT = [-Math.PI / 2, 0, 0];

/** A clump of leaves that hangs over, `wide` from side to side. */
const tuft = ([x, y, z], wide, n = 0, colors = [LEAF, LEAF_DARK, LEAF_PALE]) => upTo(5, (i) => {
  const turn = i * 1.257 + n;
  return [petal(colors[(i + n) % colors.length], wide * 0.32, [x + Math.sin(turn) * wide * 0.26, y + ((i + n) % 3) * wide * 0.09, z + Math.cos(turn) * wide * 0.26], [1.1, 0.62, 1.1])];
});
/** Fronds, out from one place and down again. */
const fronds = ([x, y, z], long, count, n = 0, color = LEAF) => upTo(count, (i) => {
  const turn = (i / count) * Math.PI * 2 + n * 0.7;
  const [dx, dz] = [Math.sin(turn), Math.cos(turn)];
  return [
    box(color, [0.07, 0.025, long * 0.6], [x + dx * long * 0.26, y + long * 0.22, z + dz * long * 0.26], [-0.62, turn, 0]),
    box(i % 2 ? color : LEAF_DARK, [0.09, 0.02, long * 0.5], [x + dx * long * 0.68, y + long * 0.24, z + dz * long * 0.68], [0.5, turn, 0]),
  ];
});
const stalk = (color, radius, height, at, turn) => paint(new THREE.CylinderGeometry(radius, radius, height, 3, 1, true), color, at, turn);
const card = (color, [wide, high], at) => paint(new THREE.PlaneGeometry(wide, high), color, at);
const flower = ([x, y, z], color, size = 0.09) => [stalk(LEAF_DARK, 0.014, y * 0.7, [x, y * 0.6, z]), petal(color, size * 1.1, [x, y, z], [1, 0.7, 1]), paint(new THREE.CircleGeometry(size * 0.4, 5), 0xf4e08a, [x, y + size * 0.8, z], FLAT)];
const mushroom = ([x, y, z], tall, wide, cap, stem = 0xd8d0e4) => ({
  solid: [paint(new THREE.CylinderGeometry(wide * 0.2, wide * 0.3, tall, 5, 1, true), stem, [x, y + tall / 2, z])],
  glow: [paint(new THREE.SphereGeometry(wide, 7, 2, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.62, 1), cap, [x, y + tall * 0.94, z])],
});
/** Parts of several things, each { solid, glow }, as one. */
const together = (things) => ({ solid: things.flatMap(({ solid }) => solid), glow: things.flatMap(({ glow }) => glow) });

/** A bed of the Night Garden: a ring of stones, and what will come up in it, shut. Nothing in it stops anybody. */
const nightBed = (colors, sprout) => (n) => ({
  solid: [
    flat(SOIL, 1.42, [0, 0.012, 0], 24), ...upTo(18, (i) => [ball(i % 3 ? 0xb4c0ac : 0x98a694, 0.2, [Math.sin(i * 0.349) * 1.4, 0.07, Math.cos(i * 0.349) * 1.4], [1.25, 0.6, 1])]),
    ...upTo(9, (i) => {
      const [far, turn] = [0.42 + (i % 3) * 0.3, i * 0.698 + n];
      return sprout([Math.sin(turn) * far, 0, Math.cos(turn) * far], i, colors);
    }),
    // Six lights on stalks, over the leaves: which bed it is can be told when it is grown over.
    ...upTo(6, (i) => [rod(LEAF_DARK, 0.018, 0.34, [Math.sin(i * 1.047 + 0.3) * 1.12, 0.17, Math.cos(i * 1.047 + 0.3) * 1.12])]),
  ],
  glow: upTo(6, (i) => [ball(colors[i % colors.length], 0.065, [Math.sin(i * 1.047 + 0.3) * 1.12, 0.34, Math.cos(i * 1.047 + 0.3) * 1.12])]),
});
const bud = ([x, , z], i, colors) => [rod(LEAF_DARK, 0.014, 0.2, [x, 0.1, z]), cone(colors[i % colors.length], 0.055, 0.14, [x, 0.25, z]), ...(i % 2 ? [box(LEAF, [0.16, 0.012, 0.05], [x + 0.08, 0.08, z], [0, i, 0.3])] : [])];
const cap = ([x, , z], i, colors) => [rod(0xd8d0e4, 0.022, 0.13, [x, 0.065, z]), ball(colors[i % colors.length], 0.085, [x, 0.14, z], [1, 0.55, 1])];
const pad = ([x, , z], i, colors) => [disc(i % 2 ? LEAF : LEAF_PALE, 0.17, 0.17, 0.02, [x, 0.03, z]), ...(i % 3 ? [] : [cone(colors[i % colors.length], 0.07, 0.12, [x, 0.1, z])])];
const splint = ([x, , z], i, colors) => [rod(PAPER, 0.012, 0.3, [x + 0.03, 0.15, z]), rod(LEAF, 0.018, 0.24, [x, 0.12, z]), ball(colors[i % colors.length], 0.06, [x, 0.27, z]), box(colors[(i + 1) % colors.length], [0.06, 0.03, 0.05], [x + 0.015, 0.13, z])];

export const GLASSHOUSE_SHAPES = {
  // ---- Light ------------------------------------------------------------------
  // It lights itself, a little, and has never been asked to.
  glowPod: (n) => ({
    solid: [disc(LEAF_DARK, 0.16, 0.22, 0.08, [0, 0.04, 0]), ...upTo(3, (i) => [rod(LEAF, 0.022, 0.62 + i * 0.16, [Math.sin(i * 2.1 + n) * 0.09, 0.34 + i * 0.08, Math.cos(i * 2.1 + n) * 0.09], [0.12 * Math.cos(i * 2.1 + n), 0, -0.12 * Math.sin(i * 2.1 + n)])]), ...fronds([0, 0.02, 0], 0.32, 5, n)],
    glow: upTo(3, (i) => [ball(POD, 0.11 - i * 0.012, [Math.sin(i * 2.1 + n) * 0.14, 0.72 + i * 0.17, Math.cos(i * 2.1 + n) * 0.14], [0.86, 1.25, 0.86])]),
  }),

  // ---- The Potting Shed and the Tool Room -------------------------------------
  pottingBench: (n) => ({
    solid: [
      box(WOOD, [2.8, 0.09, 0.78], [0, 0.82, 0]), box(WOOD_DARK, [2.7, 0.07, 0.68], [0, 0.26, 0]), ...each([-1.28, 1.28], (x) => each([-0.3, 0.3], (z) => [box(WOOD_DARK, [0.11, 0.8, 0.11], [x, 0.4, z])])),
      ...upTo(4, (i) => { const x = -1.1 + i * 0.44; return [disc(i % 2 ? CLAY : CLAY_DARK, 0.15, 0.1, 0.2, [x, 0.97, -0.14]), ...((i + n) % 3 ? tuft([x, 1.12, -0.14], 0.3, i + n) : [])]; }),
      box(SOIL, [0.6, 0.1, 0.42], [0.86, 0.91, 0.06]), box(STEEL, [0.1, 0.02, 0.2], [0.72, 0.99, 0.14], [0.3, 0.4, 0]), rod(WOOD, 0.022, 0.2, [0.76, 1.03, 0.28], [1.3, 0.4, 0]), ...upTo(3, (i) => [disc(CLAY, 0.17, 0.12, 0.22, [-0.9 + i * 0.5, 0.41, 0.05])]),
    ],
    glow: [],
  }),
  stackedPots: (n) => ({ solid: upTo(4, (i) => [disc(i % 2 ? CLAY_DARK : CLAY, 0.29 - i * 0.03, 0.2 - i * 0.02, 0.24, [Math.sin(n + i) * 0.03, 0.12 + i * 0.13, Math.cos(n + i) * 0.03]), ring(CLAY, 0.285 - i * 0.03, 0.025, [Math.sin(n + i) * 0.03, 0.24 + i * 0.13, Math.cos(n + i) * 0.03], LYING, undefined, 14)]), glow: [] }),
  wheelbarrow: (n) => ({
    solid: [
      box(IRON, [0.94, 0.3, 0.56], [0.02, 0.46, 0], [0, 0, 0.06]), box(SOIL, [0.86, 0.06, 0.48], [0.02, 0.62, 0], [0, 0, 0.06]), ring(0x2c2a2c, 0.17, 0.05, [0.66, 0.2, 0]), ...each([-0.25, 0.25], (z) => [rod(WOOD, 0.028, 1.5, [-0.12, 0.36, z], [0, 0, 1.48]), rod(IRON_DARK, 0.022, 0.34, [-0.34, 0.17, z])]),
      ...tuft([0.06, 0.74, 0], 0.5, n), ...flower([-0.2, 0.92, 0.08], PETALS[n % 5]),
    ],
    glow: [],
  }),
  // Every tool has its outline painted on the board. One of the outlines has nothing in it, and is of a person.
  toolBoard: (n) => ({
    solid: [
      box(WOOD_DARK, [4.86, 1.7, 0.08], [0, 1.45, -0.32]), box(IRON_DARK, [4.94, 0.08, 0.14], [0, 2.32, -0.3]), box(WOOD, [4.8, 0.08, 0.34], [0, 0.6, -0.18]), ...each([-2.2, 0, 2.2], (x) => [box(WOOD_DARK, [0.1, 0.6, 0.3], [x, 0.3, -0.2])]),
      ...upTo(7, (i) => {
        const x = -2.05 + i * 0.68;
        if ((i + n) % 7 === 4) return [ball(PAPER, 0.11, [x, 1.98, -0.27], [1, 1.1, 0.1]), box(PAPER, [0.34, 0.6, 0.012], [x, 1.52, -0.272]), box(PAPER, [0.12, 0.42, 0.012], [x - 0.09, 1.04, -0.272]), box(PAPER, [0.12, 0.42, 0.012], [x + 0.09, 1.04, -0.272])];
        const head = [[box(STEEL, [0.24, 0.3, 0.03], [x, 0.98, -0.22])], upTo(4, (t) => [box(STEEL, [0.025, 0.26, 0.02], [x - 0.12 + t * 0.08, 0.98, -0.22])]), [ring(STEEL, 0.14, 0.02, [x + 0.08, 1.02, -0.22], [0, 0, -0.4], 3.4, 12)], [box(STEEL, [0.05, 0.36, 0.02], [x - 0.05, 1.0, -0.22], [0, 0, 0.2]), box(STEEL, [0.05, 0.36, 0.02], [x + 0.05, 1.0, -0.22], [0, 0, -0.2])]][(i + n) % 4];
        return [rod(WOOD, 0.026, 0.86, [x, 1.6, -0.22]), box(BRASS, [0.1, 0.04, 0.05], [x, 1.94, -0.22]), ...head];
      }),
      ...upTo(4, (i) => [disc(i % 2 ? CLAY : IRON, 0.12, 0.09, 0.2, [-1.8 + i * 1.1, 0.74, -0.14])]),
    ],
    glow: [],
  }),
  // It cut the grass until there was too much. The grass is on it now.
  retiredMower: (n) => ({
    solid: [
      disc(IRON, 0.72, 0.78, 0.42, [0, 0.34, 0], undefined, 18), disc(IRON_DARK, 0.4, 0.62, 0.26, [0, 0.68, 0], undefined, 18), ...upTo(3, (i) => [disc(0x2c2a2c, 0.17, 0.17, 0.12, [Math.sin(i * 2.094 + 0.5) * 0.66, 0.17, Math.cos(i * 2.094 + 0.5) * 0.66], ACROSS)]),
      box(BRASS, [0.62, 0.05, 0.03], [0, 0.4, 0.77]), rod(STEEL, 0.03, 0.5, [-0.2, 1.02, -0.1], [0.1, 0, 0.2]), box(STEEL_DARK, [0.3, 0.05, 0.05], [-0.25, 1.28, -0.08]), ...tuft([0.24, 0.86, 0.12], 0.6, n), ...flower([0.4, 1.12, 0.2], PETALS[(n + 2) % 5]), ...flower([0.12, 1.06, 0.3], PETALS[n % 5]),
    ],
    glow: [ball(0x486a58, 0.05, [0.1, 0.72, 0.52])],
  }),

  // ---- The Seed Library -------------------------------------------------------
  seedDrawers: (n) => ({
    solid: [
      box(WOOD_DARK, [2.84, 2.5, 0.66], [0, 1.25, -0.04]), box(WOOD, [2.94, 0.1, 0.78], [0, 2.54, -0.02]), box(WOOD, [2.9, 0.12, 0.74], [0, 0.06, 0]),
      ...upTo(6, (row) => upTo(7, (i) => {
        const [x, y] = [-1.2 + i * 0.4, 0.34 + row * 0.38];
        const out = (n * 3 + row * 7 + i) % 13 === 0; // one that something has pushed open from the inside
        return [box((i + row) % 3 ? 0x9a7048 : 0x86603c, [0.36, 0.33, out ? 0.3 : 0.04], [x, y, out ? 0.42 : 0.3]), card(PAPER, [0.17, 0.07], [x, y + 0.06, out ? 0.576 : 0.326]), card(BRASS, [0.05, 0.05], [x, y - 0.06, out ? 0.576 : 0.326]), ...(out ? tuft([x, y + 0.24, 0.44], 0.3, n + i) : [])];
      })),
      // The ladder goes along a rail. It has gone along it as far as it does.
      rod(BRASS, 0.022, 2.8, [0, 2.36, 0.36], ACROSS), ...(n % 2 ? [...each([-0.16, 0.16], (x) => [rod(WOOD, 0.026, 2.4, [0.9 + x, 1.2, 0.42], [-0.08, 0, 0])]), ...upTo(6, (i) => [rod(WOOD, 0.018, 0.34, [0.9, 0.3 + i * 0.38, 0.49 - i * 0.03], ACROSS)])] : []),
    ],
    glow: [],
  }),
  lowDrawers: (n) => ({
    solid: [
      box(WOOD_DARK, [1.78, 0.86, 0.66], [0, 0.44, 0]), box(WOOD, [1.86, 0.07, 0.76], [0, 0.9, 0]), ...upTo(2, (row) => upTo(4, (i) => [box((i + row + n) % 3 ? 0x9a7048 : 0x86603c, [0.4, 0.35, 0.03], [-0.65 + i * 0.435, 0.27 + row * 0.39, 0.335]), box(PAPER, [0.18, 0.07, 0.01], [-0.65 + i * 0.435, 0.33 + row * 0.39, 0.355]), ball(BRASS, 0.024, [-0.65 + i * 0.435, 0.2 + row * 0.39, 0.36])])),
      box(PAPER, [0.34, 0.03, 0.44], [-0.4, 0.95, 0], [0, 0.2, 0]), box(0x7a3a34, [0.38, 0.02, 0.48], [-0.4, 0.94, 0], [0, 0.2, 0]), disc(CLAY, 0.12, 0.08, 0.17, [0.5, 1.02, -0.05]), ...tuft([0.5, 1.16, -0.05], 0.3, n),
    ],
    glow: [],
  }),

  // ---- The nave and the Long Border -------------------------------------------
  fernTrough: (n) => ({ solid: [box(CLAY, [2.76, 0.38, 0.7], [0, 0.19, 0]), box(CLAY_DARK, [2.82, 0.07, 0.76], [0, 0.38, 0]), box(SOIL, [2.64, 0.03, 0.58], [0, 0.42, 0]), ...upTo(4, (i) => fronds([-1.02 + i * 0.68, 0.4, 0], 0.62 + ((i + n) % 3) * 0.1, 7, i + n, i % 2 ? LEAF : LEAF_PALE))], glow: [] }),
  borderBed: (n) => ({
    solid: [
      box(STONE, [0.8, 0.3, 2.84], [0, 0.15, 0]), box(SOIL, [0.68, 0.03, 2.72], [0, 0.31, 0]),
      ...upTo(5, (i) => {
        const [z, side] = [-1.12 + i * 0.56, i % 2 ? 0.12 : -0.12];
        return [...tuft([side, 0.42, z], 0.52, i + n), ...upTo(3, (f) => flower([side + Math.sin(f * 2.1 + i) * 0.17, 0.64 + ((i + f + n) % 3) * 0.13, z + Math.cos(f * 2.1 + i) * 0.17], PETALS[(n + i) % 5], 0.085))];
      }),
    ],
    glow: [],
  }),
  // Somebody has kept these in trim for three hundred years, and has begun to give them faces.
  clippedYew: (n) => ({
    solid: [
      box(CLAY, [0.62, 0.42, 0.62], [0, 0.21, 0]), box(CLAY_DARK, [0.7, 0.08, 0.7], [0, 0.42, 0]), rod(WOOD_DARK, 0.06, 0.3, [0, 0.56, 0]),
      ...(n % 2 ? [ball(LEAF_DARK, 0.44, [0, 0.98, 0]), ball(LEAF, 0.32, [0, 1.56, 0]), ball(LEAF_DARK, 0.2, [0, 1.96, 0])] : [cone(LEAF_DARK, 0.46, 1.5, [0, 1.38, 0]), ring(LEAF, 0.36, 0.05, [0, 1.0, 0], [1.4, 0, 0], undefined, 14), ring(LEAF, 0.22, 0.045, [0, 1.5, 0], [1.4, 0, 0], undefined, 14)]),
      ...each([-0.1, 0.1], (x) => [ball(0x1c2a20, 0.04, [x + 0.2, 1.56, 0.24])]),
    ],
    glow: [],
  }),
  // The dew comes down the glass, all of it, and ends up here.
  dewFountain: () => ({
    solid: [
      disc(STONE, 0.9, 0.86, 0.36, [0, 0.18, 0], undefined, 24), disc(0x748274, 0.94, 0.94, 0.07, [0, 0.38, 0], undefined, 24), disc(STONE, 0.13, 0.2, 0.9, [0, 0.66, 0]), disc(STONE, 0.46, 0.16, 0.16, [0, 1.12, 0], undefined, 18), disc(STONE, 0.07, 0.1, 0.4, [0, 1.36, 0]),
      ...upTo(5, (i) => [ball(LEAF, 0.1, [Math.sin(i * 1.3) * 0.86, 0.42, Math.cos(i * 1.3) * 0.86], [1.4, 0.4, 1.2])]), ball(BRASS, 0.09, [0, 1.6, 0]),
    ],
    glow: [flat(0x4a9ab0, 0.82, [0, 0.424, 0], 24), flat(0x7ad0e0, 0.4, [0, 1.206, 0]), ...upTo(6, (i) => [rod(0x9ae4f4, 0.012, 0.76, [Math.sin(i * 1.047) * 0.47, 0.8, Math.cos(i * 1.047) * 0.47])])],
  }),

  // ---- The Mushroom Decks -----------------------------------------------------
  mushroomRack: (n) => {
    const caps = [VIOLET, SPORE, 0xe49aff];
    const grown = [0.36, 1.02, 1.68].flatMap((y, row) => upTo(6, (i) => [mushroom([-1.15 + i * 0.46 + ((i + row) % 2) * 0.06, y + 0.06, ((i + n) % 3 - 1) * 0.13], 0.14 + ((i * 3 + row + n) % 4) * 0.045, 0.11 + ((i + row * 2 + n) % 3) * 0.035, caps[(i + row + n) % 3])]));
    const { solid, glow } = together(grown);
    return { solid: [...each([-1.36, 1.36], (x) => each([-0.3, 0.3], (z) => [box(STEEL_DARK, [0.06, 2.1, 0.06], [x, 1.05, z])])), ...[0.36, 1.02, 1.68].flatMap((y) => [box(WOOD_DARK, [2.76, 0.09, 0.68], [0, y, 0]), box(SOIL, [2.66, 0.03, 0.6], [0, y + 0.05, 0])]), box(PAPER, [0.3, 0.1, 0.01], [-1.0, 0.36, 0.348]), ...solid], glow };
  },
  largeMushroom: (n) => {
    const small = together(upTo(4, (i) => [mushroom([Math.sin(i * 1.7 + n) * 0.5, 0, Math.cos(i * 1.7 + n) * 0.5], 0.2 + i * 0.05, 0.13, SPORE)]));
    return {
      solid: [disc(0xcfc8e0, 0.2, 0.34, 1.4, [0, 0.7, 0], [0.04, 0, 0.05]), disc(0xe4dcf0, 0.4, 0.22, 0.14, [0, 1.0, 0]), disc(0x9a86c4, 0.86, 0.2, 0.16, [0, 1.42, 0], undefined, 20), ...small.solid],
      glow: [paint(new THREE.SphereGeometry(0.92, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.6, 1), 0x5a86c8, [0, 1.46, 0]), ...upTo(9, (i) => { const [far, turn] = [0.3 + (i % 3) * 0.23, i * 0.7 + n]; return [ball(0xc8f4ff, 0.06, [Math.sin(turn) * far, 1.46 + 0.6 * Math.sqrt(Math.max(0, 0.846 - far * far)), Math.cos(turn) * far], [1, 0.5, 1])]; }), ...small.glow],
    };
  },

  // ---- The Orchard, Sideways --------------------------------------------------
  // Down was over there when it was planted. All of them agree about it.
  sidewaysTree: (n) => ({
    solid: [
      disc(SOIL, 0.6, 0.78, 0.18, [0, 0.09, 0], undefined, 16), tube(WOOD_DARK, 0.17, [[0.3, 0, 0.18], [0.05, 0.5, 0.02], [-0.55, 0.95, -0.12], [-1.25, 1.2, -0.24]]), tube(WOOD, 0.08, [[-0.45, 0.88, -0.1], [-0.7, 1.4, 0.2], [-1.1, 1.7, 0.36]], 7), tube(WOOD, 0.07, [[-0.7, 1.02, -0.14], [-1.05, 1.3, -0.7], [-1.4, 1.6, -0.9]], 7),
      ...[[-1.35, 1.42, -0.2, 0.52], [-1.1, 1.84, 0.34, 0.42], [-1.45, 1.76, -0.86, 0.42], [-1.82, 1.3, 0.1, 0.38], [-0.9, 1.62, -0.36, 0.36]].map(([x, y, z, r], i) => ball([BLOSSOM, 0xf8c4d4, 0xe88cb0][(i + n) % 3], r, [x, y, z], [1.1, 0.78, 1.1])), ...upTo(5, (i) => [ball(i % 2 ? LEAF : LEAF_PALE, 0.16, [-1.0 - (i % 3) * 0.35, 1.3 + (i % 2) * 0.5, 0.42 - i * 0.28], [1.3, 0.5, 1])]),
      ...upTo(3, (i) => [ball(0xd8402c, 0.08, [-1.1 - i * 0.3, 1.02 + (i % 2) * 0.08, 0.14 - i * 0.24])]), ...upTo(6, (i) => [box(BLOSSOM, [0.09, 0.008, 0.07], [-1.5 + i * 0.34, 0.012, Math.sin(i * 2 + n) * 0.7], [0, i, 0])]),
      // Tied to a stake, for whoever was hoping.
      rod(WOOD, 0.035, 0.96, [-0.55, 0.46, 0.2]), box(PAPER, [0.18, 0.05, 0.3], [-0.55, 0.88, 0.06]),
    ],
    glow: [],
  }),
  fruitCrates: (n) => ({ solid: each([-0.44, 0.42], (x, i) => [box(WOOD, [0.78, 0.36, 0.7], [x, 0.18, 0]), box(WOOD_DARK, [0.8, 0.04, 0.72], [x, 0.2, 0]), box(SOIL, [0.7, 0.02, 0.62], [x, 0.36, 0]), ...upTo(9, (f) => [ball([0xd8402c, 0xe8a03c, 0xb83a4a][(n + i + f) % 3], 0.1, [x - 0.22 + (f % 3) * 0.22, 0.41, -0.2 + Math.floor(f / 3) * 0.2])])]), glow: [] }),

  // ---- The Lily Tanks ---------------------------------------------------------
  // Three leaves of it hold whoever stands on them. LEAVES says which.
  lilyPool: (n) => ({
    solid: [
      // Over the light of a lamp and under what grows: growthView.js.
      box(0x16424c, [4.9, 0.02, 3.9], [0, 0.0115, 0]), box(0x1f5a64, [4.3, 0.02, 3.3], [0, 0.0135, 0]),
      ...each([-1.94, 1.94], (z) => upTo(10, (i) => [box(i % 2 ? STONE : 0x748274, [0.47, 0.09, 0.14], [-2.21 + i * 0.49, 0.045, z])])), ...each([-2.44, 2.44], (x) => upTo(8, (i) => [box(i % 2 ? STONE : 0x748274, [0.14, 0.09, 0.47], [x, 0.045, -1.72 + i * 0.49])])),
      ...LEAVES.flatMap(({ x, z, radius }, i) => [
        paint(new THREE.CylinderGeometry(radius, radius, 0.03, 22, 1, false, 0.22 + i + n, Math.PI * 2 - 0.44), i % 2 ? 0x5c9a50 : 0x4c8a48, [x, 0.035, z]), ring(LEAF_PALE, radius - 0.03, 0.022, [x, 0.05, z], LYING, undefined, 22), ...upTo(5, (v) => [box(LEAF_PALE, [0.02, 0.008, radius * 0.8], [x + Math.sin(v * 1.257 + n) * radius * 0.42, 0.054, z + Math.cos(v * 1.257 + n) * radius * 0.42], [0, v * 1.257 + n, 0])]),
      ]),
      ...[[-0.4, -1.4], [2.0, 0.9], [-1.9, 1.2]].flatMap(([x, z], i) => [disc(LEAF, 0.24, 0.24, 0.02, [x, 0.03, z]), ...upTo(6, (p) => [ball(i % 2 ? 0xf4e8f4 : BLOSSOM, 0.075, [x + Math.sin(p * 1.047) * 0.1, 0.1, z + Math.cos(p * 1.047) * 0.1], [0.8, 1.2, 0.8])]), ball(0xf4c84c, 0.05, [x, 0.14, z])]),
    ],
    glow: upTo(7, (i) => [box(0x4aa0b0, [0.34 + (i % 3) * 0.16, 0.004, 0.02], [-1.9 + i * 0.62, 0.0235, Math.sin(i * 2.4 + n) * 1.4])]),
  }),
  waterTank: (n) => ({
    solid: [disc(IRON_DARK, 0.86, 0.9, 0.24, [0, 0.12, 0], undefined, 24), disc(IRON, 0.86, 0.86, 0.12, [0, 2.2, 0], undefined, 24), ...upTo(8, (i) => [rod(IRON, 0.035, 2.0, [Math.sin(i * 0.785) * 0.82, 1.2, Math.cos(i * 0.785) * 0.82])]), ...upTo(6, (i) => [box(LEAF, [0.05, 0.9 + (i % 3) * 0.3, 0.02], [Math.sin(i * 1.1 + n) * 0.81, 0.72, Math.cos(i * 1.1 + n) * 0.81], [0, i * 1.1 + n, 0.12])]), box(PAPER, [0.4, 0.16, 0.02], [0, 0.14, 0.9])],
    glow: [disc(0x2c7088, 0.76, 0.76, 1.9, [0, 1.18, 0], undefined, 20), ...upTo(6, (i) => [ball(0xa8ecf8, 0.045, [Math.sin(i * 1.4 + n) * 0.77, 0.5 + i * 0.26, Math.cos(i * 1.4 + n) * 0.77])])],
  }),

  // ---- The Compost Core -------------------------------------------------------
  // The engines run on it. It would be kinder not to say what it runs on.
  compostCore: () => ({
    solid: [
      disc(STEEL_DARK, 1.72, 1.8, 0.4, [0, 0.2, 0], undefined, 28), disc(0x7a4a30, 1.42, 1.5, 1.7, [0, 1.2, 0], undefined, 28), ...[0.62, 1.2, 1.78].map((y) => ring(STEEL_DARK, 1.48, 0.07, [0, y, 0], LYING, undefined, 28)), disc(STEEL_DARK, 1.2, 1.46, 0.3, [0, 2.2, 0], undefined, 28), disc(0x4a3a34, 0.42, 0.5, 0.8, [0, 2.7, 0]),
      ...upTo(4, (i) => { const [s, c] = [Math.sin(i * 1.571 + 0.785), Math.cos(i * 1.571 + 0.785)]; return [rod(0xb86a3c, 0.13, 1.9, [s * 1.6, 0.95, c * 1.6]), ball(0xb86a3c, 0.16, [s * 1.56, 1.92, c * 1.56]), ring(BRASS, 0.18, 0.03, [s * 1.62, 1.1, c * 1.62], LYING, undefined, 12)]; }), ...upTo(7, (i) => tuft([Math.sin(i * 0.9) * 1.1, 2.36, Math.cos(i * 0.9) * 1.1], 0.4, i)),
    ],
    glow: [...upTo(12, (i) => [box(i % 3 ? EMBER : 0xffd080, [0.26, 0.36, 0.05], [Math.sin(i * 0.5236) * 1.48, 0.92, Math.cos(i * 0.5236) * 1.48], [0, i * 0.5236, 0])]), ...upTo(12, (i) => [box(EMBER, [0.18, 0.14, 0.05], [Math.sin(i * 0.5236 + 0.26) * 1.47, 1.5, Math.cos(i * 0.5236 + 0.26) * 1.47], [0, i * 0.5236 + 0.26, 0])]), flat(0xffc070, 0.36, [0, 3.11, 0])],
  }),
  compostBay: (n) => {
    // What is on the heap lies on it, wherever that is: the top of three mounds in a row.
    const mounds = [[-0.72, 0.62, 0.62], [0.1, 0.86, 0.68], [0.82, 0.5, 0.52]];
    const top = (x, z) => Math.max(0.2, ...mounds.map(([at, tall, wide]) => 0.1 + tall * Math.sqrt(Math.max(0, 1 - ((x - at) / wide) ** 2 - (z / 0.68) ** 2))));
    return {
      solid: [
        ...each([-1.36, 1.36], (x) => [box(WOOD, [0.08, 0.7, 1.6], [x, 0.35, 0])]), box(WOOD, [2.76, 0.8, 0.08], [0, 0.4, -0.78]), box(WOOD_DARK, [2.76, 0.3, 0.08], [0, 0.15, 0.78]), box(0x3a2a1c, [2.66, 0.2, 1.5], [0, 0.1, 0]),
        ...mounds.map(([x, tall, wide], i) => paint(new THREE.SphereGeometry(1, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(wide, tall, 0.68), [0x6a4a30, 0x54402a, 0x7a5636][(i + n) % 3], [x, 0.1, 0])),
        ...upTo(26, (i) => {
          const [x, z] = [-1.12 + (i % 9) * 0.28 + ((i * 5 + n) % 3) * 0.04, -0.34 + Math.floor(i / 9) * 0.34 + ((i * 7) % 4) * 0.05];
          return [box([LEAF_PALE, 0xd89a3c, 0xb8502c, LEAF, 0xe8d8a0][(i * 3 + n) % 5], [0.2, 0.035, 0.13], [x, top(x, z) + 0.015, z], [0.4 * z, i * 1.3, -0.3 * Math.sin(x * 3)])];
        }),
        rod(WOOD, 0.028, 1.2, [0.42, 1.2, 0.05], [0.24, 0, -0.3]), box(STEEL_DARK, [0.2, 0.2, 0.03], [0.26, 0.72, -0.08], [0.24, 0, -0.3]),
      ],
      glow: upTo(4, (i) => [ball(EMBER, 0.05, [-0.8 + i * 0.5, top(-0.8 + i * 0.5, 0.46) + 0.01, 0.46])]),
    };
  },

  // ---- The Grafting Theater ---------------------------------------------------
  graftingTable: (n) => ({
    solid: [
      box(STEEL, [2.7, 0.07, 0.74], [0, 0.86, 0]), box(STEEL_DARK, [0.5, 0.8, 0.4], [0, 0.42, 0]), box(STEEL_DARK, [1.2, 0.06, 0.66], [0, 0.03, 0]), box(0xb8e0d4, [2.2, 0.03, 0.8], [0.05, 0.91, 0]), box(0xb8e0d4, [2.2, 0.34, 0.02], [0.05, 0.76, 0.4]),
      // The patient. It is doing well.
      rod(LEAF, 0.05, 1.5, [0, 0.99, 0], ACROSS), ...tuft([0.92, 1.04, 0], 0.5, n), ...each([-0.3, 0.06], (x) => [box(PAPER, [0.16, 0.13, 0.13], [x, 0.99, 0])]), ...flower([-0.9, 1.2, 0], PETALS[n % 5], 0.12), rod(STEEL_DARK, 0.03, 1.7, [-1.2, 1.7, -0.3]), rod(STEEL_DARK, 0.025, 1.1, [-0.7, 2.52, -0.2], [0, -0.2, 1.571]), disc(STEEL, 0.12, 0.42, 0.14, [-0.16, 2.46, -0.08], undefined, 18),
    ],
    glow: [paint(new THREE.CircleGeometry(0.38, 18), 0xe8fff8, [-0.16, 2.385, -0.08], [Math.PI / 2, 0, 0]), box(0xe8fff8, [0.04, 0.05, 0.04], [-0.16, 2.55, -0.08])],
  }),
  bellJar: (n) => ({ solid: [disc(STONE, 0.3, 0.34, 0.74, [0, 0.37, 0]), disc(WOOD_DARK, 0.34, 0.34, 0.06, [0, 0.77, 0]), ...upTo(3, (i) => [rod(LEAF, 0.02, 0.3 + i * 0.07, [Math.sin(i * 2.1 + n) * 0.08, 0.95, Math.cos(i * 2.1 + n) * 0.08])]), ...tuft([0, 1.02, 0], 0.3, n), ...flower([0.02, 1.28, 0.02], PETALS[(n + 1) % 5], 0.1), ring(FROST, 0.26, 0.016, [0, 0.82, 0], LYING, undefined, 16), ring(FROST, 0.26, 0.012, [0, 1.2, 0], [0, 0.785, 0], Math.PI, 14), ring(FROST, 0.26, 0.012, [0, 1.2, 0], [0, -0.785, 0], Math.PI, 14), ball(BRASS, 0.04, [0, 1.5, 0])], glow: [] }),
  instrumentStand: () => ({ solid: [disc(STEEL_DARK, 0.24, 0.26, 0.05, [0, 0.03, 0]), rod(STEEL, 0.03, 0.8, [0, 0.42, 0]), disc(STEEL, 0.3, 0.28, 0.05, [0, 0.84, 0], undefined, 16), box(0xb8e0d4, [0.4, 0.012, 0.3], [0, 0.872, 0]), ...upTo(4, (i) => [box(STEEL, [0.025, 0.015, 0.22], [-0.13 + i * 0.09, 0.885, 0]), box(BRASS, [0.035, 0.02, 0.07], [-0.13 + i * 0.09, 0.885, 0.12])]), ball(CLAY, 0.06, [0.16, 0.92, -0.08])], glow: [] }),

  // ---- The Cold Drawers -------------------------------------------------------
  // Four to a side, warm inside and frosted without. Each has a card with a name, and what they wanted for breakfast.
  coldDrawers: (n) => ({
    solid: [
      box(0x6c8c98, [2.84, 1.76, 0.74], [0, 0.88, -0.02]), box(0xb4ccd4, [2.92, 0.08, 0.84], [0, 1.8, 0]), box(STEEL_DARK, [2.88, 0.12, 0.8], [0, 0.06, 0]),
      ...upTo(2, (row) => upTo(4, (i) => { const [x, y] = [-1.05 + i * 0.7, 0.52 + row * 0.8]; return [box(0xa4bec8, [0.64, 0.72, 0.05], [x, y, 0.37]), ring(0xd8e8ec, 0.17, 0.025, [x, y + 0.1, 0.4], undefined, undefined, 16), box(PAPER, [0.24, 0.09, 0.012], [x, y - 0.18, 0.4]), box(STEEL_DARK, [0.3, 0.035, 0.04], [x, y - 0.3, 0.41])]; })), ...upTo(6, (i) => [cone(0xe4f6ff, 0.03, 0.14, [-1.3 + i * 0.52, 1.7, 0.42], [Math.PI, 0, 0])]), ...tuft([(n % 3) - 1, 1.88, 0], 0.44, n),
    ],
    glow: upTo(2, (row) => upTo(4, (i) => [paint(new THREE.CircleGeometry(0.15, 16), (i + row * 3 + n) % 5 ? 0x5ea4c4 : 0xffd08a, [-1.05 + i * 0.7, 0.62 + row * 0.8, 0.405])])),
  }),

  // ---- The Night Garden -------------------------------------------------------
  mushroomBed: nightBed([VIOLET, SPORE], cap),
  orchardBed: nightBed([BLOSSOM, 0xd8402c], bud),
  lilyBed: nightBed([0xf4e8f4, BLOSSOM], pad),
  compostBed: nightBed([EMBER, 0xf4c84c], bud),
  graftBed: nightBed([0x9cf0dc, 0xa878d8], splint),
  // It tells the time by stars, for a sky that nobody has got to yet.
  starDial: () => ({
    solid: [
      flat(0x56665e, 1.95, [0, 0.008, 0], 32), flat(0x33463e, 1.78, [0, 0.012, 0], 32), ...upTo(12, (i) => [box(i % 3 ? 0x7c8c80 : BRASS, [0.07, 0.012, i % 3 ? 0.24 : 0.42], [Math.sin(i * 0.5236) * 1.5, 0.018, Math.cos(i * 0.5236) * 1.5], [0, i * 0.5236, 0])]),
      ...upTo(8, (i) => [paint(new THREE.CircleGeometry(i % 2 ? 0.62 : 1.12, 3).scale(0.3, 1, 1), i % 2 ? 0x8a9a8c : 0xa8b49c, [Math.sin(i * 0.785) * 0.3, 0.018 + (i % 2) * 0.002, Math.cos(i * 0.785) * 0.3], [-Math.PI / 2, 0, i * 0.785 + Math.PI / 2])]), disc(BRASS, 0.17, 0.17, 0.02, [0, 0.025, 0]),
    ],
    glow: upTo(4, (i) => [ball(0xc8e8ff, 0.03, [Math.sin(i * 1.571 + 0.785) * 1.62, 0.02, Math.cos(i * 1.571 + 0.785) * 1.62], [1, 0.4, 1])]),
  }),

  // ---- Overhead ---------------------------------------------------------------
  // One rib over the nave, from wall to wall, with a little of what has got up it.
  naveRib: (n) => ({
    solid: [
      ring(IRON_DARK, 5.35, 0.09, [0, 1.1, 0], undefined, Math.PI, 30), ...each([-5.35, 5.35], (x) => [box(IRON_DARK, [0.26, 1.1, 0.3], [x, 0.6, 0]), box(BRASS, [0.3, 0.06, 0.34], [x, 1.14, 0])]),
      ...upTo(6, (i) => { const turn = Math.PI - 0.12 - i * 0.15; return tuft([Math.cos(turn) * 5.35, 1.1 + Math.sin(turn) * 5.35, 0], 0.46 - i * 0.03, i + n); }), ...upTo(3, (i) => { const turn = Math.PI - 0.5 - i * 0.3; return [rod(LEAF_DARK, 0.014, 0.8 + i * 0.2, [Math.cos(turn) * 5.35, 0.7 + Math.sin(turn) * 5.35 - i * 0.1, 0.04])]; }),
    ],
    glow: upTo(3, (i) => [ball(POD, 0.045, [Math.cos(0.9 + i * 0.62) * 5.35, 1.0 + Math.sin(0.9 + i * 0.62) * 5.35, 0.08])]),
  }),
  // The far half of a dome, up and over as far as it may come before it is between the last fight and whoever watches it.
  gardenDome: () => {
    const [wide, deep, tall] = [15.7, 14.2, 11.5];
    const at = (turn, up) => [Math.cos(turn) * wide * Math.cos(up), 0.8 + tall * Math.sin(up), Math.sin(turn) * deep * Math.cos(up)];
    const turns = upTo(9, (i) => [Math.PI * 0.8 + (i / 8) * Math.PI * 0.9]);
    const hoop = (up, thick) => tube(IRON, thick, upTo(13, (i) => [at(Math.PI * 0.8 + (i / 12) * Math.PI * 0.9, up)]), 22);
    return {
      solid: [...turns.map((turn) => tube(IRON_DARK, 0.09, upTo(7, (i) => [at(turn, (i / 6) * 1.08)]), 10)), hoop(0.42, 0.045), hoop(0.78, 0.045), hoop(1.08, 0.09), ...turns.flatMap((turn, i) => tuft(at(turn, 0.1 + (i % 3) * 0.09), 0.9, i))],
      glow: turns.flatMap((turn) => [0.42, 0.78, 1.08].map((up) => ball(0xc8f0ff, 0.09, at(turn, up)))),
    };
  },
};
