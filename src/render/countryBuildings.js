// What stands on a world's ground and is not furniture: the houses of a town, the fair's tents,
// the bridge, and what can be seen past the end of the lease. Each is { solid, glow } parts about
// its own middle, with its front to +z and its side to +x, which are the two the camera sees.

import * as THREE from 'three';
import { ball, box, cone, paint, rod } from './paint.js';

const CREAM = 0xeadfc2;
const RED = 0xb8323a;
const GOLD = 0xd8a23c;
const TEAL = 0x2f9a9c;
const PURPLE = 0x5a4a9c;
const WOOD = 0x8f6b46;
const WOOD_DARK = 0x4a3526;
const STONE = 0x8d8a92;
const STONE_DARK = 0x5d5a66;
const BULB = 0xffd27a;
const LIT = 0xffb75a; // a window with somebody in

const spread = (count, part) => Array.from({ length: count }, (_, i) => part((i + 0.5) / count - 0.5, i)).flat();

/** A small light, of which there are hundreds. */
export const bulb = (at, color = BULB, size = 0.06) => paint(new THREE.OctahedronGeometry(size), color, at);

/** Flat sides through corners, each [x, y, z], wound so that they face out and up. */
function faces(color, triangles) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(triangles.flat(2), 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(triangles.length * 6), 2));
  geometry.computeVertexNormals();
  return geometry.setIndex([...Array(triangles.length * 3).keys()]) && paint(geometry, color, [0, 0, 0]);
}

/** A roof with its ridge from west to east, and the wall under each end of it. */
function gable(roof, wall, { width, depth, y, rise, over = 0.35 }) {
  const slope = Math.atan2(rise, depth / 2);
  const long = Math.hypot(rise, depth / 2) + over;
  const rows = 4;
  const slates = [-1, 1].flatMap((side) => spread(rows, (share, i) => {
    const down = (share + 0.5) * long;
    return [box(new THREE.Color(roof).multiplyScalar(i % 2 ? 0.86 : 1).getHex(), [width + over * 2, 0.12, long / rows + 0.05], [
      0, y + rise - Math.sin(slope) * down + 0.03 * (i % 2), side * Math.cos(slope) * down,
    ], [side * slope, 0, 0])];
  }));
  const ends = [-1, 1].map((side) => {
    const x = (side * width) / 2;
    const [a, b, top] = [[x, y, depth / 2], [x, y, -depth / 2], [x, y + rise, 0]];
    return faces(wall, [side > 0 ? [a, b, top] : [b, a, top]]);
  });
  return [...slates, ...ends, box(WOOD_DARK, [width + over * 2 + 0.05, 0.14, 0.2], [0, y + rise + 0.05, 0])];
}

/** A lit window on the front, or on the side the camera sees. */
function pane({ x, y, z, side = false, wide = 0.7, tall = 0.8, lit = true }) {
  const size = (w, h, thick) => (side ? [thick, h, w] : [w, h, thick]);
  const out = (by) => (side ? [x + by, y, z] : [x, y, z + by]);
  return {
    solid: [
      box(CREAM, size(wide + 0.16, tall + 0.16, 0.06), out(0)), ...(lit ? [] : [box(0x1c2434, size(wide, tall, 0.03), out(0.04))]),
      box(CREAM, size(0.05, tall, 0.05), out(0.06)), box(CREAM, size(wide, 0.05, 0.05), out(0.06)),
      box(WOOD_DARK, size(wide + 0.3, 0.08, 0.2), side ? [x + 0.08, y - tall / 2 - 0.1, z] : [x, y - tall / 2 - 0.1, z + 0.08]),
    ],
    glow: lit ? [box(LIT, size(wide, tall, 0.03), out(0.04))] : [],
  };
}

const door = (color, x, z) => [
  box(WOOD_DARK, [1.06, 1.76, 0.08], [x, 0.88, z]), box(color, [0.86, 1.62, 0.06], [x, 0.83, z + 0.05]),
  ...[0.5, 1.15].map((y) => box(new THREE.Color(color).multiplyScalar(0.7).getHex(), [0.6, 0.4, 0.03], [x, y, z + 0.09])),
  ball(GOLD, 0.05, [x + 0.3, 0.85, z + 0.12]), box(STONE, [1.2, 0.14, 0.5], [x, 0.07, z + 0.2]),
];

