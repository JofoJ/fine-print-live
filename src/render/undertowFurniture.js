// The furniture of Undertow. The town was rich once and very devout, and then it was under water for
// some time. What was stone has weed on it, what was wood has swollen, and somebody still lights the candles.

import * as THREE from 'three';
import { ball, box, cone, paint, rod } from './paint.js';

const STONE = 0x8a9c8c;
const STONE_DARK = 0x5c6e62;
const SALT = 0xe8eee4;
const WEED = 0x4a6a44;
const WOOD = 0x6a5a44;
const WOOD_DARK = 0x40382e;
const LEAF = 0x9a7a3c; // gold that has mostly gone black
const LEAF_DARK = 0x3c3a28;
const BRONZE = 0x5c8a74;
const IRON = 0x3e4442;
const WAX = 0xeee2c4;
const FLAME = 0xffd88a;
const SEA = 0x2c6a64;
const CORAL = [0xd8705c, 0xd89a5a, 0xb85a7c];

const each = (list, part) => list.flatMap(part);
const upTo = (count, part) => Array.from({ length: count }, (_, i) => i).flatMap(part);
const disc = (color, top, bottom, height, at, turn, sides = 14) => paint(new THREE.CylinderGeometry(top, bottom, height, sides), color, at, turn);
const ring = (color, radius, thick, at, turn = [0, 0, 0], arc = Math.PI * 2) => paint(new THREE.TorusGeometry(radius, thick, 5, 18, arc), color, at, turn);
const LYING = [Math.PI / 2, 0, 0];
const ACROSS = [0, 0, Math.PI / 2];

/** A candle that has burned down some way, and its flame if it is lit. */
const candle = ([x, y, z], tall, wide = 0.04) => ({
  wax: disc(WAX, wide * 0.9, wide * 1.15, tall, [x, y + tall / 2, z], undefined, 8),
  flame: cone(FLAME, wide * 0.8, wide * 3, [x, y + tall + wide * 1.7, z]),
});
/** Many of them, from [place, height, width, lit]. */
const candles = (list) => {
  const made = list.map(([at, tall, wide, on = true]) => ({ ...candle(at, tall, wide), on }));
  return { solid: made.map(({ wax }) => wax), glow: made.filter(({ on }) => on).map(({ flame }) => flame) };
};
const barnacles = (places) => places.map(([x, y, z, size = 0.06]) => cone(SALT, size, size * 1.1, [x, y, z]));

