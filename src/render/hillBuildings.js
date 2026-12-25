// What the Gated Community has built on the hill, and what those it priced out have built across
// the river. Each is { solid, glow } parts about its own middle, with its front to +z and its
// side to +x, which are the two the camera sees.

import * as THREE from 'three';
import {
  BULB, CREAM, GOLD, LIT, RED, STONE_DARK, WOOD, WOOD_DARK, all, bulb, chimney, door, faces, gable, isLit, pane, spread,
} from './buildingBits.js';
import { ball, box, cone, paint, rod } from './paint.js';

const PALE = 0xe6ddcc; // the only colour that is allowed
const SHADE = 0xb8ab98;
const ROYAL = 0x6a3a9c;
const SLATE = 0x4e5470;
const LEAF = 0x3f7a3a;
const CRYPT = 0x7c8078;
const TIN = 0x8a8f98;

/** Teeth along the top of a wall, from one end of it to the other. */
const merlons = (color, long, y, at, along = 'x', thick = 0.34) => spread(Math.max(2, Math.round(long / 1.15)), (share) => [
  along === 'x' ? box(color, [0.6, 0.42, thick], [share * long, y + 0.21, at]) : box(color, [thick, 0.42, 0.6], [at, y + 0.21, share * long]),
]);

/** A round tower with a pointed hat and a flag that has been approved. */
const tower = (x, z, radius, tall, hat = ROYAL) => ({
  solid: [
    paint(new THREE.CylinderGeometry(radius, radius * 1.08, tall, 12), PALE, [x, tall / 2, z]), rod(SHADE, radius * 1.16, 0.24, [x, tall, z]),
    cone(hat, radius * 1.3, radius * 2.3, [x, tall + radius * 1.15 + 0.1, z]), rod(GOLD, 0.03, 0.8, [x, tall + radius * 2.3 + 0.4, z]),
    faces(GOLD, [[[x, tall + radius * 2.3 + 0.76, z + 0.02], [x, tall + radius * 2.3 + 0.44, z + 0.02], [x + 0.6, tall + radius * 2.3 + 0.6, z + 0.02]]]),
  ],
  glow: [box(LIT, [0.26, 0.5, 0.05], [x, tall * 0.72, z + radius * 1.02]), box(LIT, [0.05, 0.5, 0.26], [x + radius * 1.02, tall * 0.72, z])],
});

