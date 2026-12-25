// The surfaces of The Blocks, drawn with the same few tools as floorTextures.js has, which hands
// them over. What shines is drawn twice: once as it looks, and once in black but for its light.

const PINK = [255, 90, 208];
const CYAN = [90, 232, 255];
const COIN = [255, 217, 74];
const AMBER = [255, 160, 74];
const LIME = [154, 255, 122];
const SIGNS = [PINK, CYAN, COIN, LIME, AMBER];

/** Asphalt with the rain on it. The lights of the street stand in it as long smears, which is all the reflection there is. */
function wetRoad({ canvasOf, css, shade, speckle, RNG }, name, base, { on = false, gleam = SIGNS, smears = 9, cracks = 7 } = {}) {
  const rng = new RNG(`texture:${name}`);
  const size = 256;
  const [canvas, ctx] = canvasOf(size);
  ctx.fillStyle = on ? '#000' : css(base);
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 14; i += 1) {
    const [x, y, wide, tall] = [rng.float(0, size), rng.float(0, size), rng.float(16, 44), rng.float(8, 20)];
    if (on) continue;
    ctx.fillStyle = css(shade(base, rng.float(-9, 10)), 0.6);
    ctx.beginPath();
    ctx.ellipse(x, y, wide, tall, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < smears; i += 1) {
    const color = rng.pick(gleam);
    const [x, y, tall] = [rng.int(8, size - 12), rng.int(0, size - 90), rng.int(34, 88)];
    const wide = rng.int(3, 8);
    for (let row = 0; row < tall; row += 3) {
      const near = Math.sin((row / tall) * Math.PI);
      ctx.fillStyle = css(color, near * (on ? 0.3 : 0.17));
      ctx.fillRect(x + Math.sin(row * 0.7 + i) * 2, y + row, wide * (0.5 + near * 0.5), 2);
    }
  }
  if (on) return canvas;
  for (let i = 0; i < cracks; i += 1) {
    ctx.strokeStyle = css(shade(base, -16), 0.8);
    ctx.beginPath();
    let [x, y] = [rng.float(0, size), rng.float(0, size)];
    ctx.moveTo(x, y);
    for (let step = 0; step < 4; step += 1) { x += rng.float(-22, 22); y += rng.float(-22, 22); ctx.lineTo(x, y); }
    ctx.stroke();
  }
  speckle(ctx, size, rng, 5);
  return canvas;
}

/** Bricks, two metres across, the lowest two fifths of them tiled to be hosed down. */
function bricks({ canvasOf, css, shade, speckle, RNG }, name, { brick, foot, rail }, extra = null) {
  const rng = new RNG(`texture:${name}`);
  const size = 128;
  const [canvas, ctx] = canvasOf(size);
  ctx.fillStyle = css(shade(brick, -18));
  ctx.fillRect(0, 0, size, size);
  for (let row = 0; row < 10; row += 1) {
    for (let x = row % 2 ? -8 : 0; x < size; x += 16) {
      ctx.fillStyle = css(shade(brick, rng.float(-8, 9)));
      ctx.fillRect(x + 1, row * 8 + 1, 14, 6);
    }
  }
  ctx.fillStyle = css(foot);
  ctx.fillRect(0, 78, size, size - 78);
  ctx.fillStyle = css(shade(foot, -14));
  for (let x = 0; x < size; x += 16) ctx.fillRect(x, 78, 1, size - 78);
  for (let y = 94; y < size; y += 16) ctx.fillRect(0, y, size, 1);
  ctx.fillStyle = css(rail);
  ctx.fillRect(0, 76, size, 3);
  extra?.(ctx);
  speckle(ctx, size, rng, 5);
  return canvas;
}