/** Posts and rails showing in a plastered front and side. */
const timbers = (width, depth, y, tall) => [
  ...spread(Math.max(2, Math.round(width / 1.5)) + 1, (share, i) => {
    const n = Math.max(2, Math.round(width / 1.5));
    return [box(WOOD_DARK, [0.13, tall, 0.06], [(i / n - 0.5) * (width - 0.12), y + tall / 2, depth / 2 + 0.01])];
  }),
  ...spread(Math.max(2, Math.round(depth / 1.5)) + 1, (share, i) => {
    const n = Math.max(2, Math.round(depth / 1.5));
    return [box(WOOD_DARK, [0.06, tall, 0.13], [width / 2 + 0.01, y + tall / 2, (i / n - 0.5) * (depth - 0.12)])];
  }),
  ...[y, y + tall].flatMap((at) => [box(WOOD_DARK, [width + 0.04, 0.13, 0.07], [0, at, depth / 2 + 0.01]), box(WOOD_DARK, [0.07, 0.13, depth + 0.04], [width / 2 + 0.01, at, 0])]),
];

const chimney = (x, y, z) => [box(0x7a4a40, [0.6, 1.3, 0.6], [x, y + 0.5, z]), box(STONE_DARK, [0.72, 0.14, 0.72], [x, y + 1.15, z]), rod(0x9a5a48, 0.14, 0.3, [x, y + 1.35, z])];

/** An awning in stripes over a front. */
const awning = (width, y, z, color, x = 0) => spread(Math.round(width * 2.4), (share, i) => [
  box(i % 2 ? CREAM : color, [width / Math.round(width * 2.4), 0.05, 0.9], [x + share * width, y, z + 0.38], [0.42, 0, 0]),
  box(i % 2 ? CREAM : color, [width / Math.round(width * 2.4), 0.18, 0.04], [x + share * width, y - 0.27, z + 0.79]),
]);

/** Which of the windows are lit, the same each time. */
const isLit = (n, i) => (n * 7 + i * 5) % 4 !== 0;

const all = (...pieces) => ({ solid: pieces.flatMap(({ solid }) => solid ?? []), glow: pieces.flatMap(({ glow }) => glow ?? []) });