export const HILL_STYLES = {
  /** The wall round it, a tile thick and as long as it has to be. */
  estateWall({ width, depth, height }) {
    const [long, along] = width > depth ? [width, 'x'] : [depth, 'z'];
    const turned = (a, y, out) => (along === 'x' ? [a, y, out] : [out, y, a]);
    const size = (a, tall, thick) => (along === 'x' ? [a, tall, thick] : [thick, tall, a]);
    return {
      solid: [
        box(PALE, size(long, height, 0.7), [0, height / 2, 0]), box(SHADE, size(long, 0.3, 0.84), [0, 0.15, 0]), box(SHADE, size(long, 0.14, 0.86), [0, height, 0]),
        ...merlons(PALE, long, height + 0.06, 0, along, 0.6),
        ...spread(Math.max(1, Math.round(long / 6)), (share) => [
          box(SHADE, size(0.7, height - 0.3, 0.96), turned(share * long, height / 2 - 0.1, 0)), box(ROYAL, size(0.46, 0.9, 1.0), turned(share * long, height * 0.6, 0)),
          box(GOLD, size(0.2, 0.2, 1.03), turned(share * long, height * 0.66, 0)),
        ]),
      ],
      glow: [],
    };
  },
  /** One side of the gate. */
  gateTower({ width, depth, height }) {
    const [w, d] = [width - 0.2, depth - 0.2];
    return all(
      { solid: [box(PALE, [w, height, d], [0, height / 2, 0]), box(SHADE, [w + 0.2, 0.4, d + 0.2], [0, 0.2, 0]), box(SHADE, [w + 0.24, 0.2, d + 0.24], [0, height, 0])] },
      { solid: [...merlons(PALE, w + 0.1, height + 0.1, d / 2), ...merlons(PALE, d + 0.1, height + 0.1, w / 2, 'z'), ...merlons(PALE, w + 0.1, height + 0.1, -d / 2)] },
      { solid: [box(ROYAL, [1, 1.7, 0.06], [0, height * 0.52, d / 2 + 0.04]), box(ROYAL, [0.06, 1.7, 1], [w / 2 + 0.04, height * 0.52, 0]), box(GOLD, [0.42, 0.42, 0.04], [0, height * 0.58, d / 2 + 0.09], [0, 0, Math.PI / 4]), box(GOLD, [0.04, 0.42, 0.42], [w / 2 + 0.09, height * 0.58, 0], [Math.PI / 4, 0, 0])] },
      { solid: [rod(0x3a3840, 0.05, 0.5, [w / 2 + 0.2, 1.7, d / 2 - 0.3], [0, 0, 0.6])], glow: [ball(0xffa040, 0.16, [w / 2 + 0.36, 2.02, d / 2 - 0.3], [1, 1.5, 1])] },
    );
  },
  /** A wizard's: tall for its width, and not all of it the same way up. */
  wizardHouse({ width, depth, height, n }) {
    const [w, d] = [width - 0.7, depth - 0.4];
    const [wall, hat] = [[0xd8ccb4, 0x5a4a9c], [0xc9bfae, 0x2f6a7a], [0xe0d2b8, 0x7a3a6a]][n % 3];
    const lean = [0.08, -0.06, 0.1][n % 3];
    return all(
      { solid: [box(STONE_DARK, [w + 0.14, 0.4, d + 0.14], [0, 0.2, 0]), box(wall, [w, height, d], [0, height / 2, 0]), ...[-0.5, 0.5].map((s) => box(WOOD_DARK, [0.14, height, 0.06], [s * (w - 0.1), height / 2, d / 2 + 0.01]))] },
      { solid: [cone(hat, Math.max(w, d) * 0.66, height * 1.15, [0, height * 1.55, 0], [0, 0.3, lean]), cone(hat, 0.5, 1.1, [-lean * height * 0.9, height * 2.05, 0], [0, 0, lean * 5]), rod(SHADE, Math.max(w, d) * 0.68, 0.1, [0, height + 0.02, 0])] },
      { solid: [...door([0x3a5a8a, 0x2f6a5a, 0x7a3040][n % 3], -w * 0.2, d / 2 + 0.02), ...chimney(w * 0.34, height + 0.3, -d * 0.2)] },
      pane({ x: w * 0.27, y: 1.3, z: d / 2 + 0.03, wide: 0.6, lit: isLit(n, 0) }), pane({ x: w / 2 + 0.03, y: 1.5, z: 0, side: true, wide: 0.6, lit: isLit(n, 1) }),
      { glow: [ball([0x8affa0, 0xc08aff, 0x7ad8ff][n % 3], 0.13, [w * 0.34, height + 2.1, -d * 0.2]), ...spread(3, (share, i) => [bulb([share * w * 0.7, height * (1.2 + i * 0.18), d * 0.36 - i * 0.12], 0xffe28a, 0.07)])] },
    );
  },
  /** The clubhouse: long and low, with a porch nobody is a member of. */
  clubhouse({ width, depth, height }) {
    const [w, d] = [width - 0.3, depth - 0.3];
    return all(
      { solid: [box(SHADE, [w + 0.2, 0.3, d + 0.2], [0, 0.15, 0]), box(0x5f7a62, [w, height, d], [0, height / 2, 0]), box(CREAM, [w + 0.16, 0.24, d + 0.16], [0, height - 0.1, 0]), ...gable(0x3c4a44, 0x5f7a62, { width: w, depth: d, y: height, rise: 1.5 })] },
      { solid: [...spread(7, (share) => [rod(CREAM, 0.1, height - 0.5, [share * w * 1.1, (height - 0.5) / 2 + 0.1, d / 2 + 0.12])]), box(CREAM, [3, 0.7, 0.1], [0, height + 0.55, d / 2 + 0.3]), box(GOLD, [2.4, 0.12, 0.04], [0, height + 0.66, d / 2 + 0.37]), box(ROYAL, [1.8, 0.1, 0.04], [0, height + 0.44, d / 2 + 0.37])] },
      ...[-0.4, -0.2, 0.2, 0.4].map((x) => pane({ x: x * w, y: 1.4, z: d / 2 + 0.03, wide: 1, tall: 1.1 })),
      ...[-0.25, 0.25].map((z) => pane({ x: w / 2 + 0.03, y: 1.4, z: z * d, side: true, tall: 1.1 })),
      { glow: [ball(BULB, 0.14, [-1.5, height - 0.5, d / 2 + 0.24]), ball(BULB, 0.14, [1.5, height - 0.5, d / 2 + 0.24])] },
    );
  },
  /** Human Resources, which has settled in. */
  office({ width, depth, height }) {
    const [w, d] = [width - 0.2, depth - 0.2];
    return all(
      { solid: [box(STONE_DARK, [w, 0.2, d], [0, 0.1, 0]), box(PALE, [w, height - 0.2, d], [0, height / 2 + 0.1, 0]), ...spread(8, (share) => [box(SHADE, [0.04, height - 0.3, 0.03], [share * w, height / 2 + 0.1, d / 2 + 0.01])]), box(SLATE, [w + 0.4, 0.16, d + 0.4], [0, height + 0.14, 0], [0.05, 0, 0])] },
      { solid: [box(ROYAL, [w * 0.8, 0.46, 0.08], [0, height - 0.22, d / 2 + 0.06]), box(GOLD, [w * 0.6, 0.08, 0.03], [0, height - 0.22, d / 2 + 0.11])] },
      pane({ x: -w * 0.24, y: 1.15, z: d / 2 + 0.03, wide: 1 }), pane({ x: w * 0.26, y: 1.15, z: d / 2 + 0.03, wide: 0.8, lit: false }), pane({ x: w / 2 + 0.03, y: 1.2, z: 0, side: true, wide: 0.9 }),
    );
  },
  /** The chapel of the lower town, which was here before either of them. */
  chapel({ width, depth, height }) {
    const [w, d] = [width - 0.3, depth - 0.3];
    const front = w * 0.27;
    return all(
      { solid: [box(STONE_DARK, [w + 0.2, 0.4, d + 0.2], [0, 0.2, 0]), box(0xa9a49a, [w, height, d], [0, height / 2, 0]), ...gable(0x4a4654, 0xa9a49a, { width: w, depth: d, y: height, rise: 2.3 })] },
      ...[-0.36, -0.12, 0.08].map((x, i) => ({
        solid: [box(CREAM, [0.62, 1.5, 0.05], [x * w, 1.65, d / 2 + 0.03]), cone(CREAM, 0.44, 0.5, [x * w, 2.6, d / 2 - 0.08])],
        glow: [box([0xff9a5a, 0x7ad8c8, 0xc08aff][i], [0.46, 1.4, 0.03], [x * w, 1.65, d / 2 + 0.07])],
      })),
      { solid: [box(0xb8b2a6, [1.7, height + 1.9, 1.7], [front, (height + 1.9) / 2, d / 2 - 0.5]), cone(0x4a4654, 1.4, 1.9, [front, height + 2.8, d / 2 - 0.5], [0, Math.PI / 10, 0]), ball(GOLD, 0.13, [front, height + 3.8, d / 2 - 0.5]), ...door(0x6a4a34, front, d / 2 + 0.37)] },
      { glow: [box(LIT, [0.6, 0.8, 0.04], [front, height + 1.2, d / 2 + 0.37]), box(LIT, [0.04, 0.8, 0.6], [front + 0.87, height + 1.2, d / 2 - 0.5]), ball(BULB, 0.12, [front + 0.8, 1.9, d / 2 + 0.5])] },
      { solid: [rod(GOLD, 0.2, 0.3, [front, height + 1.15, d / 2 + 0.4])] },
    );
  },
  /** A house made of what there was, some of which used to be a better house. */
  shack({ width, depth, height, n }) {
    const [w, d] = [width - 0.3, depth - 0.3];
    const boards = [0x8a6a4a, 0x7a7466, 0x9a7a54];
    const roof = [0x7a4a3a, TIN, 0x5a6a5a][n % 3];
    const count = Math.round(w / 0.42);
    return all(
      { solid: [box(STONE_DARK, [w, 0.16, d], [0, 0.08, 0]), box(boards[n % 3], [w - 0.06, height, d - 0.06], [0, height / 2, 0]), ...spread(count, (share, i) => [box(boards[(n + i * 2) % 3], [w / count - 0.03, height - ((i * 3 + n) % 4) * 0.05, 0.06], [share * w, height / 2, d / 2])])] },
      { solid: [box(roof, [w + 0.6, 0.12, d + 0.7], [0, height + 0.28, 0.05], [0.13, 0, 0]), ...spread(6, (share, i) => [box(i % 2 ? TIN : roof, [(w + 0.5) / 6, 0.05, d * 0.5], [share * (w + 0.5), height + 0.35 - (i % 2) * 0.06, d * 0.2 - (i % 3) * 0.3], [0.13, 0, 0])]), ...chimney(-w * 0.32, height + 0.1, -d * 0.2)] },
      { solid: [...door([0x3a5a8a, 0x8a6a2a, 0x2f6a5a][n % 3], w * 0.18, d / 2 + 0.03), box(WOOD, [0.9, 0.5, 0.5], [-w / 2 + 0.6, 0.25, d / 2 + 0.36]), ball(LEAF, 0.24, [-w / 2 + 0.6, 0.62, d / 2 + 0.36], [1.4, 0.8, 0.9])] },
      pane({ x: -w * 0.2, y: 1.15, z: d / 2 + 0.05, wide: 0.8, tall: 0.7 }), pane({ x: w / 2 + 0.02, y: 1.15, z: 0, side: true, wide: 0.7, tall: 0.6, lit: isLit(n, 1) }),
      { glow: spread(5, (share, i) => [bulb([share * w, height + 0.02 - (i % 2) * 0.08, d / 2 + 0.4], [0xffd27a, 0x7ad8c8, 0xff8a5a][i % 3], 0.07)]) },
    );
  },
};

