// What stands in the country of Double Booked and is not furniture: the ship called No Strings and the wing of
// it that is backstage, two places that were once fought over and are looked after now, and the landing light.
// Everything of theirs is stuffed: there is not a corner on it, and it has been thought about a good deal.
// Each is { solid, glow } about its own middle, with its front to +z and its side to +x.

import * as THREE from 'three';
import { all, bulb, spread } from './buildingBits.js';
import { castleParts, hallParts } from './hillBuildings.js';
import { landingLight } from './holdingCountry.js';
import { ball, box, cone, paint, rod } from './paint.js';

export const PINK = 0xf07ab4;
export const PINK_DEEP = 0xc84a8e;
export const TURQUOISE = 0x3cc8c0;
export const TURQUOISE_DEEP = 0x1f8c92;
export const MILK = 0xfff0ea;
export const HONEY = 0xffd88a;
const { PI, sin, cos, sign, abs } = Math;

/**
 * A cushion `[w, h, d]` across, its middle at a point: a ball that has been told to be a box, and has come as
 * near as it could. `color` is one, or several, which go round it in soft stripes. `square` is from 0, a ball, to 1.
 */
export function cushion(color, [w, h, d], [x, y, z], { square = 0.5, round = 24, high = 12, turn = [0, 0, 0] } = {}) {
  const geometry = new THREE.SphereGeometry(1, round, high);
  const at = geometry.getAttribute('position');
  const power = 1 - square * 0.8;
  const out = (value) => sign(value) * abs(value) ** power;
  const stripes = Array.isArray(color) ? color.map((each) => new THREE.Color(each)) : null;
  const colors = stripes && new Float32Array(at.count * 3);
  for (let i = 0; i < at.count; i += 1) {
    if (stripes) {
      const gore = Math.floor(((i % (round + 1)) / round) * stripes.length * 4) % stripes.length;
      stripes[gore].toArray(colors, i * 3);
    }
    at.setXYZ(i, (out(at.getX(i)) * w) / 2, (out(at.getY(i)) * h) / 2, (out(at.getZ(i)) * d) / 2);
  }
  geometry.computeVertexNormals();
  const made = paint(geometry, stripes ? 0xffffff : color, [x, y, z], turn);
  if (stripes) made.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return made;
}

/** The sign of their house: a balloon, and nothing holding it. `size` is how far it is across. */
export const looseBalloon = ([x, y, z], size, color = PINK, round = 14) => [
  cushion(color, [size, size * 1.18, size], [x, y, z], { square: 0, round, high: Math.round(round * 0.7) }),
  cone(color, size * 0.09, size * 0.13, [x, y - size * 0.63, z]),
];

/** Round windows along an oval, `count` of them from one turn to another, all of them lit. */
const portholes = (count, [rx, rz], y, size, from = 0, to = PI * 2, color = HONEY) => spread(count, (share) => {
  const turn = from + (share + 0.5) * (to - from);
  return [paint(new THREE.CylinderGeometry(size, size, 0.12, 14).rotateX(PI / 2), color, [sin(turn) * rx, y, cos(turn) * rz], [0, turn, 0])];
});
/** Where the round of a cushion is, at a height from -1 to 1: how much of its width is left. */
const waist = (up, square) => {
  const power = 1 - square * 0.8;
  const low = abs(up) ** (1 / power);
  return Math.sqrt(1 - Math.min(1, low * low)) ** power;
};

/**
 * No Strings: four cushions on four fat feet, and the biggest balloon anybody has seen, tied to nothing. It is
 * the tallest thing in the realm by a long way, and its lamps are what lights half of it.
 */
