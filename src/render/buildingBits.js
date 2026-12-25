// What the houses of a world are made of: walls, roofs, doors and windows, each about its own
// middle with its front to +z and its side to +x.

import * as THREE from 'three';
import { ball, box, paint, rod } from './paint.js';

export const CREAM = 0xeadfc2;
export const RED = 0xb8323a;
export const GOLD = 0xd8a23c;
export const TEAL = 0x2f9a9c;
export const PURPLE = 0x5a4a9c;
export const WOOD = 0x8f6b46;
export const WOOD_DARK = 0x4a3526;
export const STONE = 0x8d8a92;
export const STONE_DARK = 0x5d5a66;
export const BULB = 0xffd27a;
export const LIT = 0xffb75a; // a window with somebody in

export const spread = (count, part) => Array.from({ length: count }, (_, i) => part((i + 0.5) / count - 0.5, i)).flat();

/** A small light, of which there are hundreds. */
export const bulb = (at, color = BULB, size = 0.06) => paint(new THREE.OctahedronGeometry(size), color, at);

/** Flat sides through corners, each [x, y, z], wound so that they face out and up. */
export function faces(color, triangles) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(triangles.flat(2), 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(triangles.length * 6), 2));
  geometry.computeVertexNormals();
  return geometry.setIndex([...Array(triangles.length * 3).keys()]) && paint(geometry, color, [0, 0, 0]);
}

/** A roof with its ridge from west to east, and the wall under each end of it. */
export function gable(roof, wall, { width, depth, y, rise, over = 0.35 }) {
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
export function pane({ x, y, z, side = false, wide = 0.7, tall = 0.8, lit = true }) {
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

export const door = (color, x, z) => [
  box(WOOD_DARK, [1.06, 1.76, 0.08], [x, 0.88, z]), box(color, [0.86, 1.62, 0.06], [x, 0.83, z + 0.05]),
  ...[0.5, 1.15].map((y) => box(new THREE.Color(color).multiplyScalar(0.7).getHex(), [0.6, 0.4, 0.03], [x, y, z + 0.09])),
  ball(GOLD, 0.05, [x + 0.3, 0.85, z + 0.12]), box(STONE, [1.2, 0.14, 0.5], [x, 0.07, z + 0.2]),
];

/** Posts and rails showing in a plastered front and side. */
export const timbers = (width, depth, y, tall) => [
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

export const chimney = (x, y, z) => [box(0x7a4a40, [0.6, 1.3, 0.6], [x, y + 0.5, z]), box(STONE_DARK, [0.72, 0.14, 0.72], [x, y + 1.15, z]), rod(0x9a5a48, 0.14, 0.3, [x, y + 1.35, z])];

/** An awning in stripes over a front. */
export const awning = (width, y, z, color, x = 0) => spread(Math.round(width * 2.4), (share, i) => [
  box(i % 2 ? CREAM : color, [width / Math.round(width * 2.4), 0.05, 0.9], [x + share * width, y, z + 0.38], [0.42, 0, 0]),
  box(i % 2 ? CREAM : color, [width / Math.round(width * 2.4), 0.18, 0.04], [x + share * width, y - 0.27, z + 0.79]),
]);

/** Which of the windows are lit, the same each time. */
export const isLit = (n, i) => (n * 7 + i * 5) % 4 !== 0;

export const all = (...pieces) => ({ solid: pieces.flatMap(({ solid }) => solid ?? []), glow: pieces.flatMap(({ glow }) => glow ?? []) });
