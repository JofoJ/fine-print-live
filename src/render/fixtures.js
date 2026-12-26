// Doors, supply crates and the way down, as painted shapes, for the show's own floors.
// A door runs along +x from its hinge and is 2 m high. A crate and its lid face +z, the
// lid hinged at its back edge. Stairs stand round the origin.

import * as THREE from 'three';
import { ball, box, merged, paint, rod } from './paint.js';

const STEEL = 0x9aa6ac;
const STEEL_DARK = 0x59636b;
const BRASS = 0xc99a3e;
const WHITE = 0xece6d8;
const DARK = 0x15161c;
const THICK = 0.14;

/** Two leaves that move as one, each drawn by `leaf(middle, width)`. */
const leaves = (width, leaf) => [0.25, 0.75].flatMap((share) => leaf((width - 0.1) * share, (width - 0.1) / 2));
/** The same part on both faces of a door. */
const faces = (part) => [part(THICK / 2 + 0.012, 1), part(-THICK / 2 - 0.012, -1)];

const DOORS = {
  office: (width) => ({
    solid: leaves(width, (x, w) => [
      box(0x8d6a48, [w - 0.02, 2, THICK], [x, 1, 0]),
      ...faces((z) => box(STEEL, [w - 0.1, 0.22, 0.02], [x, 0.16, z])),
      ...faces((z) => box(STEEL, [w - 0.2, 0.06, 0.05], [x, 0.98, z])),
      ...faces((z) => box(0xb8d4d8, [0.22, 0.6, 0.02], [x, 1.5, z])),
    ]),
    glow: [],
  }),
  lido: (width) => ({
    solid: leaves(width, (x, w) => [
      box(WHITE, [w - 0.02, 2, THICK], [x, 1, 0]), box(0x24405f, [w - 0.02, 0.5, THICK + 0.01], [x, 0.25, 0]),
      ...faces((z) => box(BRASS, [w - 0.02, 0.04, 0.02], [x, 0.52, z])),
      ...faces((z) => paint(new THREE.TorusGeometry(0.21, 0.045, 6, 16), BRASS, [x, 1.4, z])),
      ...faces((z) => box(BRASS, [0.05, 0.26, 0.06], [x + w * 0.36, 0.98, z])),
    ]),
    glow: leaves(width, (x) => faces((z, way) => (
      paint(new THREE.CircleGeometry(0.19, 16), 0xffc27a, [x, 1.4, z], [0, way > 0 ? 0 : Math.PI, 0])))),
  }),
  fair: (width) => ({
    solid: [
      ...Array.from({ length: 8 }, (_, i) => box(i % 2 ? 0xe8dcc0 : 0xb0282e, [(width - 0.1) / 8, 1.86, THICK - 0.04 * (i % 2)], [((i + 0.5) * (width - 0.1)) / 8, 0.99, 0])),
      box(0x6e4a2e, [width - 0.1, 0.1, THICK + 0.05], [(width - 0.1) / 2, 1.95, 0]), box(0x6e4a2e, [width - 0.1, 0.08, THICK + 0.05], [(width - 0.1) / 2, 0.06, 0]),
    ],
    glow: Array.from({ length: 6 }, (_, i) => ball(0xffd27a, 0.05, [((i + 0.5) * (width - 0.1)) / 6, 1.95, 0.1])),
  }),
  archive: (width) => ({
    solid: leaves(width, (x, w) => [
      box(0x5a3826, [w - 0.02, 2, THICK], [x, 1, 0]),
      ...[0.5, 1.45].flatMap((y) => faces((z) => box(0x7a5036, [w - 0.22, 0.68, 0.02], [x, y, z]))),
      ...faces((z) => box(BRASS, [w - 0.02, 0.05, 0.02], [x, 0.98, z])), ...faces((z) => ball(BRASS, 0.05, [x + w * 0.34, 0.98, z])),
    ]),
    glow: leaves(width, (x) => faces((z, way) => paint(new THREE.CircleGeometry(0.13, 6), 0x4fe0a0, [x, 1.5, z + way * 0.012], [0, way > 0 ? 0 : Math.PI, 0]))),
  }),
  // Two halves that slide, with a light down the middle.
  departures: (width) => ({
    solid: leaves(width, (x, w) => [
      box(0xd4dee8, [w - 0.02, 2, THICK], [x, 1, 0]), box(0x5a6878, [w - 0.02, 0.4, THICK + 0.01], [x, 0.2, 0]), ...faces((z) => box(0x2c3644, [w - 0.3, 0.9, 0.02], [x, 1.3, z])),
      ...faces((z) => box(0xd8b23a, [w - 0.02, 0.07, 0.02], [x, 0.46, z])),
    ]),
    glow: leaves(width, (x, w) => faces((z) => box(0x58e8ff, [w - 0.4, 0.035, 0.02], [x, 0.92, z * 1.05]))),
  }),
  // Oak and iron, with a knocker, and a letter about the knocker.
  estate: (width) => ({
    solid: leaves(width, (x, w) => [
      box(0x7a5232, [w - 0.02, 2, THICK], [x, 1, 0]), ...[-0.25, 0, 0.25].flatMap((by) => faces((z) => box(0x5a3a22, [0.025, 1.9, 0.01], [x + by * w, 1, z]))),
      ...[0.36, 1.64].flatMap((y) => faces((z) => box(0x3a3840, [w - 0.06, 0.09, 0.025], [x, y, z]))), ...faces((z) => paint(new THREE.TorusGeometry(0.09, 0.02, 6, 14), 0xd8a63c, [x, 1.06, z])), ...faces((z) => ball(0xd8a63c, 0.04, [x, 1.16, z])),
    ]),
    glow: leaves(width, (x) => faces((z, way) => paint(new THREE.CircleGeometry(0.09, 4), 0xc08aff, [x, 1.38, z + way * 0.014], [0, way > 0 ? 0 : Math.PI, 0]))),
  }),
  // Swollen shut twice a day. There is a ring to pull, and a line that shows how far up it has been.
  undertow: (width) => ({
    solid: leaves(width, (x, w) => [
      box(0x5a6a58, [w - 0.02, 2, THICK], [x, 1, 0]), box(0x3a4e40, [w - 0.02, 0.62, THICK + 0.01], [x, 0.31, 0]), ...[-0.28, 0, 0.28].flatMap((by) => faces((z) => box(0x34443a, [0.025, 1.96, 0.01], [x + by * w, 1, z]))),
      ...faces((z) => box(0xe2e8dc, [w - 0.02, 0.035, 0.022], [x, 0.63, z])), ...[1.0, 1.72].flatMap((y) => faces((z) => box(0x9a7a3c, [w - 0.06, 0.08, 0.025], [x, y, z]))),
      ...faces((z) => paint(new THREE.TorusGeometry(0.1, 0.02, 6, 14), 0x9a7a3c, [x, 1.18, z * 1.05])), ...faces((z) => paint(new THREE.ConeGeometry(0.06, 0.07, 7), 0xe8eee4, [x - w * 0.3, 0.42, z], [z > 0 ? Math.PI / 2 : -Math.PI / 2, 0, 0])),
    ]),
    glow: leaves(width, (x) => faces((z, way) => paint(new THREE.CircleGeometry(0.075, 12), 0x7ad8c0, [x, 1.46, z + way * 0.014], [0, way > 0 ? 0 : Math.PI, 0]))),
  }),
  // A hatch, with a wheel that is there to be looked at, and a label that says which door it is not.
  orbit: (width) => ({
    solid: leaves(width, (x, w) => [
      box(0xc8bfa4, [w - 0.02, 2, THICK], [x, 1, 0]), box(0x7c7a74, [w - 0.02, 0.24, THICK + 0.01], [x, 0.12, 0]), ...faces((z) => box(0xa89f86, [w - 0.2, 1.36, 0.02], [x, 1.06, z])),
      ...faces((z) => paint(new THREE.TorusGeometry(0.17, 0.028, 6, 16), 0xe0702a, [x, 1.06, z * 1.12])), ...[0, 1.571].flatMap((turn) => faces((z) => box(0xe0702a, [0.32, 0.035, 0.03], [x, 1.06, z * 1.12], [0, 0, turn + 0.4]))),
      ...faces((z) => box(0xf0ead8, [0.36, 0.14, 0.012], [x, 1.58, z * 1.1])), ...faces((z) => box(0x33343a, [0.26, 0.02, 0.006], [x, 1.6, z * 1.2])), ...[-0.44, 0.44].flatMap((by) => faces((z) => box(0x33343a, [0.05, 0.05, 0.03], [x + by * (w - 0.1), 0.34, z]))),
    ]),
    glow: leaves(width, (x) => faces((z) => box(0x9fffd0, [0.2, 0.045, 0.02], [x, 1.86, z * 1.1]))),
  }),
  // Glass in iron, two to a doorway, and wiped once at about the height of a face.
  glasshouse: (width) => ({
    solid: leaves(width, (x, w) => [
      box(0x3f6a52, [w - 0.02, 0.5, THICK], [x, 0.25, 0]), box(0x3f6a52, [w - 0.02, 0.12, THICK], [x, 1.94, 0]), box(0x3f6a52, [w - 0.02, 0.07, THICK * 0.8], [x, 1.24, 0]), ...[-0.5, 0.5].map((by) => box(0x3f6a52, [0.1, 2, THICK], [x + by * (w - 0.12), 1, 0])), box(0x3f6a52, [0.05, 1.5, THICK * 0.7], [x, 1.22, 0]),
      box(0x1c3a40, [w - 0.14, 1.44, THICK * 0.4], [x, 1.2, 0]), ...faces((z) => box(0xc8963c, [0.05, 0.26, 0.04], [x + w * 0.32, 1.04, z * 1.1])), ...[-0.3, -0.12, 0.06].flatMap((by, i) => faces((z) => box(0x4c8a48, [0.14, 0.1 + i * 0.08, 0.02], [x + by * w, 0.54 + i * 0.05, z * 1.04]))),
    ]),
    glow: leaves(width, (x, w) => faces((z) => box(0x9cf0b8, [w - 0.4, 0.03, 0.02], [x, 1.94, z * 1.06]))),
  }),
  // Two crackers, on hinges of string. They are changed when they are eaten.
  kitchen: (width) => ({
    solid: leaves(width, (x, w) => [
      box(0xe4bc78, [w - 0.02, 2, THICK * 0.8], [x, 1, 0]), ...[0.02, 1.98].map((y) => box(0xc08a48, [w - 0.02, 0.08, THICK], [x, y, 0])), ...[-0.5, 0.5].map((by) => box(0xc08a48, [0.08, 2, THICK], [x + by * (w - 0.1), 1, 0])),
      ...[0.4, 0.8, 1.2, 1.6].flatMap((y) => [-0.24, 0, 0.24].flatMap((by) => faces((z) => box(0x9a6a34, [0.07, 0.07, 0.02], [x + by * w, y, z * 0.86])))), ...faces((z) => box(0x2f5fa8, [0.06, 0.28, 0.05], [x - Math.sign(x || 1) * w * 0.38, 1, z * 1.05])),
    ]),
    glow: leaves(width, (x, w) => faces((z) => box(0xffd890, [w - 0.4, 0.03, 0.02], [x, 1.86, z * 0.95]))),
  }),
  // Scenery, like the rest: a door that was painted on, and then cut out.
  backstage: (width) => ({
    solid: leaves(width, (x, w) => [
      box(0xcfc2a4, [w - 0.02, 2, THICK * 0.6], [x, 1, 0]), ...[-0.5, 0.5].flatMap((by) => faces((z) => box(0xa07c50, [0.09, 2, 0.02], [x + by * (w - 0.12), 1, z]))), ...[0.06, 1.0, 1.94].flatMap((y) => faces((z) => box(0xa07c50, [w - 0.04, 0.1, 0.022], [x, y, z]))),
      ...faces((z) => box(0x8a683f, [0.06, 1.1, 0.012], [x, 0.52, z], [0, 0, 0.62])), ...faces((z) => box(0x3a3230, [0.16, 0.05, 0.014], [x, 1.5, z * 1.04])),
    ]),
    glow: leaves(width, (x) => faces((z) => ball(0xffb060, 0.035, [x, 1.78, z * 1.1]))),
  }),
  // Steel, with a slot to be looked at through.
  blocks: (width) => ({
    solid: leaves(width, (x, w) => [
      box(0x3c4258, [w - 0.02, 2, THICK], [x, 1, 0]), ...[0.3, 1.0, 1.7].flatMap((y) => faces((z) => box(0x565e7a, [w - 0.06, 0.08, 0.025], [x, y, z]))), ...faces((z) => box(0x14161f, [0.3, 0.09, 0.02], [x, 1.46, z * 1.06])), ...faces((z) => box(0x98a2b2, [0.05, 0.3, 0.04], [x + w * 0.34, 1, z * 1.1])),
    ]),
    glow: leaves(width, (x, w) => [...faces((z) => box(0xff5ad0, [w - 0.16, 0.03, 0.02], [x, 1.88, z * 1.08])), ...faces((z) => box(0x5ae8ff, [0.12, 0.03, 0.02], [x, 1.46, z * 1.14]))]),
  }),
  // The same oak, and a notice over the knocker, so that nobody knocks.
  eviction: (width) => ({
    solid: leaves(width, (x, w) => [
      box(0x5a3a26, [w - 0.02, 2, THICK], [x, 1, 0]), ...[-0.25, 0, 0.25].flatMap((by) => faces((z) => box(0x3e2618, [0.025, 1.9, 0.01], [x + by * w, 1, z]))),
      ...[0.3, 1.74].flatMap((y) => faces((z) => box(0x32303a, [w - 0.06, 0.1, 0.025], [x, y, z]))),
      ...faces((z, way) => box(0xf4eedd, [0.44, 0.6, 0.012], [x, 1.16, z + way * 0.016], [0, 0, x > 0 ? 0.05 : -0.04])),
      ...[0.1, 0, -0.08, -0.16].flatMap((y) => faces((z, way) => box(0x8a8478, [0.3, 0.022, 0.006], [x, 1.14 + y, z + way * 0.026], [0, 0, x > 0 ? 0.05 : -0.04]))),
    ]),
    glow: leaves(width, (x) => faces((z, way) => box(0xff5a4a, [0.3, 0.05, 0.006], [x, 1.36, z + way * 0.026], [0, 0, x > 0 ? 0.05 : -0.04]))),
  }),
  // Planks, off a stage. One leaf has a peephole at a child's height, and the other a ribbon, tied in a bow.
  holding: (width) => ({
    solid: leaves(width, (x, w) => [
      box(0x9a7048, [w - 0.02, 2, THICK], [x, 1, 0]), ...[-0.3, -0.1, 0.1, 0.3].flatMap((by) => faces((z) => box(0x6a4a30, [0.02, 1.96, 0.012], [x + by * w, 1, z]))), ...[0.35, 1.7].flatMap((y) => faces((z) => box(0x2b2c36, [w - 0.08, 0.12, 0.028], [x, y, z]))),
      ...(x > 0 ? faces((z, way) => box(0xe2507e, [w - 0.02, 0.13, 0.012], [x, 1.08, z + way * 0.016])) : []), ...(x > 0 ? [-1, 1].flatMap((s) => faces((z, way) => box(0xe2507e, [0.2, 0.12, 0.014], [x + s * 0.11, 1.12, z + way * 0.026], [0, 0, s * 0.45]))) : []),
      ...faces((z) => box(0xd8a23c, [0.05, 0.16, 0.05], [x - Math.sign(x || 1) * w * 0.36, 0.92, z * 1.1])),
    ]),
    glow: leaves(width, (x) => (x > 0 ? [] : faces((z, way) => box(0xffd890, [0.09, 0.09, 0.008], [x, 1.28, z + way * 0.014])))),
  }),
  // Two cushions that meet in the middle. There is no handle, as nobody at No Strings has ever wanted one.
  booked: (width) => ({
    solid: leaves(width, (x, w) => [
      box(0xfff0ea, [w - 0.02, 2, THICK], [x, 1, 0]), ...[0.36, 1, 1.64].flatMap((y) => faces((z) => ball(0xf07ab4, 0.3, [x, y, z], [w * 1.4, 0.95, 0.16]))), ...[0.36, 1, 1.64].flatMap((y) => faces((z, way) => ball(0xc84a8e, 0.045, [x, y, z + way * 0.05]))),
    ]),
    glow: leaves(width, (x, w) => faces((z, way) => box(0x9afff6, [w * 0.7, 0.04, 0.01], [x, 1.92, z + way * 0.014]))),
  }),
};

