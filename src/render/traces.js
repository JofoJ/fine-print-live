// What becomes of a room, by its `style`, beyond what the rules say of it. Until it is cleared
// it is a mess underfoot. Once it is cleared the mess is gone for good, the lights come up, and
// what was left standing is in use again. Nothing here is solid, and all that comes back stands
// on furniture that was there all along, so nobody has to walk round it.

import { CircleGeometry } from 'three';
import { RNG, deriveSeed } from '../core/rng.js';
import { ball, box, cone, paint, rod } from './paint.js';

const PAPER = 0xf1ead8;
const FLOWERS = [0xf28ab0, 0xf2c85a, 0xe8604a];
const FLAT = [-Math.PI / 2, 0, 0];

/** What comes back to a piece of furniture, round the middle of the tiles it covers. `n` is as in furniture.js. */
const RETURNS = {
  desk: (n) => ({
    solid: [
      rod(0x3a4250, 0.09, 0.03, [0.32, 0.78, -0.24]), rod(0x3a4250, 0.018, 0.34, [0.32, 0.94, -0.24], [0.2, 0, 0.12]),
      ...(n % 2 ? [rod(0xe8e2d0, 0.055, 0.1, [-0.34, 0.81, 0.3])] : []),
    ],
    glow: [cone(0xffd48a, 0.13, 0.14, [0.29, 1.12, -0.2])],
  }),
  table: (n) => ({
    solid: n % 3 ? [] : [rod(0x5a6b78, 0.09, 0.22, [0.1, 0.9, 0.1]), rod(PAPER, 0.05, 0.09, [-0.16, 0.83, -0.1]), rod(PAPER, 0.05, 0.09, [-0.2, 0.83, 0.2])],
  }),
  plant: (n) => ({
    solid: [0, 1, 2, 3, 4].map((i) => ball(FLOWERS[(n + i) % 3], 0.075, [Math.sin(i * 1.3 + n) * 0.24, 1.0 + 0.07 * (i % 3), Math.cos(i * 1.3 + n) * 0.24])),
  }),
  copier: () => ({ solid: [box(PAPER, [0.32, 0.16, 0.26], [0.12, 1.1, -0.08])], glow: [box(0xb8ffd0, [0.86, 0.03, 0.03], [0, 0.915, 0.37])] }),
  cabinet: (n) => ({
    solid: n % 2 ? [rod(0xb8684a, 0.09, 0.14, [0.2, 1.41, 0]), ball(0x3f8a4a, 0.14, [0.2, 1.55, 0])] : [box(PAPER, [0.3, 0.12, 0.4], [-0.1, 1.4, 0])],
  }),
  bossDesk: () => ({ glow: [cone(0xffd48a, 0.12, 0.13, [-0.3, 1.1, -0.3])] }),
  diningTable: () => ({
    solid: [rod(0x3f7a4a, 0.012, 0.2, [0.1, 1.05, 0.02]), ball(0xe0604a, 0.065, [0.1, 1.17, 0.02])],
    glow: [0, 1, 2, 3].map((i) => ball(0xffd890, 0.045, [Math.sin(i * 1.57 + 0.78) * 0.3, 0.84, Math.cos(i * 1.57 + 0.78) * 0.3])),
  }),
  buffet: (n) => ({
    solid: [ball(0xc8d0d4, 0.2, [n % 2 ? 0.24 : -0.24, 0.84, 0], [1, 0.8, 1.2]), ball(0xc99a3e, 0.03, [n % 2 ? 0.24 : -0.24, 1.01, 0])],
  }),
  console: (n) => ({ glow: [box([0x9ae8ff, 0x7dffb0, 0xffd890][n % 3], [0.74, 0.012, 0.2], [0, 0.875, -0.1], [0.35, 0, 0])] }),
  captainsTable: () => ({
    solid: [-1.3, -0.45, 0.45, 1.3].flatMap((x) => [-0.42, 0.42].map((z) => ball([0xe0604a, 0x7aa84a, 0xe8c070][Math.round(x * 2 + z * 3 + 9) % 3], 0.08, [x, 0.87, z], [1.2, 0.7, 1]))),
  }),
  stage: () => ({
    solid: [rod(0xb4bec2, 0.03, 1.2, [0, 0.62, 1.2]), rod(0xb4bec2, 0.16, 0.03, [0, 0.03, 1.2]), ball(0x2a2530, 0.07, [0, 1.25, 1.22])],
    glow: Array.from({ length: 11 }, (_, i) => ball(0xfff0c0, 0.075, [i - 5, 0.06, 1.93])),
  }),
  galleyCounter: (n) => (n % 3 !== 1 ? {} : {
    solid: [rod(0x66737a, 0.17, 0.2, [0.26, 1.04, 0]), rod(0xb4bec2, 0.18, 0.02, [0.26, 1.15, 0])],
    glow: [paint(new CircleGeometry(0.22, 16), 0x58b8ff, [0.26, 0.93, 0], FLAT)],
  }),
  washer: () => ({
    solid: [box(0xf0eadb, [0.4, 0.12, 0.34], [0, 1.18, 0.05])], glow: [paint(new CircleGeometry(0.25, 16), 0xa8f0ff, [0, 0.52, 0.445])],
  }),
  laundryCart: () => ({ solid: [0xf0eadb, 0x9ad0d8, 0xf0c8c8].map((color, i) => box(color, [0.5, 0.1, 0.42], [0, 0.94 + i * 0.1, 0])) }),
  cabinBed: () => ({ glow: [rod(0xffd890, 0.07, 0.14, [-0.9, 0.9, 0.3])] }),
  barCounter: (n) => ({
    glow: [
      rod([0xff9a5a, 0x7ae8d8, 0xffd84a][n % 3], 0.045, 0.16, [-0.05, 1.12, 0.26]), rod([0x7ae8d8, 0xffd84a, 0xff7ab0][n % 3], 0.045, 0.16, [0.34, 1.12, -0.22]),
    ],
  }),
  parasol: () => ({ solid: [rod(0xe8e2d0, 0.16, 0.02, [0, 0.72, 0.42])], glow: [ball(0xffd890, 0.06, [0.05, 0.78, -0.4])] }),
  lounger: () => ({ solid: [ball(0xf0eadb, 0.1, [0, 0.46, -0.24], [2, 0.8, 0.8])] }),
  // Undertow. What was put out by the water is lit again.
  votiveRack: () => ({ glow: Array.from({ length: 7 }, (_, i) => cone(0xffd88a, 0.032, 0.12, [-0.72 + i * 0.24, 1.36, -0.24])) }),
  candleHeap: () => ({ glow: Array.from({ length: 5 }, (_, i) => cone(0xffd88a, 0.04, 0.14, [Math.sin(i * 1.257) * 0.4, 0.2, Math.cos(i * 1.257) * 0.4])) }),
  brokenColumn: () => ({ solid: [rod(0xeee2c4, 0.05, 0.16, [0.04, 0.78, 0])], glow: [cone(0xffd88a, 0.04, 0.14, [0.04, 0.93, 0])] }),
  pew: (n) => ({ solid: [rod(0xeee2c4, 0.045, 0.2, [n % 2 ? -1.36 : 1.36, 1.2, -0.16])], glow: [cone(0xffd88a, 0.036, 0.13, [n % 2 ? -1.36 : 1.36, 1.36, -0.16])] }),
  font: (n) => ({ solid: [0, 1, 2].map((i) => ball(FLOWERS[(n + i) % 3], 0.055, [Math.sin(i * 2.1 + n) * 0.24, 0.88, Math.cos(i * 2.1 + n) * 0.24], [1, 0.6, 1])) }),
  idol: (n) => ({
    solid: Array.from({ length: 7 }, (_, i) => ball(FLOWERS[(n + i) % 3], 0.08, [(i - 3) * 0.2, 0.66, 0.6 - Math.abs(i - 3) * 0.04])),
    glow: [-0.5, 0.5].map((x) => ball(0xffd88a, 0.07, [x * 1.04, 1.62, 0.6])),
  }),
  wetStall: () => ({ solid: [rod(0x3e4442, 0.02, 0.24, [0, 1.8, 0.4])], glow: [ball(0xffc880, 0.09, [0, 1.62, 0.4], [1, 1.3, 1])] }),
  boatHull: () => ({ solid: [box(0x3e4442, [0.14, 0.04, 0.14], [-0.2, 0.92, 0])], glow: [rod(0xffc880, 0.055, 0.16, [-0.2, 1.02, 0])] }),
  reliquaryCase: () => ({ glow: [box(0xffd88a, [1.3, 0.02, 0.36], [0, 0.79, 0])] }),
  coralHead: () => ({ glow: [0, 1, 2, 3].map((i) => ball(0x8af0d8, 0.045, [Math.sin(i * 1.6) * 0.3, 0.46 + (i % 2) * 0.12, Math.cos(i * 1.6) * 0.3])) }),
  pool: () => ({
    solid: [
      ball(0xffd84a, 0.26, [-2.6, 0.24, 0.9], [1.2, 0.8, 1]), ball(0xffd84a, 0.15, [-2.38, 0.5, 0.9]), cone(0xf28a2e, 0.05, 0.12, [-2.2, 0.5, 0.9], [0, 0, -Math.PI / 2]),
    ],
    glow: Array.from({ length: 10 }, (_, i) => ball(0xc8f8ff, 0.07, [i * 0.86 - 3.87, 0.23, i % 2 ? 2.33 : -2.33])),
  }),
};

