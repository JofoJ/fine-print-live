// The surfaces of Undertow, drawn with the same few tools as floorTextures.js has, which hands them
// over. The stone is painted once, pale, and materials.js tints it: green where the sea comes in,
// white where it left its salt, and near to black where nobody lit a candle.

const STONE = [206, 210, 198];
const WEED = [104, 128, 92];
const LEAF = [198, 154, 70];
const BLACKENED = [52, 58, 48];
const TARNISH = [84, 74, 46];

/** Dressed stone, two metres of it, with the line the sea comes up to and what grows below it. */
function ashlar({ canvasOf, css, shade, speckle, RNG }, extra = null) {
  const rng = new RNG('texture:drowned-ashlar');
  const size = 128;
  const [canvas, ctx] = canvasOf(size);
  const COURSE = 16;
  for (let row = 0; row < size / COURSE; row += 1) {
    const shift = row % 2 ? 16 : 0;
    for (let x = -shift; x < size; x += 32) {
      ctx.fillStyle = css(shade(STONE, rng.float(-22, 6)));
      ctx.fillRect(x, row * COURSE, 32, COURSE);
      ctx.fillStyle = css([255, 255, 246], 0.16);
      ctx.fillRect(x + 1, row * COURSE + 1, 30, 1);
      ctx.fillStyle = css([40, 48, 44], 0.6);
      ctx.fillRect(x, row * COURSE + COURSE - 1, 32, 1);
      ctx.fillRect(x, row * COURSE, 1, COURSE);
    }
  }
  // Damp above the line, in runs, and weed below it.
  for (let i = 0; i < 18; i += 1) {
    ctx.fillStyle = css([70, 84, 76], rng.float(0.08, 0.2));
    ctx.fillRect(rng.int(0, size), rng.int(0, 60), rng.int(2, 6), rng.int(20, 60));
  }
  ctx.fillStyle = css([238, 240, 226], 0.5);
  ctx.fillRect(0, 92, size, 2);
  ctx.fillStyle = css(WEED, 0.5);
  ctx.fillRect(0, 96, size, 32);
  for (let x = 0; x < size; x += 3) {
    ctx.fillStyle = css(shade(WEED, rng.float(-30, 14)), 0.75);
    ctx.fillRect(x, 96 + rng.int(-3, 8), 2, rng.int(8, 26));
  }
  extra?.(ctx);
  speckle(ctx, size, rng, 7);
  return canvas;
}

/** The outline of a pointed window or a niche. */
function pointed(ctx, x, y, wide, tall) {
  ctx.beginPath();
  ctx.moveTo(x - wide, y + 8);
  ctx.lineTo(x - wide, y - tall * 0.45);
  ctx.quadraticCurveTo(x - wide, y - tall * 0.85, x, y - tall);
  ctx.quadraticCurveTo(x + wide, y - tall * 0.85, x + wide, y - tall * 0.45);
  ctx.lineTo(x + wide, y + 8);
  ctx.fill();
}

/** Coloured glass with the sea on the other side of it. With `on`, only what comes through. */
function lancet(on) {
  return (ctx, x, y, { css }) => {
    if (!on) {
      ctx.fillStyle = css([58, 64, 60]);
      pointed(ctx, x, y + 3, 21, 48);
    }
    const panes = [[74, 176, 150], [40, 122, 128], [112, 196, 132], [48, 96, 132]];
    ctx.save();
    pointed(ctx, x, y, 17, 42);
    ctx.clip();
    for (let row = 0; row < 7; row += 1) {
      for (let column = 0; column < 4; column += 1) {
        const color = (row * 3 + column * 5) % 11 === 0 ? [210, 150, 70] : panes[(row + column * 2) % 4];
        ctx.fillStyle = css(color.map((part) => part * (on ? 0.62 : 0.7)));
        ctx.fillRect(x - 17 + column * 8.6, y - 42 + row * 7.4, 8, 6.8);
      }
    }
    ctx.restore();
  };
}

/** A niche with three candles in it, and what they light. */
function niche(on) {
  return (ctx, x, y, { css }) => {
    if (!on) {
      ctx.fillStyle = css([64, 62, 52]);
      pointed(ctx, x, y, 20, 44);
    }
    const glow = ctx.createRadialGradient(x, y - 10, 1, x, y - 10, 26);
    glow.addColorStop(0, css([255, 196, 104], on ? 0.75 : 0.6));
    glow.addColorStop(1, css([255, 150, 60], 0));
    ctx.fillStyle = glow;
    ctx.fillRect(x - 20, y - 36, 40, 44);
    for (const [dx, tall] of [[-9, 11], [0, 18], [9, 8]]) {
      if (!on) {
        ctx.fillStyle = css([236, 222, 188]);
        ctx.fillRect(x + dx - 3, y + 8 - tall, 6, tall);
      }
      ctx.fillStyle = css([255, 236, 170]);
      ctx.fillRect(x + dx - 1.5, y + 2 - tall, 3, 6);
    }
  };
}