export function shipParts({ width, depth, height }) {
  const [w, d] = [width, depth];
  const top = height * 0.56;
  const HULL = 0.42;
  const [hullHigh, hullAt] = [height * 0.34, height * 0.3];
  const ring = (up, out = 0.04) => {
    const share = waist(up, HULL);
    return [(w / 2) * share + out, (d / 2) * share + out];
  };
  const crown = height * 0.98;
  return all(
    // The hull, milk above and turquoise below, buttoned like a chair.
    { solid: [cushion([MILK, MILK, PINK, MILK], [w, hullHigh, d], [0, hullAt, 0], { square: HULL, round: 48, high: 14 }), cushion(TURQUOISE, [w * 0.9, height * 0.2, d * 0.88], [0, height * 0.17, 0], { square: 0.4, round: 32 })] },
    { solid: spread(18, (share) => { const turn = share * PI * 2; const [rx, rz] = ring(0.62, 0); return [ball(PINK_DEEP, 0.16, [sin(turn) * rx, hullAt + hullHigh * 0.31, cos(turn) * rz], [1, 0.7, 1])]; }) },
    { glow: [...portholes(20, ring(0, 0), hullAt, 0.42), ...spread(44, (share) => { const turn = share * PI * 2; const [rx, rz] = ring(-0.55); return [bulb([sin(turn) * rx, hullAt - hullHigh * 0.275, cos(turn) * rz], 0x8afff4, 0.1)]; })] },
    // The deck over it, and a lounge on that.
    { solid: [cushion(PINK, [w * 0.7, height * 0.2, d * 0.7], [0, top - height * 0.06, 0], { square: 0.45, round: 32 }), cushion([TURQUOISE, MILK], [w * 0.46, height * 0.2, d * 0.5], [0, top + height * 0.05, 0], { square: 0.35, round: 32 })] },
    { glow: [...portholes(12, [w * 0.35, d * 0.35], top - height * 0.05, 0.3, -PI * 0.4, PI * 0.95, 0xffb8dc), ...spread(26, (share) => { const turn = share * PI * 2; return [bulb([sin(turn) * w * 0.235, top + height * 0.07, cos(turn) * d * 0.255], HONEY, 0.09)]; })] },
    // The balloon. It holds the whole thing up, and is held on by goodwill.
    { solid: [cushion([PINK, PINK, MILK, TURQUOISE], [height * 0.62, height * 0.66, height * 0.62], [0, crown, 0], { square: 0.06, round: 32, high: 18 }), cone(PINK_DEEP, height * 0.07, height * 0.1, [0, crown - height * 0.35, 0])] },
    { glow: [...spread(3, (row) => spread(18, (share) => { const turn = share * PI * 2 + row; const up = row * 0.9; const r = height * 0.315 * Math.sqrt(1 - up * up * 0.88); return [bulb([sin(turn) * r, crown + up * height * 0.33, cos(turn) * r], row > 0 ? HONEY : 0x8afff4, 0.1)]; }))] },
    // Two smaller ones, for company.
    ...[[-0.34, 0.12, 0.17, TURQUOISE], [0.33, -0.18, 0.2, MILK]].map(([x, z, size, color]) => ({ solid: looseBalloon([x * w, top + height * (0.12 + size), z * d], height * size, color) })),
    // Feet, and the way in, which is shut, and is a step with a bow on it.
    { solid: [...[-1, 1].flatMap((a) => [-1, 1].flatMap((b) => [cushion(PINK, [2.2, 1.5, 2.2], [a * w * 0.36, 0.7, b * d * 0.34], { square: 0.3, round: 16, high: 10 }), rod(MILK, 0.42, height * 0.16, [a * w * 0.35, height * 0.13, b * d * 0.33])])), cushion(MILK, [4.4, 0.7, 2.4], [w * 0.16, 0.3, d * 0.46], { square: 0.5, round: 20, high: 8 }), cushion(PINK_DEEP, [2.3, 2.9, 0.5], [w * 0.16, 1.9, d * 0.47], { square: 0.55, round: 20, high: 10 })] },
    { glow: [cushion(HONEY, [1.7, 2.2, 0.3], [w * 0.16, 1.9, d * 0.47 + 0.16], { square: 0.55, round: 16, high: 8 }), ...[-1, 1].map((s) => ball(0xffb8dc, 0.24, [w * 0.16 + s * 1.7, 2.2, d * 0.47 + 0.1]))] },
  );
}

/** Over the room that is backstage: a wing of the ship, laid down on the grass like a bolster. */
export function wingParts({ width, depth, door = 0 }) {
  const [w, d] = [width + 1.9, depth + 1.9];
  const tall = 5.4;
  return all(
    { solid: [cushion([MILK, PINK], [w, tall, d], [0, tall / 2 - 0.2, 0], { square: 0.72, round: 48, high: 14 }), cushion(TURQUOISE, [w * 0.62, 1.5, d * 0.6], [0, tall - 0.1, 0], { square: 0.5, round: 24, high: 10 })] },
    // The curtain in the way in, and what is written over it, which is a balloon.
    { solid: [cushion(TURQUOISE_DEEP, [3, 3, 0.8], [door, 1.3, d / 2 - 0.1], { square: 0.6, round: 20, high: 10 }), ...spread(5, (share, i) => [rod(i % 2 ? PINK : PINK_DEEP, 0.26, 2.3, [door + share * 2, 1.15, d / 2 + 0.24])]), ...looseBalloon([door, 3.6, d / 2 + 0.2], 1)] },
    { glow: [...spread(4, (share) => [paint(new THREE.CylinderGeometry(0.36, 0.36, 0.1, 14).rotateZ(PI / 2), HONEY, [w / 2, 2.4, share * d * 0.8])]), ...spread(6, (share) => (abs(share * w * 0.85 - door) < 1.9 ? [] : [paint(new THREE.CylinderGeometry(0.36, 0.36, 0.1, 14).rotateX(PI / 2), HONEY, [share * w * 0.85, 2.4, d / 2])])), ...spread(24, (share) => { const turn = share * PI * 2; return [bulb([sin(turn) * w * 0.31, tall + 0.05, cos(turn) * d * 0.3], 0x8afff4, 0.09)]; })] },
  );
}