/** A sign over each shopfront: a frame, and strokes in it that are no letters. */
function shopSign(on, colors) {
  return (ctx, x, y, { css, RNG }) => {
    const rng = new RNG(`texture:shop-sign:${x}`);
    const color = colors[x > 64 ? 1 : 0];
    if (!on) {
      ctx.fillStyle = css([18, 18, 28]);
      ctx.fillRect(x - 28, y - 40, 56, 22);
      ctx.fillRect(x - 26, y - 12, 52, 40);
    }
    ctx.fillStyle = css(color);
    ctx.fillRect(x - 27, y - 39, 54, 1.5);
    ctx.fillRect(x - 27, y - 20.5, 54, 1.5);
    for (let i = 0; i < 4; i += 1) {
      const at = x - 21 + i * 12;
      ctx.fillRect(at + rng.int(0, 4), y - 36, 2, 13);
      ctx.fillRect(at, y - 36 + rng.int(0, 11), 8, 2);
      if (rng.chance(0.6)) ctx.fillRect(at, y - 25, 8, 2);
    }
    // The window under it, with somebody's stock against the light.
    ctx.fillStyle = css(color.map((part) => part * 0.32));
    ctx.fillRect(x - 24, y - 10, 48, 36);
    ctx.fillStyle = css([12, 12, 20]);
    for (let i = 0; i < 5; i += 1) { const tall = rng.int(6, 20); ctx.fillRect(x - 22 + i * 9, y + 26 - tall, 7, tall); }
  };
}

/** A roller shutter, with a stripe that says to keep clear. */
function shutters({ canvasOf, css, shade, speckle, RNG }, name, base, stripe) {
  const rng = new RNG(`texture:${name}`);
  const size = 128;
  const [canvas, ctx] = canvasOf(size);
  for (let y = 0; y < size; y += 6) {
    ctx.fillStyle = css(shade(base, 6));
    ctx.fillRect(0, y, size, 6);
    ctx.fillStyle = css(shade(base, -18));
    ctx.fillRect(0, y + 4, size, 2);
  }
  ctx.fillStyle = css(shade(base, -30));
  ctx.fillRect(0, 0, 5, size);
  ctx.fillRect(size - 5, 0, 5, size);
  for (let x = -16; x < size; x += 24) {
    ctx.fillStyle = css(stripe);
    ctx.beginPath();
    ctx.moveTo(x, 92); ctx.lineTo(x + 12, 92); ctx.lineTo(x + 24, 80); ctx.lineTo(x + 12, 80);
    ctx.fill();
  }
  for (let i = 0; i < 5; i += 1) {
    ctx.fillStyle = css([110, 60, 34], 0.35);
    ctx.fillRect(rng.int(8, 116), rng.int(10, 70), rng.int(2, 5), rng.int(8, 26));
  }
  speckle(ctx, size, rng, 6);
  return canvas;
}

/** A front of small windows, some of them somebody's. With `on`, only those. */
function flats({ canvasOf, css, RNG }, name, wall, { on = false, chance = 0.4 } = {}) {
  const rng = new RNG(`texture:${name}`);
  const size = 128;
  const [canvas, ctx] = canvasOf(size);
  ctx.fillStyle = on ? '#000' : css(wall);
  ctx.fillRect(0, 0, size, size);
  for (let y = 6; y < size; y += 21) {
    for (let x = 6; x < size; x += 21) {
      const color = rng.pick([[255, 206, 140], [140, 210, 255], [255, 160, 220]]);
      const home = rng.chance(chance);
      const bright = rng.float(0.35, 0.85);
      if (!home && on) continue;
      ctx.fillStyle = home ? css(color.map((part) => part * bright)) : css([20, 24, 38]);
      ctx.fillRect(x, y, 12, 13);
    }
  }
  return canvas;
}

