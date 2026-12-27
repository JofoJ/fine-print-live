// The furniture of Backstage. What was struck from the floors above is their own furniture, by
// their own shapes: flattened, half painted, and stood with its back to whoever walks by, with
// struts behind it and the number of its floor stencilled on.

import * as THREE from 'three';
import { ARCHIVE_SHAPES } from './archiveFurniture.js';
import { DEPARTURES_SHAPES } from './departuresFurniture.js';
import { ESTATE_SHAPES } from './estateFurniture.js';
import { FAIR_SHAPES } from './fairFurniture.js';
import { LIDO_SHAPES } from './lidoFurniture.js';
import { OFFICE_SHAPES } from './officeFurniture.js';
import { ball, box, cone, paint, rod } from './paint.js';

const TIMBER = 0xb08a5c;
const STRUT = 0x8a683f;
const CANVAS = 0xcfc2a4;
const STENCIL = 0x3a3230;
const BLACK = 0x1c1a1e;
const DARK = 0x2e2b30;
const IRON = 0x4e4a50;
const STEEL = 0x98989e;
const CHROME = 0xd2d4d8;
const ROPE = 0xc8a878;
const BRASS = 0xc89a48;
const TUNGSTEN = 0xffd9a0;
const BULB = 0xfff0cc;
const CLOTHS = [0x9a3446, 0x2f6a78, 0xc8963a, 0x5c4a86, 0x4a7a4e];

const each = (list, part) => list.flatMap(part);
const disc = (color, top, bottom, height, at, turn, sides = 18) => paint(new THREE.CylinderGeometry(top, bottom, height, sides), color, at, turn);
const ring = (color, radius, thick, at, turn = [0, 0, 0], arc = Math.PI * 2) => paint(new THREE.TorusGeometry(radius, thick, 6, 22, arc), color, at, turn);
const FRONT = [Math.PI / 2, 0, 0];

/** Which of the seven bars each digit has: top, upper left, upper right, middle, lower left, lower right, bottom. */
const BARS = ['1110111', '0010010', '1011101', '1011011', '0111010', '1101011', '1101111', '1010010', '1111111', '1111011'];
/** The number of a floor, stencilled on whatever faces +z, `tall` high, its middle at a point. */
export function stencil(number, [x, y, z], tall = 0.5, color = STENCIL) {
  const [w, h, thick] = [tall * 0.5, tall / 2, tall * 0.13];
  const places = [[0, h, 1], [-w / 2, h / 2, 0], [w / 2, h / 2, 0], [0, 0, 1], [-w / 2, -h / 2, 0], [w / 2, -h / 2, 0], [0, -h, 1]];
  return places.filter((_, i) => BARS[number][i] === '1').map(([dx, dy, flat]) => (
    box(color, flat ? [w * 0.8, thick, 0.012] : [thick, h * 0.8, 0.012], [x + dx, y + dy, z])));
}

const mixed = new THREE.Color();
/** Take the paint off whatever of a shape is on its right, down to the canvas. */
function halfPainted(geometry, middle = 0) {
  const { position, color } = geometry.attributes;
  const raw = new THREE.Color(CANVAS);
  for (let i = 0; i < position.count; i += 1) {
    if (position.getX(i) < middle) continue;
    mixed.setRGB(color.getX(i), color.getY(i), color.getZ(i)).lerp(raw, 0.82);
    color.setXYZ(i, mixed.r, mixed.g, mixed.b);
  }
  return geometry;
}

/**
 * Another floor's piece as a flat of itself, 2.7 m wide and 2 m tall at the most. Its painted side is
 * to the wall, so what is seen is its outline, canvas and timber; one that is `up` is stood on end
 * instead, with its top to the room.
 */