/** Each takes { width, depth, height, n }; `n` tells one of a kind from another. */
const STYLES = {
  cottage({ width, depth, height, n }) {
    const wall = [0xe0cfae, 0xc9a890, 0xb9c0ae, 0xd8b98a][n % 4];
    const roof = [0x74443c, 0x4a5a6e, 0x6a5038, 0x5c4468][n % 4];
    const [w, d] = [width - 0.3, depth - 0.3];
    return all(
      { solid: [box(STONE, [w + 0.1, 0.3, d + 0.1], [0, 0.15, 0]), box(wall, [w, height, d], [0, height / 2, 0]), ...timbers(w, d, 0.3, height - 0.3)] },
      { solid: [...gable(roof, wall, { width: w, depth: d, y: height, rise: 1.5 }), ...chimney(w * 0.3, height + 0.6, -d * 0.18), ...door([0x2f6a5a, 0x7a3040, 0x3a5a8a, 0x8a6a2a][n % 4], -w * 0.08, d / 2 + 0.02)] },
      ...[-w * 0.33, w * 0.28].map((x, i) => pane({ x, y: 1.15, z: d / 2 + 0.03, lit: isLit(n, i) })),
      pane({ x: w / 2 + 0.03, y: 1.15, z: 0, side: true, wide: 0.9, lit: isLit(n, 2) }),
      { solid: [box(WOOD, [1, 0.2, 0.24], [w * 0.28, 0.56, d / 2 + 0.2]), ...spread(5, (share, i) => [ball([0xe86a8a, 0xf0c04a, 0xc98ae8][i % 3], 0.09, [w * 0.28 + share * 0.9, 0.72, d / 2 + 0.22])])] },
    );
  },
  inn({ width, depth, height }) {
    const [w, d, wall] = [width - 0.3, depth - 0.3, 0xe4d2a8];
    return all(
      { solid: [box(STONE, [w + 0.14, 1.5, d + 0.14], [0, 0.75, 0]), box(wall, [w, height, d], [0, height / 2, 0]), ...timbers(w, d, 1.6, height - 1.6), ...gable(0x6e3a34, wall, { width: w, depth: d, y: height, rise: 2 }), ...chimney(-w * 0.3, height + 0.9, -d * 0.16), ...chimney(w * 0.32, height + 0.9, -d * 0.16)] },
      { solid: door(0x7a3040, -w * 0.12, d / 2 + 0.08) },
      ...[-0.38, 0.14, 0.38].map((x, i) => pane({ x: x * w, y: 0.95, z: d / 2 + 0.09, tall: 0.75, lit: i !== 1 })),
      ...[-0.34, 0, 0.34].map((x, i) => pane({ x: x * w, y: 2.5, z: d / 2 + 0.03, tall: 0.7, lit: i !== 0 })),
      ...[-0.28, 0.28].map((z, i) => pane({ x: w / 2 + 0.03, y: 2.5, z: z * d, side: true, tall: 0.7, lit: i === 0 })),
      // The board over the road: a bed, in case the beer was not clear.
      { solid: [box(WOOD_DARK, [0.1, 0.1, 1.1], [w * 0.3, 2, d / 2 + 0.5]), box(0x2c3a5a, [0.06, 0.7, 0.86], [w * 0.3, 1.58, d / 2 + 0.62]), box(CREAM, [0.08, 0.14, 0.6], [w * 0.3, 1.46, d / 2 + 0.62]), box(GOLD, [0.09, 0.3, 0.07], [w * 0.3, 1.54, d / 2 + 0.92])] },
      { glow: [ball(BULB, 0.13, [-w * 0.12 + 0.75, 1.75, d / 2 + 0.25]), bulb([w * 0.3, 2.12, d / 2 + 1.05], BULB, 0.09)] },
    );
  },
  shop({ width, depth, height, n, id }) {
    const [w, d] = [width - 0.3, depth - 0.3];
    const post = id === 'post';
    const [wall, trim] = post ? [0xc6cbd2, 0x3a5a9c] : [0xd6b887, 0x3f7a4a];
    return all(
      { solid: [box(STONE_DARK, [w + 0.1, 0.24, d + 0.1], [0, 0.12, 0]), box(wall, [w, height, d], [0, height / 2, 0]), box(trim, [w + 0.12, 0.6, d + 0.12], [0, height - 0.24, 0]), box(CREAM, [w + 0.2, 0.1, d + 0.2], [0, height + 0.08, 0])] },
      { solid: [...gable(post ? 0x46506a : 0x6a4a34, wall, { width: w - 0.2, depth: d - 0.2, y: height + 0.1, rise: 1.2, over: 0.1 }), ...awning(w - 0.3, 2.05, d / 2, trim), ...door(trim, w * 0.3, d / 2 + 0.02)] },
      pane({ x: -w * 0.18, y: 1.2, z: d / 2 + 0.03, wide: w * 0.42, tall: 1 }),
      ...[-0.25, 0.25].map((z, i) => pane({ x: w / 2 + 0.03, y: 1.3, z: z * d, side: true, wide: 0.9, lit: isLit(n, i) })),
      // An envelope for the one, and a full basket for the other.
      post
        ? { solid: [box(CREAM, [1, 0.62, 0.1], [0, height + 0.55, d / 2]), ...[-1, 1].map((s) => box(RED, [0.62, 0.05, 0.03], [s * 0.24, height + 0.66, d / 2 + 0.06], [0, 0, s * 0.5]))] }
        : { solid: [box(WOOD, [0.9, 0.4, 0.3], [0, height + 0.45, d / 2]), ...spread(4, (share, i) => [ball([RED, GOLD, 0x6aa84a, 0xe07a2c][i], 0.16, [share * 0.8, height + 0.74, d / 2])])] },
      { solid: post ? [] : [box(WOOD, [1, 0.5, 0.6], [w / 2 - 0.5, 0.25, d / 2 + 0.5]), ...spread(3, (share, i) => [ball([RED, 0x6aa84a, GOLD][i], 0.15, [w / 2 - 0.5 + share * 0.8, 0.55, d / 2 + 0.5])])] },
      { glow: spread(6, (share) => [bulb([share * w, 1.72, d / 2 + 0.86])]) },
    );
  },
  stone({ width, depth, height }) {
    const [w, d] = [width - 0.3, depth - 0.3];
    const top = height + 0.36;
    return all(
      { solid: [box(STONE_DARK, [w + 0.3, 0.3, d + 0.3], [0, 0.15, 0]), box(0xb6b0a8, [w, height, d], [0, height / 2, 0]), box(0xd0c8ba, [w + 0.24, 0.24, d + 0.24], [0, height, 0]), box(STONE_DARK, [w - 0.4, 0.2, d - 0.4], [0, height + 0.16, 0])] },
      { solid: [...spread(4, (share) => [rod(0xd8d0c2, 0.17, height - 0.5, [share * (w - 0.5) * 1.12, height / 2 + 0.05, d / 2 + 0.2]), box(0xd8d0c2, [0.46, 0.14, 0.46], [share * (w - 0.5) * 1.12, height - 0.18, d / 2 + 0.2])]), box(0xd0c8ba, [w + 0.24, 0.3, 0.6], [0, height, d / 2 + 0.16])] },
      { solid: [faces(0xd0c8ba, [[[-w / 2, top - 0.2, d / 2 + 0.4], [w / 2, top - 0.2, d / 2 + 0.4], [0, top + 0.9, d / 2 + 0.4]]]), box(0xb6b0a8, [w, 0.12, 1.2], [0, top - 0.22, d / 2 - 0.2])] },
      ...[-0.27, 0.27].map((z) => pane({ x: w / 2 + 0.03, y: 1.6, z: z * d, side: true, wide: 0.6, tall: 1.4, lit: z > 0 })),
      { glow: [paint(new THREE.CylinderGeometry(0.3, 0.3, 0.06, 14), 0xffc23a, [0, top + 0.18, d / 2 + 0.42], [Math.PI / 2, 0, 0])] },
    );
  },
  /** Human Resources, which moves with the fair. */
  pavilion({ width, depth, height }) {
    const [w, d] = [width, depth];
    const cover = [-1, 1].flatMap((s) => spread(8, (share, i) => {
      const color = i % 2 ? CREAM : PURPLE;
      const [a, b] = [(share - 1 / 16) * w, (share + 1 / 16) * w];
      const z = (s * d) / 2;
      const corners = s > 0 ? [[a, height, z], [b, height, z], [0, height + 1.5, 0]] : [[b, height, z], [a, height, z], [0, height + 1.5, 0]];
      return [faces(color, [corners])];
    }));
    const ends = [-1, 1].flatMap((s) => spread(6, (share, i) => {
      const [a, b] = [(share - 1 / 12) * d, (share + 1 / 12) * d];
      const x = (s * w) / 2;
      const corners = s > 0 ? [[x, height, b], [x, height, a], [0, height + 1.5, 0]] : [[x, height, a], [x, height, b], [0, height + 1.5, 0]];
      return [faces(i % 2 ? PURPLE : CREAM, [corners])];
    }));
    return {
      solid: [
        ...cover, ...ends, ...spread(8, (share, i) => [box(i % 2 ? CREAM : PURPLE, [w / 8, height, 0.08], [share * w, height / 2, d / 2 - 0.1])]),
        ...spread(6, (share, i) => [box(i % 2 ? PURPLE : CREAM, [0.08, height, d / 6], [w / 2 - 0.1, height / 2, share * d])]),
        box(GOLD, [w + 0.1, 0.12, 0.12], [0, height, d / 2]), box(GOLD, [0.12, 0.12, d + 0.1], [w / 2, height, 0]), ball(GOLD, 0.14, [0, height + 1.55, 0]),
      ],
      glow: [...spread(9, (share) => [bulb([share * w, height - 0.14, d / 2 + 0.06])]), ...spread(6, (share) => [bulb([w / 2 + 0.06, height - 0.14, share * d])])],
    };
  },
  /** The first-aid tent: long, green and white, and lit from inside. */
  aid({ width, depth, height }) {
    const [w, d, eave] = [width, depth, height - 0.9];
    const n = Math.round(w * 1.5);
    const strips = spread(n, (share, i) => {
      const color = i % 2 ? 0xe4e6cc : 0x2f8464;
      const [a, b] = [(share - 0.5 / n) * w, (share + 0.5 / n) * w];
      return [
        faces(color, [[[a, eave, d / 2], [b, eave, d / 2], [b, height, 0]], [[a, eave, d / 2], [b, height, 0], [a, height, 0]]]),
        faces(color, [[[b, eave, -d / 2], [a, eave, -d / 2], [a, height, 0]], [[b, eave, -d / 2], [a, height, 0], [b, height, 0]]]),
        box(color, [w / n, eave, 0.06], [share * w, eave / 2, d / 2]),
      ];
    });
    return {
      solid: [
        ...strips, box(0xe4e6cc, [0.06, eave, d], [w / 2, eave / 2, 0]), faces(0xe4e6cc, [[[w / 2, eave, d / 2], [w / 2, eave, -d / 2], [w / 2, height, 0]]]),
        box(CREAM, [1.1, 1.1, 0.08], [w * 0.32, eave + 0.55, d / 2 + 0.02]),
      ],
      glow: [
        box(0x4fffc0, [0.24, 0.84, 0.04], [w * 0.32, eave + 0.55, d / 2 + 0.08]), box(0x4fffc0, [0.84, 0.24, 0.04], [w * 0.32, eave + 0.55, d / 2 + 0.08]),
        ...spread(14, (share) => [bulb([share * w, eave - 0.08, d / 2 + 0.08])]),
      ],
    };
  },
  barn({ width, depth, height }) {
    const [w, d, red] = [width - 0.2, depth - 0.2, 0x8a2f2c];
    const eave = height * 0.62;
    const knee = [d * 0.3, eave + (height - eave) * 0.75];
    const roof = spread(8, (share, i) => {
      const color = i % 2 ? 0x4c4650 : 0x565060;
      const [a, b] = [(share - 1 / 16) * (w + 0.5), (share + 1 / 16) * (w + 0.5)];
      const quad = (z1, y1, z2, y2) => faces(color, [[[a, y1, z1], [b, y1, z1], [b, y2, z2]], [[a, y1, z1], [b, y2, z2], [a, y2, z2]]]);
      return [
        quad(d / 2 + 0.25, eave - 0.1, knee[0], knee[1]), quad(knee[0], knee[1], 0, height + 0.5),
        ...[[[-d / 2 - 0.25, eave - 0.1], [-knee[0], knee[1]]], [[-knee[0], knee[1]], [0, height + 0.5]]].map(([[z1, y1], [z2, y2]]) => (
          faces(color, [[[b, y1, z1], [a, y1, z1], [a, y2, z2]], [[b, y1, z1], [a, y2, z2], [b, y2, z2]]]))),
      ];
    });
    const x = w / 2;
    const end = faces(red, [
      [[x, eave, d / 2], [x, eave, -d / 2], [x, knee[1], -knee[0]]], [[x, eave, d / 2], [x, knee[1], -knee[0]], [x, knee[1], knee[0]]],
      [[x, knee[1], knee[0]], [x, knee[1], -knee[0]], [x, height + 0.5, 0]],
    ]);
    const bay = (at, wide) => [
      box(CREAM, [wide + 0.2, 2.02, 0.05], [at, 1.01, d / 2 + 0.03]), box(0x6e2422, [wide, 1.9, 0.06], [at, 0.95, d / 2 + 0.05]),
      ...[-1, 1].flatMap((s) => [box(CREAM, [Math.hypot(wide / 2, 1.8), 0.1, 0.03], [at + (s * wide) / 4, 0.95, d / 2 + 0.09], [0, 0, s * Math.atan2(1.8, wide / 2)])]),
      box(CREAM, [0.08, 1.9, 0.05], [at, 0.95, d / 2 + 0.08]),
    ];
    return all(
      { solid: [box(red, [w, eave, d], [0, eave / 2, 0]), end, ...roof, ...spread(Math.round(w / 1.1), (share) => [box(0x742624, [0.06, eave, 0.04], [share * w, eave / 2, d / 2 + 0.01])]), box(CREAM, [w + 0.1, 0.12, 0.08], [0, eave - 0.05, d / 2 + 0.02]), ...bay(-w * 0.27, 2.6), ...bay(w * 0.27, 2.6)] },
      { solid: [box(CREAM, [1.1, 1, 0.05], [0, eave - 0.75, d / 2 + 0.03])], glow: [box(0xffa040, [0.9, 0.8, 0.04], [0, eave - 0.75, d / 2 + 0.06])] },
      pane({ x: w / 2 + 0.02, y: 1.4, z: 0, side: true, wide: 0.8 }),
      { glow: spread(20, (share) => [bulb([share * w, eave - 0.16, d / 2 + 0.3])]) },
      { solid: [box(WOOD_DARK, [0.1, 0.9, 0.1], [-w * 0.32, height + 0.9, 0]), box(GOLD, [0.7, 0.08, 0.05], [-w * 0.32, height + 1.2, 0]), box(GOLD, [0.3, 0.3, 0.05], [-w * 0.32, height + 1.45, 0])] },
    );
  },
};

