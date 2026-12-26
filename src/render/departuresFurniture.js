// The furniture of Departures. What is over one tile stands round the middle of all it covers.

import * as THREE from 'three';
import { ball, box, cone, paint, rod } from './paint.js';

const WHITE = 0xe4eaf0;
const PANEL = 0xb4c0cc;
const STEEL = 0x7e8c9a;
const DARK = 0x2c3644;
const BLACK = 0x12161f;
const CYAN = 0x58e8ff;
const AMBER = 0xffb648;
const TEAL = 0x2f8c94;
const CASES = [0x3a6ea8, 0xb84a3e, 0x4a8a5c, 0xc8923a, 0x6e4a8c, 0x2f8c94, 0x8c5a3a];

const disc = (color, top, bottom, height, at, sides = 20) => paint(new THREE.CylinderGeometry(top, bottom, height, sides), color, at);
const ring = (color, radius, thick, at, turn = [Math.PI / 2, 0, 0], sides = 28) => paint(new THREE.TorusGeometry(radius, thick, 6, sides), color, at, turn);
const line = (count, part) => Array.from({ length: count }, (_, i) => part(i, (i + 0.5) / count - 0.5)).flat();
const round = (count, part) => Array.from({ length: count }, (_, i) => part((i / count) * Math.PI * 2, i)).flat();

/** A case standing up, with its handle and its corners. */
const suitcase = (n, [x, y, z], turn = 0, [wide, tall, deep] = [0.44, 0.52, 0.22]) => {
  const at = (dx, dy) => [x + dx * Math.cos(turn), y + dy, z - dx * Math.sin(turn)];
  return [
    box(CASES[n % CASES.length], [wide, tall, deep], at(0, tall / 2), [0, turn, 0]), box(DARK, [wide + 0.02, 0.03, deep + 0.02], at(0, tall * 0.5), [0, turn, 0]),
    box(DARK, [wide * 0.4, 0.05, 0.05], at(0, tall + 0.045), [0, turn, 0]), box(n % 3 ? 0xf0e4c4 : AMBER, [0.1, 0.13, 0.012], [x + Math.sin(turn) * (deep / 2 + 0.006), y + tall * 0.72, z + Math.cos(turn) * (deep / 2 + 0.006)], [0, turn, 0]),
  ];
};