/** Concrete that has had oil on it, and has it still. */
function garageFloor({ canvasOf, css, shade, speckle, RNG }, name, base, stripe) {
  const rng = new RNG(`texture:${name}`);
  const size = 256;
  const [canvas, ctx] = canvasOf(size);
  ctx.fillStyle = css(base);
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 9; i += 1) {
    ctx.fillStyle = css(shade(base, -26), rng.float(0.2, 0.55));
    ctx.beginPath();
    ctx.ellipse(rng.float(20, 236), rng.float(20, 236), rng.float(8, 28), rng.float(6, 18), rng.float(0, 3), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = css(shade(base, -20));
  ctx.fillRect(0, 0, size, 2);
  ctx.fillRect(0, 0, 2, size);
  if (stripe) {
    ctx.fillStyle = css(stripe, 0.6);
    ctx.fillRect(124, 0, 8, 96);
    ctx.fillRect(124, 160, 8, 96);
  }
  speckle(ctx, size, rng, 6);
  return canvas;
}

export function drawBlocksSurfaces(kit) {
  const { panel, checks, scatter, lit, twice } = kit;
  const sign = (colors) => ({ dark: twice((ctx, x, y) => shopSign(false, colors)(ctx, x, y, kit)), lit: () => lit((ctx, x, y) => shopSign(true, colors)(ctx, x, y, kit)) });
  const [street, noodle, arcade, lounge] = [[PINK, CYAN], [AMBER, COIN], [COIN, LIME], [PINK, [190, 120, 255]]].map(sign);
  const BRICK = { brick: [70, 56, 74], foot: [44, 46, 62], rail: [92, 98, 124] };
  const WARM = { brick: [112, 58, 48], foot: [74, 42, 44], rail: [214, 150, 74] };
  const GAME = { brick: [58, 48, 98], foot: [38, 34, 66], rail: [226, 186, 70] };
  const SONG = { brick: [92, 44, 98], foot: [58, 30, 70], rail: [232, 104, 200] };
  return {
    wetStreet: () => wetRoad(kit, 'wet-street', [44, 46, 60]),
    wetStreetLit: () => wetRoad(kit, 'wet-street', [44, 46, 60], { on: true }),
    underpassRoad: () => wetRoad(kit, 'underpass-road', [54, 52, 58], { gleam: [AMBER], smears: 4, cracks: 12 }),
    roofTar: () => garageFloor(kit, 'roof-tar', [58, 60, 76]),
    oilFloor: () => garageFloor(kit, 'oil-floor', [94, 90, 92], [214, 160, 60]),
    launderTile: () => checks('launder-tile', [178, 200, 206], [86, 142, 158], 8, { grout: 0.25, strength: 4 }),
    arcadeCarpet: () => scatter('arcade-carpet', [44, 34, 84], [[COIN, 3, 3], [CYAN, 5, 2], [PINK, 2, 5], [[66, 52, 116], 6, 6]], 210, 4),
    loungeFloor: () => checks('lounge-floor', [84, 44, 92], [54, 30, 66], 4, { grout: 0.3, strength: 4 }),
    noodleTile: () => checks('noodle-tile', [150, 60, 52], [196, 176, 146], 8, { grout: 0.25, strength: 4 }),
    capsuleFloor: () => checks('capsule-floor', [136, 150, 168], [124, 138, 158], 4, { grout: 0.35, strength: 3 }),
    towerFloor: () => checks('tower-floor', [34, 30, 40], [60, 46, 38], 2, { grout: 0.5, strength: 3 }),

    brickWall: () => bricks(kit, 'brick-wall', BRICK),
    shopFront: () => bricks(kit, 'brick-wall', BRICK, street.dark),
    shopFrontLit: () => street.lit(),
    noodleWall: () => bricks(kit, 'noodle-wall', WARM),
    noodleSign: () => bricks(kit, 'noodle-wall', WARM, noodle.dark),
    noodleSignLit: () => noodle.lit(),
    arcadeWall: () => bricks(kit, 'arcade-wall', GAME),
    arcadeSign: () => bricks(kit, 'arcade-wall', GAME, arcade.dark),
    arcadeSignLit: () => arcade.lit(),
    loungeWall: () => bricks(kit, 'lounge-wall', SONG),
    loungeSign: () => bricks(kit, 'lounge-wall', SONG, lounge.dark),
    loungeSignLit: () => lounge.lit(),
    shutterWall: () => shutters(kit, 'shutter-wall', [128, 92, 72], [226, 160, 54]),
    underpassWall: () => shutters(kit, 'underpass-wall', [96, 98, 108], [150, 116, 60]),
    launderWall: () => panel('launder-wall', { upper: [168, 196, 206], lower: [80, 130, 148], rail: [240, 214, 96] }),
    capsuleWall: () => panel('capsule-wall', { upper: [186, 196, 212], lower: [92, 106, 132], rail: [90, 226, 246] }),
    towerWall: () => panel('tower-wall', { upper: [50, 42, 58], lower: [30, 26, 36], rail: [220, 168, 66] }),
    towerWindow: () => flats(kit, 'tower-window', [42, 36, 50], { chance: 0.55 }),
    towerWindowLit: () => flats(kit, 'tower-window', [42, 36, 50], { chance: 0.55, on: true }),
    farRoofs: () => flats(kit, 'far-roofs', [13, 14, 24], { chance: 0.09 }),
    farRoofsLit: () => flats(kit, 'far-roofs', [13, 14, 24], { chance: 0.09, on: true }),
  };
}