function struck(shape, floor, { up = false } = {}) {
  return (n) => {
    const { solid, glow } = shape(n);
    const parts = [...solid, ...glow]; // Its lights are off.
    if (up) for (const part of parts) part.rotateX(Math.PI / 2);
    else for (const part of parts) part.rotateY(Math.PI);
    const bounds = new THREE.Box3();
    for (const part of parts) bounds.union(new THREE.Box3().setFromBufferAttribute(part.getAttribute('position')));
    const size = bounds.getSize(new THREE.Vector3());
    const scale = Math.min(2.7 / size.x, 2 / size.y);
    const at = bounds.getCenter(new THREE.Vector3());
    const tall = size.y * scale;
    for (const part of parts) {
      part.translate(-at.x, -bounds.min.y, -at.z).scale(scale, scale, 0.3 / size.z).translate(0, 0.08, up ? 0.12 : -0.18);
      halfPainted(part, up ? 0.2 : -0.4);
    }
    const wide = size.x * scale;
    const back = up ? -0.16 : 0.02;
    return {
      solid: [
        ...parts,
        box(CANVAS, [wide * 0.82, tall * 0.62, 0.03], [0, tall * 0.31 + 0.08, back]),
        ...each([-0.41, 0, 0.41], (x) => [box(TIMBER, [0.07, tall * 0.7, 0.05], [wide * x, tall * 0.35 + 0.06, back + 0.04])]),
        ...each([0.1, 0.62], (y) => [box(TIMBER, [wide * 0.86, 0.07, 0.05], [0, tall * y + 0.06, back + 0.045])]),
        // What holds it up: two struts and a weight on each.
        ...each([-0.3, 0.3], (x) => [
          box(STRUT, [0.05, tall * 0.72, 0.05], [wide * x, tall * 0.3, 0.2], [-0.42, 0, 0]), box(IRON, [0.2, 0.09, 0.12], [wide * x, 0.05, 0.32]),
        ]),
        ...stencil(floor, [wide * 0.2, tall * 0.4 + 0.06, up ? 0.3 : back + 0.075], Math.min(0.5, tall * 0.36)),
      ],
      glow: [],
    };
  };
}

/** One bulb, and the cage it is in. */
const caged = ([x, y, z], size = 0.09) => ({
  solid: [ring(IRON, size * 1.35, 0.008, [x, y, z]), ring(IRON, size * 1.35, 0.008, [x, y, z], [0, Math.PI / 2, 0])],
  glow: [ball(BULB, size, [x, y, z])],
});

