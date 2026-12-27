// The edge of a room open to the night: a ship's rail, a fair's fence or a starport's glass, in the tiles where
// a wall would be, with strings of bulbs along the far sides, where they hide nobody.

import { tileKey } from '../world/dungeon.js';
import { ball, box, paint, rod } from './paint.js';
import * as THREE from 'three';

const SPAN = 4; // tiles from one lamp post to the next
const WAYS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

const KINDS = {
  rail: {
    post: (x, z) => [rod(0xe8e2d2, 0.045, 1, [x, 0.5, z]), ball(0xc08a34, 0.075, [x, 1.03, z])],
    rails: [[0.97, 0.07, 0xa8743c], [0.68, 0.035, 0xe8e2d2], [0.4, 0.035, 0xe8e2d2], [0.12, 0.05, 0xe8e2d2]],
    bulbs: [0xff5f9e, 0xffc45a, 0x4fe0e8, 0xffc45a],
  },
  // Glass and light, with nothing on the other side of it.
  glassRail: {
    post: (x, z) => [box(0x8492a0, [0.09, 1.02, 0.09], [x, 0.51, z]), box(0xe4eaf0, [0.13, 0.05, 0.13], [x, 1.04, z])],
    rails: [[1, 0.06, 0xe4eaf0], [0.62, 0.02, 0x58e8ff], [0.24, 0.02, 0x58e8ff], [0.05, 0.1, 0x5a6878]],
    bulbs: null,
  },
  // Clipped to one height, by order, and fined at any other.
  hedgeRow: {
    post: (x, z) => [box(0x357034, [0.8, 1, 0.8], [x, 0.5, z]), box(0x5a9a4e, [0.74, 0.05, 0.74], [x, 1.01, z])],
    rails: [[0.44, 0.88, 0x3f7a3a], [0.92, 0.6, 0x4a8a42]],
    bulbs: [0xffe6a8, 0xc8a0ff, 0xffe6a8, 0xffd27a],
  },
  battlement: {
    post: (x, z) => [box(0xe6ddcc, [0.62, 1.05, 0.62], [x, 0.53, z]), box(0xc8bca8, [0.7, 0.08, 0.7], [x, 1.06, z])],
    rails: [[0.3, 0.56, 0xd8cebc], [0.62, 0.14, 0xb8ab98]],
    bulbs: null,
  },
  // Four storeys up, with a strip of light along it so that nobody can say they were not told.
  parapet: {
    post: (x, z) => [box(0x4a4e60, [0.5, 1.02, 0.5], [x, 0.51, z]), box(0x6a7088, [0.58, 0.07, 0.58], [x, 1.04, z])],
    rails: [[0.36, 0.7, 0x3c4056], [0.8, 0.1, 0x6a7088], [0.9, 0.04, 0xff5ad0]],
    bulbs: [0xff5ad0, 0x5ae8ff, 0xffd94a, 0x5ae8ff],
  },
  // String, from one cocktail stick to the next, for whoever is an inch high and near the edge of a worktop.
  cocktailSticks: {
    post: (x, z) => {
      const at = Math.floor(x) + Math.floor(z);
      return at % 3 ? [] : [box(0xe8cc98, [0.09, 1.1, 0.09], [x, 0.55, z], [0, 0.4, 0]), box([0xc8402e, 0x2f5fa8, 0xe0a02c, 0x4a8a5c][(at / 3) & 3], [0.2, 0.2, 0.2], [x, 1.14, z], [0.6, 0.6, 0])];
    },
    rails: [[0.86, 0.05, 0xf0e2bc], [0.46, 0.05, 0xf0e2bc]],
    bulbs: null,
  },
  // Where the cloth goes over the side of the table: a fold, and nothing after it.
  clothHem: {
    post: (x, z) => [box(0xf6f2e8, [0.7, 0.3, 0.7], [x, 0.14, z])],
    rails: [[0.15, 0.36, 0xf6f2e8], [0.32, 0.1, 0x6c90c4]],
    bulbs: null,
  },
  fence: {
    post: (x, z) => [box(0x7a5a3c, [0.14, 1, 0.14], [x, 0.5, z]), box(0xd8ccb8, [0.18, 0.06, 0.18], [x, 1.02, z])],
    rails: [[0.82, 0.12, 0x8f6b46], [0.42, 0.12, 0x7f5d3c]],
    bulbs: [0xffd27a, 0xffb648, 0xffe6a8, 0xffb648],
  },
};

