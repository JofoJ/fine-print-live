// Who is still in Undertow, for floorPeople.js: each has a reason, and most of them are carrying it.

import { arm, eyes, worker } from './officeFigures.js';
import { ball, box, cone, rod } from './paint.js';

const OILSKIN = 0xd8a83a;
const WAX = 0xeee2c4;
const FLAME = 0xffd88a;
const ROPE = 0xc8b890;
const CHART = 0xe6dcc0;
const LEATHER = 0x6a4632;
const BRASS = 0xc09244;

const candle = (x, y, z, tall) => [rod(WAX, 0.035, tall, [x, y + tall / 2, z])];
const flame = (x, y, z) => cone(FLAME, 0.028, 0.1, [x, y + 0.05, z]);
/** A shoe with its toe to +z. No two of them are a pair. */
const shoe = (color, [x, y, z], turn = 0) => [
  box(color, [0.1, 0.06, 0.24], [x, y, z], [0, turn, 0]), box(color, [0.1, 0.1, 0.11], [x - Math.sin(turn) * 0.07, y + 0.06, z - Math.cos(turn) * 0.07], [0, turn, 0]),
];
const SHOES = [0x7a3434, 0x2a2a30, 0xd8cdb4, 0x3a5a7a, 0x8a6236, 0x4a6a44];

