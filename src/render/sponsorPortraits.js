// The sponsors as they look, for the panel that has what they offer: one 48x48 pixel picture each, painted from
// a few shapes. Nothing here is smoothed, so it sits beside the 16x16 icons.

import { cssColor } from './crests.js';

export const PORTRAIT_SIZE = 48;
const INK = '#120e14';

function brushOn(ctx, scale) {
  const box = (x, y, w, h, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x) * scale, Math.round(y) * scale, Math.round(w) * scale, Math.round(h) * scale);
  };
  /** An ellipse, or the part of it between two rows. */
  const oval = (cx, cy, rx, ry, color, from = 0, to = PORTRAIT_SIZE) => {
    for (let y = Math.max(from, Math.floor(cy - ry)); y < Math.min(to, cy + ry + 1); y += 1) {
      const across = 1 - ((y + 0.5 - cy) / ry) ** 2;
      if (across <= 0) continue;
      const half = rx * Math.sqrt(across);
      const left = Math.round(cx - half);
      box(left, y, Math.round(cx + half) - left, 1, color);
    }
  };
  /** Any flat shape, by its corners. */
  const shape = (corners, color) => {
    const rows = corners.map(([, y]) => y);
    for (let y = Math.floor(Math.min(...rows)); y < Math.max(...rows); y += 1) {
      const at = [];
      corners.forEach(([x1, y1], i) => {
        const [x2, y2] = corners[(i + 1) % corners.length];
        if ((y1 <= y + 0.5) !== (y2 <= y + 0.5)) at.push(x1 + ((y + 0.5 - y1) * (x2 - x1)) / (y2 - y1));
      });
      at.sort((a, b) => a - b);
      for (let i = 0; i + 1 < at.length; i += 2) box(at[i], y, Math.max(1, Math.round(at[i + 1]) - Math.round(at[i])), 1, color);
    }
  };
  return { box, oval, shape };
}

