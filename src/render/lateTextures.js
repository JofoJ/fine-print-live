// The surfaces of Floors 4 to 6, drawn with the same few tools as floorTextures.js has,
// which hands them over: { canvasOf, css, shade, speckle, panel, planks, checks, diamonds, scatter, lit, twice, RNG }.

const SPINES = [[122, 44, 40], [44, 84, 66], [48, 62, 104], [140, 104, 52], [88, 50, 78], [62, 70, 74], [158, 140, 104], [96, 64, 40]];

/** Shelves of books from top to bottom, `rows` of them to a wall's height. */
function books(kit, name, { rows = 5, wood = [74, 46, 30], chained = false, dim = 1 }) {
  const { canvasOf, css, shade, speckle, RNG } = kit;
  const rng = new RNG(`texture:${name}`);
  const size = 128;
  const [canvas, ctx] = canvasOf(size);
  ctx.fillStyle = css(shade(wood, -34));
  ctx.fillRect(0, 0, size, size);
  const tall = size / rows;
  for (let row = 0; row < rows; row += 1) {
    const foot = Math.round((row + 1) * tall) - 4;
    for (let x = 1; x < size - 2;) {
      const wide = rng.int(3, 7);
      if (rng.chance(0.06)) { x += wide; continue; }
      const high = Math.round(tall * rng.float(0.56, 0.82));
      const color = SPINES[rng.int(0, SPINES.length - 1)].map((c) => c * dim);
      ctx.fillStyle = css(shade(color, rng.float(-12, 14)));
      ctx.fillRect(x, foot - high, wide, high);
      ctx.fillStyle = css([0, 0, 0], 0.35);
      ctx.fillRect(x + wide - 1, foot - high, 1, high);
      if (rng.chance(0.6)) {
        ctx.fillStyle = css([222, 184, 104], 0.8 * dim);
        ctx.fillRect(x, foot - high + 3, wide - 1, 1);
        ctx.fillRect(x, foot - 5, wide - 1, 1);
      }
      x += wide;
    }
    ctx.fillStyle = css(wood);
    ctx.fillRect(0, foot, size, 4);
    if (chained) {
      ctx.fillStyle = css([150, 156, 160], 0.75);
      for (let x = 0; x < size; x += 5) ctx.fillRect(x, foot - tall * 0.42 + Math.abs(Math.sin((x / 32) * Math.PI)) * 5, 3, 2);
    }
  }
  ctx.fillStyle = css(shade(wood, 14));
  for (const x of [0, 64]) ctx.fillRect(x, 0, 4, size);
  speckle(ctx, size, rng, 5);
  return canvas;
}

/** Small drawers, each with a brass pull and a card in its frame. */
function drawers({ canvasOf, css, shade, speckle, RNG }) {
  const rng = new RNG('texture:drawers');
  const size = 128;
  const [canvas, ctx] = canvasOf(size);
  ctx.fillStyle = css([58, 36, 24]);
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += 16) {
    for (let x = 0; x < size; x += 21.33) {
      ctx.fillStyle = css(shade([132, 88, 50], rng.float(-10, 10)));
      ctx.fillRect(x + 1, y + 1, 19, 14);
      ctx.fillStyle = css([238, 226, 194]);
      ctx.fillRect(x + 6, y + 4, 9, 4);
      ctx.fillStyle = css([214, 168, 82]);
      ctx.fillRect(x + 8, y + 10, 5, 3);
    }
  }
  speckle(ctx, size, rng, 5);
  return canvas;
}

