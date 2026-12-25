// What the halls of any floor can have in them, as painted shapes, whatever the floor.

import { box } from './paint.js';

/** Where the face of a progress board is on its tiles, and how big. boardView.js writes on it. */
export const BOARD_FACE = Object.freeze({ y: 1.5, z: -0.33, width: 1.66, height: 0.94 });

export const HALL_SHAPES = {
  progressBoard: () => {
    const { y, z, width, height } = BOARD_FACE;
    return {
      solid: [
        box(0x1c222c, [width + 0.16, height + 0.16, 0.08], [0, y, z - 0.05]),
        box(0xc99a3e, [width + 0.2, 0.05, 0.12], [0, y + height / 2 + 0.09, z - 0.04]),
        box(0xc99a3e, [width + 0.2, 0.05, 0.12], [0, y - height / 2 - 0.09, z - 0.04]),
        ...[-0.72, 0.72].map((x) => box(0x3a4250, [0.07, y, 0.07], [x, y / 2, z - 0.06])),
      ],
      glow: [],
    };
  },
};
