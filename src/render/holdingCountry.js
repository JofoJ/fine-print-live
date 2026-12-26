// What Makeshift is built of, and what the village has put up since: houses of flats, of road cases and of
// lighting rig, the stakes with bunting that go round what is theirs, and the light in the far field.
// Each building is { solid, glow } about its own middle, with its front to +z and its side to +x.

import * as THREE from 'three';
import {
  BULB, CREAM, GOLD, LIT, STONE, WOOD, WOOD_DARK, all, bulb, chimney, door, faces, isLit, pane, spread,
} from './buildingBits.js';
import { setLampHead } from './holdingFurniture.js';
import { ball, box, cone, paint, rod } from './paint.js';

const BLACK = 0x2b2c36;
const SILVER = 0xa9b0ba;
const CANVAS = 0xd8c8a0;
const THATCH = 0xc49a4c;
const THATCH_DARK = 0xa67c38;
const SKY = 0x7ab0cc;
export const PENNANTS = [0xe8604a, 0xf4ead2, 0x3f9a8c, 0xf0c04a, 0x5a78b4];

/** Thatch, on whatever it could be got to stay on: a ridge from west to east, with a hem that has been cut by eye. */
const thatch = ({ width, depth, y, rise, over = 0.3 }) => {
  const slope = Math.atan2(rise, depth / 2);
  const long = Math.hypot(rise, depth / 2) + over;
  return [
    ...[-1, 1].flatMap((side) => spread(3, (share, i) => {
      const down = (share + 0.5) * long;
      return [box(i % 2 ? THATCH_DARK : THATCH, [width + over * 2 - (2 - i) * 0.1, 0.22, long / 3 + 0.06], [0, y + rise - Math.sin(slope) * down + 0.05 * (2 - i), side * Math.cos(slope) * down], [side * slope, 0, 0])];
    })),
    ...spread(Math.round(width * 1.6), (share, i) => [box(THATCH_DARK, [0.3, 0.2 + (i % 3) * 0.06, 0.1], [share * (width + over), y + rise - Math.sin(slope) * long - 0.04, Math.cos(slope) * long], [slope, 0, 0])]),
    box(THATCH_DARK, [width + over * 2, 0.2, 0.36], [0, y + rise + 0.1, 0]), ...spread(5, (share) => [box(WOOD, [0.05, 0.05, 0.6], [share * width, y + rise + 0.2, 0], [0, 0.5, 0])]),
    // The ends of it, in canvas.
    ...[-1, 1].map((side) => {
      const x = (side * width) / 2;
      const [a, b, top] = [[x, y, depth / 2], [x, y, -depth / 2], [x, y + rise, 0]];
      return faces(CANVAS, [side > 0 ? [a, b, top] : [b, a, top]]);
    }),
  ];
};