/** The Show Castle and the Deed Hall, shut for the night, with a lantern left in the door. */
const keepHouse = ({ id, width, depth }) => all(
  (id === 'deed_hall' ? hallParts : castleParts)({ width: width - 2, depth: depth - 2, door: 0, east: false }),
  { solid: [box(0x573c28, [1.9, 2.2, 0.2], [0, 1.1, depth / 2 - 0.05]), rod(0x9a7048, 0.05, 1.9, [1.7, 0.95, depth / 2 + 0.3])], glow: [ball(0xffb45a, 0.2, [1.7, 1.95, depth / 2 + 0.3])] },
);

/** The styles of building that Floor 15 has and no other: each takes { width, depth, height, n, id }. */
export const BOOKED_STYLES = { softShip: shipParts, keepHouse };

/** What can be seen past the end of the ground on it. */
export const BOOKED_SIGHTS = {
  /** The door in the hill, with nothing in front of it now. It has no handle, and there is a light under it. */
  hillDoor: () => ({
    solid: [
      box(0x5d5a66, [3, 2.9, 0.5], [0, 1.45, -0.55]), ...[-1, 1].map((s) => box(0x8d8a92, [0.42, 2.5, 0.5], [s * 0.95, 1.25, -0.2])), box(0x8d8a92, [2.4, 0.44, 0.54], [0, 2.6, -0.2]),
      box(0x39404e, [1.5, 2.2, 0.14], [0, 1.2, -0.25]), ...[0.6, 1.75].map((y) => box(0x20242e, [1.5, 0.16, 0.06], [0, y, -0.16])), box(0x8d8a92, [2.6, 0.12, 0.9], [0, 0.03, 0.2]),
      // Whoever stood here waiting left a stool, and a stub of candle.
      rod(0x8f6b46, 0.22, 0.05, [1.55, 0.44, 0.5]), ...[0, 2.1, 4.2].map((turn) => rod(0x8f6b46, 0.025, 0.44, [1.55 + sin(turn) * 0.15, 0.22, 0.5 + cos(turn) * 0.15])), rod(0xf2ead4, 0.045, 0.1, [1.55, 0.52, 0.5]),
    ],
    glow: [box(0xffe2a0, [1.44, 0.07, 0.05], [0, 0.12, -0.17]), box(0xffe2a0, [1.3, 0.012, 0.5], [0, 0.1, 0.14]), paint(new THREE.TorusGeometry(0.24, 0.04, 6, 12), 0x8a7dff, [0, 1.2, -0.15])],
  }),
  /** Their stage: round, padded, and laid on the grass like a rug. Whoever is on it is in the show. */
  stageRound: () => {
    const [rx, rz] = [11.2, 7.8];
    const disc = (color, from, to, y) => paint(new THREE.RingGeometry(from, to, 56).rotateX(-PI / 2).scale(rx, 1, rz), color, [0, y, 0]);
    return {
      solid: [
        disc(PINK, 0.94, 1, 0.004), ...spread(4, (share, i) => [disc(i % 2 ? 0xe0a8c4 : 0xc890b4, i * 0.235, (i + 1) * 0.235, 0.004)]), disc(MILK, 0.2, 0.225, 0.007), disc(MILK, 0.67, 0.685, 0.007),
        // A star in the middle, where one is to stand.
        ...spread(5, (share) => [paint(new THREE.CircleGeometry(0.9, 3).rotateX(-PI / 2).scale(1.5, 1, 0.5).translate(0.9, 0, 0), HONEY, [0, 0.008, 0], [0, share * PI * 2, 0])]),
      ],
      glow: spread(40, (share) => { const turn = share * PI * 2; return [bulb([sin(turn) * rx * 0.97, 0.05, cos(turn) * rz * 0.97], (share * 40 + 20) % 2 < 1 ? 0xffa8d4 : 0x8afff4, 0.08)]; }),
    };
  },
  /** The landing light, swept, and lit. Whoever swept it has gone in. */
  landingLamp: () => {
    const { solid, glow } = landingLight();
    return {
      solid: [...solid.slice(0, 10), ...[-4.6, 4.6].map((x) => paint(new THREE.CylinderGeometry(0.34, 0.42, 0.16, 12), 0x5a5c66, [x, 0.08, 0]))],
      glow: [...glow, ...spread(12, (share) => { const turn = share * PI * 2; return [ball(0x8ae8ff, 0.07, [sin(turn) * 1.62, 0.18, cos(turn) * 1.62])]; })],
    };
  },
};