export const buildingParts = (building, n) => STYLES[building.style]({ ...building, n });

/** The canvas of the big top, over an indoor room `width` by `depth` with its corners cut off. */
export function bigTopParts({ width, depth, door }) {
  const [w, d, cut] = [width / 2 + 1.35, depth / 2 + 1.35, 3.6];
  const corners = [[-w + cut, d], [w - cut, d], [w, d - cut], [w, -d + cut], [w - cut, -d], [-w + cut, -d], [-w, -d + cut], [-w, d - cut]];
  const round = corners.flatMap(([x, z], i) => {
    const [nx, nz] = corners[(i + 1) % 8];
    const steps = Math.max(2, Math.round(Math.hypot(nx - x, nz - z) / 1.5));
    return Array.from({ length: steps }, (_, k) => [x + ((nx - x) * k) / steps, z + ((nz - z) * k) / steps]);
  });
  const EAVE = 3;
  const TOP = 8.6;
  const rings = [[1, EAVE], [0.72, 4.35], [0.42, 6], [0.05, TOP]];
  const [solid, glow] = [[], []];
  const by = (color, triangles) => solid.push(faces(color, triangles));
  round.forEach(([x, z], i) => {
    const [nx, nz] = round[(i + 1) % round.length];
    const [color, other] = i % 2 ? [RED, CREAM] : [CREAM, RED];
    rings.slice(1).forEach(([s2, y2], k) => {
      const [s1, y1] = rings[k];
      const [a, b, c, e] = [[x * s1, y1, z * s1], [nx * s1, y1, nz * s1], [nx * s2, y2, nz * s2], [x * s2, y2, z * s2]];
      by(color, [[a, b, c], [a, c, e]]);
    });
    // The wall, but for the way in, and a hem of scallops hanging over it.
    const mid = [(x + nx) / 2, (z + nz) / 2];
    if (!(z > d - 0.1 && nz > d - 0.1 && Math.abs(mid[0] - door) < 1.6)) {
      by(other, [[[x * 0.985, 0, z * 0.985], [nx * 0.985, 0, nz * 0.985], [nx * 0.985, EAVE, nz * 0.985]], [[x * 0.985, 0, z * 0.985], [nx * 0.985, EAVE, nz * 0.985], [x * 0.985, EAVE, z * 0.985]]]);
    }
    by(i % 2 ? GOLD : TEAL, [[[x * 1.01, EAVE + 0.04, z * 1.01], [mid[0] * 1.012, EAVE - 0.5, mid[1] * 1.012], [nx * 1.01, EAVE + 0.04, nz * 1.01]]]);
    glow.push(bulb([x * 1.02, EAVE + 0.06, z * 1.02], BULB, 0.09));
    if (i % 4 === 0) for (let k = 1; k < 9; k += 1) {
      const share = k / 9;
      const [from, to] = share < 0.4 ? [rings[0], rings[1]] : share < 0.7 ? [rings[1], rings[2]] : [rings[2], rings[3]];
      const t = share < 0.4 ? share / 0.4 : share < 0.7 ? (share - 0.4) / 0.3 : (share - 0.7) / 0.3;
      const s = from[0] + (to[0] - from[0]) * t;
      glow.push(bulb([x * s, from[1] + (to[1] - from[1]) * t + 0.12, z * s], k % 2 ? BULB : 0xff8a5a, 0.09));
    }
  });
  solid.push(rod(GOLD, 0.09, 1.9, [0, TOP + 0.7, 0]), ball(GOLD, 0.2, [0, TOP + 1.7, 0]));
  solid.push(faces(PURPLE, [[[0.08, TOP + 1.5, 0], [0.08, TOP + 0.8, 0], [1.5, TOP + 1.15, 0.2]]]));
  // The way in: two gold posts, a drape and a sign as wide as the promise on it.
  for (const s of [-1, 1]) {
    solid.push(rod(GOLD, 0.13, 3.3, [door + s * 1.7, 1.65, d + 0.5]), ball(GOLD, 0.22, [door + s * 1.7, 3.4, d + 0.5]));
    solid.push(box(PURPLE, [0.5, 2.7, 0.1], [door + s * 1.35, 1.5, d + 0.35], [0, 0, s * 0.1]));
  }
  solid.push(box(PURPLE, [3.9, 0.95, 0.24], [door, 3.15, d + 0.55]), box(GOLD, [4.1, 0.1, 0.3], [door, 3.66, d + 0.55]), box(GOLD, [4.1, 0.1, 0.3], [door, 2.66, d + 0.55]));
  for (const x of [-1.2, 0, 1.2]) glow.push(paint(star(0.3, 0.13), 0xffe28a, [door + x, 3.15, d + 0.69]));
  glow.push(...spread(14, (share) => [bulb([door + share * 4, 3.68, d + 0.72], BULB, 0.08)]), ...spread(14, (share) => [bulb([door + share * 4, 2.64, d + 0.72], BULB, 0.08)]));
  return { solid, glow };
}