/** The back of a flat: canvas on a frame, with a brace, and a number that says which scene it was. */
const flatBack = (width, tall, [x, y, z], side = false) => {
  const at = (a, up, out) => (side ? [x + out, y + up, z + a] : [x + a, y + up, z + out]);
  const size = (w, h, thick) => (side ? [thick, h, w] : [w, h, thick]);
  return [
    box(CANVAS, size(width - 0.06, tall, 0.06), at(0, tall / 2, 0)), ...[-1, 1].map((s) => box(WOOD, size(0.09, tall, 0.05), at(s * (width / 2 - 0.08), tall / 2, 0.05))),
    ...[0.05, 0.5, 0.96].map((share) => box(WOOD, size(width - 0.1, 0.09, 0.05), at(0, tall * share, 0.05))),
    box(WOOD_DARK, size(0.34, 0.05, 0.02), at(width * 0.2, tall * 0.75, 0.05)),
  ];
};
/** The front of one: whatever it was painted as. */
const flatFront = (n, width, tall, [x, y, z]) => {
  const at = (a, up, out) => [x + a, y + up, z + out];
  if (n % 3 === 0) return [ // a sky
    box(SKY, [width - 0.05, tall, 0.06], at(0, tall / 2, 0)), ...[[-0.2, 0.75, 0.3], [0.22, 0.6, 0.24]].map(([a, up, size]) => ball(0xf2f4f0, size, at(a * width, up * tall, 0.02), [1.6, 0.7, 0.12])), box(0x7aa85a, [width - 0.05, tall * 0.2, 0.07], at(0, tall * 0.1, 0.003)),
  ];
  if (n % 3 === 1) return [ // somebody's drawing room, with stripes
    box(0xc8a0a0, [width - 0.05, tall, 0.06], at(0, tall / 2, 0)), ...spread(Math.round(width * 3), (share) => [box(0xb07880, [0.07, tall, 0.02], at(share * width, tall / 2, 0.03))]), box(CREAM, [width - 0.05, 0.12, 0.09], at(0, tall * 0.36, 0.01)),
  ];
  return [ // a castle, for a child's part
    box(0x9a9aa4, [width - 0.05, tall, 0.06], at(0, tall / 2, 0)), ...spread(4, (share, i) => spread(3, (up, j) => [box((i + j) % 2 ? 0x84848e : 0xaeaeb8, [width / 4.6, tall / 3.8, 0.02], at((share + (j % 2 ? 0.05 : -0.05)) * width * 0.92, (up + 0.5) * tall, 0.03))])),
  ];
};
const truss = (long, [x, y, z], along = 'x', color = SILVER) => {
  const turned = (a, up, out) => (along === 'x' ? [x + a, y + up, z + out] : along === 'z' ? [x + out, y + up, z + a] : [x + up, y + a, z + out]);
  const turn = { x: [0, 0, Math.PI / 2], z: [Math.PI / 2, 0, 0], y: [0, 0, 0] }[along];
  const n = Math.max(2, Math.round(long / 0.5));
  return [
    ...[[0.13, 0.13], [0.13, -0.13], [-0.13, 0.13], [-0.13, -0.13]].map(([a, b]) => rod(color, 0.025, long, turned(0, a, b), turn)),
    ...spread(n, (share, i) => {
      const lean = (i % 2 ? 1 : -1) * 0.5;
      const size = along === 'x' ? [0.03, 0.3, 0.02] : along === 'z' ? [0.02, 0.3, 0.03] : [0.3, 0.03, 0.02];
      return [box(color, size, turned(share * long, 0, 0.13), along === 'x' ? [0, 0, lean] : along === 'z' ? [lean, 0, 0] : [0, 0, lean])];
    }),
  ];
};
const cased = (color, [w, h, d], [x, y, z]) => [
  box(color, [w, h, d], [x, y, z]), ...[-1, 1].flatMap((a) => [-1, 1].flatMap((b) => [
    box(SILVER, [w + 0.03, 0.06, 0.06], [x, y + (a * h) / 2, z + (b * d) / 2]), box(SILVER, [0.06, h, 0.06], [x + (a * w) / 2, y, z + (b * d) / 2]), box(SILVER, [0.06, 0.06, d + 0.03], [x + (a * w) / 2, y + (b * h) / 2, z]),
  ])),
  ...[-0.32, 0.32].map((share) => box(SILVER, [0.2, 0.26, 0.05], [x + share * w, y - h * 0.1, z + d / 2 + 0.03])), box(SILVER, [0.05, 0.26, 0.2], [x + w / 2 + 0.03, y - h * 0.1, z + d * 0.2]),
];