export const UNDERTOW_PEOPLE = {
  // He brings people. Taking them back is a different licence.
  f10_ferryman: () => ({
    solid: [
      ...worker({ skin: 0xb88a68, hair: 0xd8d4cc, top: OILSKIN, legs: 0x3a4a4a, wide: 1.15 }), cone(OILSKIN, 0.4, 0.62, [0, 0.62, 0]), rod(OILSKIN, 0.36, 0.03, [0, 1.47, -0.05], [-0.16, 0, 0]), ball(OILSKIN, 0.21, [0, 1.5, -0.03], [1, 0.72, 1]),
      ball(0xd8d4cc, 0.13, [0, 1.2, 0.12], [1, 1.1, 0.6]), rod(0x3a3430, 0.014, 0.3, [-0.38, 0.72, 0.14]), box(0x4a4640, [0.13, 0.03, 0.13], [-0.38, 0.56, 0.14]), box(0x4a4640, [0.13, 0.03, 0.13], [-0.38, 0.38, 0.14]),
    ],
    glow: [rod(FLAME, 0.045, 0.14, [-0.38, 0.47, 0.14])],
    arm: arm([0.36, 1.08, 0], OILSKIN, 0xb88a68, [rod(0x7a6248, 0.026, 1.96, [0, 0.0, 0.08]), box(0x4a4640, [0.12, 0.05, 0.05], [0, 0.97, 0.08])]),
  }),
  f10_candlewright: () => ({
    solid: [
      ...worker({ skin: 0x8a5a3e, hair: 0x2a2220, top: 0x6a4a5a, legs: 0x4a4048, tall: 0.96 }), box(WAX, [0.4, 0.66, 0.03], [0, 0.72, 0.15]), rod(0x4a4048, 0.27, 0.03, [0, 1.42, 0]), rod(0x4a4048, 0.17, 0.14, [0, 1.5, 0]),
      ...[0, 1, 2, 3, 4, 5].flatMap((i) => candle(Math.sin(i * 1.047) * 0.22, 1.43, Math.cos(i * 1.047) * 0.22, 0.09 + (i % 3) * 0.04)), ...[-0.15, -0.05, 0.05, 0.15].flatMap((x) => candle(x, 0.5, 0.19, 0.2)), box(LEATHER, [0.46, 0.05, 0.3], [0, 0.71, 0.03]),
    ],
    glow: [...[0, 1, 2, 3, 4, 5].map((i) => flame(Math.sin(i * 1.047) * 0.22, 1.52 + (i % 3) * 0.04, Math.cos(i * 1.047) * 0.22)), flame(-0.31, 0.88, 0.14)],
    arm: arm([0.28, 1.0, 0], 0x6a4a5a, 0x8a5a3e, [rod(BRASS, 0.012, 0.6, [0, -0.42, 0.22], [1.2, 0, 0]), cone(BRASS, 0.04, 0.08, [0, -0.32, 0.5])]),
  }),
  // Retired. The rope went with something on the end of it, and he has kept what came away in his hands.
  f10_bell_ringer: () => ({
    solid: [
      ...worker({ skin: 0xd8a888, hair: 0x8a8a84, top: 0x7a3a40, legs: 0x3a3a40, tall: 1.05, wide: 1.28 }), box(0x3a3a40, [0.44, 0.14, 0.42], [0, 1.58, 0.0]), box(0x3a3a40, [0.36, 0.03, 0.16], [0, 1.52, 0.25]), ball(0xe8e2d4, 0.1, [-0.2, 1.36, 0], [0.6, 1, 1]), ball(0xe8e2d4, 0.1, [0.2, 1.36, 0], [0.6, 1, 1]),
      ...[0, 1, 2].map((i) => rod(ROPE, 0.27 - i * 0.03, 0.05, [-0.12, 0.62 + i * 0.05, 0.02], [0.1, 0, 0.1])), rod(BRASS, 0.05, 0.02, [0.12, 1.1, 0.18], [Math.PI / 2, 0, 0]), ...eyes(0x2a2220, 1.42, 0.17),
    ],
    glow: [],
    arm: arm([0.4, 1.14, 0], 0x7a3a40, 0xd8a888, [...[0xb84a4a, 0xe8e4d4, 0x3a5a9a, 0xb84a4a].map((color, i) => rod(color, 0.055, 0.1, [0, -0.34 - i * 0.1, 0.1])), rod(ROPE, 0.02, 0.32, [0, -0.86, 0.1]), cone(ROPE, 0.05, 0.1, [0, -1.0, 0.1])]),
  }),
  // It is an excellent map. It was accurate on the day.
  f10_cartographer: () => ({
    solid: [
      ...worker({ skin: 0xe8c4a4, hair: 0x9a5a34, top: 0x3a5a5e, legs: 0x5a5048, tall: 1.04, wide: 0.9 }), ball(0x9a5a34, 0.11, [0, 1.56, -0.1]), ...[-0.055, 0.055].map((x) => rod(BRASS, 0.045, 0.012, [x, 1.4, 0.165], [Math.PI / 2, 0, 0])),
      box(LEATHER, [0.68, 0.04, 0.46], [0, 0.92, 0.36], [0.3, 0, 0]), box(CHART, [0.6, 0.02, 0.4], [0, 0.945, 0.36], [0.3, 0, 0]), ...[[-0.16, 0.12, 0.14], [0.1, 0.2, 0.06], [0.04, 0.08, -0.1]].map(([x, w, z]) => box(0x4a8a8a, [w, 0.012, 0.03], [x, 0.962 - z * 0.3, 0.36 + z], [0.3, 0.5, 0])),
      ...[[-0.2, 0.5], [0, 0.25], [0.16, 0.6]].map(([x, turn]) => rod(CHART, 0.05, 0.86, [x, 1.18, -0.24], [0, 0, turn - 0.4])), box(LEATHER, [0.3, 0.42, 0.14], [0, 0.9, -0.22]),
    ],
    glow: [],
    arm: arm([0.27, 1.12, 0], 0x3a5a5e, 0xe8c4a4, [box(0xf4f0e4, [0.02, 0.32, 0.07], [0, -0.44, 0.14], [0.4, 0, 0])]),
  }),
  f10_lost_property: () => ({
    solid: [
      ...worker({ skin: 0xc8966e, hair: 0x3a3230, top: 0x4a5a78, legs: 0x343c50, tie: 0xb84a4a, tall: 0.94, wide: 1.05 }), box(0x4a5a78, [0.38, 0.1, 0.36], [0, 1.42, 0]), box(0x1c1c22, [0.34, 0.02, 0.14], [0, 1.38, 0.23]), box(BRASS, [0.1, 0.06, 0.02], [0, 1.43, 0.19]),
      // A great many shoes: a string of them round the neck, and the rest at the feet.
      ...[-2, -1, 0, 1, 2].flatMap((i) => shoe(SHOES[i + 2], [i * 0.1, 0.92 + Math.abs(i) * 0.09, 0.24 - Math.abs(i) * 0.03], i * 0.4)), box(LEATHER, [0.62, 0.3, 0.36], [-0.52, 0.15, 0.3]),
      ...[[-0.72, 0.34, 0.3, 0.3], [-0.54, 0.35, 0.36, 1.4], [-0.38, 0.34, 0.26, -0.5], [-0.58, 0.44, 0.28, 2.2]].flatMap(([x, y, z, turn], i) => shoe(SHOES[i + 1], [x, y, z], turn)), ...shoe(SHOES[5], [0.4, 0.04, 0.42], -0.8),
    ],
    glow: [],
    arm: arm([0.29, 1.0, 0], 0x4a5a78, 0xc8966e, [box(CHART, [0.1, 0.16, 0.01], [0, -0.7, 0.2]), ...shoe(0xc8963a, [0, -0.54, 0.1])]),
  }),
};