function star(outer, inner) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i += 1) {
    const radius = i % 2 ? inner : outer;
    shape[i ? 'lineTo' : 'moveTo'](Math.sin((i * Math.PI) / 5) * radius, Math.cos((i * Math.PI) / 5) * radius);
  }
  return new THREE.ShapeGeometry(shape);
}

/** The funhouse: a painted box with a face on it, and the door is its mouth. */
export function funhouseParts({ width, depth, door }) {
  const [w, d, tall] = [width / 2 + 1.3, depth / 2 + 1.3, 3.1];
  const n = 22;
  const [solid, glow] = [[], []];
  solid.push(...spread(n, (share, i) => {
    const [x, color] = [share * w * 2, i % 2 ? PURPLE : GOLD];
    if (Math.abs(x - door) < 1.4) return [box(color, [(w * 2) / n, 0.7, 0.16], [x, tall - 0.35, d])];
    return [box(color, [(w * 2) / n, tall, 0.16], [x, tall / 2, d])];
  }));
  solid.push(...spread(14, (share, i) => [box(i % 2 ? TEAL : PURPLE, [0.16, tall, (d * 2) / 14], [w, tall / 2, share * d * 2])]));
  solid.push(box(0x2c2648, [w * 2 + 0.2, 0.2, d * 2 + 0.2], [0, tall, 0]));
  // Checks on the roof, and three crooked turrets.
  solid.push(...spread(9, (sx, i) => spread(6, (sz, j) => ((i + j) % 2 ? [box(0x40386a, [(w * 2) / 9, 0.05, (d * 2) / 6], [sx * w * 2, tall + 0.12, sz * d * 2])] : []))));
  for (const [x, z, high, lean] of [[-w + 1.4, d - 1.4, 2.4, 0.1], [w - 1.4, d - 1.4, 2, -0.12], [w - 1.6, -d + 1.6, 1.6, 0.08]]) {
    solid.push(box(CREAM, [1.7, high, 1.7], [x, tall + high / 2, z], [0, 0.2, lean]), cone(RED, 1.45, 1.5, [x - lean * high, tall + high + 0.7, z], [0, 0.3, lean]), ball(GOLD, 0.15, [x - lean * high * 1.6, tall + high + 1.5, z]));
    glow.push(box(0xffd27a, [0.5, 0.7, 0.05], [x, tall + high * 0.55, z + 0.87], [0, 0.2, lean]), box(0xffd27a, [0.05, 0.7, 0.5], [x + 0.87, tall + high * 0.55, z], [0, 0.2, lean]));
  }
  // The face, over the door.
  const y = tall + 0.9;
  solid.push(ball(CREAM, 1.65, [door, y, d + 0.05], [1.25, 1, 0.3]), ball(RED, 0.36, [door, y - 0.05, d + 0.6]));
  for (const s of [-1, 1]) {
    solid.push(ball(0xffffff, 0.42, [door + s * 0.75, y + 0.42, d + 0.45], [1, 1.2, 0.4]), ball(0x15161c, 0.18, [door + s * 0.62, y + 0.36, d + 0.62], [1, 1.2, 0.5]));
    solid.push(ball(0xe0562c, 0.75, [door + s * 2.05, y + 0.5, d], [0.9, 1.1, 0.5]), box(TEAL, [0.7, 0.12, 0.1], [door + s * 0.8, y + 1.05, d + 0.5], [0, 0, s * -0.4]));
    solid.push(box(RED, [0.3, 2.4, 0.3], [door + s * 1.35, 1.2, d + 0.12]));
  }
  solid.push(box(RED, [3, 0.34, 0.34], [door, 2.46, d + 0.14]), ...spread(7, (share) => [box(0xfaf4e4, [0.3, 0.3, 0.12], [door + share * 2.4, 2.18, d + 0.18])]));
  glow.push(...spread(26, (share) => [bulb([share * w * 2, tall + 0.14, d + 0.14], BULB, 0.08)]), ...spread(14, (share) => [bulb([w + 0.14, tall + 0.14, share * d * 2], 0xff8a5a, 0.08)]));
  return { solid, glow };
}