/** The styles of Makeshift, as countryBuildings.js has the rest: each takes { width, depth, height, n }. */
export const MAKESHIFT_STYLES = {
  /** Three scenes and the back of a fourth, under thatch. Which three depends on who asked first. */
  flats({ width, depth, height, n }) {
    const [w, d] = [width - 0.4, depth - 0.4];
    const many = Math.max(2, Math.round(w / 1.7));
    return all(
      { solid: [box(WOOD_DARK, [w + 0.1, 0.2, d + 0.1], [0, 0.1, 0]), box(0x6a5846, [w - 0.2, height, d - 0.2], [0, height / 2, 0])] },
      { solid: spread(many, (share, i) => flatFront(n + i, w / many, height, [share * w, 0, d / 2])) },
      { solid: spread(Math.max(2, Math.round(d / 1.7)), (share) => flatBack(d / Math.max(2, Math.round(d / 1.7)), height, [w / 2, 0, share * d], true)) },
      { solid: [...thatch({ width: w, depth: d, y: height, rise: 1.35 }), ...door([0x3f7a6a, 0xb8503c, 0x4a6a9a][n % 3], -w * 0.14, d / 2 + 0.05), ...chimney(w * 0.3, height + 0.45, -d * 0.18)] },
      pane({ x: w * 0.24, y: 1.2, z: d / 2 + 0.07, lit: isLit(n, 0) }), pane({ x: w / 2 + 0.09, y: 1.2, z: 0, side: true, lit: isLit(n, 1) }),
      { solid: [rod(WOOD, 0.045, 1.9, [-w / 2 + 0.25, 0.85, d / 2 + 0.42], [0.42, 0, 0]), rod(WOOD, 0.045, 1.9, [w / 2 - 0.25, 0.85, d / 2 + 0.42], [0.42, 0, 0]), ...[-1, 1].map((s) => box(STONE, [0.3, 0.16, 0.26], [s * (w / 2 - 0.25), 0.08, d / 2 + 0.82]))] },
    );
  },
  /** Road cases, two high. Somebody has cut windows in the drummer's. */
  cases({ width, depth, height, n }) {
    const [w, d] = [width - 0.3, depth - 0.3];
    const low = height * 0.62;
    const top = { w: w * 0.62, h: height * 0.62, x: (n % 2 ? 1 : -1) * w * 0.13 };
    const paints = [0x2f3442, 0x3a4c6a, 0x6a3440, 0x345a4e];
    return all(
      { solid: [...cased(paints[n % 4], [w, low, d], [0, low / 2 + 0.12, 0]), ...spread(4, (share) => [ball(BLACK, 0.12, [share * w * 1.1, 0.06, d / 2 - 0.2])])] },
      { solid: [...cased(paints[(n + 1) % 4], [top.w, top.h, d * 0.8], [top.x, low + 0.12 + top.h / 2, -d * 0.05]), ...door([0xd8a23c, 0xb8503c, 0x3f8a7a][n % 3], -w * 0.22, d / 2 + 0.03)] },
      pane({ x: w * 0.2, y: 1.1, z: d / 2 + 0.04, lit: isLit(n, 0) }), pane({ x: top.x, y: low + 0.12 + top.h * 0.5, z: d * 0.35 + 0.04, lit: isLit(n, 1), wide: 0.9, tall: 0.6 }), pane({ x: w / 2 + 0.04, y: 1.1, z: -d * 0.1, side: true, lit: isLit(n, 2) }),
      // A roof garden, a ladder up to it, and the pipe of a stove.
      { solid: [box(0x5a3e2a, [w * 0.3, 0.16, d * 0.6], [-top.x * 2.3, low + 0.22, 0]), ...spread(4, (share, i) => [ball(i % 2 ? 0x6aa04a : 0x4a8040, 0.2, [-top.x * 2.3 + share * w * 0.2, low + 0.4, share * d * 0.4], [1, 0.8, 1])]), rod(BLACK, 0.09, 0.9, [top.x + top.w * 0.3, low + top.h + 0.5, -d * 0.2]), cone(BLACK, 0.17, 0.14, [top.x + top.w * 0.3, low + top.h + 1.0, -d * 0.2])] },
      { solid: [box(CREAM, [0.9, 0.3, 0.04], [top.x, low + top.h * 0.95, d * 0.35 + 0.05], [0, 0, 0.03]), ...spread(3, (share, i) => [box(0x3a3a44, [0.2, 0.05, 0.02], [top.x + share * 0.7, low + top.h * 0.95 + (i % 2) * 0.04, d * 0.35 + 0.08])])] },
      { glow: spread(5, (share) => [bulb([share * w, low + 0.02, d / 2 + 0.12], BULB, 0.07)]) },
    );
  },
  /** A lighting rig with a cloth over it. It is the only house in the realm that can be flown out. */
  rig({ width, depth, height, n }) {
    const [w, d] = [width - 0.5, depth - 0.5];
    const lamps = spread(Math.max(3, Math.round(w / 1.2)), (share, i) => [{ x: share * w * 0.92, i }]);
    const cloth = [0xb8503c, 0x4a6a9a, 0x3f7a6a][n % 3];
    const eave = height - 0.2;
    return all(
      { solid: [...[-1, 1].flatMap((x) => [-1, 1].flatMap((z) => truss(height, [(x * w) / 2, height / 2, (z * d) / 2], 'y'))), ...truss(w, [0, height, d / 2]), ...truss(w, [0, height, -d / 2]), ...truss(d, [w / 2, height, 0], 'z')] },
      { solid: [box(0x5a4636, [w - 0.4, 0.2, d - 0.4], [0, 0.1, 0]), box(0xe4d8b8, [w - 0.35, eave, d - 0.35], [0, eave / 2, 0]), ...spread(Math.round(w * 2), (share, i) => [box(i % 2 ? 0xd8c8a4 : 0xeee4c8, [w / Math.round(w * 2), eave, 0.07], [share * (w - 0.4), eave / 2, d / 2 - 0.17 + (i % 2) * 0.03])])] },
      // The cloth, thrown over the top of it and roped.
      { solid: [faces(cloth, [[[-w / 2 - 0.2, height + 0.2, d / 2 + 0.25], [w / 2 + 0.2, height + 0.2, d / 2 + 0.25], [w / 2 - 0.3, height + 1.1, 0]], [[-w / 2 - 0.2, height + 0.2, d / 2 + 0.25], [w / 2 - 0.3, height + 1.1, 0], [-w / 2 + 0.3, height + 1.1, 0]], [[w / 2 + 0.2, height + 0.2, -d / 2 - 0.25], [-w / 2 - 0.2, height + 0.2, -d / 2 - 0.25], [-w / 2 + 0.3, height + 1.1, 0]], [[w / 2 + 0.2, height + 0.2, -d / 2 - 0.25], [-w / 2 + 0.3, height + 1.1, 0], [w / 2 - 0.3, height + 1.1, 0]]]), faces(new THREE.Color(cloth).multiplyScalar(0.8).getHex(), [[[w / 2 + 0.2, height + 0.2, d / 2 + 0.25], [w / 2 + 0.2, height + 0.2, -d / 2 - 0.25], [w / 2 - 0.3, height + 1.1, 0]], [[-w / 2 - 0.2, height + 0.2, -d / 2 - 0.25], [-w / 2 - 0.2, height + 0.2, d / 2 + 0.25], [-w / 2 + 0.3, height + 1.1, 0]]]), ...spread(Math.round(w * 1.5), (share) => [faces(GOLD, [[[share * w - 0.2, height + 0.22, d / 2 + 0.27], [share * w, height - 0.12, d / 2 + 0.27], [share * w + 0.2, height + 0.22, d / 2 + 0.27]]])])] },
      { solid: door([0x5a7a3c, 0x8a3a4c, 0xd8a23c][n % 3], w * 0.18, d / 2 - 0.08) }, pane({ x: -w * 0.24, y: 1.2, z: d / 2 - 0.08, lit: isLit(n, 0), wide: 0.9 }), pane({ x: w / 2 - 0.12, y: 1.2, z: 0, side: true, lit: isLit(n, 1) }),
      ...lamps.map(({ x }) => setLampHead([x, height - 0.32, d / 2 + 0.2], 0.9, 0.9)),
    );
  },
  /** A bandstand of scaffolding that somebody has moved into the inside of: the way in to Makeshift, and where its post goes. */
  gantry({ width, depth, height, n }) {
    const [w, d] = [width - 0.4, depth - 0.4];
    return all(
      { solid: [...[-1, 1].flatMap((x) => [-1, 1].flatMap((z) => truss(height + 0.8, [(x * w) / 2, (height + 0.8) / 2, (z * d) / 2], 'y'))), ...truss(w, [0, height + 0.8, d / 2]), ...truss(w, [0, height + 0.8, -d / 2]), box(WOOD, [w, 0.12, d], [0, height * 0.62, 0])] },
      { solid: [...cased([0x3a4c6a, 0x6a3440][n % 2], [w * 0.7, height * 0.56, d * 0.8], [0, height * 0.28 + 0.03, 0]), ...door(0x3f8a7a, 0, d * 0.4 + 0.03), ...spread(6, (share) => [box(WOOD_DARK, [0.07, 0.7, 0.07], [share * w * 1.1, height * 0.62 + 0.4, d / 2])]), box(WOOD, [w, 0.08, 0.08], [0, height * 0.62 + 0.76, d / 2])] },
      { solid: [box(BLACK, [w * 0.72, 0.62, 0.1], [0, height + 0.8, d / 2 + 0.2]), ball(0x8a5a3a, 0.24, [w * 0.24, height * 0.62 + 0.3, 0], [1, 1, 1]), cone(0x4a8040, 0.34, 0.9, [w * 0.24, height * 0.62 + 0.9, 0])] },
      { glow: [...spread(Math.round(w * 2), (share) => [bulb([share * w * 0.7, height + 1.08, d / 2 + 0.27], BULB, 0.07), bulb([share * w * 0.7, height + 0.52, d / 2 + 0.27], BULB, 0.07)]), box(LIT, [w * 0.5, 0.1, 0.02], [0, height + 0.9, d / 2 + 0.26]), box(LIT, [w * 0.36, 0.1, 0.02], [0, height + 0.7, d / 2 + 0.26])] },
    );
  },
};

