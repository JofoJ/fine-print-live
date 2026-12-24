// The surfaces of the ship and the fair, drawn into canvases as those of textures.js are.
// A floor's picture covers 4 m. A wall's covers 2 m across, and its lowest two fifths are
// the part that always stands.

import { RNG } from '../core/rng.js';

function canvasOf(size) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  return [canvas, canvas.getContext('2d')];
}

const css = ([r, g, b], a = 1) => `rgba(${Math.round(r)},${Math.round(g)},${Math.round(b)},${a})`;
const shade = (color, by) => color.map((part) => Math.max(0, Math.min(255, part + by)));

/** Speckle, so that no surface is one flat colour. */
function speckle(ctx, size, rng, strength) {
  const image = ctx.getImageData(0, 0, size, size);
  for (let i = 0; i < image.data.length; i += 4) {
    const by = (rng.next() - 0.5) * 2 * strength;
    for (let part = 0; part < 3; part += 1) image.data[i + part] = Math.max(0, Math.min(255, image.data[i + part] + by));
  }
  ctx.putImageData(image, 0, 0);
}

/** Boards along x, each a little different, with butt joints. */
function planks(name, color, { boards = 8, gap = 0.45, spread = 9 } = {}) {
  const rng = new RNG(`texture:${name}`);
  const size = 256;
  const [canvas, ctx] = canvasOf(size);
  const height = size / boards;
  for (let i = 0; i < boards; i += 1) {
    ctx.fillStyle = css(shade(color, rng.float(-spread, spread)));
    ctx.fillRect(0, i * height, size, height);
    const joint = rng.int(0, size - 1);
    ctx.fillStyle = css(shade(color, rng.float(-spread, spread)));
    ctx.fillRect(joint, i * height, size - joint, height);
    ctx.fillStyle = css([20, 12, 8], gap);
    ctx.fillRect(0, i * height, size, 2);
    ctx.fillRect(joint, i * height, 2, height);
    for (let n = 0; n < 5; n += 1) {
      ctx.fillStyle = css([30, 16, 8], 0.12);
      ctx.fillRect(rng.int(0, size), i * height + rng.int(4, height - 3), rng.int(20, 70), 1);
    }
  }
  speckle(ctx, size, rng, 6);
  return canvas;
}

/** Square tiles in two colours, `across` of them to the picture. */
function checks(name, one, two, across, { grout = 0.2, strength = 5 } = {}) {
  const rng = new RNG(`texture:${name}`);
  const size = 256;
  const [canvas, ctx] = canvasOf(size);
  const tile = size / across;
  for (let row = 0; row < across; row += 1) {
    for (let column = 0; column < across; column += 1) {
      ctx.fillStyle = css(shade((row + column) % 2 ? one : two, rng.float(-4, 4)));
      ctx.fillRect(column * tile, row * tile, tile, tile);
      ctx.fillStyle = css([0, 0, 0], grout);
      ctx.fillRect(column * tile, row * tile, tile, 1);
      ctx.fillRect(column * tile, row * tile, 1, tile);
    }
  }
  speckle(ctx, size, rng, strength);
  return canvas;
}

/** The ship's carpet, chosen so that nothing spilled on it can ever be found. */
function shipCarpet() {
  const rng = new RNG('texture:ship-carpet');
  const size = 256;
  const [canvas, ctx] = canvasOf(size);
  ctx.fillStyle = css([38, 46, 78]);
  ctx.fillRect(0, 0, size, size);
  for (let row = 0; row < 4; row += 1) {
    for (let column = 0; column < 4; column += 1) {
      const x = column * 64 + (row % 2 ? 32 : 0);
      const y = row * 64 + 32;
      for (const dx of [0, -size, size]) {
        for (const [radius, color] of [[24, [92, 78, 96]], [21, [38, 46, 78]], [13, [44, 96, 110]], [5, [176, 146, 92]]]) {
          ctx.fillStyle = css(color);
          ctx.beginPath();
          ctx.moveTo(x + dx, y - radius);
          ctx.lineTo(x + dx + radius, y);
          ctx.lineTo(x + dx, y + radius);
          ctx.lineTo(x + dx - radius, y);
          ctx.fill();
        }
      }
    }
  }
  speckle(ctx, size, rng, 9);
  return canvas;
}