export const DEPARTURES_SHAPES = {
  checkInDesk: (n) => ({
    solid: [
      box(WHITE, [2.84, 0.92, 0.7], [0, 0.46, 0]), box(DARK, [2.96, 0.07, 0.88], [0, 0.96, 0]), box(DARK, [2.88, 0.12, 0.76], [0, 0.06, 0]), box(TEAL, [2.86, 0.16, 0.72], [0, 0.72, 0]),
      ...[-0.8, 0.8].flatMap((x) => [box(BLACK, [0.56, 0.36, 0.05], [x, 1.26, -0.06], [-0.14, 0, 0]), rod(STEEL, 0.03, 0.2, [x, 1.06, -0.08])]),
      ...suitcase(n, [0.05, 1.0, 0.06], 0.3, [0.42, 0.3, 0.2]), box(STEEL, [0.62, 0.05, 0.62], [0.05, 0.99, 0.04]),
    ],
    glow: [...[-0.8, 0.8].map((x) => box(CYAN, [0.48, 0.28, 0.01], [x, 1.26, -0.028], [-0.14, 0, 0])), box(CYAN, [2.7, 0.025, 0.02], [0, 0.86, 0.36]), box(CYAN, [2.7, 0.025, 0.02], [0, 0.14, 0.385])],
  }),
  queueRope: () => ({
    solid: [
      rod(0x9aa6b2, 0.028, 0.92, [0, 0.46, 0]), disc(DARK, 0.13, 0.16, 0.04, [0, 0.02, 0]), rod(DARK, 0.05, 0.1, [0, 0.94, 0]),
      ...[-0.25, 0.25].map((x) => box(TEAL, [0.5, 0.07, 0.015], [x, 0.86, 0])),
    ],
    glow: [ball(AMBER, 0.022, [0, 1.0, 0])],
  }),
  boltedSeats: (n) => ({
    solid: [
      box(STEEL, [1.84, 0.07, 0.1], [0, 0.34, 0]), ...[-0.7, 0.7].flatMap((x) => [rod(STEEL, 0.04, 0.34, [x, 0.17, 0]), box(DARK, [0.12, 0.04, 0.5], [x, 0.02, 0])]),
      ...[-0.61, 0, 0.61].flatMap((x, i) => [box((n + i) % 4 === 1 ? 0x35506e : 0x2c4460, [0.54, 0.08, 0.5], [x, 0.42, 0.04]), box(0x35506e, [0.54, 0.5, 0.07], [x, 0.72, -0.24], [-0.16, 0, 0])]),
      ...[-0.92, -0.305, 0.305, 0.92].map((x) => box(STEEL, [0.04, 0.05, 0.4], [x, 0.62, 0])), ...(n % 3 === 0 ? suitcase(n, [0.61, 0.46, 0.04], 0.2, [0.36, 0.3, 0.18]) : []), ...(n % 3 === 1 ? [box(0xf0ecdc, [0.3, 0.02, 0.22], [-0.61, 0.47, 0.06], [0, 0.4, 0])] : []),
    ],
    glow: [],
  }),
  bodyScanner: () => ({
    solid: [
      disc(DARK, 0.8, 0.86, 0.1, [0, 0.05, 0], 28), disc(WHITE, 0.82, 0.8, 0.16, [0, 2.24, 0], 28), disc(DARK, 0.6, 0.7, 0.12, [0, 2.38, 0], 28),
      ...[Math.PI / 4, -Math.PI * 0.75].flatMap((turn) => [-0.36, -0.12, 0.12, 0.36].map((by) => box(WHITE, [0.2, 2.06, 0.08], [Math.sin(turn + by) * 0.74, 1.14, Math.cos(turn + by) * 0.74], [0, turn + by, 0]))),
      ...[-0.13, 0.13].map((x) => box(AMBER, [0.12, 0.012, 0.3], [x, 0.11, 0.05])),
    ],
    glow: [ring(CYAN, 0.66, 0.02, [0, 2.14, 0]), ring(CYAN, 0.66, 0.02, [0, 0.12, 0]), box(CYAN, [0.03, 1.9, 0.03], [0.5, 1.12, -0.42]), box(CYAN, [0.03, 1.9, 0.03], [-0.5, 1.12, 0.42])],
  }),
  luggageScanner: (n) => ({
    solid: [
      box(STEEL, [2.84, 0.5, 0.8], [0, 0.29, 0]), box(BLACK, [2.84, 0.04, 0.6], [0, 0.56, 0]), box(DARK, [2.86, 0.08, 0.84], [0, 0.04, 0]),
      box(WHITE, [1.2, 0.76, 0.86], [0, 0.94, 0]), box(DARK, [1.24, 0.1, 0.9], [0, 1.34, 0]), box(BLACK, [1.22, 0.5, 0.56], [0, 0.82, 0]), box(BLACK, [0.4, 0.28, 0.05], [0.24, 1.56, 0.1], [-0.2, 0, 0]),
      ...suitcase(n + 2, [-1.02, 0.58, 0], 1.5, [0.4, 0.34, 0.2]), ...suitcase(n + 4, [1.05, 0.58, 0], 1.6, [0.36, 0.28, 0.22]),
    ],
    glow: [box(0x8effa0, [0.34, 0.22, 0.01], [0.24, 1.56, 0.132], [-0.2, 0, 0]), box(AMBER, [0.3, 0.06, 0.01], [-0.34, 1.16, 0.436]), box(0xff5a4a, [0.06, 0.06, 0.01], [-0.06, 1.16, 0.436])],
  }),
  dutyShelf: (n) => ({
    solid: [
      box(WHITE, [1, 2, 0.05], [0, 1, 0]), box(DARK, [1, 0.12, 0.5], [0, 0.06, 0]), box(DARK, [1.02, 0.08, 0.52], [0, 2.02, 0]), ...[0.5, 0.98, 1.46].map((y) => box(PANEL, [0.98, 0.03, 0.46], [0, y, 0])),
      ...[-1, 1].flatMap((side) => [0.14, 0.52, 1.0, 1.48].flatMap((y, row) => line(5, (i, share) => {
        const color = [0x9a3a6a, 0xd8a83a, 0x3a8a7a, 0x4a6ab8, 0xb8503a, 0x7a5aa8][(i * 2 + row + n) % 6];
        const at = [share * 0.92, y, side * 0.14];
        return (i + row + n) % 3 === 0 ? [box(color, [0.13, 0.2, 0.13], [at[0], y + 0.1, at[2]])] : [rod(color, 0.05, 0.18, [at[0], y + 0.09, at[2]]), rod(BLACK, 0.02, 0.09, [at[0], y + 0.22, at[2]])];
      }))),
    ],
    glow: [-1, 1].flatMap((side) => [0.485, 0.965, 1.445].map((y) => box(AMBER, [0.94, 0.012, 0.012], [0, y, side * 0.232]))),
  }),
  spacePlant: (n) => ({
    solid: [
      disc(WHITE, 0.36, 0.28, 0.44, [0, 0.22, 0]), disc(0x3a2c26, 0.32, 0.32, 0.02, [0, 0.445, 0]),
      ...round(7, (turn, i) => [paint(new THREE.ConeGeometry(0.09, 0.8, 5).scale(1, 1, 0.35), i % 2 ? 0x3f9a7a : 0x57b87c, [Math.sin(turn + n) * 0.2, 0.78, Math.cos(turn + n) * 0.2], [Math.cos(turn + n) * 0.5, turn + n, -Math.sin(turn + n) * 0.5])]),
      rod(0x57b87c, 0.03, 0.9, [0, 0.9, 0]),
    ],
    glow: [ball(0xd8a0ff, 0.1, [0, 1.38, 0], [1, 1.3, 1]), ...round(3, (turn) => [ball(0xa0ffd0, 0.04, [Math.sin(turn) * 0.16, 1.2, Math.cos(turn) * 0.16])]), ring(CYAN, 0.35, 0.012, [0, 0.42, 0])],
  }),
  departuresBoard: () => ({
    solid: [
      ...[-1.2, 1.2].map((x) => box(STEEL, [0.12, 1.4, 0.16], [x, 0.7, 0])), box(BLACK, [2.8, 1.3, 0.2], [0, 1.7, 0]), box(STEEL, [2.86, 0.06, 0.26], [0, 2.38, 0]), box(STEEL, [2.86, 0.06, 0.26], [0, 1.02, 0]),
      ...[-1.2, 1.2].map((x) => box(DARK, [0.4, 0.06, 0.5], [x, 0.03, 0])),
    ],
    glow: [
      box(CYAN, [2.5, 0.05, 0.01], [0, 2.22, 0.105]),
      ...[0, 1, 2, 3, 4].flatMap((row) => [[-1.02, 0.36], [-0.44, 0.6]].map(([x, wide]) => box(0xf0f4ff, [wide * (1 - (row % 3) * 0.14), 0.07, 0.01], [x, 2.05 - row * 0.2, 0.105]))),
      ...[0, 1, 2, 3, 4].map((row) => box(row === 3 ? 0xff5a4a : AMBER, [0.7, 0.08, 0.01], [0.78, 2.05 - row * 0.2, 0.105])),
    ],
  }),
  telescope: () => ({
    solid: [
      disc(DARK, 0.26, 0.32, 0.08, [0, 0.04, 0]), rod(STEEL, 0.07, 1, [0, 0.54, 0]), ball(DARK, 0.12, [0, 1.08, 0]), rod(WHITE, 0.13, 0.62, [0, 1.2, -0.1], [Math.PI / 2 - 0.5, 0, 0]), rod(DARK, 0.15, 0.1, [0, 1.36, -0.36], [Math.PI / 2 - 0.5, 0, 0]),
      rod(DARK, 0.06, 0.16, [0, 1.0, 0.24], [Math.PI / 2 - 0.5, 0, 0]), box(TEAL, [0.2, 0.26, 0.14], [0, 0.78, 0.1]),
    ],
    glow: [box(AMBER, [0.12, 0.03, 0.01], [0, 0.84, 0.176])],
  }),
  // Somewhere a flight was going, with its moons.
  planetModel: () => ({
    solid: [
      disc(DARK, 0.62, 0.76, 0.34, [0, 0.17, 0], 28), ring(STEEL, 0.7, 0.03, [0, 0.36, 0]), ball(0x6a5aa8, 0.56, [0, 1.36, 0]), ...[[0.4, 1.56, 0.26, 0.2], [-0.36, 1.2, 0.36, 0.24], [0.1, 1.74, -0.3, 0.2]].map(([x, y, z, r]) => ball(0x8a7ac8, r, [x, y, z])),
      ring(0xd8c89a, 0.84, 0.035, [0, 1.36, 0], [Math.PI / 2 + 0.36, 0.2, 0]), ball(0xc8d0d8, 0.11, [0.62, 1.94, 0.1]), ball(0xd89a6a, 0.08, [-0.72, 0.94, 0.12]),
    ],
    glow: [ring(CYAN, 0.55, 0.02, [0, 0.36, 0]), paint(new THREE.ConeGeometry(0.42, 0.5, 20, 1, true), 0x3a6a8c, [0, 0.6, 0], [Math.PI, 0, 0])],
  }),
  baggageBelt: (n) => ({
    solid: [
      box(STEEL, [7.9, 0.46, 2.9], [0, 0.23, 0]), box(DARK, [7.96, 0.08, 2.96], [0, 0.5, 0]), box(BLACK, [7.5, 0.05, 2.5], [0, 0.55, 0]), box(STEEL, [5.6, 0.3, 0.9], [0, 0.7, 0]), box(DARK, [5.7, 0.05, 1], [0, 0.87, 0]),
      ...[-2.9, -1.5, 0.3, 1.9, 3.1].flatMap((x, i) => suitcase(n + i, [x, 0.58, 0.9 - (i % 2) * 0.08], i * 0.5 - 0.6)), ...[-3.1, -2, -0.5, 1.2, 2.6].flatMap((x, i) => suitcase(n + i + 3, [x, 0.58, -0.88], 0.4 * i - 0.7)),
      ...[-1.6, 1.6].map((x) => box(STEEL, [0.1, 1.3, 0.1], [x, 1.5, 0])), box(BLACK, [3.7, 0.7, 0.18], [0, 2.3, 0]), box(STEEL, [3.8, 0.05, 0.24], [0, 2.67, 0]),
    ],
    glow: [
      box(AMBER, [7.8, 0.03, 0.02], [0, 0.42, 1.46]), box(AMBER, [0.02, 0.03, 2.8], [3.96, 0.42, 0]),
      box(AMBER, [1.4, 0.1, 0.01], [-0.8, 2.44, 0.1]), box(0xf0f4ff, [1.1, 0.09, 0.01], [1, 2.44, 0.1]), box(0xff5a4a, [2.3, 0.1, 0.01], [-0.3, 2.18, 0.1]),
    ],
  }),
  luggageTrolley: (n) => ({
    solid: [
      box(STEEL, [0.56, 0.05, 0.72], [0, 0.18, 0]), ...[-0.25, 0.25].flatMap((x) => [rod(BLACK, 0.07, 0.05, [x, 0.07, 0.28], [0, 0, Math.PI / 2]), rod(BLACK, 0.07, 0.05, [x, 0.07, -0.28], [0, 0, Math.PI / 2]), rod(STEEL, 0.02, 0.86, [x, 0.6, -0.34])]), rod(TEAL, 0.03, 0.56, [0, 1.02, -0.34], [0, 0, Math.PI / 2]),
      ...suitcase(n, [0, 0.2, 0.12], 0.05, [0.5, 0.26, 0.34]), ...suitcase(n + 1, [0.02, 0.46, 0.06], -0.14, [0.44, 0.26, 0.28]), ...suitcase(n + 5, [-0.03, 0.72, 0.02], 0.2, [0.36, 0.22, 0.24]),
    ],
    glow: [],
  }),
  cargoPod: (n) => ({
    solid: [
      box(n % 2 ? 0xc8923a : TEAL, [1.7, 1.5, 1.7], [0, 0.86, 0]), box(DARK, [1.82, 0.12, 1.82], [0, 0.08, 0]), box(DARK, [1.82, 0.1, 1.82], [0, 1.64, 0]),
      ...[-0.86, 0.86].flatMap((x) => [-0.86, 0.86].map((z) => box(STEEL, [0.12, 1.56, 0.12], [x, 0.86, z]))), ...[-0.4, 0, 0.4].flatMap((x) => [box(DARK, [0.05, 1.3, 0.03], [x, 0.86, 0.86]), box(DARK, [0.03, 1.3, 0.05], [0.86, 0.86, x])]),
      box(WHITE, [0.44, 0.3, 0.012], [-0.42, 1.2, 0.885]), cone(0xd83a3a, 0.09, 0.16, [-0.42, 1.2, 0.89]),
    ],
    glow: [box(AMBER, [0.1, 0.06, 0.02], [0.6, 1.4, 0.87])],
  }),
  fuelTank: () => ({
    solid: [
      disc(DARK, 0.42, 0.44, 0.1, [0, 0.05, 0]), disc(WHITE, 0.38, 0.38, 1.5, [0, 0.85, 0]), ball(WHITE, 0.38, [0, 1.6, 0], [1, 0.6, 1]), ...[0.5, 1.2].map((y) => ring(STEEL, 0.385, 0.03, [0, y, 0])),
      box(0xd8503a, [0.3, 0.3, 0.02], [0, 0.86, 0.38]), rod(STEEL, 0.04, 0.3, [0, 1.94, 0]), ring(0xd8503a, 0.1, 0.02, [0, 2.0, 0]),
    ],
    glow: [cone(AMBER, 0.08, 0.14, [0, 0.86, 0.395])],
  }),
  floodlight: () => ({
    solid: [
      disc(DARK, 0.26, 0.34, 0.12, [0, 0.06, 0]), ...[-0.14, 0.14].map((x) => rod(STEEL, 0.035, 2.9, [x, 1.5, 0])), ...[0.5, 1.1, 1.7, 2.3].map((y, i) => box(STEEL, [0.36, 0.03, 0.03], [0, y, 0], [0, 0, i % 2 ? 0.7 : -0.7])),
      box(DARK, [0.66, 0.36, 0.16], [0, 3.0, 0.04], [0.45, 0, 0]),
    ],
    glow: [-0.2, 0, 0.2].map((x) => box(0xe8f8ff, [0.16, 0.26, 0.02], [x, 2.96, 0.13], [0.45, 0, 0])),
  }),
  lightPillar: () => ({
    solid: [disc(DARK, 0.18, 0.22, 0.12, [0, 0.06, 0]), rod(STEEL, 0.07, 2.1, [0, 1.12, 0]), disc(DARK, 0.16, 0.13, 0.1, [0, 2.22, 0])],
    glow: [box(0xd8f6ff, [0.06, 1.7, 0.03], [0, 1.16, 0.065]), box(0xd8f6ff, [0.03, 1.7, 0.06], [0.065, 1.16, 0]), disc(0xd8f6ff, 0.13, 0.13, 0.03, [0, 2.28, 0])],
  }),
  // Everything on the pad is flat: it is only there to be stood on.
  launchPad: () => {
    const flat = (color, inner, outer, y, from = 0, arc = Math.PI * 2) => paint(new THREE.RingGeometry(inner, outer, 48, 1, from, arc), color, [0, y, 0], [-Math.PI / 2, 0, 0]);
    return {
      solid: [
        flat(0x4a5462, 0, 5.4, 0.02), flat(0x5c6878, 3.5, 4.4, 0.026), flat(0x38424e, 0, 1.7, 0.026),
        ...round(12, (turn) => [box(0xd8b23a, [0.34, 0.012, 0.8], [Math.sin(turn) * 4.85, 0.032, Math.cos(turn) * 4.85], [0, turn, 0])]),
        ...[0, 1].flatMap((i) => [box(0xe4eaf0, [0.4, 0.012, 2.3], [i ? 0.75 : -0.75, 0.034, 0])]), box(0xe4eaf0, [1.3, 0.012, 0.4], [0, 0.034, 0]),
      ],
      glow: [flat(CYAN, 5.28, 5.4, 0.036), flat(0x2f8ca0, 3.42, 3.5, 0.036), ...round(16, (turn, i) => [ball(i % 2 ? AMBER : CYAN, 0.075, [Math.sin(turn) * 5.34, 0.05, Math.cos(turn) * 5.34], [1, 0.6, 1])])],
    };
  },
};