/** How far a door stands from the middle of a house's front, by style. */
const DOORS = Object.freeze({ cottage: -0.08, inn: -0.12, shop: 0.3, stone: 0, shack: 0.18 });

/** The association's letter, on the door of the house it is about, held by one large nail. */
export function letterParts({ width, depth, style }) {
  const [x, z] = [(width - 0.3) * (DOORS[style] ?? 0), (depth - 0.3) / 2 + (style === 'stone' ? 0.1 : 0.16)];
  return {
    solid: [box(0xf6f0e0, [0.42, 0.54, 0.02], [x - 0.03, 1.24, z], [0, 0, 0.07]), ...[1.34, 1.26, 1.18].map((y) => box(0x6a6252, [0.28, 0.022, 0.01], [x - 0.03, y, z + 0.015], [0, 0, 0.07])), ball(RED, 0.05, [x + 0.09, 1.05, z + 0.02], [1, 1, 0.5]), ball(0x2a2530, 0.03, [x - 0.05, 1.46, z + 0.03])],
    glow: [],
  };
}

// ---- What is over an indoor room, which goes when somebody is in it -----------------------------

/** Two walls, the near ones, with a way through one of them, and the roof they hold up. */
function shell({ w, d, tall, way, east, wall, foot, roof }) {
  const HALF = 1.15;
  const run = (long, isOpen, put) => (isOpen
    ? [[-long / 2, way - HALF], [way + HALF, long / 2]].flatMap(([a, b]) => [put(wall, b - a, tall, (a + b) / 2, tall / 2, 0.3), put(foot, b - a, 0.5, (a + b) / 2, 0.25, 0.42)])
      .concat(put(wall, HALF * 2, tall - 2.5, way, (tall + 2.5) / 2, 0.3))
    : [put(wall, long, tall, 0, tall / 2, 0.3), put(foot, long, 0.5, 0, 0.25, 0.42)]);
  return [
    ...run(w * 2, !east, (color, long, high, at, y, thick) => box(color, [long, high, thick], [at, y, d])),
    ...run(d * 2, east, (color, long, high, at, y, thick) => box(color, [thick, high, long], [w, y, at])),
    box(roof, [w * 2, 0.24, d * 2], [0, tall, 0]),
  ];
}
const sizeOf = ({ width, depth }) => [width / 2 + 1.25, depth / 2 + 1.25];