const PAINT = {
  grubb({ box, oval, shape }) {
    shape([[3, 48], [8, 38], [28, 38], [34, 48]], '#6b4a2c');
    shape([[11, 48], [13, 38], [24, 38], [26, 48]], '#d9cba4');
    shape([[8, 25], [0, 15], [10, 19]], '#3f8a45');
    shape([[28, 25], [36, 14], [26, 19]], '#3f8a45');
    oval(18, 25, 11, 13, '#58ac58');
    oval(18, 31, 8, 6, '#6cc067');
    shape([[17, 24], [21, 24], [22, 31], [15, 31]], '#3f8a45');
    box(7, 14, 22, 3, '#4a2f1a');
    for (const x of [13, 23]) { oval(x, 15, 5, 5, '#d6a03a'); oval(x, 15, 3, 3, '#9fe6d0'); box(x - 2, 13, 2, 1, '#ffffff'); }
    for (const x of [13, 23]) { oval(x, 23, 2.6, 2.2, '#fff6c8'); box(x, 22, 1, 2, INK); }
    box(12, 34, 12, 2, INK); box(14, 34, 2, 1, '#fff6d8'); box(20, 34, 2, 2, '#fff6d8');
    // The daughter, and the label she is writing.
    shape([[31, 48], [33, 42], [44, 42], [47, 48]], '#8a3f6a');
    shape([[32, 37], [28, 32], [34, 34]], '#58ac58'); shape([[44, 37], [48, 32], [42, 34]], '#58ac58');
    oval(38, 36, 6.5, 7, '#74c870');
    oval(38, 30, 6, 3, '#a4442e'); oval(31.5, 30, 2, 3, '#a4442e'); oval(44.5, 30, 2, 3, '#a4442e');
    for (const x of [35, 40]) { box(x, 35, 2, 2, INK); box(x, 35, 1, 1, '#ffffff'); }
    box(36, 40, 4, 1, INK);
    box(39, 43, 8, 5, '#f4e8c4'); box(40, 44, 6, 1, '#7a6a4a'); box(40, 46, 4, 1, '#7a6a4a');
  },
  ossuary({ box, oval, shape }) {
    shape([[2, 48], [9, 34], [39, 34], [46, 48]], '#3a2456');
    oval(24, 23, 17, 21, '#4f3178');
    oval(24, 25, 13, 17, '#1d1230');
    oval(24, 21, 10.5, 11, '#efe5cb');
    shape([[17, 28], [31, 28], [29, 38], [19, 38]], '#efe5cb');
    for (const x of [19.5, 28.5]) { oval(x, 22, 3.6, 4, INK); box(x - 1, 22, 2, 2, '#c69bff'); }
    shape([[24, 25], [26, 29], [22, 29]], INK);
    box(19, 33, 10, 1, INK); for (const x of [20, 22, 24, 26, 28]) box(x, 32, 1, 4, INK);
    oval(24, 7, 7, 4, '#c69bff'); oval(24, 6, 3, 2, '#f3e6ff'); box(14, 9, 20, 2, '#2a1842');
    for (const [x, y] of [[13, 39], [16, 41], [20, 42], [24, 43], [28, 42], [32, 41], [35, 39]]) oval(x, y, 1.6, 1.6, '#f6f0e2');
    box(36, 14, 1, 5, '#d8c9a0'); shape([[33, 21], [36.5, 18], [40, 21], [40, 28], [33, 28]], '#f4e2ae'); box(35, 23, 3, 1, '#8a3a2a'); box(35, 25, 4, 1, '#8a3a2a');
  },
  kindly_void({ box, oval }) {
    for (const [x, y, c] of [[4, 6, '#ffffff'], [9, 40, '#9ad8ff'], [42, 8, '#ffffff'], [44, 30, '#c8a8ff'], [6, 24, '#c8a8ff'], [38, 43, '#ffffff'], [15, 3, '#9ad8ff'], [30, 45, '#c8a8ff']]) box(x, y, 1, 1, c);
    oval(24, 23, 21, 19, '#3a3078'); oval(24, 23, 19, 17.5, '#6a5cc8'); oval(24, 23, 17.5, 16.5, '#9ad8ff'); oval(24, 23, 16, 15.5, '#05040c');
    for (const x of [17.5, 30.5]) { oval(x, 20, 3.6, 4.4, '#dff4ff'); oval(x, 21, 2, 3, '#1b1638'); box(x - 1, 18, 1, 2, '#ffffff'); }
    box(14, 13, 5, 1, '#9ad8ff'); box(13, 14, 2, 1, '#9ad8ff'); box(29, 13, 5, 1, '#9ad8ff'); box(33, 14, 2, 1, '#9ad8ff');
    for (const [x, y, w] of [[19, 28, 2], [21, 29, 6], [27, 28, 2]]) box(x, y, w, 1, '#dff4ff');
    oval(13, 26, 2, 1.4, '#7a4a8a'); oval(35, 26, 2, 1.4, '#7a4a8a');
    // It has dressed for the occasion.
    oval(19.5, 41, 4.5, 3.4, '#d4486a'); oval(28.5, 41, 4.5, 3.4, '#d4486a'); oval(24, 41, 2.2, 2.4, '#8e2442');
  },
  vex({ box, oval, shape }) {
    shape([[2, 48], [8, 36], [40, 36], [46, 48]], '#5c2320');
    shape([[14, 36], [34, 36], [28, 48], [20, 48]], '#e8edf2');
    box(20, 30, 8, 9, '#8f5a40');
    oval(24, 20, 11, 14, '#b5785a');
    shape([[12, 20], [11, 8], [18, 3], [31, 3], [37, 8], [36, 20], [34, 12], [22, 9], [14, 13]], '#c9ced6');
    shape([[13, 9], [20, 4], [30, 4], [24, 8]], '#eef2f6');
    box(14, 18, 7, 2, '#6d737c'); box(27, 18, 7, 2, '#6d737c');
    box(16, 21, 4, 2, '#fff8ea'); box(18, 21, 1, 2, INK);
    // Won the season, and left an eye in it.
    shape([[27, 19], [34, 19], [33, 25], [28, 25]], INK); box(13, 15, 23, 1, INK); 
    box(23, 21, 2, 6, '#8f5a40');
    box(15, 25, 1, 5, '#e8b49a'); box(16, 27, 1, 5, '#e8b49a');
    box(20, 30, 8, 1, '#5a2a20'); box(27, 29, 2, 1, '#5a2a20');
    box(16, 38, 1, 8, INK); box(32, 38, 1, 8, INK); oval(24, 44, 3, 3, '#f0c23c'); box(26, 42, 4, 2, '#f0c23c'); box(23, 43, 2, 2, '#8a6a14');
  },
  brazen_choir({ box, oval }) {
    const cannon = (x, y, r, blush) => {
      oval(x, y, r + 2, r + 2, '#4a2010'); oval(x, y, r + 1, r + 1, '#e0a040'); oval(x, y, r - 1, r - 1, '#a86820');
      oval(x, y + 2, r - 3, r - 4, INK); oval(x, y + r - 3, Math.max(1.5, r - 5), 1.6, blush);
      for (const side of [-1, 1]) { oval(x + side * r * 0.42, y - r - 0.5, 2, 2.2, '#fff6d8'); box(x + side * r * 0.42, y - r, 1, 2, INK); }
    };
    box(0, 41, 48, 7, '#5a2a18'); box(0, 41, 48, 1, '#8a4a28');
    cannon(10, 17, 7, '#c84a3a'); cannon(38, 17, 7, '#c84a3a'); cannon(24, 31, 11, '#e05a48');
    for (const [x, y] of [[3, 4], [22, 6], [43, 3]]) { box(x, y, 1, 6, '#ffe0a0'); box(x, y, 3, 1, '#ffe0a0'); oval(x - 0.5, y + 6, 1.8, 1.4, '#ffe0a0'); }
  },
  duchess({ box, oval, shape }) {
    shape([[4, 48], [6, 28], [17, 39], [31, 39], [42, 28], [44, 48]], '#1e4aa0');
    shape([[6, 28], [17, 39], [14, 41], [5, 34]], '#f6f07a'); shape([[42, 28], [31, 39], [34, 41], [43, 34]], '#f6f07a');
    box(21, 32, 6, 9, '#a9c9ee');
    // Storm cloud, set and lacquered.
    for (const [x, y, r] of [[13, 13, 8], [35, 13, 8], [24, 8, 9], [9, 21, 5], [39, 21, 5], [18, 5, 5], [31, 5, 5]]) oval(x, y, r, r * 0.85, '#dfe9f8');
    for (const [x, y, r] of [[13, 15, 5], [35, 15, 5], [24, 11, 6]]) oval(x, y, r, r * 0.7, '#a8bfe4');
    oval(24, 23, 9, 12, '#c6def6');
    shape([[14, 23], [9, 18], [16, 19]], '#c6def6'); shape([[34, 23], [39, 18], [32, 19]], '#c6def6');
    for (const x of [18, 26]) { box(x, 23, 5, 1, INK); box(x, 22, 5, 1, '#5f7ec8'); }
    box(17, 19, 5, 1, '#6f88b8'); box(26, 19, 5, 1, '#6f88b8');
    box(24, 24, 1, 4, '#8fb2de'); box(22, 31, 4, 1, '#d8486a'); box(23, 30, 2, 1, '#d8486a');
    shape([[17, 14], [20, 9], [22, 13], [24, 7], [26, 13], [28, 9], [31, 14]], '#f6f07a');
    for (const [x, y] of [[4, 5], [41, 4]]) { shape([[x + 3, y], [x, y + 6], [x + 2, y + 6], [x, y + 12], [x + 5, y + 4], [x + 3, y + 4], [x + 5, y]], '#f6f07a'); }
  },
  unit_7({ box, oval, shape }) {
    box(3, 36, 42, 12, '#4c555e'); box(3, 36, 42, 2, '#7d8993');
    box(20, 32, 8, 5, '#2c3238');
    box(9, 7, 30, 26, '#8a6238'); box(9, 7, 30, 3, '#b98d58'); box(9, 30, 30, 3, '#b98d58'); box(9, 7, 3, 26, '#b98d58'); box(36, 7, 3, 26, '#b98d58');
    for (const y of [15, 24]) box(12, y, 24, 1, '#5e4022');
    for (const [x, y] of [[10, 8], [37, 8], [10, 31], [37, 31]]) box(x, y, 1, 1, '#2c1c0e');
    for (const x of [18, 30]) { oval(x, 18, 4.5, 4.5, '#2c3238'); oval(x, 18, 3, 3, '#ff8a2a'); oval(x, 17, 1.4, 1.4, '#ffe0a0'); }
    box(17, 26, 14, 3, '#2c3238'); for (const x of [19, 22, 25, 28]) box(x, 26, 1, 3, '#8a9aa6');
    // This way up, and somewhat alight.
    for (const [x, h] of [[13, 5], [19, 7], [26, 6], [33, 7]]) { shape([[x - 3, 8], [x, 8 - h], [x + 3, 8]], '#ff8a2a'); shape([[x - 1.5, 8], [x, 10 - h], [x + 1.5, 8]], '#ffd86a'); }
    box(20, 39, 8, 8, '#f1ead8'); box(22, 40, 4, 1, INK); box(25, 41, 1, 2, INK); box(24, 43, 1, 3, INK);
    box(5, 40, 8, 1, '#ffb03a'); box(35, 40, 8, 1, '#ffb03a'); box(5, 43, 8, 1, '#ffb03a'); box(35, 43, 8, 1, '#ffb03a');
  },
  murn({ box, oval, shape }) {
    shape([[0, 48], [5, 37], [43, 37], [48, 48]], '#23282e'); shape([[17, 37], [31, 37], [24, 48]], '#f1ead8'); shape([[22, 39], [26, 39], [28, 48], [20, 48]], '#b8332a');
    shape([[8, 25], [1, 21], [8, 18]], '#6b8a5e'); shape([[40, 25], [47, 21], [40, 18]], '#6b8a5e');
    oval(24, 26, 16, 14, '#7fa070'); oval(24, 32, 13, 8, '#8db07c');
    box(8, 12, 32, 3, '#15181c'); oval(24, 12, 12, 10, '#23282e', 0, 12); box(12, 10, 24, 2, '#f2c230');
    box(12, 18, 9, 2, '#4c6b4a'); box(27, 18, 9, 2, '#4c6b4a');
    oval(17, 23, 2.6, 2, '#fff6c8'); box(17, 22, 1, 2, INK);
    oval(31, 23, 5, 5, '#f2c230'); oval(31, 23, 3.6, 3.6, '#e4f4ff'); box(31, 22, 2, 2, INK); box(36, 25, 1, 12, '#f2c230');
    oval(24, 28, 4.5, 3.4, '#6b8a5e'); box(22, 29, 1, 1, INK); box(26, 29, 1, 1, INK);
    box(14, 35, 20, 1, INK); shape([[15, 35], [17, 29], [19, 35]], '#fff6d8'); shape([[29, 35], [31, 29], [33, 35]], '#fff6d8');
    for (const [x, y] of [[5, 45], [5, 43], [6, 41], [43, 45], [42, 43]]) { oval(x, y, 4, 1.6, '#8a6a14'); oval(x, y - 0.6, 4, 1.4, '#f2c230'); }
  },
};
/** Everyone who has sat for one. */
export const PORTRAITS = Object.freeze(Object.keys(PAINT));

const darker = (color, by) => `#${[1, 3, 5].map((at) => Math.round(parseInt(color.slice(at, at + 2), 16) * by).toString(16).padStart(2, '0')).join('')}`;

/** Fills PORTRAIT_SIZE * scale pixels each way with a sponsor before a backdrop in their colour. */
export function drawPortrait(ctx, { id, colors }, scale) {
  const brush = brushOn(ctx, scale);
  const main = cssColor(colors.main);
  brush.box(0, 0, PORTRAIT_SIZE, PORTRAIT_SIZE, darker(main, 0.32));
  brush.oval(24, 22, 23, 21, darker(main, 0.5));
  brush.oval(24, 21, 17, 15, darker(main, 0.68));
  PAINT[id](brush);
}