export const BACKSTAGE_SHAPES = {
  struckOffice: struck((n) => (n % 2 ? OFFICE_SHAPES.copier(n) : OFFICE_SHAPES.bossDesk(n)), 1),
  struckShip: struck(LIDO_SHAPES.pool, 2, { up: true }),
  struckFair: struck((n) => (n % 2 ? FAIR_SHAPES.ticketBooth(n) : FAIR_SHAPES.gameStall(n)), 3),
  struckLibrary: struck(ARCHIVE_SHAPES.bookcase, 4),
  struckDepartures: struck(DEPARTURES_SHAPES.departuresBoard, 5),
  struckCastle: struck((n) => (n % 2 ? ESTATE_SHAPES.suitOfArmour(n) : ESTATE_SHAPES.topiaryBeast(n)), 6),
  // A shop's sign of The Blocks, from the side its tubes are wired on. It still hums.
  struckSign: (n) => ({
    solid: [
      box(DARK, [2.5, 1.1, 0.12], [0, 1.35, -0.1]), ...each([-1.05, 1.05], (x) => [box(IRON, [0.09, 1.9, 0.09], [x, 0.95, -0.14]), box(IRON, [0.09, 0.08, 0.6], [x, 0.04, 0])]),
      ...each([-0.8, -0.2, 0.4], (x, i) => [box(BLACK, [0.4, 0.3, 0.1], [x, 1.2 + (i % 2) * 0.24, 0]), rod(CLOTHS[i], 0.014, 0.8, [x + 0.2, 1.36, 0.02], [0, 0, 1.2])]), ...stencil(7, [0.92, 1.4, -0.03], 0.46, CANVAS),
    ],
    glow: [
      ...each([1.93, 0.79], (y) => [box(n % 2 ? 0xff5ad0 : 0x5ae8ff, [2.54, 0.03, 0.03], [0, y, -0.18])]), ...each([-1.27, 1.27], (x) => [box(n % 2 ? 0xff5ad0 : 0x5ae8ff, [0.03, 1.14, 0.03], [x, 1.36, -0.18])]),
      ball(0xff4a4a, 0.03, [-0.8, 1.26, 0.06]),
    ],
  }),
  // Everything that was ever dropped on somebody, and a label on each.
  propShelves: (n) => ({
    solid: [
      ...each([-1.38, 0, 1.38], (x) => [box(TIMBER, [0.07, 2, 0.6], [x, 1, 0])]), ...each([0.12, 0.72, 1.32, 1.92], (y) => [box(TIMBER, [2.8, 0.05, 0.64], [0, y, 0])]),
      ...each([0, 1, 2], (shelf) => [-1.05, -0.62, -0.25, 0.3, 0.72, 1.1].flatMap((x, i) => {
        const [kind, color, y] = [(n + shelf * 2 + i) % 5, CLOTHS[(n + shelf + i * 2) % 5], 0.15 + shelf * 0.6];
        if (kind === 0) return [ball(0xe8dcc8, 0.13, [x, y + 0.14, 0.05]), box(BLACK, [0.05, 0.05, 0.02], [x - 0.045, y + 0.16, 0.17]), box(BLACK, [0.05, 0.05, 0.02], [x + 0.045, y + 0.16, 0.17])];
        if (kind === 1) return [disc(color, 0.07, 0.11, 0.3, [x, y + 0.15, 0.04]), ball(BRASS, 0.06, [x, y + 0.34, 0.04])];
        if (kind === 2) return [box(color, [0.3, 0.28, 0.36], [x, y + 0.14, 0]), box(CANVAS, [0.14, 0.1, 0.01], [x, y + 0.15, 0.185])];
        if (kind === 3) return [cone(BRASS, 0.13, 0.28, [x, y + 0.14, 0.04]), ring(BRASS, 0.09, 0.02, [x, y + 0.3, 0.04])];
        return [box(CHROME, [0.05, 0.42, 0.03], [x, y + 0.22, 0.04], [0, 0, 0.2]), box(BRASS, [0.18, 0.04, 0.05], [x + 0.02, y + 0.12, 0.04], [0, 0, 0.2])];
      })),
      ...each([-0.7, 0.7], (x) => each([0.72, 1.32], (y) => [box(CANVAS, [0.26, 0.07, 0.01], [x, y - 0.01, 0.33])])),
    ],
    glow: [],
  }),
  touringCase: (n) => ({
    solid: [
      box(DARK, [1.68, 0.62, 0.78], [0, 0.44, 0]), ...each([0.15, 0.62, 0.74], (y) => [box(STEEL, [1.72, 0.04, 0.82], [0, y, 0])]), ...each([-0.83, 0.83], (x) => each([-0.38, 0.38], (z) => [box(CHROME, [0.07, 0.64, 0.07], [x, 0.44, z])])),
      ...each([-0.7, 0.7], (x) => each([-0.28, 0.28], (z) => [disc(BLACK, 0.07, 0.07, 0.06, [x, 0.07, z], [0, 0, Math.PI / 2])])), ...each([-0.4, 0.4], (x) => [box(CHROME, [0.14, 0.12, 0.03], [x, 0.63, 0.4])]),
      ...stencil(1 + (n % 7), [0, 0.38, 0.396], 0.3, CANVAS), ...(n % 2 ? [ring(ROPE, 0.2, 0.035, [0.3, 0.8, 0], FRONT), ring(ROPE, 0.17, 0.035, [0.31, 0.86, 0], FRONT)] : [box(0xe8dcc8, [0.34, 0.015, 0.26], [-0.36, 0.77, 0.04], [0, 0.3, 0])]),
    ],
    glow: [],
  }),
  dressForm: (n) => ({
    solid: [
      disc(IRON, 0.14, 0.22, 0.05, [0, 0.03, 0]), rod(STRUT, 0.03, 0.7, [0, 0.38, 0]), ball(CLOTHS[n % 5], 0.23, [0, 0.98, 0], [0.95, 1.15, 0.72]), ball(CLOTHS[n % 5], 0.2, [0, 0.72, 0], [1.05, 0.7, 0.85]),
      paint(new THREE.CylinderGeometry(0.17, 0.27, 0.34, 14), CLOTHS[(n + 2) % 5], [0, 0.58, 0]), disc(CANVAS, 0.07, 0.09, 0.12, [0, 1.26, 0]), ball(BRASS, 0.05, [0, 1.35, 0]), box(CANVAS, [0.05, 0.5, 0.01], [0.1, 0.9, 0.18], [0.1, 0, 0.1]),
    ],
    glow: [],
  }),
  costumeRail: (n) => ({
    solid: [
      ...each([-1.32, 1.32], (x) => [rod(CHROME, 0.03, 1.72, [x, 0.92, 0]), box(IRON, [0.06, 0.06, 0.56], [x, 0.1, 0]), ...each([-0.24, 0.24], (z) => [ball(BLACK, 0.06, [x, 0.06, z])])]), rod(CHROME, 0.03, 2.68, [0, 1.78, 0], [0, 0, Math.PI / 2]),
      ...each([-1.1, -0.85, -0.58, -0.3, -0.05, 0.22, 0.5, 0.78, 1.08], (x, i) => {
        const color = CLOTHS[(n + i * 3) % 5];
        return [
          box(color, [0.13, 0.62, 0.42], [x, 1.36, 0]), paint(new THREE.CylinderGeometry(0.16, 0.24, 0.5 + (i % 3) * 0.12, 8), color, [x, 0.84 - (i % 3) * 0.05, 0]), box(CANVAS, [0.02, 0.09, 0.06], [x + 0.06, 1.6, 0.22]),
        ];
      }),
      ...each([-0.7, 0, 0.75], (x, i) => [disc(CLOTHS[(n + i) % 5], 0.1, 0.12, 0.16, [x, 1.9, 0]), disc(CLOTHS[(n + i) % 5], 0.2, 0.2, 0.02, [x, 1.83, 0])]),
    ],
    glow: [],
  }),
  bulbMirror: () => {
    const bulbs = [...[-0.62, -0.31, 0, 0.31, 0.62].map((x) => [x, 1.94]), ...[1.1, 1.38, 1.66].flatMap((y) => [[-0.76, y], [0.76, y]])];
    return {
      solid: [
        box(TIMBER, [1.72, 0.06, 0.7], [0, 0.78, 0.04]), ...each([-0.74, 0.74], (x) => [box(STRUT, [0.32, 0.76, 0.56], [x * 0.86, 0.38, 0])]), box(DARK, [1.64, 1.1, 0.06], [0, 1.44, -0.24]), box(0xa8c0c8, [1.3, 0.84, 0.02], [0, 1.42, -0.2]),
        disc(CLOTHS[0], 0.05, 0.06, 0.12, [-0.4, 0.86, 0.14]), disc(CANVAS, 0.09, 0.09, 0.05, [0.1, 0.83, 0.2]), ball(0xe8c8a0, 0.15, [0.46, 0.94, 0.06]), ball(CLOTHS[2], 0.17, [0.46, 1.0, 0.02], [1, 0.8, 1]),
      ],
      glow: bulbs.map(([x, y]) => ball(BULB, 0.055, [x, y, -0.18])),
    };
  },
  // Painted cloth, from the wrong side: what is lit in front of it comes through.
  backcloth: (n) => {
    const [low, high] = [[0xd86a3a, 0x7a3a6a], [0xc88a3a, 0x3a5a8a]][n % 2];
    return {
      solid: [
        rod(TIMBER, 0.06, 4.9, [0, 2.5, -0.1], [0, 0, Math.PI / 2]), rod(TIMBER, 0.05, 4.9, [0, 0.07, -0.1], [0, 0, Math.PI / 2]), ...each([-2.38, 2.38], (x) => [box(STRUT, [0.07, 2.5, 0.07], [x, 1.25, -0.1]), box(IRON, [0.2, 0.09, 0.4], [x, 0.05, 0])]),
        ...each([-1.4, 0, 1.4], (x) => [box(CANVAS, [0.05, 2.36, 0.02], [x, 1.28, -0.05])]), ...stencil(1 + (n % 7), [1.95, 0.42, -0.03], 0.36),
      ],
      glow: [
        // The sky of some floor, the land under it, and its sun, all the wrong way round and rather dim.
        ...[0, 1, 2, 3, 4].map((i) => box(new THREE.Color(low).lerp(new THREE.Color(high), i / 4).multiplyScalar(0.42).getHex(), [4.6, 0.46, 0.02], [0, 0.32 + i * 0.46, -0.1])),
        disc(0xffb060, 0.36, 0.36, 0.015, [0.8, 1.0, -0.085], FRONT), ...each([-1.6, -0.6, 0.5, 1.7], (x, i) => [paint(new THREE.CircleGeometry(0.62 + (i % 2) * 0.2, 20, 0, Math.PI), 0x3a1c22, [x, 0.12, -0.078])]),
      ],
    };
  },
  ropeRail: (n) => ({
    solid: [
      ...each([-1.32, 0, 1.32], (x) => [box(IRON, [0.09, 2.3, 0.14], [x, 1.15, -0.12])]), ...each([0.86, 1.02], (y) => [box(TIMBER, [2.8, 0.09, 0.16], [0, y, 0])]), box(IRON, [2.8, 0.1, 0.16], [0, 2.28, -0.12]),
      ...Array.from({ length: 9 }, (_, i) => i).flatMap((i) => [
        rod(BRASS, 0.026, 0.42, [-1.16 + i * 0.29, 0.96, 0.05]), rod(ROPE, 0.018, 1.3, [-1.16 + i * 0.29, 1.62, -0.04]),
        ...((n + i) % 3 ? [ball(ROPE, 0.09, [-1.16 + i * 0.29, 0.74, 0.1], [0.8, 1.8, 0.7])] : [box([0xc83a3a, 0xf0c040, 0x4a8a5a][i % 3], [0.08, 0.13, 0.02], [-1.16 + i * 0.29, 1.12, 0.1])]),
      ]),
    ],
    glow: [],
  }),
  counterweights: (n) => ({
    solid: [
      box(IRON, [1.64, 0.08, 0.72], [0, 0.05, 0]), ...each([-0.76, 0.76], (x) => [rod(STEEL, 0.03, 1.1, [x, 0.6, -0.2])]),
      ...each([-0.42, 0.4], (x, k) => Array.from({ length: 3 + ((n + k) % 3) }, (_, i) => box(i % 2 ? 0x5a4a44 : 0x6c5850, [0.68, 0.12, 0.5], [x + ((i * 7) % 3 - 1) * 0.02, 0.16 + i * 0.13, 0], [0, ((i * 5) % 3 - 1) * 0.04, 0]))),
      box(0xf0c040, [0.5, 0.05, 0.01], [-0.42, 0.17, 0.258]),
    ],
    glow: [],
  }),
  trapWorks: () => ({
    solid: [
      box(TIMBER, [1.7, 0.1, 1.7], [0, 0.06, 0]), box(BLACK, [1.0, 0.02, 1.0], [0, 0.12, 0]), ...each([-0.68, 0.68], (x) => each([-0.68, 0.68], (z) => [box(STRUT, [0.13, 0.9, 0.13], [x, 0.5, z])])),
      ...each([-0.68, 0.68], (z) => [box(STRUT, [1.5, 0.1, 0.1], [0, 0.92, z])]), rod(IRON, 0.04, 1.5, [0, 0.92, 0], [0, 0, Math.PI / 2]), ring(BRASS, 0.42, 0.04, [0.3, 0.92, 0], [0, Math.PI / 2, 0]),
      ...[0, 1, 2].map((i) => box(BRASS, [0.03, 0.8, 0.04], [0.3, 0.92, 0], [i * 1.05, 0, 0])), disc(ROPE, 0.12, 0.12, 0.4, [-0.3, 0.92, 0], [0, 0, Math.PI / 2]), rod(ROPE, 0.02, 0.8, [-0.3, 0.5, 0.11]),
    ],
    glow: [box(0xffa850, [0.9, 0.012, 0.9], [0, 0.135, 0])],
  }),
  // It lowers the floors in, one above the other. There is a good deal of rope on it still.
  floorDrum: () => ({
    solid: [
      disc(IRON, 1.32, 1.36, 0.16, [0, 0.08, 0], undefined, 28), disc(STRUT, 0.92, 0.92, 1.3, [0, 0.86, 0], undefined, 24), ...Array.from({ length: 8 }, (_, i) => ring(i % 2 ? ROPE : 0xb89464, 0.95, 0.075, [0, 0.36 + i * 0.145, 0], FRONT)),
      disc(IRON, 1.16, 1.16, 0.1, [0, 1.56, 0], undefined, 28), disc(BRASS, 0.3, 0.36, 0.24, [0, 1.72, 0]), rod(STEEL, 0.09, 0.7, [0, 2.0, 0]),
      ...Array.from({ length: 12 }, (_, i) => box(STEEL, [0.16, 0.1, 0.13], [Math.sin(i * 0.5236) * 1.2, 1.56, Math.cos(i * 0.5236) * 1.2], [0, i * 0.5236, 0])),
      box(DARK, [0.62, 0.9, 0.3], [0, 0.6, 1.12]), ...each([-0.18, 0, 0.18], (x, i) => [rod(CHROME, 0.018, 0.3, [x, 1.12, 1.12], [(i - 1) * 0.4, 0, 0]), ball([0xc83a3a, 0xf0c040, 0x4a8a5a][i], 0.045, [x, 1.27, 1.12 + (i - 1) * 0.06])]),
    ],
    glow: [...each([-0.16, 0, 0.16], (x, i) => [ball([0xff5a4a, 0xffc040, 0x7ae08a][i], 0.04, [x, 0.84, 1.285])]), box(TUNGSTEN, [0.4, 0.05, 0.01], [0, 0.62, 1.275])],
  }),
  paintTable: (n) => ({
    solid: [
      box(TIMBER, [1.7, 0.08, 0.76], [0, 0.72, 0]), ...each([-0.72, 0.72], (x) => each([-0.28, 0.28], (z) => [box(STRUT, [0.08, 0.7, 0.08], [x, 0.36, z])])),
      ...each([-0.6, -0.3, 0.02, 0.36], (x, i) => [disc(STEEL, 0.12, 0.11, 0.2, [x, 0.86, (i % 2) * 0.18 - 0.1]), disc(CLOTHS[(n + i) % 5], 0.105, 0.105, 0.02, [x, 0.955, (i % 2) * 0.18 - 0.1])]),
      box(STRUT, [0.05, 0.02, 0.5], [0.64, 0.77, 0], [0, 0.4, 0]), box(BLACK, [0.14, 0.04, 0.14], [0.55, 0.78, 0.24], [0, 0.4, 0]), ...each([-0.5, 0.2], (x, i) => [paint(new THREE.CircleGeometry(0.14, 12), CLOTHS[(n + i + 1) % 5], [x, 0.012, 0.4], [-Math.PI / 2, 0, 0])]),
    ],
    glow: [],
  }),
  workLamp: () => {
    const heads = [-0.17, 0.17];
    return {
      solid: [
        ...[0, 1, 2].map((i) => box(0xf0b030, [0.05, 0.62, 0.05], [Math.sin(i * 2.094) * 0.15, 0.28, Math.cos(i * 2.094) * 0.15], [Math.cos(i * 2.094) * 0.42, 0, -Math.sin(i * 2.094) * 0.42])), rod(STEEL, 0.03, 1.5, [0, 1.2, 0]),
        box(IRON, [0.56, 0.05, 0.05], [0, 1.94, 0]), ...each(heads, (x) => [box(0xf0b030, [0.29, 0.24, 0.12], [x, 2.08, 0], [0.3, 0, 0]), box(IRON, [0.1, 0.03, 0.14], [x, 2.22, -0.04])]),
      ],
      glow: each(heads, (x) => [box(0xfff4dc, [0.23, 0.17, 0.02], [x, 2.06, 0.068], [0.3, 0, 0])]),
    };
  },
  // It is left on so that nobody is ever quite alone. Nobody has asked who for.
  ghostLight: () => {
    const { solid, glow } = caged([0, 1.62, 0], 0.11);
    return { solid: [disc(IRON, 0.16, 0.22, 0.05, [0, 0.03, 0]), rod(STEEL, 0.022, 1.46, [0, 0.76, 0]), disc(BRASS, 0.05, 0.05, 0.09, [0, 1.48, 0]), ...solid], glow };
  },
};