/** Old maps, pinned edge to edge over plaster. */
function charts({ canvasOf, css, shade, speckle, RNG }) {
  const rng = new RNG('texture:charts');
  const size = 128;
  const [canvas, ctx] = canvasOf(size);
  ctx.fillStyle = css([46, 70, 74]);
  ctx.fillRect(0, 0, size, size);
  for (const [x, y, w, h] of [[4, 6, 54, 42], [66, 4, 58, 50], [8, 54, 48, 32], [64, 60, 56, 26]]) {
    ctx.fillStyle = css(shade([214, 192, 142], rng.float(-14, 8)));
    ctx.fillRect(x, y, w, h);
    for (let i = 0; i < 5; i += 1) {
      ctx.fillStyle = css(i % 2 ? [120, 142, 104] : [98, 138, 148], 0.8);
      ctx.beginPath();
      ctx.arc(x + rng.float(8, w - 8), y + rng.float(8, h - 8), rng.float(3, 8), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = css([150, 60, 44]);
    for (let i = 0; i < 6; i += 1) ctx.fillRect(x + 6 + (i * (w - 12)) / 6, y + h / 2 + Math.sin(i * 1.3) * 7, 4, 2);
  }
  ctx.fillStyle = css([72, 46, 30]);
  ctx.fillRect(0, 90, size, 38);
  ctx.fillStyle = css([198, 150, 72]);
  ctx.fillRect(0, 89, size, 3);
  speckle(ctx, size, rng, 5);
  return canvas;
}

/** Green glass in leads, tall and pointed, one to a metre and a half. */
function greenGlass(ctx, x, y, { css }) {
  for (const [inset, color] of [[0, [40, 30, 24]], [3, [30, 92, 74]]]) {
    ctx.fillStyle = css(color);
    ctx.beginPath();
    ctx.moveTo(x - 20 + inset, y + 34 - inset);
    ctx.lineTo(x - 20 + inset, y - 12);
    ctx.lineTo(x, y - 36 + inset * 1.5);
    ctx.lineTo(x + 20 - inset, y - 12);
    ctx.lineTo(x + 20 - inset, y + 34 - inset);
    ctx.fill();
  }
  ctx.fillStyle = css([120, 226, 176]);
  for (const [dx, dy, w, h] of [[-13, -8, 8, 12], [5, 8, 8, 12], [-13, 12, 8, 12], [5, -12, 8, 10]]) ctx.fillRect(x + dx, y + dy, w, h);
}

/** The floor of the Rotunda and the reading rooms: small blocks of wood laid in a herringbone. */
function herringbone({ canvasOf, css, shade, speckle, RNG }, name, base) {
  const rng = new RNG(`texture:${name}`);
  const size = 128;
  const [canvas, ctx] = canvasOf(size);
  ctx.fillStyle = css(shade(base, -26));
  ctx.fillRect(0, 0, size, size);
  for (let y = -16; y < size + 16; y += 16) {
    for (let x = -16; x < size + 16; x += 32) {
      for (const [dx, dy, turn] of [[0, 0, 1], [16, 0, -1]]) {
        ctx.save();
        ctx.translate(x + dx + 8, y + dy + 8);
        ctx.rotate((turn * Math.PI) / 4);
        ctx.fillStyle = css(shade(base, rng.float(-9, 11)));
        ctx.fillRect(-11, -5, 22, 10);
        ctx.restore();
      }
    }
  }
  speckle(ctx, size, rng, 5);
  return canvas;
}

/** A tall window on nothing, with stars. `on` draws only what shines in it. */
function starGlass(on) {
  return (ctx, x, y, { css, RNG }) => {
    const rng = new RNG('texture:star-window');
    if (!on) {
      ctx.fillStyle = css([112, 128, 146]);
      ctx.fillRect(x - 28, y - 40, 56, 74);
      ctx.fillStyle = css([9, 12, 24]);
      ctx.fillRect(x - 25, y - 37, 50, 68);
    }
    for (let i = 0; i < 26; i += 1) {
      const size = rng.chance(0.2) ? 2 : 1;
      ctx.fillStyle = css(rng.pick([[220, 236, 255], [120, 170, 255], [255, 214, 160]]), rng.float(0.5, 1));
      ctx.fillRect(Math.round(x + rng.float(-24, 23)), Math.round(y + rng.float(-36, 29)), size, size);
    }
    ctx.fillStyle = css(on ? [46, 40, 110] : [32, 28, 74], 0.7);
    ctx.beginPath();
    ctx.ellipse(x + 6, y - 8, 20, 7, -0.5, 0, Math.PI * 2);
    ctx.fill();
  };
}

/** Rows of a departures board, all of them amber and one of them red. */
function boardRows(on) {
  return (ctx, x, y, { css }) => {
    if (!on) {
      ctx.fillStyle = css([70, 82, 96]);
      ctx.fillRect(x - 29, y - 36, 58, 52);
      ctx.fillStyle = css([12, 15, 22]);
      ctx.fillRect(x - 27, y - 34, 54, 48);
    }
    for (let row = 0; row < 6; row += 1) {
      ctx.fillStyle = css([214, 226, 240], 0.9);
      ctx.fillRect(x - 24, y - 30 + row * 7, 12 + ((row * 5) % 9), 3);
      ctx.fillStyle = css(row === 4 ? [255, 86, 70] : [255, 178, 64]);
      ctx.fillRect(x + 4, y - 30 + row * 7, 19, 3);
    }
  };
}

/** Stars, near and far, over the whole of what is under a floor. */
function stars({ canvasOf, css, RNG }) {
  const rng = new RNG('texture:starfield');
  const size = 256;
  const [canvas, ctx] = canvasOf(size);
  ctx.fillStyle = css([5, 7, 16]);
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 300; i += 1) {
    ctx.fillStyle = css(rng.pick([[200, 220, 255], [255, 232, 196], [130, 160, 255]]), rng.float(0.2, 1));
    const wide = rng.chance(0.08) ? 2 : 1;
    ctx.fillRect(rng.int(0, size - 2), rng.int(0, size - 2), wide, wide);
  }
  return canvas;
}

/** Plates of metal, bolted at the corners. */
function plates({ canvasOf, css, shade, speckle, RNG }, name, base, { across = 4, stripe = null } = {}) {
  const rng = new RNG(`texture:${name}`);
  const size = 256;
  const [canvas, ctx] = canvasOf(size);
  const tile = size / across;
  for (let row = 0; row < across; row += 1) {
    for (let column = 0; column < across; column += 1) {
      const [x, y] = [column * tile, row * tile];
      ctx.fillStyle = css(shade(base, -22));
      ctx.fillRect(x, y, tile, tile);
      ctx.fillStyle = css(shade(base, rng.float(-6, 7)));
      ctx.fillRect(x + 1.5, y + 1.5, tile - 3, tile - 3);
      ctx.fillStyle = css(shade(base, 30));
      for (const [dx, dy] of [[6, 6], [tile - 9, 6], [6, tile - 9], [tile - 9, tile - 9]]) ctx.fillRect(x + dx, y + dy, 3, 3);
    }
  }
  if (stripe) {
    ctx.fillStyle = css(stripe, 0.8);
    ctx.fillRect(0, size / 2 - 3, size, 5);
  }
  speckle(ctx, size, rng, 5);
  return canvas;
}

/** Courses of cut stone, each laid half a block along from the last. `tall` courses to a wall's height. */
function stonework(kit, name, base, { size = 128, tall = 8, across = 4, joint = -34, spread = 9, moss = false, extra = null } = {}) {
  const { canvasOf, css, shade, speckle, RNG } = kit;
  const rng = new RNG(`texture:${name}`);
  const [canvas, ctx] = canvasOf(size);
  ctx.fillStyle = css(shade(base, joint));
  ctx.fillRect(0, 0, size, size);
  const [high, wide] = [size / tall, size / across];
  for (let row = 0; row < tall; row += 1) {
    for (let column = -1; column < across; column += 1) {
      const x = column * wide + (row % 2 ? wide / 2 : 0);
      const color = css(shade(base, rng.float(-spread, spread)));
      // The one that runs off the edge comes back on the other side, the same colour.
      for (const dx of column === -1 ? [0, size] : [0]) {
        ctx.fillStyle = color;
        ctx.fillRect(x + dx + 1, row * high + 1, wide - 2, high - 2);
      }
    }
  }
  if (moss) {
    for (let i = 0; i < 60; i += 1) {
      ctx.fillStyle = css(rng.pick([[74, 104, 72], [58, 86, 66]]), 0.5);
      ctx.fillRect(rng.int(0, size - 6), rng.int(0, size - 3), rng.int(2, 6), rng.int(1, 3));
    }
  }
  speckle(ctx, size, rng, 5);
  extra?.(ctx, size);
  return canvas;
}

/** A narrow pointed window with somebody in, or at least with the lights on. */
function arrowSlit(on) {
  return (ctx, x, y, { css }) => {
    const pane = (inset, color) => {
      ctx.fillStyle = css(color);
      ctx.beginPath();
      ctx.moveTo(x - 12 + inset, y + 26 - inset);
      ctx.lineTo(x - 12 + inset, y - 12);
      ctx.lineTo(x, y - 32 + inset * 1.6);
      ctx.lineTo(x + 12 - inset, y - 12);
      ctx.lineTo(x + 12 - inset, y + 26 - inset);
      ctx.fill();
    };
    if (!on) pane(0, [120, 104, 92]);
    pane(3, on ? [236, 160, 70] : [255, 190, 96]);
    ctx.fillStyle = css(on ? [0, 0, 0] : [96, 80, 72]);
    ctx.fillRect(x - 1, y - 28, 2, 52);
    ctx.fillRect(x - 9, y - 4, 18, 2);
  };
}

/** The association's colours, hung at every second metre, whether or not it is a day for it. */
function hungBanner(ctx, x, y, { css }) {
  ctx.fillStyle = css([104, 56, 156]);
  ctx.fillRect(x - 13, y - 36, 26, 50);
  ctx.beginPath();
  ctx.moveTo(x - 13, y + 14);
  ctx.lineTo(x, y + 26);
  ctx.lineTo(x + 13, y + 14);
  ctx.fill();
  ctx.fillStyle = css([218, 170, 72]);
  for (const dx of [-13, 11]) ctx.fillRect(x + dx, y - 36, 2, 50);
  ctx.fillRect(x - 15, y - 38, 30, 3);
  ctx.fillRect(x - 6, y - 12, 12, 10);
  ctx.beginPath();
  ctx.moveTo(x - 8, y - 12);
  ctx.lineTo(x, y - 21);
  ctx.lineTo(x + 8, y - 12);
  ctx.fill();
}

/** Plaster between black beams, crossed. */
function timbers(kit, name, extra = null) {
  const { canvasOf, css, speckle, RNG } = kit;
  const size = 128;
  const [canvas, ctx] = canvasOf(size);
  ctx.fillStyle = css([226, 210, 180]);
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = css([74, 50, 38]);
  ctx.lineWidth = 6;
  for (const x of [0, 64]) {
    ctx.beginPath();
    ctx.moveTo(x + 4, 80);
    ctx.lineTo(x + 60, 124);
    ctx.stroke();
  }
  ctx.fillStyle = css([74, 50, 38]);
  for (const x of [0, 61, 122]) ctx.fillRect(x, 0, 6, size);
  for (const y of [0, 76, 122]) ctx.fillRect(0, y, size, 6);
  speckle(ctx, size, new RNG(`texture:${name}`), 5);
  extra?.(ctx, size);
  return canvas;
}

/** Mown one way and then the other. */
function mown({ canvasOf, css, shade, RNG }) {
  const rng = new RNG('texture:striped-lawn');
  const size = 256;
  const [canvas, ctx] = canvasOf(size);
  for (const [i, color] of [[0, [70, 112, 58]], [1, [84, 128, 66]]]) {
    ctx.fillStyle = css(color);
    ctx.fillRect(0, (i * size) / 2, size, size / 2);
  }
  for (let i = 0; i < 1100; i += 1) {
    const y = rng.int(0, size - 5);
    ctx.fillStyle = css(shade(y < size / 2 ? [70, 112, 58] : [84, 128, 66], rng.float(-16, 20)), 0.7);
    ctx.fillRect(rng.int(0, size - 1), y, 1, rng.int(2, 5));
  }
  return canvas;
}

/** What draws each of them, by the name its material asks for. */
export function drawLateSurfaces(kit) {
  const { panel, planks, checks, scatter, lit, twice, css } = kit;
  const glass = (ctx, x, y) => greenGlass(ctx, x, y, kit);
  const VELLUM = { upper: [204, 184, 140], lower: [86, 56, 38], rail: [198, 150, 72] };
  const PORT = { upper: [186, 200, 214], lower: [96, 112, 132], rail: [52, 178, 196] };
  const PLATE = { upper: [104, 118, 134], lower: [66, 78, 94], rail: [214, 156, 56], seam: 0.34 };
  const withKit = (draw) => (ctx, x, y) => draw(ctx, x, y, kit);
  const GREEN = { upper: [44, 82, 66], lower: [82, 52, 34], rail: [204, 158, 78] };
  return {
    // ---- The Archive ----------------------------------------------------------
    bookWall: () => books(kit, 'book-wall', {}),
    chainedWall: () => books(kit, 'chained-wall', { wood: [44, 34, 34], chained: true, dim: 0.7 }),
    shelfTower: () => books(kit, 'shelf-tower', { rows: 8, wood: [30, 28, 30], dim: 0.42 }),
    drawerWall: () => drawers(kit),
    chartWall: () => charts(kit),
    vellumWall: () => panel('vellum-wall', VELLUM),
    libraryWall: () => panel('library-wall', GREEN),
    libraryWindow: () => panel('library-wall', { ...GREEN, extra: twice(glass) }),
    libraryGlass: () => lit((ctx, x, y) => {
      ctx.fillStyle = css([74, 178, 132]);
      for (const [dx, dy, w, h] of [[-13, -8, 8, 12], [5, 8, 8, 12], [-13, 12, 8, 12], [5, -12, 8, 10]]) ctx.fillRect(x + dx, y + dy, w, h);
    }),
    herringbone: () => herringbone(kit, 'herringbone', [112, 74, 46]),
    darkBoards: () => planks('dark-boards', [74, 52, 40], { boards: 4, gap: 0.4, spread: 9 }),
    libraryTile: () => checks('library-tile', [178, 166, 138], [46, 74, 64], 4, { grout: 0.25, strength: 5 }),
    greenRug: () => scatter('green-rug', [36, 82, 66], [[[52, 104, 82], 2, 2], [[26, 62, 52], 3, 1], [[176, 142, 74], 1, 1]], 520, 5),
    // ---- Departures -----------------------------------------------------------
    portWall: () => panel('port-wall', PORT),
    starWindow: () => panel('port-wall', { ...PORT, extra: twice(withKit(starGlass(false))) }),
    starsLit: () => lit(withKit(starGlass(true))),
    boardWall: () => panel('board-wall', { ...PORT, extra: twice(withKit(boardRows(false))) }),
    boardLit: () => lit(withKit(boardRows(true))),
    steelWall: () => panel('steel-wall', PLATE),
    shopWall: () => panel('shop-wall', { upper: [70, 60, 104], lower: [42, 38, 66], rail: [236, 176, 78] }),
    portTile: () => checks('port-tile', [172, 186, 198], [152, 168, 182], 4, { grout: 0.3, strength: 4 }),
    dutyTile: () => checks('duty-tile', [104, 92, 140], [214, 206, 220], 4, { grout: 0.2, strength: 4 }),
    blackGlass: () => checks('black-glass', [34, 42, 58], [28, 36, 50], 4, { grout: 0.5, strength: 4 }),
    platedFloor: () => plates(kit, 'plated-floor', [92, 104, 118]),
    padPlate: () => plates(kit, 'pad-plate', [64, 74, 88], { across: 2, stripe: [214, 176, 60] }),
    stationHull: () => plates(kit, 'station-hull', [54, 64, 82], { across: 8 }),
    gateCarpet: () => scatter('gate-carpet', [44, 62, 92], [[[64, 96, 128], 3, 1], [[84, 148, 156], 1, 1], [[34, 46, 72], 3, 2]], 620, 5),
    starfield: () => stars(kit),
    // ---- The Gated Community --------------------------------------------------
    castleWall: () => stonework(kit, 'castle-wall', [218, 206, 186]),
    arrowWindow: () => stonework(kit, 'castle-wall', [218, 206, 186], { extra: twice(withKit(arrowSlit(false))) }),
    arrowLit: () => lit(withKit(arrowSlit(true))),
    bannerWall: () => stonework(kit, 'castle-wall', [218, 206, 186], { extra: twice(withKit(hungBanner)) }),
    timberWall: () => timbers(kit, 'timber-wall'),
    timberWindow: () => timbers(kit, 'timber-wall', twice(withKit(arrowSlit(false)))),
    cryptWall: () => stonework(kit, 'crypt-wall', [112, 106, 124], { tall: 6, across: 3, moss: true }),
    clubWall: () => panel('club-wall', { upper: [92, 58, 128], lower: [96, 64, 42], rail: [216, 168, 74] }),
    flagstones: () => stonework(kit, 'flagstones', [176, 164, 146], { size: 256, tall: 4, across: 3, joint: -26, spread: 7, moss: true }),
    cobbles: () => stonework(kit, 'cobbles', [138, 124, 116], { size: 256, tall: 16, across: 12, joint: -30, spread: 13 }),
    gravelPath: () => scatter('gravel-path', [170, 150, 122], [[[196, 178, 150], 2, 2], [[140, 122, 100], 2, 2], [[214, 200, 176], 1, 1]], 1100, 6),
    stripedLawn: () => mown(kit),
    marbleHall: () => checks('marble-hall', [220, 210, 196], [128, 96, 158], 4, { grout: 0.25, strength: 4 }),
    cryptFloor: () => stonework(kit, 'crypt-floor', [88, 84, 100], { size: 256, tall: 4, across: 4, joint: -28, moss: true }),
    clubRug: () => scatter('club-rug', [94, 48, 96], [[[128, 72, 124], 3, 1], [[200, 156, 84], 1, 1], [[70, 34, 76], 3, 2]], 620, 5),
    deepDark: () => scatter('deep-dark', [10, 14, 16], [[[24, 34, 32], 3, 2], [[60, 48, 26], 1, 1]], 120, 3),
  };
}