/** The furniture that something comes back to. */
export const RETURNING = Object.freeze(Object.keys(RETURNS));
/** What comes back to one piece, as `{ solid, glow }` lists of parts. */
export const returnsOf = (type, n) => ({ solid: [], glow: [], ...RETURNS[type]?.(n) });

/** What is strewn about, and the color the lights come up in. Any style not here stays as it is. */
const OFFICE = { mess: 'papers', light: 0xffe2b4 };
const SHIP = { mess: 'confetti', light: 0xffc88a };
const TOWN = { mess: 'wrack', light: 0xffd8a0 };
const STYLES = {
  cubicles: OFFICE, openPlan: OFFICE, copyRoom: OFFICE, meeting: OFFICE, records: OFFICE, executive: OFFICE, corner: OFFICE,
  market: TOWN, cloister: TOWN, votive: TOWN, belfry: TOWN, reliquary: TOWN, cistern: { ...TOWN, light: 0xa8e0d0 }, pool: TOWN, seaDoor: TOWN,
  dining: SHIP, theater: SHIP, galley: { ...SHIP, light: 0xe8f4ff }, cabins: SHIP, deck: SHIP, bridge: SHIP,
};

const MESSES = {
  papers: (rng, x, z) => [box(rng.pick([PAPER, 0xe0d8c0, 0xd8dce0]), [0.24, 0.008, 0.32], [x, 0.014, z], [0, rng.float(0, 6.28), 0])],
  confetti: (rng, x, z) => Array.from({ length: 3 }, () => box(rng.pick([0xe0604a, 0x2f9a9c, 0xffd24a, PAPER]), [0.09, 0.008, 0.09], [
    x + rng.float(-0.3, 0.3), 0.014, z + rng.float(-0.3, 0.3),
  ], [0, rng.float(0, 6.28), 0])),
  // What the last tide left: weed, and shells.
  wrack: (rng, x, z) => [
    box(rng.pick([0x4a6a44, 0x3a5a40, 0x6a7244]), [0.07, 0.008, rng.float(0.3, 0.7)], [x, 0.014, z], [0, rng.float(0, 6.28), 0]),
    ball(rng.pick([0xe8eee4, 0xd8b09a, 0xb8a88c]), 0.05, [x + rng.float(-0.4, 0.4), 0.015, z + rng.float(-0.4, 0.4)], [1.2, 0.2, 1]),
  ],
};
const PIECES_OF_MESS = 12;
const OUT_OF_THE_WAY = 0.27; // how far from the middle a mess lies, as a share of the room: the fight is in the middle
const LIGHT_EVERY = 5; // metres from one light overhead to the next

