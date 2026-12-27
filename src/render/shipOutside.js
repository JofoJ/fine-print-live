// What the rooms of the Lido Deck stand on: one long lower deck, well below them, with what
// a ship keeps out of the way of its guests, and the sea a good way down from its rail.
// Nothing on it comes up to the level of the floor, so it hides nobody.

import { RNG } from '../core/rng.js';
import { tileKey } from '../world/dungeon.js';
import { ball, box, rod } from './paint.js';

export const LOWER_DECK = -1.6;
const MARGIN = 3; // metres of it past the last room
const WHITE = 0xe9e2d0;
const ORANGE = 0xd8642e;
const NAVY = 0x24405f;
const BRASS = 0xc99a3e;

/** Each stands round 0, 0 on the lower deck, long along x, and fits in `long` by `wide`. */
const THINGS = [
  {
    long: 5, wide: 2, count: 20,
    parts: () => ({
      solid: [
        box(WHITE, [3.4, 0.55, 1.3], [0, 0.45, 0]), box(WHITE, [0.7, 0.45, 0.8], [1.95, 0.5, 0]), box(WHITE, [0.7, 0.45, 0.8], [-1.95, 0.5, 0]),
        box(NAVY, [3.44, 0.12, 1.34], [0, 0.5, 0]), box(ORANGE, [3.5, 0.18, 1.1], [0, 0.8, 0]), box(ORANGE, [2.6, 0.18, 0.7], [0, 0.94, 0]),
        ...[-1.2, 1.2].map((x) => box(0x5a4030, [0.16, 0.24, 1.6], [x, 0.12, 0])),
      ],
      glow: [],
    }),
  },
  {
    long: 3, wide: 3, count: 26, halo: true,
    parts: () => ({
      solid: [box(WHITE, [1.9, 0.4, 1.9], [0, 0.2, 0]), box(BRASS, [2, 0.08, 2], [0, 0.42, 0]), ...[-0.45, 0, 0.45].map((x) => box(0x5a4030, [0.07, 0.1, 1.8], [x, 0.49, 0]))],
      glow: [box(0xffc878, [1.6, 0.03, 1.6], [0, 0.46, 0])],
    }),
  },
  {
    long: 2, wide: 2, count: 40,
    parts: (rng) => ({
      solid: [
        rod(WHITE, 0.34, 0.7, [0, 0.35, 0]), rod(rng.pick([ORANGE, NAVY, BRASS]), 0.44, 0.24, [0, 0.8, 0]),
        box(0x7a5232, [0.5, 0.4, 0.5], [0.68, 0.2, 0.5], [0, 0.3, 0]),
      ],
      glow: [],
    }),
  },
];

/** `{ size, solid, glow, halos, taken }`: how far the lower deck goes, what is painted on it, where light is spilt, and the tiles that are stood on. */
export function shipOutside({ floorMap, wallSet }, { minX, maxX, minZ, maxZ }) {
  const size = { minX: minX - MARGIN, maxX: maxX + MARGIN, minZ: minZ - MARGIN, maxZ: maxZ + MARGIN };
  const rng = new RNG('ship-outside');
  const solid = [];
  const glow = [];
  const halos = [];
  const taken = new Set();
  const free = (x, z) => ![floorMap, wallSet, taken].some((tiles) => tiles.has(tileKey(x, z)));
  for (const { long, wide, count, halo = false, parts } of THINGS) {
    let left = count;
    for (let tries = 0; left > 0 && tries < 500; tries += 1) {
      const across = rng.chance(0.5);
      const [w, d] = across ? [long, wide] : [wide, long];
      const x = rng.int(Math.ceil(size.minX) + 1, Math.floor(size.maxX) - w - 1);
      const z = rng.int(Math.ceil(size.minZ) + 1, Math.floor(size.maxZ) - d - 1);
      const tiles = Array.from({ length: w * d }, (_, i) => [x + (i % w), z + Math.floor(i / w)]);
      if (!tiles.every(([tx, tz]) => free(tx, tz))) continue;
      for (const [tx, tz] of tiles) taken.add(tileKey(tx, tz));
      left -= 1;
      const at = [x + w / 2, LOWER_DECK, z + d / 2];
      const made = parts(rng);
      for (const [from, to] of [[made.solid, solid], [made.glow, glow]]) {
        for (const part of from) to.push((across ? part : part.rotateY(Math.PI / 2)).translate(...at));
      }
      if (halo) halos.push({ x: at[0], z: at[2] });
    }
  }
  // The rail, and a light on every sixth post of it.
  const side = (from, to, put) => {
    for (let along = from, i = 0; along <= to; along += 2, i += 1) {
      const [x, z] = put(along);
      solid.push(rod(WHITE, 0.05, 0.9, [x, LOWER_DECK + 0.45, z]));
      if (i % 6 === 3) glow.push(ball(0xffd08a, 0.12, [x, LOWER_DECK + 1, z]));
    }
  };
  const [width, depth] = [size.maxX - size.minX, size.maxZ - size.minZ];
  for (const z of [size.minZ + 0.2, size.maxZ - 0.2]) {
    side(size.minX, size.maxX, (x) => [x, z]);
    for (const y of [0.45, 0.9]) solid.push(box(y > 0.5 ? 0xa8743c : WHITE, [width, 0.06, 0.06], [(size.minX + size.maxX) / 2, LOWER_DECK + y, z]));
  }
  for (const x of [size.minX + 0.2, size.maxX - 0.2]) {
    side(size.minZ, size.maxZ, (z) => [x, z]);
    for (const y of [0.45, 0.9]) solid.push(box(y > 0.5 ? 0xa8743c : WHITE, [0.06, 0.06, depth], [x, LOWER_DECK + y, (size.minZ + size.maxZ) / 2]));
  }
  return { size, solid, glow, halos, taken };
}