/** The Show Castle: a castle to be shown round, with the price still on it. */
export function castleParts({ width, depth, door: way, east }) {
  const [w, d] = sizeOf({ width, depth });
  const tall = 3.6;
  return all(
    { solid: shell({ w, d, tall, way, east, wall: PALE, foot: SHADE, roof: SHADE }) },
    { solid: [...merlons(PALE, w * 2, tall + 0.1, d), ...merlons(PALE, d * 2, tall + 0.1, w, 'z')] },
    tower(-w + 0.5, d - 0.3, 1.2, 5.2), tower(w - 0.3, d - 0.3, 1.35, 6), tower(w - 0.3, -d + 0.5, 1.2, 5), tower(-w * 0.2, -d * 0.2, 1.7, 7.2, 0x8a3a6a),
    ...[-0.72, -0.36, 0.4, 0.74].map((x) => pane({ x: x * w, y: 2.1, z: d + 0.18, wide: 0.6, tall: 1.2 })), ...[-0.4, 0.1, 0.5].map((z) => pane({ x: w + 0.18, y: 2.1, z: z * d, side: true, wide: 0.6, tall: 1.2 })),
    { solid: [box(WOOD_DARK, [2.6, 0.2, 0.5], [way, 2.6, d + 0.1]), ...[-1, 1].map((s) => box(ROYAL, [0.6, 2, 0.08], [way + s * 1.7, 1.7, d + 0.2])), box(CREAM, [2.1, 0.7, 0.1], [way, 3.1, d + 0.3]), box(RED, [1.7, 0.12, 0.03], [way, 3.2, d + 0.36]), box(RED, [1.1, 0.12, 0.03], [way, 2.98, d + 0.36])] },
  );
}