/**
 * What a room shows before it is cleared and after: `{ before, after, lights }`, where the first
 * two are `{ solid, glow }` lists of painted parts in their places, and `lights` are spots for
 * LightPools. Null for a room that stays as it is, as safe ones do.
 */
export function tracesOf(room, plan, seed) {
  const style = STYLES[room.style];
  if (!style || room.kind === 'safe') return null;
  const rng = new RNG(deriveSeed(seed, 'traces', room.id));
  const before = { solid: [], glow: [] };
  for (let i = 0; i < PIECES_OF_MESS; i += 1) {
    const [x, z] = [rng.float(room.x + 0.6, room.x + room.width - 0.6), rng.float(room.z + 0.6, room.z + room.depth - 0.6)];
    if (Math.hypot((x - room.cx) / room.width, (z - room.cz) / room.depth) > OUT_OF_THE_WAY) before.solid.push(...MESSES[style.mess](rng, x, z));
  }
  const after = { solid: [], glow: [] };
  for (const { type, x, z } of plan.props) {
    const made = returnsOf(type, Math.floor(x) * 7 + Math.floor(z) * 3);
    for (const kind of ['solid', 'glow']) after[kind].push(...made[kind].map((part) => part.translate(x, 0, z)));
  }
  const lights = [];
  const [across, down] = [Math.max(1, Math.round(room.width / LIGHT_EVERY)), Math.max(1, Math.round(room.depth / LIGHT_EVERY))];
  for (let i = 0; i < across * down; i += 1) {
    lights.push({
      x: room.x + (((i % across) + 0.5) / across) * room.width, z: room.z + ((Math.floor(i / across) + 0.5) / down) * room.depth,
      width: 8.4, depth: 8.4, color: style.light,
    });
  }
  return { before, after, lights };
}