/** A bridge of planks. One that is out stops at a splintered end, with the rest of it in the river. */
export function bridgeParts({ x, z, width, depth, state, decks }) {
  const [cx, solid, glow] = [x + width / 2, [], []];
  for (const deck of decks) {
    for (let i = 0; i < deck.depth * 3; i += 1) {
      const at = deck.z + (i + 0.5) / 3;
      const broken = state === 'out' && i < 3;
      const [wide, off] = broken ? [width * (0.45 + 0.17 * i), (i % 2 ? 1 : -1) * 0.3] : [width + 0.1, 0];
      solid.push(box(i % 2 ? 0x8a6a48 : 0x785a3c, [wide, 0.1, 0.29], [cx + off, 0.05, at], [0, broken ? 0.12 : 0, 0]));
    }
    for (const s of [-1, 1]) {
      const from = state === 'out' ? deck.z + 1.2 : deck.z;
      const to = deck.z + deck.depth;
      for (let at = to - 0.2; at > from; at -= 1.4) solid.push(box(WOOD_DARK, [0.16, 1.1, 0.16], [cx + s * (width / 2 + 0.05), 0.45, at]));
      solid.push(box(WOOD, [0.09, 0.1, to - from], [cx + s * (width / 2 + 0.05), 0.9, (from + to) / 2]));
    }
  }
  if (state === 'out') {
    // The far end of it, the piers that are left, and a plank that nobody went after.
    for (let i = 0; i < 4; i += 1) solid.push(box(0x785a3c, [width * (0.95 - i * 0.18), 0.1, 0.29], [cx + (i % 2 ? 0.25 : -0.2), 0.05, z + 0.2 + i * 0.33], [0, i * 0.05, 0]));
    for (const s of [-1, 1]) for (const at of [z + 2.4, z + 4.4]) solid.push(rod(WOOD_DARK, 0.15, 1.2, [cx + s * 1.2, -0.05 + s * 0.12, at], [0.12 * s, 0, 0.1]));
    solid.push(box(0x8a6a48, [2.1, 0.09, 0.3], [cx + 2.6, -0.03, z + 3.4], [0, 0.7, 0.05]), box(0x785a3c, [1.5, 0.09, 0.28], [cx - 2.2, -0.03, z + 2.8], [0, -0.4, 0]));
    // A barrier across the end that can be walked on to.
    const at = z + 6.1;
    for (const s of [-1, 1]) solid.push(box(WOOD_DARK, [0.12, 1, 0.12], [cx + s * 1.1, 0.5, at]));
    solid.push(...spread(6, (share, i) => [box(i % 2 ? CREAM : RED, [2.6 / 6, 0.24, 0.08], [cx + share * 2.6, 0.85, at])]));
    glow.push(ball(0xff7a2a, 0.12, [cx - 1.1, 1.1, at]), ball(0xff7a2a, 0.12, [cx + 1.1, 1.1, at]));
  }
  return { solid, glow };
}

