// The surfaces of the Glasshouse, drawn with the same few tools as floorTextures.js has, which hands them over.
// Four are its own: the wall of panes and what shines in it, the path of the nave, the soil and the night lawn.
// materials.js tints them for each wing, and the rest is borrowed from other floors.

const IRON = [58, 96, 76];
const GLASS = [16, 34, 42];
const BRICK = [142, 150, 128];
const IVY = [[58, 104, 60], [40, 78, 50], [96, 136, 70]];

/** Where the stars are that are seen through two metres of wall: the same with the light on as without. */
const starsIn = (RNG) => {
  const rng = new RNG('texture:garden-stars');
  return Array.from({ length: 34 }, () => ({ x: rng.int(2, 125), y: rng.int(3, 72), bright: rng.float(0.35, 1), wide: rng.chance(0.14) ? 2 : 1 }));
};

/** Two metres of it: panes in iron from a brick foot up, wet, with ivy on the inside. With `on`, only what comes through. */
function panes({ canvasOf, css, shade, speckle, RNG }, on) {
  const rng = new RNG('texture:garden-panes');
  const size = 128;
  const [canvas, ctx] = canvasOf(size);
  ctx.fillStyle = on ? '#000' : css(GLASS);
  ctx.fillRect(0, 0, size, size);
  for (const { x, y, bright, wide } of starsIn(RNG)) {
    ctx.fillStyle = css([206, 232, 255], on ? bright * 0.8 : bright * 0.5);
    ctx.fillRect(x, y, wide, wide);
  }
  if (on) return canvas;
  // The damp on it, and the light that has nowhere to go but along it.
  for (let i = 0; i < 26; i += 1) {
    ctx.fillStyle = css([150, 206, 200], rng.float(0.05, 0.16));
    ctx.fillRect(rng.int(0, size), rng.int(0, 60), 1, rng.int(6, 34));
  }
  ctx.fillStyle = css([160, 220, 210], 0.07);
  for (let i = 0; i < 40; i += 1) ctx.fillRect(12 + i, 70 - i * 1.6, 10, 2);
  for (const [x, wide] of [[0, 6], [40, 3], [82, 3]]) {
    ctx.fillStyle = css(shade(IRON, -20));
    ctx.fillRect(x, 0, wide + 1, 78);
    ctx.fillStyle = css(shade(IRON, 12));
    ctx.fillRect(x, 0, wide, 78);
  }
  ctx.fillStyle = css(IRON);
  ctx.fillRect(0, 24, size, 3);
  ctx.fillRect(0, 50, size, 3);
  ctx.fillRect(0, 74, size, 6);
  ctx.fillStyle = css([190, 220, 196], 0.35);
  ctx.fillRect(0, 74, size, 1);
  for (let row = 0; row < 4; row += 1) {
    for (let x = row % 2 ? -8 : 0; x < size; x += 16) {
      ctx.fillStyle = css(shade(BRICK, rng.float(-18, 8)));
      ctx.fillRect(x + 1, 81 + row * 12, 15, 11);
    }
  }
  ctx.fillStyle = css([24, 34, 26], 0.4);
  ctx.fillRect(0, 116, size, 12);
  // It has come up from the foot, and has a favourite pane.
  for (const [from, high] of [[14, 58], [60, 34], [104, 74]]) {
    for (let i = 0; i < 54; i += 1) {
      const up = rng.float(0, high);
      ctx.fillStyle = css(rng.pick(IVY), 0.9);
      const wide = 13 * (1 - up / (high + 14));
      ctx.fillRect(from + rng.float(-wide, wide) + Math.sin(up * 0.12) * 4, 122 - up, rng.int(2, 5), rng.int(2, 4));
    }
  }
  speckle(ctx, size, rng, 5);
  return canvas;
}

/** Four metres of path: flags with moss between them, and the shadow of the glazing across. It meets itself at every edge. */
function path({ canvasOf, css, shade, speckle, RNG }) {
  const rng = new RNG('texture:garden-path');
  const size = 256;
  const [canvas, ctx] = canvasOf(size);
  ctx.fillStyle = css([46, 70, 48]);
  ctx.fillRect(0, 0, size, size);
  for (let row = 0; row < 8; row += 1) {
    const shift = row % 2 ? 24 : 0;
    for (let column = -1; column < 6; column += 1) {
      const x = column * 48 + shift;
      const at = ((column + 6) % 6) * 7 + row * 11; // as its other half at the far edge
      const tone = ((at * 37) % 23) - 13;
      for (const dx of [0, size + 32]) {
        ctx.fillStyle = css(shade([112, 122, 106], tone));
        ctx.fillRect(x + dx + 1, row * 32 + 1, 45, 29);
        ctx.fillStyle = css([190, 206, 176], 0.12);
        ctx.fillRect(x + dx + 1, row * 32 + 1, 45, 1);
      }
    }
  }
  for (let i = 0; i < 150; i += 1) {
    ctx.fillStyle = css(rng.pick(IVY), rng.float(0.3, 0.7));
    ctx.fillRect(rng.int(0, size - 5), rng.int(0, 7) * 32 + rng.int(-2, 2), rng.int(2, 7), rng.int(1, 3));
  }
  ctx.fillStyle = css([14, 26, 22], 0.17);
  for (const at of [0, 64, 128, 192]) {
    ctx.fillRect(at, 0, 5, size);
    ctx.fillRect(0, at + 20, size, 3);
  }
  speckle(ctx, size, rng, 6);
  return canvas;
}

export function drawGlasshouseSurfaces(kit) {
  const { scatter } = kit;
  return {
    gardenPanes: () => panes(kit, false),
    gardenPanesLit: () => panes(kit, true),
    gardenPath: () => path(kit),
    gardenSoil: () => scatter('garden-soil', [70, 58, 44], [[[96, 80, 56], 3, 2], [[48, 38, 30], 4, 2], [[78, 98, 54], 2, 4], [[120, 104, 72], 2, 2]], 520, 8),
    nightLawn: () => scatter('night-lawn', [34, 56, 54], [[[52, 84, 72], 1, 5], [[26, 44, 46], 3, 2], [[66, 104, 84], 1, 4], [[150, 176, 176], 1, 1]], 760, 5),
  };
}