function scatter(name, base, specks, count, strength = 10) {
  const rng = new RNG(`texture:${name}`);
  const size = 256;
  const [canvas, ctx] = canvasOf(size);
  ctx.fillStyle = css(base);
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 26; i += 1) {
    ctx.fillStyle = css(shade(base, rng.float(-16, 14)), 0.5);
    const w = rng.int(18, 60);
    const x = rng.int(0, size - w);
    ctx.beginPath();
    ctx.ellipse(x + w / 2, rng.int(20, size - 20), w / 2, w / 4, rng.float(0, 3), 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < count; i += 1) {
    const [color, w, h] = specks[rng.int(0, specks.length - 1)];
    ctx.fillStyle = css(shade(color, rng.float(-12, 12)), 0.8);
    ctx.fillRect(rng.int(0, size - w), rng.int(0, size - h), w, h);
  }
  speckle(ctx, size, rng, strength);
  return canvas;
}

function sea() {
  const rng = new RNG('texture:sea');
  const size = 256;
  const [canvas, ctx] = canvasOf(size);
  ctx.fillStyle = css([14, 40, 84]);
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 150; i += 1) {
    const bright = rng.chance(0.2);
    ctx.fillStyle = bright ? css([255, 150, 120], 0.4) : css([70, 120, 160], rng.float(0.12, 0.4));
    const w = rng.int(8, bright ? 18 : 34);
    const x = rng.int(0, size - w);
    const y = rng.int(0, size - 4);
    ctx.fillRect(x, y, w, 2);
    ctx.fillRect(x + 4, y + 2, w - 8 > 0 ? w - 8 : 2, 1);
  }
  return canvas;
}

/** A wall panel: skirting and a rail in the lower part, plain above. `extra` draws over its upper part. */
function panel(name, { upper, lower, rail, extra = null, seam = 0.14 }) {
  const rng = new RNG(`texture:${name}`);
  const size = 128;
  const [canvas, ctx] = canvasOf(size);
  ctx.fillStyle = css(upper);
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = css(lower);
  ctx.fillRect(0, size * 0.62, size, size * 0.38);
  ctx.fillStyle = css(rail);
  ctx.fillRect(0, size * 0.6, size, 5);
  ctx.fillRect(0, size - 6, size, 6);
  ctx.fillStyle = css([0, 0, 0], seam);
  for (const x of [0, 32, 64, 96]) ctx.fillRect(x, 0, 1, size);
  speckle(ctx, size, rng, 5);
  extra?.(ctx, size);
  return canvas;
}

/** The part of a panel seen on the upper wall of one tile is half of it across, from the bottom up to 0.7. */
const TILE_MIDDLE = { x: 32, y: 74 };