/** Dropped by the show, so the same on every floor. */
const CRATE = {
  base: () => ({
    solid: [
      box(0x33406e, [0.88, 0.5, 0.6], [0, 0.29, 0]), box(0x222b4c, [0.94, 0.08, 0.66], [0, 0.08, 0]),
      ...[-0.42, 0.42].map((x) => box(BRASS, [0.09, 0.52, 0.65], [x, 0.29, 0])),
      box(0x8a5cff, [0.36, 0.2, 0.02], [0, 0.28, 0.305]),
    ],
    glow: [box(0x6af0ff, [0.68, 0.035, 0.63], [0, 0.5, 0]), box(0xfff0a8, [0.18, 0.05, 0.02], [0, 0.28, 0.32]), box(0xfff0a8, [0.05, 0.13, 0.02], [0, 0.28, 0.321])],
  }),
  lid: () => ({
    solid: [
      box(0x3d4c82, [0.92, 0.15, 0.64], [0, 0.1, 0.31]), box(0x33406e, [0.7, 0.07, 0.46], [0, 0.2, 0.31]),
      ...[-0.42, 0.42].map((x) => box(BRASS, [0.09, 0.18, 0.67], [x, 0.1, 0.31])), box(BRASS, [0.18, 0.13, 0.05], [0, 0.06, 0.65]),
    ],
    glow: [box(0x6af0ff, [0.3, 0.02, 0.2], [0, 0.24, 0.31])],
  }),
};