/**
 * Gold leaf that has gone black, but for where hands or water have kept it `bright`: a share of the
 * tiles at each place, and `tarnished` another that shows there was a pattern. `leaf` is what is left.
 */
function goldLeaf({ canvasOf, css, shade, speckle, RNG }, size, tile, { bright, tarnished = () => 0, leaf = LEAF, border = null }) {
  const rng = new RNG(`texture:gold-leaf:${size}`);
  const [canvas, ctx] = canvasOf(size);
  const across = size / tile;
  for (let row = 0; row < across; row += 1) {
    for (let column = 0; column < across; column += 1) {
      const at = [column / across, row / across];
      const luck = rng.next();
      const isKept = luck < bright(...at);
      const isDull = !isKept && luck < bright(...at) + tarnished(...at);
      ctx.fillStyle = css(isKept ? shade(leaf, rng.float(-40, 26)) : shade(isDull ? TARNISH : BLACKENED, rng.float(-14, 14)));
      ctx.fillRect(column * tile, row * tile, tile, tile);
      ctx.fillStyle = css([10, 14, 12], 0.55);
      ctx.fillRect(column * tile, row * tile, tile, 1);
      ctx.fillRect(column * tile, row * tile, 1, tile);
    }
  }
  if (border) border(ctx);
  speckle(ctx, size, rng, 6);
  return canvas;
}

/** Big worn flags, no two courses alike, with the wet lying in the joints. */
function flags({ canvasOf, css, shade, speckle, RNG }) {
  const rng = new RNG('texture:drowned-flags');
  const size = 256;
  const [canvas, ctx] = canvasOf(size);
  const COURSES = [48, 64, 40, 56, 48];
  let y = 0;
  for (const tall of COURSES) {
    let x = 0;
    while (x < size) {
      const wide = Math.min(size - x, rng.int(44, 84));
      const last = size - x - wide < 30 ? size - x : wide;
      ctx.fillStyle = css(shade(STONE, rng.float(-34, -4)));
      ctx.fillRect(x, y, last, tall);
      ctx.fillStyle = css([255, 255, 248], 0.1);
      ctx.fillRect(x + 2, y + 2, last - 6, 2);
      ctx.fillStyle = css([44, 56, 52], 0.75);
      ctx.fillRect(x, y, last, 2);
      ctx.fillRect(x, y, 2, tall);
      x += last;
    }
    y += tall;
  }
  for (let i = 0; i < 22; i += 1) {
    ctx.fillStyle = css(i % 3 ? [96, 116, 100] : [232, 236, 222], rng.float(0.08, 0.2));
    ctx.beginPath();
    ctx.ellipse(rng.float(30, 226), rng.float(24, 232), rng.float(10, 30), rng.float(6, 20), rng.float(0, 3), 0, Math.PI * 2);
    ctx.fill();
  }
  speckle(ctx, size, rng, 7);
  return canvas;
}

export function drawUndertowSurfaces(kit) {
  const { lit, twice, css } = kit;
  const inWall = (draw) => twice((ctx, x, y) => draw(ctx, x, y, kit));
  return {
    drownedStone: () => ashlar(kit),
    lancetWall: () => ashlar(kit, inWall(lancet(false))),
    lancetWallLit: () => lit((ctx, x, y) => lancet(true)(ctx, x, y, kit)),
    nicheWall: () => ashlar(kit, inWall(niche(false))),
    nicheWallLit: () => lit((ctx, x, y) => niche(true)(ctx, x, y, kit)),
    goldLeafWall: () => goldLeaf(kit, 128, 8, {
      // Rays from a middle that nobody is in any more.
      bright: (x, y) => 0.2 + 0.55 * Math.max(0, Math.cos(Math.atan2(y - 0.42, ((x * 2) % 1) - 0.5) * 9)) * (y < 0.62 ? 1 : 0.2),
      border: (ctx) => { ctx.fillStyle = css(LEAF); ctx.fillRect(0, 88, 128, 3); ctx.fillStyle = css([70, 92, 74], 0.7); ctx.fillRect(0, 104, 128, 24); },
    }),
    drownedFlags: () => flags(kit),
    // It is fought on, so no warning may be lost in it: a ring that can just be made out, and a tile here and there.
    goldLeafFloor: () => goldLeaf(kit, 256, 16, {
      bright: () => 0.03, leaf: [150, 118, 58],
      tarnished: (x, y) => (Math.abs(Math.hypot(x - 0.5, y - 0.5) - 0.34) < 0.06 ? 0.7 : 0.12),
    }),
  };
}
