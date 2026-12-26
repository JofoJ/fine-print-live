// The surfaces of Low Orbit, drawn with the same few tools as floorTextures.js has, which hands them
// over. There are five: one wall, the wall with a window in it and what shines in that, one floor, and
// the planet. materials.js tints them for each room, and the rest is borrowed from other floors.

const PANEL = [202, 194, 170]; // white, some time ago
const LOWER = [170, 162, 140];
const ORANGE = [214, 112, 44];
const INK = [58, 58, 62];
const DECK = [150, 147, 136];

/** A label: somebody had a machine for them. */
function label(ctx, css, x, y, wide, { paper = [232, 228, 212], ink = INK } = {}) {
  ctx.fillStyle = css(paper);
  ctx.fillRect(x, y, wide, 7);
  ctx.fillStyle = css(ink, 0.85);
  ctx.fillRect(x + 1, y + 2, wide - 4, 1);
  ctx.fillRect(x + 1, y + 4, Math.round(wide * 0.6), 1);
}

/** Two metres of panels, each with its label, a handhold along them, and a cable that starts out tidy. */
function cabin({ canvasOf, css, shade, speckle, RNG }, extra = null) {
  const rng = new RNG('texture:cabin-wall');
  const size = 128;
  const [canvas, ctx] = canvasOf(size);
  for (const [x, y, wide, tall, color] of [[0, 0, 64, 76, PANEL], [64, 0, 64, 76, PANEL], [0, 76, 128, 52, LOWER]]) {
    ctx.fillStyle = css(shade(color, rng.float(-7, 5)));
    ctx.fillRect(x, y, wide, tall);
    ctx.fillStyle = css([255, 252, 236], 0.3);
    ctx.fillRect(x + 1, y + 1, wide - 2, 1);
    ctx.fillStyle = css([46, 42, 36], 0.55);
    ctx.fillRect(x, y + tall - 2, wide, 2);
    ctx.fillRect(x, y, 1, tall);
  }
  // What has run down it since it was white.
  for (let i = 0; i < 14; i += 1) {
    ctx.fillStyle = css([140, 112, 62], rng.float(0.06, 0.16));
    ctx.fillRect(rng.int(0, size - 8), rng.int(0, 50), rng.int(3, 9), rng.int(14, 60));
  }
  for (const [x, y] of [[5, 5], [56, 5], [5, 66], [56, 66], [69, 5], [120, 5], [69, 66], [120, 66]]) {
    ctx.fillStyle = css([92, 88, 78]);
    ctx.fillRect(x, y, 3, 3);
  }
  extra?.(ctx);
  for (const [x, y, wide] of [[12, 80, 18], [40, 80, 12], [76, 80, 22], [108, 80, 12]]) label(ctx, css, x, y, wide);
  label(ctx, css, 14, 6, 16, { paper: ORANGE, ink: [255, 244, 224] });
  label(ctx, css, 98, 6, 16);
  // The handhold, in reach whichever way up you are.
  ctx.fillStyle = css([40, 34, 30], 0.4);
  ctx.fillRect(4, 98, 120, 2);
  ctx.fillStyle = css(ORANGE);
  ctx.fillRect(4, 92, 120, 5);
  for (const x of [8, 62, 116]) ctx.fillRect(x, 89, 5, 11);
  ctx.fillStyle = css([255, 196, 136], 0.6);
  ctx.fillRect(4, 92, 120, 1);
  // Three cables, tied every hand's breadth, and then not tied.
  [[72, 96, 130], [70, 68, 72], [168, 84, 60]].forEach((color, i) => {
    ctx.fillStyle = css(color);
    for (let x = 0; x < size; x += 2) {
      const loose = Math.max(0, Math.sin(((x - 58) / 70) * Math.PI));
      ctx.fillRect(x, Math.round(106 + i * 3 + loose * (Math.sin(x * 0.17 + i * 1.9) * 4 + i * 2.4)), 2, 2);
    }
  });
  ctx.fillStyle = css([236, 232, 220]);
  for (const x of [6, 22, 38, 54]) ctx.fillRect(x, 104, 2, 11);
  ctx.fillStyle = css([64, 60, 54]);
  ctx.fillRect(0, 122, size, 6);
  speckle(ctx, size, rng, 5);
  return canvas;
}