/** A well with steps going down in it, away from the camera, between two sides. */
function well(step, side) {
  return [
    box(DARK, [1.72, 0.04, 1.72], [0, 0.02, 0]),
    ...[0, 1, 2, 3, 4].map((i) => box(i % 2 ? step : new THREE.Color(step).multiplyScalar(0.82), [1.55, 0.09, 0.31], [0, 0.4 - i * 0.082, 0.62 - i * 0.31])),
    ...[-0.92, 0.92].map((x) => box(side, [0.12, 0.6, 1.84], [x, 0.3, 0])),
  ];
}

const STAIRS = {
  office: () => ({
    solid: [
      ...well(0x9a9c94, 0xc8b84a), ...[-0.92, 0.92].flatMap((x) => [rod(STEEL_DARK, 0.03, 0.5, [x, 0.85, 0.85]), rod(STEEL_DARK, 0.03, 0.5, [x, 0.85, -0.85]), box(STEEL_DARK, [0.05, 0.05, 1.8], [x, 1.1, 0])]),
      ...[-0.6, 0.6].map((x) => box(STEEL_DARK, [0.05, 2, 0.05], [x, 1, -0.95])), box(0x1f3a2c, [1.3, 0.42, 0.08], [0, 1.92, -0.95]),
    ],
    glow: [
      // EXIT, in strokes.
      ...[[-0.44, 0.07, 0.26, -0.06], [-0.37, 0.18, 0.05, 0.1], [-0.37, 0.18, 0.05, 0], [-0.37, 0.18, 0.05, -0.1]].map(([x, w, h, y]) => box(0x7dffb0, [w, h > 0.1 ? 0.25 : h, 0.02], [x, 1.92 + (h > 0.1 ? 0 : y), -0.9])),
      ...[0.7, -0.7].map((turn) => box(0x7dffb0, [0.05, 0.28, 0.02], [-0.12, 1.92, -0.9], [0, 0, turn])),
      box(0x7dffb0, [0.06, 0.25, 0.02], [0.12, 1.92, -0.9]), box(0x7dffb0, [0.06, 0.25, 0.02], [0.38, 1.92, -0.9]), box(0x7dffb0, [0.24, 0.05, 0.02], [0.38, 2.02, -0.9]),
    ],
  }),
  lido: () => ({
    solid: [
      ...well(0xb88a58, WHITE),
      ...[-0.92, 0.92].flatMap((x) => [...[-0.85, 0, 0.85].map((z) => rod(BRASS, 0.035, 0.6, [x, 0.9, z])), box(0x7a4a2a, [0.07, 0.06, 1.84], [x, 1.2, 0])]),
      box(0x24405f, [1.9, 0.4, 0.08], [0, 1.7, -0.92]), ...[-0.9, 0.9].map((x) => rod(BRASS, 0.05, 1.9, [x, 0.95, -0.92])),
    ],
    glow: [box(0xffc45a, [1.2, 0.06, 0.02], [0, 1.7, -0.87]), box(0xffc45a, [0.06, 0.24, 0.02], [-0.5, 1.7, -0.86], [0, 0, 0.75]), box(0xffc45a, [0.06, 0.24, 0.02], [-0.5, 1.7, -0.855], [0, 0, -0.75])],
  }),
  fair: () => ({
    solid: [
      ...well(0xa87a4a, 0xb0282e), ...[-0.92, 0.92].map((x) => box(0x6e4a2e, [0.12, 2.1, 0.12], [x, 1.05, -0.92])),
      ...Array.from({ length: 6 }, (_, i) => box(i % 2 ? 0xe8dcc0 : 0xb0282e, [0.34, 0.34, 0.1], [(i - 2.5) * 0.34, 2.05, -0.92])),
    ],
    glow: Array.from({ length: 8 }, (_, i) => ball(0xffd27a, 0.055, [(i - 3.5) * 0.26, 1.84, -0.86])),
  }),
  archive: () => ({
    solid: [
      ...well(0x7a5036, 0x442b20), ...[-0.92, 0.92].flatMap((x) => [rod(BRASS, 0.04, 0.7, [x, 0.95, 0.85]), ball(BRASS, 0.08, [x, 1.34, 0.85]), box(BRASS, [0.05, 0.05, 1.8], [x, 1.2, 0])]),
      box(0x5a3826, [2, 0.5, 0.1], [0, 1.95, -0.95]), ...[-0.92, 0.92].map((x) => box(0x442b20, [0.14, 2.1, 0.14], [x, 1.05, -0.95])),
    ],
    glow: [box(0x4fe0a0, [1.3, 0.06, 0.02], [0, 1.95, -0.89]), box(0x4fe0a0, [0.28, 0.06, 0.02], [0, 1.83, -0.89], [0, 0, 0.7]), box(0x4fe0a0, [0.28, 0.06, 0.02], [0.18, 1.83, -0.89], [0, 0, -0.7])],
  }),
  // A lift, going down. It is the only thing here that leaves on time.
  departures: () => ({
    solid: [
      ...well(0x8492a0, 0x5a6878), ...[-0.92, 0.92].flatMap((x) => [rod(STEEL_DARK, 0.035, 0.7, [x, 0.95, 0.85]), box(0xd4dee8, [0.07, 0.05, 1.8], [x, 1.3, 0]), box(0xd4dee8, [0.16, 2.1, 0.16], [x, 1.05, -0.95])]),
      box(0x14181f, [1.9, 0.5, 0.12], [0, 1.95, -0.95]),
    ],
    glow: [
      box(0xffb648, [0.9, 0.07, 0.02], [-0.3, 2.03, -0.88]), box(0x7dffb0, [0.7, 0.07, 0.02], [-0.4, 1.86, -0.88]), box(0x7dffb0, [0.06, 0.3, 0.02], [0.56, 1.97, -0.88]),
      ...[-0.7, 0.7].map((turn) => box(0x7dffb0, [0.05, 0.18, 0.02], [0.56 + Math.sign(turn) * 0.055, 1.87, -0.88], [0, 0, -turn])), ...[-0.85, 0.85].map((x) => box(0x58e8ff, [0.03, 0.03, 1.7], [x, 0.62, 0])),
    ],
  }),
  // Down past the wine, and then past whatever is past the wine.
  estate: () => ({
    solid: [
      ...well(0xd8cebc, 0xb8ab98), ...[-0.92, 0.92].flatMap((x) => [box(0xe6ddcc, [0.2, 2.1, 0.2], [x, 1.05, -0.95]), box(0xe6ddcc, [0.2, 0.9, 0.2], [x, 0.45, 0.85]), box(0xb8ab98, [0.26, 0.08, 0.26], [x, 0.94, 0.85])]),
      box(0xe6ddcc, [2.06, 0.36, 0.2], [0, 2.02, -0.95]), ...[-0.8, -0.4, 0, 0.4, 0.8].map((x) => box(0xe6ddcc, [0.22, 0.2, 0.2], [x, 2.28, -0.95])), box(0x6a3a9c, [0.8, 0.34, 0.02], [0, 1.98, -0.84]),
    ],
    glow: [box(0xd8a63c, [0.05, 0.2, 0.02], [0, 2.02, -0.82]), ...[-0.7, 0.7].map((turn) => box(0xd8a63c, [0.05, 0.14, 0.02], [-Math.sign(turn) * 0.045, 1.92, -0.82], [0, 0, turn])), ...[-0.92, 0.92].map((x) => ball(0xffa850, 0.09, [x, 1.1, 0.85], [1, 1.4, 1]))],
  }),
  // A service hatch, still sparking, and a sign that has said OUT since it was hung upside down.
  blocks: () => ({
    solid: [
      ...well(0x3c4258, 0x2a2e40), ...[-0.92, 0.92].flatMap((x) => [box(0x565e7a, [0.12, 2.3, 0.12], [x, 1.15, -0.95]), rod(0xffb04a, 0.04, 0.9, [x, 0.5, 0.85])]), box(0x14161f, [1.96, 0.5, 0.14], [0, 2.2, -0.95]),
    ],
    glow: [
      box(0xff5ad0, [1.8, 0.04, 0.02], [0, 2.4, -0.87]), box(0xff5ad0, [1.8, 0.04, 0.02], [0, 2.0, -0.87]), box(0x5ae8ff, [0.06, 0.24, 0.02], [0, 2.22, -0.87]), ...[-0.7, 0.7].map((turn) => box(0x5ae8ff, [0.06, 0.18, 0.02], [Math.sign(turn) * 0.055, 2.12, -0.87], [0, 0, -turn])),
      ...[-0.92, 0.92].flatMap((x) => [box(0xffb04a, [0.03, 1.6, 0.03], [x, 1.2, -0.87]), ball(0xffb04a, 0.06, [x, 0.98, 0.85])]), ...[-0.85, 0.85].map((x) => box(0xff5ad0, [0.03, 0.03, 1.7], [x, 0.03, 0])),
    ],
  }),
  // A lift for scenery, down, between two ropes that are doing all of the work.
  backstage: () => ({
    solid: [
      ...well(0xa07c50, 0x7a5c3a), ...[-0.92, 0.92].flatMap((x) => [box(0x8a683f, [0.14, 2.4, 0.14], [x, 1.2, -0.95]), box(0x8a683f, [0.14, 0.94, 0.14], [x, 0.47, 0.85]), rod(0xc8a878, 0.025, 2.2, [x, 1.2, -0.8])]),
      box(0x8a683f, [2.1, 0.16, 0.2], [0, 2.36, -0.95]), rod(0x4e4a50, 0.2, 0.12, [0, 2.12, -0.9], [Math.PI / 2, 0, 0]), box(0x1c1a1e, [1.2, 0.34, 0.06], [0, 1.72, -0.93]), ...[-0.45, 0.45].map((x) => rod(0x4e4a50, 0.012, 0.5, [x, 2.08, -0.93])),
    ],
    glow: [
      box(0xffb060, [0.05, 0.2, 0.02], [0, 1.75, -0.89]), ...[-0.7, 0.7].map((turn) => box(0xffb060, [0.05, 0.14, 0.02], [-Math.sign(turn) * 0.045, 1.66, -0.89], [0, 0, turn])), ...[-0.92, 0.92].map((x) => ball(0xfff0cc, 0.08, [x, 1.02, 0.85])),
    ],
  }),
  // Under the last door there is another, and the sea stands back from it for as long as it likes.
  undertow: () => ({
    solid: [
      ...well(0x8a9c8c, 0x5c6e62), ...[-0.92, 0.92].flatMap((x) => [rod(0x8a9c8c, 0.12, 2.0, [x, 1.0, -0.95]), box(0x5c6e62, [0.3, 0.12, 0.3], [x, 2.04, -0.95]), box(0x5c6e62, [0.22, 0.8, 0.22], [x, 0.4, 0.85]), rod(0xeee2c4, 0.06, 0.2, [x, 0.9, 0.85])]),
      box(0x5c6e62, [2.1, 0.16, 0.24], [0, 2.18, -0.95]), paint(new THREE.TorusGeometry(0.26, 0.05, 6, 18), 0x9a7a3c, [0, 1.62, -0.93]), rod(0x9a7a3c, 0.022, 0.4, [0, 2.0, -0.93]), ...[-0.5, 0.56].map((x) => box(0x4a6a44, [0.09, 0.5, 0.03], [x, 1.9, -0.82])),
    ],
    glow: [...[-0.92, 0.92].map((x) => paint(new THREE.ConeGeometry(0.05, 0.16, 8), 0xffd88a, [x, 1.08, 0.85])), box(0x7ad8c0, [0.05, 0.2, 0.02], [0, 1.66, -0.9]), ...[-0.7, 0.7].map((turn) => box(0x7ad8c0, [0.05, 0.14, 0.02], [-Math.sign(turn) * 0.045, 1.57, -0.9], [0, 0, turn]))],
  }),
  // The other door, which nobody was to open. There are steps behind it, and nobody can say why there should be.
  orbit: () => ({
    solid: [
      ...well(0xb8b09a, 0x7c7a74), ...[-0.92, 0.92].flatMap((x) => [box(0xc8bfa4, [0.24, 2.1, 0.3], [x, 1.05, -0.95]), rod(0xe0702a, 0.035, 0.8, [x, 0.98, 0.85]), rod(0xe0702a, 0.035, 1.8, [x, 1.36, -0.05], [Math.PI / 2, 0, 0])]),
      box(0xc8bfa4, [2.08, 0.3, 0.3], [0, 2.2, -0.95]), ...[-0.6, -0.2, 0.2, 0.6].map((x) => box(0x33343a, [0.16, 0.3, 0.02], [x, 2.2, -0.79], [0, 0, 0.5])), box(0xf0ead8, [0.7, 0.2, 0.02], [0, 1.9, -0.84]), box(0x33343a, [0.54, 0.03, 0.01], [0, 1.93, -0.825]), box(0x33343a, [0.36, 0.03, 0.01], [-0.08, 1.86, -0.825]),
    ],
    glow: [
      box(0x7ac4ff, [1.5, 0.03, 0.02], [0, 0.62, -0.9]), ...[-0.85, 0.85].map((x) => box(0xffb070, [0.03, 0.03, 1.7], [x, 0.62, 0])), box(0x9fffd0, [0.05, 0.2, 0.02], [0, 1.62, -0.88]),
      ...[-0.7, 0.7].map((turn) => box(0x9fffd0, [0.05, 0.14, 0.02], [-Math.sign(turn) * 0.045, 1.53, -0.88], [0, 0, turn])),
    ],
  }),
  // A trap in the lawn, for the gardeners, who went down by it and came up by it for as long as there was anybody to.
  glasshouse: () => ({
    solid: [
      ...well(0x8c9a8c, 0x5c6e62), ...[-0.92, 0.92].flatMap((x) => [box(0x3f6a52, [0.12, 2.2, 0.12], [x, 1.1, -0.95]), rod(0xc8963c, 0.035, 0.9, [x, 0.45, 0.85]), rod(0xc8963c, 0.03, 1.8, [x, 0.9, -0.05], [Math.PI / 2, 0, 0])]),
      box(0x3f6a52, [2.0, 0.12, 0.14], [0, 2.2, -0.95]), ...[-0.8, -0.4, 0, 0.4, 0.8].flatMap((x, i) => [ball(i % 2 ? 0x4c8a48 : 0x2f6238, 0.2, [x, 2.26 + (i % 2) * 0.06, -0.93], [1.2, 0.7, 0.9]), ball([0xf2708a, 0xf4c84c, 0xe8e4f4][i % 3], 0.06, [x + 0.08, 2.32, -0.78])]), box(0xeee6cc, [0.66, 0.24, 0.02], [0, 1.9, -0.88]),
    ],
    glow: [box(0x9cf0b8, [1.5, 0.03, 0.02], [0, 0.62, -0.9]), box(0x2f8a58, [0.05, 0.14, 0.02], [0, 1.93, -0.865]), ...[-0.7, 0.7].map((turn) => box(0x2f8a58, [0.05, 0.1, 0.02], [-Math.sign(turn) * 0.035, 1.87, -0.865], [0, 0, turn])), ...[-0.92, 0.92].map((x) => ball(0xffd48a, 0.08, [x, 0.98, 0.85]))],
  }),
  // Under the edge of the plate: a hole in the cloth, hemmed, by somebody who is an inch high and neat.
  kitchen: () => ({
    solid: [
      ...well(0xe8e2d4, 0xc8c0b0), ...[-0.92, 0.92].flatMap((x) => [box(0xc4ccd2, [0.16, 2.2, 0.1], [x, 1.1, -0.95]), ...[-0.055, 0, 0.055].map((by) => box(0xc4ccd2, [0.035, 0.5, 0.05], [x + by, 2.4, -0.95])), box(0xe8cc98, [0.07, 0.9, 0.07], [x, 0.45, 0.85]), ball(0xc8402e, 0.1, [x, 0.95, 0.85]), rod(0xf0e2bc, 0.025, 1.8, [x, 0.86, -0.05], [Math.PI / 2, 0, 0])]),
      box(0xf4ecd6, [1.6, 0.5, 0.04], [0, 1.9, -0.94]), box(0x2f5fa8, [1.44, 0.03, 0.01], [0, 2.08, -0.915]),
    ],
    glow: [box(0xffd890, [1.5, 0.03, 0.02], [0, 0.62, -0.9]), box(0x3a64a0, [0.05, 0.2, 0.02], [0, 1.92, -0.915]), ...[-0.7, 0.7].map((turn) => box(0x3a64a0, [0.05, 0.13, 0.02], [-Math.sign(turn) * 0.04, 1.84, -0.915], [0, 0, turn])), ...[-0.92, 0.92].map((x) => ball(0xffd48a, 0.07, [x, 1.09, 0.85]))],
  }),
  // Behind the throne, where there was always a draught. The lease comes up out of it.
  eviction: () => ({
    solid: [
      ...well(0x8a8094, 0x5e566a), ...[-0.92, 0.92].flatMap((x) => [box(0x6a6078, [0.22, 2.2, 0.22], [x, 1.1, -0.95]), box(0xc89a48, [0.28, 0.1, 0.28], [x, 2.24, -0.95]), box(0x6a6078, [0.2, 0.9, 0.2], [x, 0.45, 0.85]), box(0xc89a48, [0.26, 0.08, 0.26], [x, 0.94, 0.85])]),
      box(0x6a2438, [1.7, 1.5, 0.06], [0, 1.4, -1.0]), box(0xc89a48, [1.9, 0.08, 0.12], [0, 2.16, -0.96]),
      box(0xf4eedd, [0.5, 1.3, 0.014], [0.2, 1.36, -0.95]), ...[0, 1, 2, 3, 4, 5].map((i) => box(0x8a8478, [0.36, 0.022, 0.006], [0.2, 1.86 - i * 0.16, -0.938])),
    ],
    glow: [box(0xff5a4a, [0.34, 0.04, 0.006], [0.2, 0.82, -0.938]), ...[-0.92, 0.92].map((x) => ball(0xffc070, 0.09, [x, 1.1, 0.85], [1, 1.4, 1]))],
  }),
  // Under the long table, once it has been moved. There was a trap there, and there is a sign to say where it goes.
  holding: () => ({
    solid: [
      ...well(0x8a7460, 0x5c4a3a), ...[-0.95, 0.95].flatMap((x) => [box(0x2b2c36, [0.12, 2.1, 0.12], [x, 1.05, -0.95]), box(0xa9b0ba, [0.16, 0.05, 0.16], [x, 1.2, -0.95]), box(0x9a7048, [0.14, 0.86, 0.14], [x, 0.43, 0.9]), ball(0xd8a23c, 0.09, [x, 0.92, 0.9])]),
      box(0x2b2c36, [2.02, 0.4, 0.14], [0, 2.02, -0.95]),
      // The ribbon that was across it, cut.
      ...[-1, 1].flatMap((s) => [box(0xe2507e, [0.5, 0.11, 0.02], [s * 0.72, 0.66, 0.92], [0, 0, s * 0.3]), box(0xe2507e, [0.1, 0.36, 0.02], [s * 0.5, 0.4, 0.93], [0, 0, s * 0.16])]),
    ],
    glow: [box(0xffb45a, [1.7, 0.24, 0.02], [0, 2.02, -0.87]), box(0x3a2418, [0.05, 0.16, 0.012], [0, 2.05, -0.855]), ...[-1, 1].map((s) => box(0x3a2418, [0.05, 0.14, 0.012], [s * 0.05, 1.98, -0.855], [0, 0, -s * 0.8]))],
  }),
  // Down through the middle of their stage, by a stair with a padded rail. A balloon has been let go of at the top of it.
  booked: () => ({
    solid: [
      ...well(0xe0a8c4, 0xc890b4), ...[-0.95, 0.95].flatMap((x) => [box(0xfff0ea, [0.14, 0.9, 0.14], [x, 0.45, -0.95]), ball(0xf07ab4, 0.16, [x, 0.98, -0.95]), box(0xfff0ea, [0.14, 0.7, 0.14], [x, 0.35, 0.9]), ball(0x3cc8c0, 0.16, [x, 0.78, 0.9])]),
      ball(0xf07ab4, 0.46, [0, 2.1, -0.95], [1, 1.18, 1]), ball(0xc84a8e, 0.06, [0, 1.54, -0.95]),
    ],
    glow: [box(0x9afff6, [1.9, 0.06, 0.06], [0, 0.94, -0.95]), ...[-0.95, 0.95].map((x) => box(0xffb0dc, [0.05, 0.05, 1.7], [x, 0.78, 0]))],
  }),
};

const spent = ({ solid, glow }) => ({ solid: merged(solid), glow: glow.length ? merged(glow) : null });

/** What to draw for a look, as functions giving { solid, glow }, or null for the dungeon's own wood and stone. */
export function fixturesOf(look) {
  if (!DOORS[look]) return null;
  return {
    door: (width) => spent(DOORS[look](width)),
    crate: () => spent(CRATE.base()),
    lid: () => spent(CRATE.lid()),
    stairs: () => spent(STAIRS[look]()),
  };
}