/** Pennants on a line from one point to another, hanging `sag` in the middle: a list of parts. */
export function pennants([x1, y1, z1], [x2, y2, z2], sag, rng = 0) {
  const long = Math.hypot(x2 - x1, z2 - z1);
  const count = Math.max(2, Math.round(long / 0.5));
  const turn = -Math.atan2(z2 - z1, x2 - x1);
  const at = (t) => [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t - sag * 4 * t * (1 - t), z1 + (z2 - z1) * t];
  return Array.from({ length: count }, (_, i) => {
    const [a, b, middle] = [at(i / count), at((i + 1) / count), at((i + 0.5) / count)];
    const flag = new THREE.ConeGeometry(0.17, 0.32, 3, 1).scale(1, 1, 0.1).rotateX(Math.PI);
    return [
      box(0x6a5a44, [Math.hypot(long / count, b[1] - a[1]) + 0.01, 0.016, 0.016], middle, [0, turn, Math.atan2(b[1] - a[1], long / count)]),
      paint(flag, PENNANTS[(i + rng) % 5], [middle[0], middle[1] - 0.17, middle[2]], [0.12 * ((i % 3) - 1), turn, 0]),
    ];
  }).flat();
}

/** In place of the survey line: the villagers' own stakes, all of different woods, with bunting. It says the same thing and means it kindly. */
export function buntingLine({ line }) {
  const solid = [];
  line.forEach(({ x1, z1, x2, z2, side }, n) => {
    const out = { north: [0, -0.35], south: [0, 0.35], west: [-0.35, 0], east: [0.35, 0] }[side];
    const long = Math.hypot(x2 - x1, z2 - z1);
    const posts = Math.max(1, Math.round(long / 2.8));
    const at = (t) => [x1 + (x2 - x1) * t + out[0], z1 + (z2 - z1) * t + out[1]];
    for (let i = 0; i <= posts; i += 1) {
      const [x, z] = at(i / posts);
      const lean = (((i + n) * 7) % 5 - 2) * 0.035;
      const tall = 1.15 + ((i * 3 + n) % 4) * 0.06;
      solid.push(box([0x9a7048, 0xb08a5c, 0x7c5a3c, 0xc4a676][(i + n) % 4], [0.1, tall, 0.1], [x, tall / 2, z], [lean, i, lean]), ball(PENNANTS[(i + n) % 5], 0.075, [x, tall + 0.03, z]));
      if (i === 0) continue;
      const [px, pz] = at((i - 1) / posts);
      solid.push(...pennants([px, 1.12, pz], [x, 1.12, z], 0.13, i + n));
    }
  });
  return { solid, glow: [] };
}