/** The edge of a stage, over one tile of it: a lamp in a shell, turned on whoever is up there, and brass along the drop. `x`, `z` is its middle and `dx`, `dz` the way out. */
function footlight(x, z, [dx, dz]) {
  const along = (long, thin) => (dx ? [thin, long] : [long, thin]);
  const [lipX, lipZ] = along(1, 0.08);
  const [shellX, shellZ] = along(0.5, 0.1);
  return {
    solid: [box(0xc99a3e, [lipX, 0.1, lipZ], [x + dx * 0.46, 0.03, z + dz * 0.46]), box(0x7a5a24, [shellX, 0.22, shellZ], [x + dx * 0.28, 0.11, z + dz * 0.28])],
    glow: [ball(0xffd890, 0.1, [x + dx * 0.16, 0.1, z + dz * 0.16], [1, 1, 1], [6, 4])],
  };
}

function lifeRing(x, z) {
  const ring = (color, start) => paint(new THREE.TorusGeometry(0.2, 0.06, 6, 5, Math.PI / 2), color, [x, 0.62, z + 0.1], [0, 0, start]);
  return [0, 1, 2, 3].map((i) => ring(i % 2 ? 0xd8452e : 0xf4efe2, i * Math.PI / 2));
}

/** The string between two posts, over one tile of the way. `along` is where that tile is in the row. */
function bulbString(x, z, along, [dx, dz], colors) {
  const at = ((along % SPAN) + SPAN) % SPAN;
  const solid = at === 0 ? [rod(0x4a4038, 0.05, 2.5, [x, 1.25, z])] : [];
  const glow = [0, 0.5].map((part, i) => {
    const y = 2.42 - 0.42 * Math.sin(((at + part) / SPAN) * Math.PI);
    return ball(colors[(at * 2 + i) % colors.length], 0.085, [x + dx * part, y, z + dz * part]);
  });
  return { solid, glow };
}

/** The parts of a list of { x, z, edge } tiles, as { solid, glow }. */
export function edgePieces(edges, { floorMap, wallSet }) {
  const solid = [];
  const glow = [];
  for (const { x, z, edge } of edges) {
    if (edge === 'footlights') {
      const out = floorMap.has(tileKey(x, z - 1)) ? [0, 1] : floorMap.has(tileKey(x - 1, z)) ? [1, 0] : null;
      if (!out) continue; // The corner of the stage is bare.
      const light = footlight(x + 0.5, z + 0.5, out);
      solid.push(...light.solid);
      glow.push(...light.glow);
      continue;
    }
    const { post, rails, bulbs } = KINDS[edge];
    const cx = x + 0.5;
    const cz = z + 0.5;
    solid.push(...post(cx, cz));
    for (const [dx, dz] of WAYS) {
      if (!wallSet.has(tileKey(x + dx, z + dz))) continue;
      for (const [y, thick, color] of rails) {
        solid.push(box(color, [dx ? 0.5 : thick, thick, dz ? 0.5 : thick], [cx + dx * 0.25, y, cz + dz * 0.25]));
      }
    }
    const south = floorMap.has(tileKey(x, z + 1));
    const east = floorMap.has(tileKey(x + 1, z));
    const string = !bulbs ? null : south ? bulbString(cx, cz, x, [1, 0], bulbs) : east ? bulbString(cx, cz, z, [0, 1], bulbs) : null;
    if (string) {
      solid.push(...string.solid);
      glow.push(...string.glow);
    }
    if (edge === 'rail' && south && x % 7 === 3) solid.push(...lifeRing(cx, cz));
  }
  return { solid, glow };
}