// ---- What stands on a revolve ----------------------------------------------------

const WALL = 1.55;
/** What each set was of: the colours of its wall from the skirting up, and what is painted on it. */
const SETS = {
  office: { floor: 1, wall: 0xb8c0b0, low: 0x6a7a78, trim: 0x44505a, motif: (x) => [box(0xf2eee0, [0.34, 0.24, 0.012], [x, 1.08, 0]), box(0x5a8ab0, [0.24, 0.05, 0.016], [x, 1.1, 0])] },
  ship: { floor: 2, wall: 0x9fd8dc, low: 0xf0ead8, trim: 0xd86a4a, motif: (x) => [ring(0xf4f0e4, 0.22, 0.045, [x, 1.02, 0]), disc(0x2f7a9a, 0.2, 0.2, 0.012, [x, 1.02, 0], FRONT)] },
  fair: { floor: 3, wall: 0xf0dcb0, low: 0xb8303a, trim: 0xf0b83a, motif: (x, i) => [box(i % 2 ? 0xb8303a : 0x2f7a8a, [0.3, 0.86, 0.012], [x, 1.02, 0]), ball(0xf0b83a, 0.06, [x, 1.32, 0], [1, 1, 0.3])] },
  library: { floor: 4, wall: 0x6a4630, low: 0x4a3022, trim: 0xc8984a, motif: (x, i) => [0.72, 1.04, 1.34].flatMap((y, k) => [-0.12, 0, 0.12].map((dx, j) => box(CLOTHS[(i + j + k) % 5], [0.09, 0.22, 0.014], [x + dx, y, 0]))) },
  departures: { floor: 5, wall: 0xd4dce4, low: 0x5a6a7c, trim: 0x58c8e8, motif: (x) => [disc(0x1c2a44, 0.24, 0.24, 0.012, [x, 1.04, 0], FRONT), ...[[-0.08, 0.06], [0.07, -0.05], [0.02, 0.13]].map(([dx, dy]) => ball(0xfff4d0, 0.018, [x + dx, 1.04 + dy, 0]))] },
  castle: { floor: 6, wall: 0xa89c90, low: 0x7c7068, trim: 0x8a4a9a, motif: (x) => [box(0x8a4a9a, [0.26, 0.56, 0.012], [x, 1.1, 0]), cone(0x8a4a9a, 0.13, 0.16, [x, 0.75, 0], [Math.PI, 0, 0]), ball(0xe8c04a, 0.06, [x, 1.14, 0], [1, 1, 0.3])] },
};