/**
 * In sight for Floor 15: a landing light, let into the far field, for something that has not said when.
 * Somebody has been sent to sweep it, and has nearly done.
 */
export const landingLight = () => ({
  solid: [
    paint(new THREE.CylinderGeometry(1.5, 1.7, 0.16, 20), 0x5a5c66, [0, 0.08, 0]), paint(new THREE.TorusGeometry(1.2, 0.09, 6, 24), 0xe8b83c, [0, 0.18, 0], [-Math.PI / 2, 0, 0]),
    ...spread(8, (share) => { const turn = share * Math.PI * 2; return [box(0x3a3c46, [0.12, 0.05, 0.5], [Math.sin(turn) * 0.78, 0.19, Math.cos(turn) * 0.78], [0, turn, 0])]; }),
    // The sweeper: a coat, a hat, and a broom with most of a field on it.
    paint(new THREE.CylinderGeometry(0.17, 0.32, 0.95, 10), 0x4a6a8a, [1.95, 0.6, 0.5], [0, 0, 0.12]), ball(0xd8a888, 0.17, [1.88, 1.22, 0.5]), paint(new THREE.CylinderGeometry(0.34, 0.36, 0.04, 14), 0xdcb860, [1.87, 1.33, 0.5], [0, 0, 0.1]), paint(new THREE.CylinderGeometry(0.15, 0.18, 0.16, 12), 0xdcb860, [1.86, 1.41, 0.5], [0, 0, 0.1]),
    rod(0x4a6a8a, 0.06, 0.5, [1.72, 0.92, 0.42], [0, 0, 1.1]), rod(WOOD, 0.03, 1.6, [1.42, 0.8, 0.4], [0.1, 0, -0.5]), box(0xdcb860, [0.4, 0.26, 0.16], [1.05, 0.22, 0.34], [0, 0.2, -0.5]),
    ...spread(5, (share, i) => [ball(0xa88a4a, 0.14 + (i % 2) * 0.05, [0.3 + share * 1.8, 0.16, 1.7 + Math.sin(i * 2) * 0.2], [1.4, 0.6, 1])]),
    ...[[-4.6, 0], [4.6, -0.3], [-9, 0.2]].flatMap(([x, z]) => [paint(new THREE.CylinderGeometry(0.34, 0.42, 0.16, 12), 0x5a5c66, [x, 0.08, z]), ball(0x7aa85a, 0.26, [x + 0.2, 0.18, z], [1.2, 0.7, 1])]),
  ],
  glow: [
    paint(new THREE.CylinderGeometry(1.06, 1.06, 0.06, 20), 0xe8fbff, [0, 0.17, 0]), ...spread(6, (share) => { const turn = share * Math.PI * 2; return [ball(0x8ae8ff, 0.09, [Math.sin(turn) * 1.38, 0.2, Math.cos(turn) * 1.38])]; }),
    ...[-4.6, 4.6].map((x) => ball(0x8ae8ff, 0.12, [x, 0.2, 0])),
  ],
});