function porthole(ctx, x, y, glass) {
  for (const [radius, color] of [[24, [186, 140, 62]], [19, [104, 74, 34]], [17, glass]]) {
    ctx.fillStyle = css(color);
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** The same picture in black but for what is lit. */
function lit(draw) {
  const size = 128;
  const [canvas, ctx] = canvasOf(size);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, size, size);
  for (const dx of [0, 64]) draw(ctx, TILE_MIDDLE.x + dx, TILE_MIDDLE.y);
  return canvas;
}

function portholeGlass(ctx, x, y) {
  ctx.fillStyle = css([255, 150, 96]);
  ctx.beginPath();
  ctx.arc(x, y, 17, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = css([40, 76, 128]);
  ctx.beginPath();
  ctx.arc(x, y, 17, 0, Math.PI);
  ctx.fill();
  ctx.fillStyle = css([255, 214, 150]);
  ctx.fillRect(x - 8, y + 3, 14, 2);
  ctx.fillRect(x - 4, y + 8, 9, 2);
}

function windowGlass(ctx, x, y) {
  for (const [from, color] of [[-34, [70, 40, 92]], [-14, [200, 84, 86]], [2, [255, 150, 84]], [12, [26, 48, 84]]]) {
    ctx.fillStyle = css(color);
    ctx.fillRect(x - 29, y + from, 58, 24);
  }
  ctx.fillStyle = css([255, 220, 150]);
  ctx.fillRect(x - 12, y + 18, 22, 2);
}

/** Canvas in upright stripes, sagging into shadow at the foot. */
function stripes(name, one, two, width = 16) {
  const rng = new RNG(`texture:${name}`);
  const size = 128;
  const [canvas, ctx] = canvasOf(size);
  for (let x = 0; x < size; x += width) {
    ctx.fillStyle = css((x / width) % 2 ? one : two);
    ctx.fillRect(x, 0, width, size);
    ctx.fillStyle = css([0, 0, 0], 0.14);
    ctx.fillRect(x, 0, 3, size);
  }
  ctx.fillStyle = css([0, 0, 0], 0.22);
  ctx.fillRect(0, size - 12, size, 12);
  speckle(ctx, size, rng, 6);
  return canvas;
}

function curtain(name, color) {
  const rng = new RNG(`texture:${name}`);
  const size = 128;
  const [canvas, ctx] = canvasOf(size);
  for (let x = 0; x < size; x += 1) {
    ctx.fillStyle = css(shade(color, Math.sin((x / 16) * Math.PI * 2) * 30));
    ctx.fillRect(x, 0, 1, size);
  }
  ctx.fillStyle = css([214, 160, 60]);
  ctx.fillRect(0, size - 9, size, 5);
  speckle(ctx, size, rng, 5);
  return canvas;
}

function barnBoards() {
  const rng = new RNG('texture:barn');
  const size = 128;
  const [canvas, ctx] = canvasOf(size);
  for (let x = 0; x < size; x += 16) {
    ctx.fillStyle = css(shade([134, 44, 34], rng.float(-12, 12)));
    ctx.fillRect(x, 0, 16, size);
    ctx.fillStyle = css([30, 10, 8], 0.5);
    ctx.fillRect(x, 0, 2, size);
  }
  ctx.fillStyle = css([216, 204, 184]);
  ctx.fillRect(0, size * 0.6, size, 7);
  ctx.fillRect(0, size - 7, size, 7);
  speckle(ctx, size, rng, 8);
  return canvas;
}

/** Tall mirrors in gilt frames, two to a tile, each with a hard glint across it. */
function mirrors() {
  const size = 128;
  const [canvas, ctx] = canvasOf(size);
  ctx.fillStyle = css([62, 34, 84]);
  ctx.fillRect(0, 0, size, size);
  for (let x = 0; x < size; x += 32) {
    ctx.fillStyle = css([206, 156, 62]);
    ctx.fillRect(x + 2, 4, 28, 118);
    const glass = ctx.createLinearGradient(0, 8, 0, 118);
    glass.addColorStop(0, css([120, 146, 196]));
    glass.addColorStop(0.5, css([196, 222, 240]));
    glass.addColorStop(1, css([88, 104, 160]));
    ctx.fillStyle = glass;
    ctx.fillRect(x + 5, 8, 22, 110);
    ctx.fillStyle = css([255, 255, 255], 0.7);
    for (let i = 0; i < 18; i += 1) ctx.fillRect(x + 6 + i, 60 - i * 2, 2, 3);
  }
  return canvas;
}

/** A spiral, painted on the funhouse floor by somebody with a grievance. */
function spiral() {
  const rng = new RNG('texture:spiral');
  const size = 256;
  const [canvas, ctx] = canvasOf(size);
  const image = ctx.createImageData(size, size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const dx = x - size / 2 + 0.5;
      const dy = y - size / 2 + 0.5;
      const turn = Math.atan2(dy, dx) / (Math.PI * 2) * 6 + Math.hypot(dx, dy) / 34;
      const color = Math.floor(turn) % 2 === 0 ? [92, 70, 142] : [44, 34, 80];
      image.data.set([...color, 255], (y * size + x) * 4);
    }
  }
  ctx.putImageData(image, 0, 0);
  speckle(ctx, size, rng, 5);
  return canvas;
}

/** A bulb in the middle of each tile, so that a wall has a row of them along its top. */
function bulbs(on) {
  const [canvas, ctx] = canvasOf(64);
  ctx.fillStyle = on ? '#000' : css([112, 34, 36]);
  ctx.fillRect(0, 0, 64, 64);
  for (const [radius, color] of on ? [[13, [120, 52, 20]], [9, [255, 206, 120]]] : [[12, [196, 146, 62]], [9, [255, 224, 160]]]) {
    ctx.fillStyle = css(color);
    ctx.beginPath();
    ctx.arc(32, 32, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  return canvas;
}

const SHIP_WALL = { upper: [214, 208, 190], lower: [38, 62, 92], rail: [196, 146, 62] };
const BRIDGE_WALL = { upper: [92, 62, 44], lower: [64, 42, 32], rail: [196, 146, 62] };

/** Every surface of the floors below the office, by the name its material asks for. */
export function drawFloorSurfaces() {
  const twice = (draw, glass) => (ctx) => { for (const dx of [0, 64]) draw(ctx, TILE_MIDDLE.x + dx, TILE_MIDDLE.y, glass); };
  return {
    deckPlanks: planks('deck', [142, 118, 94]),
    bridgePlanks: planks('bridge', [98, 62, 42], { boards: 12 }),
    shipCarpet: shipCarpet(),
    galleyTile: checks('galley', [196, 204, 204], [70, 96, 108], 8),
    marble: checks('marble', [196, 190, 178], [122, 104, 108], 4, { grout: 0.3 }),
    parquet: checks('parquet', [142, 90, 52], [116, 70, 42], 8),
    sea: sea(),
    shipWall: panel('ship-wall', SHIP_WALL),
    portholeWall: panel('ship-wall', { ...SHIP_WALL, extra: twice(porthole, [40, 76, 128]) }),
    portholeLit: lit(portholeGlass),
    tileWall: panel('tile-wall', { upper: [186, 204, 204], lower: [146, 172, 176], rail: [60, 128, 134], seam: 0.3 }),
    bridgeWall: panel('bridge-wall', BRIDGE_WALL),
    windowWall: panel('bridge-wall', {
      ...BRIDGE_WALL, extra: twice((ctx, x, y) => { ctx.fillStyle = css([30, 22, 20]); ctx.fillRect(x - 32, y - 37, 64, 76); }),
    }),
    windowLit: lit(windowGlass),
    theaterCurtain: curtain('theater', [138, 24, 40]),
    fairGround: scatter('fair', [96, 80, 64], [
      [[132, 112, 84], 3, 2], [[62, 54, 48], 4, 2], [[84, 100, 62], 2, 4], [[214, 180, 96], 3, 2], [[196, 74, 66], 5, 3],
    ], 260),
    grass: scatter('grass', [26, 44, 42], [[[40, 70, 54], 1, 5], [[52, 88, 64], 1, 4], [[18, 32, 34], 3, 2]], 900, 6),
    straw: scatter('straw', [138, 106, 56], [
      [[204, 166, 84], 14, 2], [[182, 142, 66], 2, 12], [[108, 80, 42], 10, 2], [[222, 186, 104], 9, 1],
    ], 620),
    sawdust: scatter('sawdust', [172, 128, 78], [[[206, 164, 104], 4, 2], [[142, 100, 58], 3, 3], [[222, 186, 126], 2, 2]], 500, 12),
    spiral: spiral(),
    redStripes: stripes('red-stripes', [178, 38, 42], [234, 220, 192]),
    greenStripes: stripes('green-stripes', [44, 124, 96], [226, 226, 200]),
    goldStripes: stripes('gold-stripes', [66, 50, 128], [224, 172, 72]),
    barnBoards: barnBoards(),
    mirrors: mirrors(),
    bulbs: bulbs(false),
    bulbsLit: bulbs(true),
  };
}