/** The Great Hall: the biggest thing on the hill, by a unanimous vote of one. */
export function hallParts({ width, depth, door: way, east }) {
  const [w, d] = sizeOf({ width, depth });
  const tall = 4.2;
  const out = (at, y, by) => (east ? [w + by, y, at] : [at, y, d + by]);
  const size = (long, high, thick) => (east ? [thick, high, long] : [long, high, thick]);
  return all(
    { solid: shell({ w, d, tall, way, east, wall: PALE, foot: STONE_DARK, roof: SHADE }) },
    { solid: gable(ROYAL, PALE, { width: w * 2 - 0.2, depth: d * 2 - 0.2, y: tall + 0.1, rise: 4.4, over: 0.5 }) },
    ...spread(6, (share) => [{ solid: [box(SHADE, [0.5, tall, 0.6], [share * w * 2 + w / 6 - 0.4, tall / 2, d + 0.16])] }]),
    ...spread(6, (share) => [pane({ x: share * w * 2, y: 2.4, z: d + 0.18, wide: 1, tall: 2 })]),
    ...[-0.78, -0.45, 0.45, 0.78].map((z) => pane({ x: w + 0.18, y: 2.4, z: z * d, side: true, wide: 1, tall: 2 })),
    tower(w - 0.2, d - 0.2, 1.3, 6.2), tower(w - 0.2, -d + 0.4, 1.3, 6.2),
    { solid: [...[-1, 1].map((s) => rod(GOLD, 0.18, 3.2, out(way + s * 1.6, 1.6, 0.7))), box(ROYAL, size(4, 0.8, 1), out(way, 3.4, 0.5)), box(GOLD, size(4.2, 0.12, 1.1), out(way, 3.84, 0.5)), box(GOLD, size(4.2, 0.12, 1.1), out(way, 2.98, 0.5)), ...[0, 1].map((i) => box(SHADE, size(4 - i * 0.6, 0.07, 1.5 - i * 0.6), out(way, 0.04 + i * 0.06, 0.8)))] },
    { glow: [...spread(9, (share) => [bulb(out(way + share * 4, 2.92, 1.04), BULB, 0.08)]), paint(new THREE.OctahedronGeometry(0.34), 0xffe28a, out(way, 3.42, 1.1))] },
  );
}

/** The Shared Crypt: low, because the rent is by the foot. */
export function cryptParts({ width, depth, door: way, east }) {
  const [w, d] = sizeOf({ width, depth });
  const tall = 2.8;
  return all(
    { solid: [...shell({ w, d, tall, way, east, wall: CRYPT, foot: STONE_DARK, roof: 0x5c605c }), box(0x9a9e94, [w * 2 + 0.3, 0.26, d * 2 + 0.3], [0, tall + 0.12, 0]), box(CRYPT, [w * 1.3, 0.7, d * 1.2], [0, tall + 0.5, 0])] },
    { solid: [paint(new THREE.SphereGeometry(2.3, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0x5c7a72, [0, tall + 0.8, 0]), cone(GOLD, 0.16, 0.7, [0, tall + 3.4, 0])] },
    { solid: [...[-1.5, 1.5].map((x) => rod(0x9a9e94, 0.24, tall - 0.3, [way + x, (tall - 0.3) / 2, d + 0.5])), faces(0x9a9e94, [[[way - 2.2, tall - 0.2, d + 0.86], [way + 2.2, tall - 0.2, d + 0.86], [way, tall + 1, d + 0.86]]]), box(0x9a9e94, [4.4, 0.2, 0.9], [way, tall - 0.25, d + 0.42])] },
    // The slots for the names, of which there are more than there are slots.
    { solid: spread(9, (share, i) => (Math.abs(share * w * 2 - way) < 2 ? [] : [box(i % 3 ? 0xa8aca0 : GOLD, [0.9, 0.44, 0.05], [share * w * 2, 1.7, d + 0.18]), box(0xa8aca0, [0.9, 0.44, 0.05], [share * w * 2, 1.05, d + 0.18])])) },
    { glow: [ball(0x8affa0, 0.15, [way - 1.5, tall + 0.05, d + 0.5]), ball(0x8affa0, 0.15, [way + 1.5, tall + 0.05, d + 0.5]), box(0x5aff9a, [0.05, 0.5, 1.4], [w + 0.17, 1.5, 0])] },
  );
}