function disc(ctx, x, y, radius, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

/** A round window on the night, with the planet coming up into the bottom of it. With `on`, only what shines in it. */
function viewport(on) {
  return (ctx, x, y, { css }) => {
    if (!on) {
      disc(ctx, x, y - 4, 28, css([112, 106, 94]));
      disc(ctx, x, y - 4, 25, css([64, 60, 56]));
      for (let i = 0; i < 8; i += 1) disc(ctx, x + Math.sin(i * 0.785) * 26.5, y - 4 + Math.cos(i * 0.785) * 26.5, 1.2, css([206, 200, 182]));
    }
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y - 4, 22, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = css([5, 8, 18]);
    ctx.fillRect(x - 24, y - 28, 48, 48);
    disc(ctx, x + 6, y + 34, 41, css([92, 168, 236], on ? 0.55 : 0.4));
    disc(ctx, x + 6, y + 35, 38, css([34, 92, 176]));
    ctx.fillStyle = css([206, 226, 244], 0.75);
    for (const [dx, dy, wide] of [[-14, 4, 15], [2, 0, 12], [-6, 9, 22], [10, 7, 9], [-18, 12, 9]]) ctx.fillRect(x + dx, y + dy, wide, 2);
    ctx.fillStyle = css([216, 226, 255]);
    for (const [dx, dy] of [[-12, -16], [4, -20], [13, -11], [-4, -9], [-17, -5]]) ctx.fillRect(x + dx, y + dy, 1, 1);
    ctx.restore();
  };
}

/** Deck plates, a metre each and hardly two shades of one colour, with a few labels, all trodden on. */
function deck({ canvasOf, css, shade, speckle, RNG }) {
  const rng = new RNG('texture:cabin-floor');
  const size = 256;
  const [canvas, ctx] = canvasOf(size);
  const PLATE = 64;
  for (let y = 0; y < size; y += PLATE) {
    for (let x = 0; x < size; x += PLATE) {
      ctx.fillStyle = css(shade(DECK, rng.float(-7, 5)));
      ctx.fillRect(x, y, PLATE, PLATE);
      ctx.fillStyle = css([40, 38, 36], 0.42);
      ctx.fillRect(x, y, PLATE, 2);
      ctx.fillRect(x, y, 2, PLATE);
      ctx.fillStyle = css([88, 84, 76], 0.7);
      for (const [dx, dy] of [[7, 7], [55, 7], [7, 55], [55, 55]]) ctx.fillRect(x + dx, y + dy, 3, 3);
    }
  }
  for (const [x, y] of [[84, 24], [204, 150], [18, 216]]) label(ctx, css, x, y, 22, { paper: [174, 170, 156], ink: [92, 90, 86] });
  for (let i = 0; i < 16; i += 1) {
    ctx.fillStyle = css(i % 2 ? [112, 104, 88] : [172, 168, 154], rng.float(0.06, 0.14));
    ctx.beginPath();
    ctx.ellipse(rng.float(34, 222), rng.float(26, 230), rng.float(12, 32), rng.float(6, 20), rng.float(0, 3), 0, Math.PI * 2);
    ctx.fill();
  }
  speckle(ctx, size, rng, 5);
  return canvas;
}

/** What it all goes round: sea, some land, and weather over both. It meets itself at every edge. */
function planet({ canvasOf, css, RNG }) {
  const rng = new RNG('texture:planet');
  const size = 256;
  const [canvas, ctx] = canvasOf(size);
  ctx.fillStyle = css([12, 38, 86]);
  ctx.fillRect(0, 0, size, size);
  const blot = (x, y, wide, tall, turn, color) => {
    ctx.fillStyle = color;
    for (const dx of [-size, 0, size]) {
      for (const dy of [-size, 0, size]) {
        ctx.beginPath();
        ctx.ellipse(x + dx, y + dy, wide, tall, turn, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  };
  for (let i = 0; i < 9; i += 1) blot(rng.float(0, size), rng.float(0, size), rng.float(30, 70), rng.float(20, 46), rng.float(0, 3), css([20, 62, 122], 0.35));
  for (const [cx, cy] of [[70, 84], [196, 190]]) {
    for (let i = 0; i < 12; i += 1) blot(cx + rng.float(-26, 26), cy + rng.float(-16, 16), rng.float(6, 18), rng.float(4, 11), rng.float(0, 3), css(rng.pick([[40, 72, 58], [64, 80, 58], [84, 82, 60]]), 0.75));
  }
  // Weather goes one way round, so it lies in bands, thin at the edges and torn.
  for (let band = 0; band < 8; band += 1) {
    const [y, x, bend] = [rng.float(0, size), rng.float(0, size), rng.float(0.2, 0.5)];
    for (let i = 0; i < 46; i += 1) blot(x + i * 3 + rng.float(-5, 5), y + Math.sin(i * bend * 0.3 + band) * 13 + rng.float(-8, 8), rng.float(2, 9), rng.float(0.8, 2.6), rng.float(-0.5, 0.5), css([140, 168, 196], rng.float(0.06, 0.24)));
  }
  return canvas;
}

export function drawOrbitSurfaces(kit) {
  const { lit, twice } = kit;
  return {
    cabinWall: () => cabin(kit),
    cabinWindow: () => cabin(kit, twice((ctx, x, y) => viewport(false)(ctx, x, y, kit))),
    planetLit: () => lit((ctx, x, y) => viewport(true)(ctx, x, y, kit)),
    cabinFloor: () => deck(kit),
    planet: () => planet(kit),
  };
}