/**
 * A flat of a set, `length` long and as deep as `thick`, along x with its painted side to -z: the
 * wall of some floor on that side, and canvas, timber and a number on this one.
 */
export function sceneryFlat(set, length, thick) {
  const { floor, wall, low, trim, motif } = SETS[set];
  const face = -thick / 2;
  const count = Math.max(1, Math.round(length / 0.9));
  const at = (i) => -length / 2 + ((i + 0.5) * length) / count;
  return {
    solid: [
      box(wall, [length, WALL - 0.5, thick * 0.4], [0, 0.5 + (WALL - 0.5) / 2, face + thick * 0.2]), box(low, [length, 0.5, thick * 0.4], [0, 0.25, face + thick * 0.2]), box(trim, [length, 0.06, 0.03], [0, 0.52, face - 0.004]),
      box(trim, [length, 0.07, thick * 0.6], [0, WALL, face + thick * 0.28]), ...Array.from({ length: count }, (_, i) => i).flatMap((i) => motif(at(i), i).map((part) => part.translate(0, 0, face - 0.008))),
      // The side nobody was meant to see.
      box(CANVAS, [length - 0.04, WALL - 0.06, 0.012], [0, WALL / 2, face + thick * 0.42]), ...each([0.07, 0.78, WALL - 0.06], (y) => [box(TIMBER, [length, 0.08, thick * 0.3], [0, y, face + thick * 0.58])]),
      ...Array.from({ length: count + 1 }, (_, i) => box(TIMBER, [0.08, WALL, thick * 0.3], [-length / 2 + 0.04 + (i * (length - 0.08)) / count, WALL / 2, face + thick * 0.58])),
      ...Array.from({ length: count }, (_, i) => box(STRUT, [0.05, 0.86, 0.03], [at(i), 0.42, face + thick * 0.62], [0, 0, i % 2 ? 0.6 : -0.6])), ...stencil(floor, [at(Math.floor(count / 2)) + 0.08, 1.12, face + thick * 0.46], 0.36),
    ],
    glow: [],
  };
}