/** What is in sight and out of reach, by kind. */
export const SIGHTS = {
  crate: () => ({
    solid: [box(0x6a4a9c, [0.9, 0.55, 0.62], [0, 0.28, 0]), box(0x7a58b0, [0.94, 0.2, 0.66], [0, 0.63, 0]), ...[-0.3, 0.3].map((x) => box(GOLD, [0.09, 0.76, 0.7], [x, 0.38, 0])), box(GOLD, [0.2, 0.22, 0.06], [0, 0.5, 0.34])],
    glow: [box(0xffe28a, [0.96, 0.04, 0.68], [0, 0.53, 0]), bulb([0, 1.35, 0], 0xffe28a, 0.12)],
  }),
  /** A door in the rock with no hill road to it, and what fell in front. */
  cliffDoor: () => ({
    solid: [
      box(STONE_DARK, [3, 2.9, 0.5], [0, 1.45, -0.55]), ...[-1, 1].map((s) => box(STONE, [0.42, 2.5, 0.5], [s * 0.95, 1.25, -0.2])), box(STONE, [2.4, 0.44, 0.54], [0, 2.6, -0.2]),
      box(0x39404e, [1.5, 2.3, 0.14], [0, 1.15, -0.25]), ...[0.55, 1.75].map((y) => box(0x20242e, [1.5, 0.16, 0.06], [0, y, -0.16])), box(0x20242e, [0.08, 2.3, 0.06], [0, 1.15, -0.16]),
    ],
    glow: [paint(new THREE.TorusGeometry(0.24, 0.05, 6, 12), 0x8a7dff, [0, 1.2, -0.1]), box(0x8a7dff, [1.3, 0.04, 0.03], [0, 2.34, -0.15])],
  }),
  soldSign: () => ({
    solid: [
      ...[-0.8, 0.8].map((x) => box(WOOD, [0.12, 2.1, 0.12], [x, 1.05, 0])), box(CREAM, [2.1, 1.1, 0.1], [0, 1.6, 0.05]), box(0x2f6a5a, [2.1, 0.26, 0.04], [0, 2.02, 0.11]),
      ...letters('SOLD', RED, [0, 1.52, 0.12], 0.36, 0.14),
    ],
    glow: [],
  }),
};

/** Capital letters out of boxes, for the very few words that have to be read from the road. */
function letters(word, color, [x, y, z], size, turn = 0) {
  const GLYPHS = {
    S: ['111', '100', '111', '001', '111'], O: ['111', '101', '101', '101', '111'], L: ['100', '100', '100', '100', '111'], D: ['110', '101', '101', '101', '110'],
  };
  const dot = size / 3;
  const parts = [...word].flatMap((letter, n) => GLYPHS[letter].flatMap((row, j) => [...row].flatMap((on, i) => (on === '1'
    ? [box(color, [dot * 1.02, dot * 1.02, 0.03], [(n - (word.length - 1) / 2) * size * 1.3 + (i - 1) * dot, (2 - j) * dot, 0])] : []))));
  for (const part of parts) part.rotateZ(turn).translate(x, y, z);
  return parts;
}