export const UNDERTOW_SHAPES = {
  // The sea left every day for years, and left this much behind each time.
  saltPillar: (n) => ({
    solid: [
      box(STONE_DARK, [0.86, 0.2, 0.86], [0, 0.1, 0]), disc(STONE, 0.29, 0.33, 2.3, [0, 1.35, 0]), disc(STONE, 0.4, 0.3, 0.2, [0, 2.58, 0]), box(STONE_DARK, [0.86, 0.16, 0.86], [0, 2.76, 0]),
      disc(SALT, 0.31, 0.46, 0.75, [0, 0.52, 0], undefined, 9), ...upTo(7, (i) => [
        box(SALT, [0.15, 0.17, 0.15], [Math.sin(i * 2.4 + n) * 0.37, 0.32 + (i % 4) * 0.2, Math.cos(i * 2.4 + n) * 0.37], [i, i * 1.7, n]),
      ]),
      ...each([0.9, 1.7], (y) => [ring(SALT, 0.32, 0.035, [0, y + (n % 3) * 0.1, 0], LYING)]), box(WEED, [0.12, 0.5, 0.04], [0.18, 2.24, 0.27], [0, 0.6, 0]),
    ],
    glow: [],
  }),
  brokenColumn: (n) => ({
    solid: [
      box(STONE_DARK, [0.84, 0.16, 0.84], [0, 0.08, 0]), disc(STONE, 0.3, 0.33, 0.44, [0, 0.36, 0]), disc(STONE, 0.3, 0.3, 0.16, [0.02, 0.6, 0], [0.24, n, 0.1]),
      disc(STONE, 0.24, 0.24, 0.42, [0.3, 0.26, 0.42], [LYING[0], 0, 0.7]), box(WEED, [0.4, 0.05, 0.3], [-0.06, 0.69, 0.04], [0.24, n, 0.1]), ...barnacles([[-0.3, 0.24, 0.28], [-0.36, 0.22, 0.1, 0.08], [0.1, 0.22, 0.36]]),
    ],
    glow: [],
  }),
  pew: (n) => ({
    solid: [
      box(WOOD, [2.7, 0.08, 0.42], [0, 0.46, 0.06]), box(WOOD, [2.7, 0.5, 0.07], [0, 0.76, -0.2], [-0.1, 0, 0]), box(WOOD_DARK, [2.74, 0.06, 0.12], [0, 1.02, -0.23]), box(WOOD_DARK, [2.6, 0.3, 0.05], [0, 0.26, -0.1]),
      ...each([-1.36, 1.36], (x) => [box(WOOD_DARK, [0.09, 0.98, 0.62], [x, 0.49, -0.02]), ball(WOOD_DARK, 0.1, [x, 1.04, -0.16], [0.6, 1.3, 1])]),
      // Books nobody took with them, and what the water brought in.
      ...each([-0.8, 0.1, 0.9], (x, i) => ((n + i) % 3 ? [box([0x7a3a34, 0x3a5a5a, 0x6a6034][i], [0.2, 0.07, 0.26], [x, 0.54, 0.08], [0, i + n, 0])] : [])),
      box(WEED, [0.36, 0.03, 0.44], [((n % 5) - 2) * 0.45, 0.51, 0.07], [0, 0.3, 0]), ...barnacles([[-1.3, 0.14, 0.32], [1.3, 0.2, 0.32, 0.08], [1.2, 0.1, 0.22]]),
    ],
    glow: [],
  }),
  votiveRack: (n) => {
    const lights = candles(upTo(3, (row) => upTo(7, (i) => [
      [[-0.72 + i * 0.24, 0.5 + row * 0.26, 0.22 - row * 0.22], 0.08 + ((i * 5 + row * 3 + n) % 4) * 0.035, 0.036, (i * 3 + row * 5 + n) % 5 !== 0],
    ])));
    return {
      solid: [
        ...upTo(3, (row) => [box(IRON, [1.72, 0.04, 0.2], [0, 0.48 + row * 0.26, 0.22 - row * 0.22]), box(LEAF, [1.74, 0.05, 0.02], [0, 0.48 + row * 0.26, 0.33 - row * 0.22])]),
        ...each([-0.82, 0.82], (x) => [box(IRON, [0.05, 1.3, 0.05], [x, 0.65, -0.3]), box(IRON, [0.05, 0.05, 0.66], [x, 0.03, 0]), box(IRON, [0.05, 0.78, 0.05], [x, 0.28, 0.2], [-0.5, 0, 0])]),
        ring(LEAF, 0.17, 0.025, [0, 1.42, -0.3]), box(WAX, [0.5, 0.1, 0.04], [0.3, 0.42, 0.34]), box(WAX, [0.12, 0.2, 0.04], [-0.42, 0.38, 0.34]), ...lights.solid,
      ],
      glow: lights.glow,
    };
  },
  font: (n) => ({
    solid: [
      disc(STONE_DARK, 0.36, 0.44, 0.14, [0, 0.07, 0], undefined, 8), disc(STONE, 0.18, 0.24, 0.4, [0, 0.34, 0], undefined, 8), disc(STONE, 0.46, 0.26, 0.32, [0, 0.68, 0], undefined, 8), ring(STONE_DARK, 0.42, 0.05, [0, 0.85, 0], LYING),
      ...upTo(4, (i) => [box(LEAF, [0.12, 0.14, 0.02], [Math.sin(i * 1.571 + 0.39) * 0.38, 0.7, Math.cos(i * 1.571 + 0.39) * 0.38], [0, i * 1.571 + 0.39, 0])]), box(WEED, [0.1, 0.34, 0.03], [0.3, 0.68, 0.24], [0.4, 0.9, 0]),
      ...(n % 2 ? [ball(SALT, 0.07, [-0.16, 0.87, 0.1], [1, 0.4, 1])] : []),
    ],
    glow: [disc(0x4aa08c, 0.38, 0.38, 0.012, [0, 0.85, 0], undefined, 8)],
  }),
  // Nobody in particular. The face went first, and nobody can say whether there was ever a name.
  idol: (n) => ({
    solid: [
      box(STONE_DARK, [1.7, 0.36, 1.7], [0, 0.18, 0]), box(STONE, [1.36, 0.24, 1.36], [0, 0.48, 0]), disc(STONE, 0.3, 0.52, 1.5, [0, 1.34, 0], undefined, 10), ball(STONE, 0.4, [0, 2.02, 0], [1.15, 0.7, 0.8]),
      ball(STONE, 0.22, [0, 2.45, 0.02], [0.9, 1.15, 0.95]), ball(STONE_DARK, 0.25, [0, 2.52, -0.05], [1, 1.05, 0.95]),
      ...each([-1, 1], (side) => [disc(STONE, 0.08, 0.13, 0.74, [side * 0.44, 1.72, 0.26], [-1.0, 0, side * 0.3]), ball(STONE, 0.1, [side * 0.52, 1.52, 0.6], [1.2, 0.5, 1.2])]),
      ring(LEAF, 0.44, 0.035, [0, 2.6, -0.2]), ...upTo(9, (i) => [box(i % 3 ? LEAF_DARK : LEAF, [0.03, 0.2, 0.02], [Math.sin((i - 4) * 0.42) * 0.56, 2.6 + Math.cos((i - 4) * 0.42) * 0.56, -0.2], [0, 0, -(i - 4) * 0.42])]),
      ...each([-0.18, 0, 0.18], (x) => [box(STONE_DARK, [0.03, 1.3, 0.03], [x, 1.26, 0.42 - Math.abs(x) * 0.3], [-0.13, 0, 0])]), box(WEED, [0.7, 0.05, 0.36], [0.2, 0.62, 0.42]), ...barnacles([[-0.6, 0.62, 0.5, 0.09], [-0.45, 0.62, 0.58], [0.62, 0.4, 0.8]]),
      ...candles([[[-0.5, 0.6, 0.3], 0.16, 0.05], [[-0.34, 0.6, 0.5], 0.1, 0.05]]).solid,
    ],
    glow: [...candles([[[-0.5, 0.6, 0.3], 0.16, 0.05], [[-0.34, 0.6, 0.5], 0.1, 0.05, n % 2 === 0]]).glow],
  }),
  // Keel up, where the water put it down.
  boatHull: (n) => {
    const paintwork = [0x4a7a80, 0x8a4a3e, 0x9a9468][n % 3];
    const hull = (color, scale, at) => paint(new THREE.SphereGeometry(1, 18, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(...scale), color, at);
    return {
      solid: [
        hull(paintwork, [1.4, 0.8, 0.78], [0, 0.06, 0]), hull(WOOD, [1.43, 0.3, 0.81], [0, 0.04, 0]), ring(WOOD_DARK, 1, 0.05, [0, 0.08, 0], LYING).scale(1.42, 1, 0.8), box(WOOD_DARK, [2.3, 0.1, 0.07], [0, 0.83, 0]), box(WOOD_DARK, [0.12, 0.6, 0.06], [-1.32, 0.42, 0], [0, 0, 0.4]),
        ...upTo(5, (i) => [ring(WOOD_DARK, 1, 0.018, [-0.9 + i * 0.45, 0.06, 0], [0, Math.PI / 2, 0], Math.PI).scale(1, 0.8 * Math.sqrt(1 - ((-0.9 + i * 0.45) / 1.4) ** 2), 0.79 * Math.sqrt(1 - ((-0.9 + i * 0.45) / 1.4) ** 2))]),
        ball(0x18201e, 0.2, [0.5, 0.56, 0.46], [1.4, 0.8, 0.5]), box(WOOD, [0.06, 0.04, 1.5], [1.0, 0.72, 0.02], [0.4, 0.5, 0]), ...barnacles([[-0.4, 0.82, 0.2, 0.08], [-0.56, 0.78, 0.22], [0.1, 0.84, -0.2]]), box(WEED, [0.5, 0.04, 0.3], [-0.2, 0.74, 0.32], [0.6, 0, 0]),
      ],
      glow: [],
    };
  },
  // It is always open. What it sells has changed.
  wetStall: (n) => {
    const cloth = [0x3a7a78, 0x8a4a5a, 0x7a7a3e][n % 3];
    return {
      solid: [
        box(WOOD, [2.7, 0.08, 0.72], [0, 0.78, 0.04]), box(WOOD_DARK, [2.6, 0.62, 0.06], [0, 0.42, 0.34]), ...each([-1.3, 1.3], (x) => [box(WOOD_DARK, [0.08, 2.2, 0.08], [x, 1.1, -0.34]), box(WOOD_DARK, [0.08, 1.9, 0.08], [x, 0.95, 0.38])]),
        // The awning holds a good deal of water, and sags with it.
        ...upTo(6, (i) => [box(i % 2 ? cloth : SALT, [0.45, 0.04, 0.96], [-1.13 + i * 0.45, 2.02 - Math.cos((i - 2.5) * 0.5) * 0.1, 0.02], [0.32, 0, 0]), box(i % 2 ? cloth : SALT, [0.45, 0.16, 0.03], [-1.13 + i * 0.45, 1.78 - Math.cos((i - 2.5) * 0.5) * 0.1, 0.48])]),
        ...each([-0.9, 0, 0.9], (x, i) => [
          box(WOOD, [0.62, 0.12, 0.5], [x, 0.88, 0.04]),
          ...((n + i) % 3 === 0 ? upTo(4, (k) => [ball(0x9ab8b8, 0.09, [x - 0.2 + k * 0.13, 0.98, 0.02], [0.6, 0.5, 2.2]), cone(0x7a9a9c, 0.06, 0.1, [x - 0.2 + k * 0.13, 0.98, -0.2], LYING)])
            : (n + i) % 3 === 1 ? upTo(6, (k) => [ball([0xd8c0a0, 0xb87a6a, SALT][k % 3], 0.08, [x - 0.18 + (k % 3) * 0.18, 0.98, k < 3 ? -0.06 : 0.14], [1, 0.7, 1])])
              : upTo(3, (k) => [disc(BRONZE, 0.06, 0.08, 0.2, [x - 0.18 + k * 0.18, 1.02, 0.04]), ring(LEAF, 0.05, 0.012, [x - 0.18 + k * 0.18, 1.14, 0.04])])),
        ]),
        box(WEED, [0.3, 0.4, 0.03], [((n % 4) - 1.5) * 0.6, 0.6, 0.39]),
      ],
      glow: [],
    };
  },
  // The town's biggest bell, in what is left of what it hung in. `furniture.js` calls it a bellFrame of three tiles.
  sunkenBell: () => ({
    solid: [
      ...each([-1.18, 1.18], (x) => [
        box(STONE_DARK, [0.4, 0.2, 2.5], [x, 0.1, 0]), ...each([-1, 1], (side) => [box(WOOD, [0.18, 2.9, 0.18], [x, 1.5, side * 0.52], [side * -0.36, 0, 0])]), box(WOOD_DARK, [0.16, 0.16, 1.5], [x, 1.1, 0]),
      ]),
      box(WOOD_DARK, [2.7, 0.24, 0.24], [0, 2.84, 0]), box(IRON, [0.5, 0.3, 0.3], [0, 2.72, 0]), ...each([-0.8, 0.8], (x) => [box(WOOD, [0.12, 0.9, 0.12], [x, 2.5, 0], [0, 0, x > 0 ? -0.8 : 0.8])]),
      disc(BRONZE, 0.36, 0.52, 0.66, [0, 2.06, 0]), disc(BRONZE, 0.52, 0.84, 0.6, [0, 1.44, 0], undefined, 18), ball(BRONZE, 0.36, [0, 2.4, 0], [1, 0.55, 1]), ring(LEAF, 0.72, 0.035, [0, 1.36, 0], LYING), ring(LEAF, 0.5, 0.03, [0, 1.78, 0], LYING), ring(0x456a5a, 0.83, 0.06, [0, 1.14, 0], LYING),
      rod(IRON, 0.05, 0.6, [0, 1.0, 0]), ball(IRON, 0.14, [0, 0.76, 0]), ...barnacles([[0.7, 1.2, 0.5, 0.1], [0.6, 1.34, 0.56], [-0.74, 1.24, 0.42, 0.09]]),
      ring(0xb8a880, 0.28, 0.05, [-0.7, 0.08, 0.6], LYING), ring(0xb8a880, 0.2, 0.05, [-0.68, 0.16, 0.62], LYING), box(WEED, [0.24, 0.7, 0.05], [1.2, 2.2, 0.34]),
    ],
    glow: [],
  }),
  coralHead: (n) => {
    const color = CORAL[n % 3];
    return {
      solid: [
        ball(STONE_DARK, 0.4, [0, 0.12, 0], [1, 0.5, 1]), ball(color, 0.28, [-0.12, 0.26, 0.06], [1, 0.8, 1]),
        ...upTo(7, (i) => {
          const [turn, lean, tall] = [i * 0.9 + n, 0.25 + (i % 3) * 0.2, 0.3 + ((i * 3 + n) % 4) * 0.08];
          const [dx, dz] = [Math.sin(turn), Math.cos(turn)];
          return [
            disc(color, 0.035, 0.06, tall, [dx * (0.14 + lean * tall * 0.5), 0.3 + tall * 0.42, dz * (0.14 + lean * tall * 0.5)], [dz * lean, 0, -dx * lean], 7),
            ball(CORAL[(n + 1) % 3], 0.055, [dx * (0.14 + lean * tall), 0.3 + tall * 0.86, dz * (0.14 + lean * tall)]),
          ];
        }),
        disc(CORAL[(n + 2) % 3], 0.26, 0.05, 0.08, [0.26, 0.3, 0.2], [0.2, 0, -0.2], 10),
      ],
      glow: [],
    };
  },
  candleHeap: (n) => {
    const lights = candles(upTo(9, (i) => {
      const out = i === 0 ? 0 : i < 4 ? 0.17 : 0.33;
      const turn = i * 2.2 + n;
      return [[[Math.sin(turn) * out, 0.1, Math.cos(turn) * out], i === 0 ? 0.56 : 0.44 - out * 0.7 + ((i * 7 + n) % 5) * 0.05, 0.055 + (i % 3) * 0.012, (i + n) % 6 !== 5]];
    }));
    return { solid: [disc(0xd8cba8, 0.36, 0.46, 0.12, [0, 0.06, 0], undefined, 11), disc(WAX, 0.22, 0.34, 0.14, [0.02, 0.15, 0.02], undefined, 9), ...lights.solid], glow: lights.glow };
  },
  // Made to keep something in that was worth a great deal. Each has had a look taken inside it since.
  reliquaryCase: (n) => ({
    solid: [
      box(STONE_DARK, [1.8, 0.62, 0.8], [0, 0.31, 0]), box(STONE, [1.88, 0.08, 0.86], [0, 0.66, 0]), box(LEAF_DARK, [1.5, 0.06, 0.62], [0, 0.74, 0]), box(LEAF_DARK, [1.5, 0.62, 0.05], [0, 1.06, -0.27]),
      ...each([-0.74, 0, 0.74], (x) => each([-0.28, 0.28], (z) => [box(LEAF, [0.05, 0.62, 0.05], [x, 1.06, z])])), ...each([-1, 1], (side) => [box(LEAF, [1.62, 0.05, 0.46], [0, 1.54, side * 0.17], [side * 0.74, 0, 0])]), box(LEAF, [1.66, 0.06, 0.06], [0, 1.7, 0]),
      ...each([-0.8, 0, 0.8], (x) => [cone(LEAF, 0.06, 0.24, [x, 1.82, 0])]), box(0x7a3440, [0.6, 0.07, 0.4], [-0.37, 0.8, 0]), box(0x7a3440, [0.6, 0.07, 0.4], [0.37, 0.8, 0]),
      ...(n % 3 === 0 ? [disc(SALT, 0.05, 0.07, 0.26, [-0.37, 0.95, 0]), ...each([-0.05, 0, 0.05], (x) => [box(SALT, [0.025, 0.14, 0.03], [-0.37 + x, 1.13, 0])])] : n % 3 === 1 ? [box(WOOD, [0.12, 0.09, 0.3], [-0.37, 0.88, 0]), disc(WOOD, 0.06, 0.07, 0.12, [-0.37, 0.95, -0.08])] : [ball(SALT, 0.12, [-0.37, 0.95, 0], [0.9, 1.1, 1])]),
      ring(LEAF, 0.09, 0.02, [0.37, 0.94, 0], [0.4, 0, 0]),
    ],
    glow: [box(0x7ac8b4, [0.02, 0.5, 0.01], [-0.52, 1.06, 0.3], [0, 0, 0.3]), box(0x7ac8b4, [0.02, 0.5, 0.01], [0.24, 1.06, 0.3], [0, 0, 0.3]), box(FLAME, [1.36, 0.02, 0.02], [0, 1.34, -0.22])],
  }),
  // On the other side of it is the sea, up to about there.
  seaWindow: (n) => ({
    solid: [
      box(STONE_DARK, [4.8, 0.5, 0.5], [0, 0.25, -0.2]), box(STONE, [4.9, 0.1, 0.6], [0, 0.55, -0.16]), ...each([-2.3, -0.77, 0.77, 2.3], (x) => [disc(STONE, 0.11, 0.11, 2.2, [x, 1.65, -0.2]), box(STONE, [0.3, 0.14, 0.34], [x, 2.72, -0.2])]),
      box(STONE_DARK, [4.9, 0.24, 0.36], [0, 2.9, -0.22]), ...each([-1.53, 0, 1.53], (x) => [ring(STONE, 0.62, 0.07, [x, 2.2, -0.2], [0, 0, 0], Math.PI), box(IRON, [0.03, 2.1, 0.03], [x, 1.62, -0.2]), ...each([1.1, 1.62, 2.14], (y) => [box(IRON, [1.4, 0.025, 0.03], [x, y, -0.2])])]),
      ...candles(upTo(6, (i) => [[[-1.9 + i * 0.76, 0.6, 0.04], 0.1 + ((i * 3 + n) % 4) * 0.05, 0.045]])).solid,
    ],
    glow: [
      // Darker the deeper, with the surface near the top, and things that go by.
      ...each([-1.53, 0, 1.53], (x) => [[0.88, 0x123c40], [1.32, 0x1a5450], [1.76, 0x267062], [2.2, 0x3c9078]].map(([y, color]) => box(color, [1.42, 0.44, 0.02], [x, y, -0.28])).concat(paint(new THREE.CircleGeometry(0.62, 16, 0, Math.PI), 0x7ac0a0, [x, 2.2, -0.24]))),
      ...upTo(5, (i) => [paint(new THREE.CircleGeometry(0.09, 4), 0x0c2a2e, [-1.9 + i * 0.85 + (n % 3) * 0.1, 1.0 + ((i * 7 + n) % 5) * 0.2, -0.255])]),
      ...candles(upTo(6, (i) => [[[-1.9 + i * 0.76, 0.6, 0.04], 0.1 + ((i * 3 + n) % 4) * 0.05, 0.045]])).glow,
    ],
  }),
  netRail: (n) => ({
    solid: [
      ...each([-1.32, 0, 1.32], (x) => [box(WOOD_DARK, [0.1, 1.5, 0.1], [x, 0.75, 0]), box(WOOD_DARK, [0.1, 0.08, 0.56], [x, 0.04, 0])]), box(WOOD, [2.8, 0.09, 0.09], [0, 1.46, 0]),
      // Knotted square, and hung so that it falls in two bellies.
      ...upTo(13, (i) => { const x = -1.26 + i * 0.21; return [rod(0xb0a884, 0.011, 1.02 + 0.2 * Math.abs(Math.sin(i * 0.52)), [x, 0.93 - 0.1 * Math.abs(Math.sin(i * 0.52)), 0.06])]; }),
      ...each([1.24, 1.0, 0.76, 0.52], (y) => [rod(0xb0a884, 0.011, 2.56, [0, y, 0.06], ACROSS)]),
      ...upTo(5, (i) => [ball([0xc86a3a, SEA, SALT][(n + i) % 3], 0.08, [-1.1 + i * 0.55, 1.4 - (i % 2) * 0.06, 0.1])]), ...(n % 2 ? [ball(0x9ab8b8, 0.09, [0.5, 0.8, 0.1], [2.1, 0.7, 0.5])] : [box(WEED, [0.4, 0.3, 0.03], [-0.6, 0.72, 0.08])]),
    ],
    glow: [],
  }),
};
