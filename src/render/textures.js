import * as THREE from 'three';
import { RNG } from '../core/rng.js';
import { drawFloorSurfaces } from './floorTextures.js';

// All surface art is drawn into canvases, each as it is first asked for, and uploaded as
// textures. Nothing is fetched, and every texture is deterministic for a given build.

const TAU = Math.PI * 2;

function createCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function clampByte(value) {
  return Math.max(0, Math.min(255, Math.round(value)));
}

function rgb(r, g, b, a = 1) {
  const rr = clampByte(r);
  const gg = clampByte(g);
  const bb = clampByte(b);
  return a >= 1 ? `rgb(${rr},${gg},${bb})` : `rgba(${rr},${gg},${bb},${a})`;
}

function vary(rng, base, spread) {
  const delta = rng.float(-spread, spread);
  return [base[0] + delta, base[1] + delta, base[2] + delta];
}

function wrapRect(ctx, size, x, y, width, height) {
  ctx.fillRect(x, y, width, height);
  if (x < 0) ctx.fillRect(x + size, y, width, height);
  if (x + width > size) ctx.fillRect(x - size, y, width, height);
}

function wrapDraw(ctx, size, draw) {
  for (let ox = -size; ox <= size; ox += size) {
    for (let oy = -size; oy <= size; oy += size) {
      ctx.save();
      ctx.translate(ox, oy);
      draw();
      ctx.restore();
    }
  }
}

function addNoise(ctx, width, height, rng, strength = 10) {
  const image = ctx.getImageData(0, 0, width, height);
  const data = image.data;
  for (let i = 0; i < data.length; i += 4) {
    const n = (rng.next() - 0.5) * 2 * strength;
    data[i] = clampByte(data[i] + n);
    data[i + 1] = clampByte(data[i + 1] + n);
    data[i + 2] = clampByte(data[i + 2] + n);
  }
  ctx.putImageData(image, 0, 0);
}

function deriveBumpCanvas(sourceCanvas, seed, { grain = 12, contrast = 1.25 } = {}) {
  const { width, height } = sourceCanvas;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(sourceCanvas, 0, 0);
  const image = ctx.getImageData(0, 0, width, height);
  const data = image.data;
  const rng = new RNG(seed);
  for (let i = 0; i < data.length; i += 4) {
    const luminance = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
    const value = clampByte((luminance - 128) * contrast + 128 + (rng.next() - 0.5) * grain);
    data[i] = value;
    data[i + 1] = value;
    data[i + 2] = value;
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

function drawStoneWall() {
  const rng = new RNG('texture:stone-wall');
  const size = 256;
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = rgb(30, 33, 39);
  ctx.fillRect(0, 0, size, size);

  const rowHeight = 64;
  const blockWidth = 128;
  const palette = [
    [88, 92, 100],
    [80, 86, 95],
    [96, 98, 103],
    [76, 83, 93],
    [90, 86, 82],
  ];

  for (let row = 0; row < 4; row += 1) {
    const offset = row % 2 === 0 ? 0 : 64;
    for (let bx = -offset; bx + blockWidth <= size; bx += blockWidth) {
      const [r, g, b] = vary(rng, rng.pick(palette), 7);
      const x = bx + 2;
      const y = row * rowHeight + 2;
      const w = blockWidth - 4;
      const h = rowHeight - 4;

      ctx.fillStyle = rgb(r, g, b);
      wrapRect(ctx, size, x, y, w, h);

      // Top-left light, bottom-right shadow: chiselled block edges.
      ctx.fillStyle = rgb(205, 210, 220, 0.12);
      wrapRect(ctx, size, x, y, w, 3);
      wrapRect(ctx, size, x, y, 3, h);
      ctx.fillStyle = rgb(0, 0, 0, 0.32);
      wrapRect(ctx, size, x, y + h - 4, w, 4);
      wrapRect(ctx, size, x + w - 3, y, 3, h);

      // Chipped corners and small pits.
      const chips = rng.int(4, 8);
      for (let i = 0; i < chips; i += 1) {
        const cx = x + rng.float(6, w - 6);
        const cy = y + rng.float(6, h - 6);
        const rx = rng.float(1.5, 5);
        const ry = rng.float(1, 3.5);
        wrapDraw(ctx, size, () => {
          ctx.fillStyle = rgb(0, 0, 0, rng.float(0.12, 0.28));
          ctx.beginPath();
          ctx.ellipse(cx, cy, rx, ry, rng.float(0, TAU), 0, TAU);
          ctx.fill();
        });
      }

      // Occasional lighter worn patch in the middle of a block.
      if (rng.chance(0.45)) {
        wrapDraw(ctx, size, () => {
          const grad = ctx.createRadialGradient(
            x + w * rng.float(0.3, 0.7),
            y + h * rng.float(0.3, 0.7),
            1,
            x + w * 0.5,
            y + h * 0.5,
            w * 0.45,
          );
          grad.addColorStop(0, rgb(210, 208, 200, 0.08));
          grad.addColorStop(1, rgb(210, 208, 200, 0));
          ctx.fillStyle = grad;
          ctx.fillRect(x, y, w, h);
        });
      }
    }
  }

  // Hairline cracks crossing blocks.
  for (let i = 0; i < 5; i += 1) {
    let x = rng.float(10, size - 10);
    let y = rng.float(8, size - 8);
    ctx.strokeStyle = rgb(12, 14, 18, rng.float(0.35, 0.6));
    ctx.lineWidth = rng.float(0.8, 1.5);
    ctx.beginPath();
    ctx.moveTo(x, y);
    const segments = rng.int(4, 8);
    for (let s = 0; s < segments; s += 1) {
      x += rng.float(-9, 9);
      y += rng.float(5, 15);
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Moss creeping out of a few mortar joints.
  for (let i = 0; i < 9; i += 1) {
    const mx = rng.float(0, size);
    const my = rng.int(1, 3) * rowHeight + rng.float(-3, 3);
    const radius = rng.float(5, 15);
    wrapDraw(ctx, size, () => {
      const grad = ctx.createRadialGradient(mx, my, 0, mx, my, radius);
      grad.addColorStop(0, rgb(70, 92, 50, 0.42));
      grad.addColorStop(0.6, rgb(54, 78, 44, 0.22));
      grad.addColorStop(1, rgb(54, 78, 44, 0));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(mx, my, radius, radius * rng.float(0.45, 0.8), rng.float(-0.5, 0.5), 0, TAU);
      ctx.fill();
    });
  }

  addNoise(ctx, size, size, rng, 10);
  return canvas;
}

function drawFlagstone() {
  const rng = new RNG('texture:flagstone');
  const size = 256;
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');

  // Dark, damp mortar bed.
  ctx.fillStyle = rgb(25, 29, 31);
  ctx.fillRect(0, 0, size, size);

  const rows = [
    { height: 84, slabs: [150, 106], offset: 0 },
    { height: 78, slabs: [98, 158], offset: 70 },
    { height: 94, slabs: [132, 124], offset: 28 },
  ];
  const palette = [
    [73, 79, 85],
    [83, 86, 89],
    [67, 73, 81],
    [89, 83, 73],
    [79, 82, 80],
  ];

  let y = 0;
  for (const row of rows) {
    let x = row.offset;
    for (const slabWidth of row.slabs) {
      const [r, g, b] = vary(rng, rng.pick(palette), 8);
      const sx = x + 3;
      const sy = y + 3;
      const sw = slabWidth - 6;
      const sh = row.height - 6;

      ctx.fillStyle = rgb(r, g, b);
      wrapRect(ctx, size, sx, sy, sw, sh);

      // Worn centre and chipped bevel.
      ctx.fillStyle = rgb(210, 210, 205, 0.07);
      wrapRect(ctx, size, sx, sy, sw, 2);
      wrapRect(ctx, size, sx, sy, 2, sh);
      ctx.fillStyle = rgb(0, 0, 0, 0.28);
      wrapRect(ctx, size, sx, sy + sh - 3, sw, 3);
      wrapRect(ctx, size, sx + sw - 3, sy, 3, sh);

      // Subtle wear patch.
      wrapDraw(ctx, size, () => {
        const grad = ctx.createRadialGradient(
          sx + sw * 0.5,
          sy + sh * 0.5,
          2,
          sx + sw * 0.5,
          sy + sh * 0.5,
          Math.max(sw, sh) * 0.45,
        );
        grad.addColorStop(0, rgb(215, 212, 200, 0.1));
        grad.addColorStop(1, rgb(215, 212, 200, 0));
        ctx.fillStyle = grad;
        ctx.fillRect(sx, sy, sw, sh);
      });

      // Cracks, mostly running off a corner.
      const cracks = rng.int(1, 3);
      for (let c = 0; c < cracks; c += 1) {
        let cx = sx + rng.float(4, sw - 4);
        let cy = sy + rng.float(4, sh - 4);
        ctx.strokeStyle = rgb(10, 12, 14, rng.float(0.35, 0.65));
        ctx.lineWidth = rng.float(0.7, 1.4);
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        for (let s = 0; s < rng.int(3, 6); s += 1) {
          cx += rng.float(-10, 10);
          cy += rng.float(-6, 9);
          ctx.lineTo(cx, cy);
        }
        ctx.stroke();
      }

      // Moss in the mortar along one edge.
      if (rng.chance(0.75)) {
        const mossCount = rng.int(2, 5);
        for (let m = 0; m < mossCount; m += 1) {
          const mx = sx + rng.float(0, sw);
          const my = rng.chance(0.5) ? sy + rng.float(-2, 4) : sy + sh + rng.float(-4, 2);
          const radius = rng.float(4, 11);
          wrapDraw(ctx, size, () => {
            const grad = ctx.createRadialGradient(mx, my, 0, mx, my, radius);
            grad.addColorStop(0, rgb(70, 94, 52, 0.4));
            grad.addColorStop(1, rgb(50, 72, 40, 0));
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.ellipse(mx, my, radius, radius * 0.55, rng.float(-0.4, 0.4), 0, TAU);
            ctx.fill();
          });
        }
      }

      // Pits and grit.
      for (let i = 0; i < 10; i += 1) {
        ctx.fillStyle = rgb(0, 0, 0, rng.float(0.08, 0.2));
        ctx.beginPath();
        ctx.arc(sx + rng.float(3, sw - 3), sy + rng.float(3, sh - 3), rng.float(0.6, 2.1), 0, TAU);
        ctx.fill();
      }

      x += slabWidth;
    }
    y += row.height;
  }

  addNoise(ctx, size, size, rng, 8);
  return canvas;
}

function drawWood() {
  const rng = new RNG('texture:wood');
  const size = 128;
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = rgb(42, 28, 18);
  ctx.fillRect(0, 0, size, size);

  const plankWidth = 32;
  const palette = [
    [96, 66, 40],
    [84, 57, 34],
    [104, 72, 43],
    [90, 62, 38],
  ];

  for (let p = 0; p < 4; p += 1) {
    const [r, g, b] = vary(rng, palette[p], 5);
    const x = p * plankWidth;
    ctx.fillStyle = rgb(r, g, b);
    ctx.fillRect(x + 1, 0, plankWidth - 2, size);

    ctx.fillStyle = rgb(225, 190, 140, 0.12);
    ctx.fillRect(x + 2, 0, 2, size);
    ctx.fillStyle = rgb(0, 0, 0, 0.45);
    ctx.fillRect(x + plankWidth - 2, 0, 2, size);

    // Long grain lines.
    for (let g = 0; g < 13; g += 1) {
      let gx = x + rng.float(4, plankWidth - 5);
      let gy = 0;
      ctx.strokeStyle = rng.chance(0.5) ? rgb(35, 22, 12, rng.float(0.18, 0.36)) : rgb(170, 125, 78, rng.float(0.1, 0.2));
      ctx.lineWidth = rng.float(0.6, 1.3);
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      while (gy < size) {
        gy += rng.float(6, 14);
        gx += rng.float(-2.2, 2.2);
        ctx.lineTo(gx, gy);
      }
      ctx.stroke();
    }

    // Knots.
    if (rng.chance(0.6)) {
      const kx = x + rng.float(8, plankWidth - 8);
      const ky = rng.float(14, size - 14);
      for (let ring = 3; ring >= 1; ring -= 1) {
        ctx.strokeStyle = rgb(36, 22, 12, 0.4);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(kx, ky, ring * 2.2, ring * 3.6, rng.float(-0.3, 0.3), 0, TAU);
        ctx.stroke();
      }
      ctx.fillStyle = rgb(34, 20, 12, 0.7);
      ctx.beginPath();
      ctx.ellipse(kx, ky, 2, 3.4, 0, 0, TAU);
      ctx.fill();
    }
  }

  // Iron nails along the top and bottom rails.
  for (let p = 0; p < 4; p += 1) {
    for (const y of [10, size - 10]) {
      const nx = p * plankWidth + plankWidth / 2;
      ctx.fillStyle = rgb(28, 30, 34);
      ctx.beginPath();
      ctx.arc(nx, y, 2.6, 0, TAU);
      ctx.fill();
      ctx.fillStyle = rgb(150, 155, 165, 0.5);
      ctx.beginPath();
      ctx.arc(nx - 0.7, y - 0.7, 1, 0, TAU);
      ctx.fill();
    }
  }

  addNoise(ctx, size, size, rng, 8);
  return canvas;
}

function drawIron() {
  const rng = new RNG('texture:iron');
  const size = 128;
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = rgb(63, 69, 78);
  ctx.fillRect(0, 0, size, size);

  // Forge-darkened plates.
  ctx.fillStyle = rgb(0, 0, 0, 0.22);
  ctx.fillRect(0, 63, size, 2);
  ctx.fillRect(63, 0, 2, size);
  ctx.fillStyle = rgb(190, 198, 210, 0.1);
  ctx.fillRect(0, 0, size, 2);
  ctx.fillRect(0, 0, 2, size);

  for (const [x, y] of [[10, 10], [118, 10], [10, 118], [118, 118], [63, 63]]) {
    ctx.fillStyle = rgb(22, 24, 28);
    ctx.beginPath();
    ctx.arc(x, y, 4.2, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgb(170, 178, 190, 0.5);
    ctx.beginPath();
    ctx.arc(x - 1.2, y - 1.2, 1.5, 0, TAU);
    ctx.fill();
  }

  // Scratches.
  for (let i = 0; i < 24; i += 1) {
    const x = rng.float(4, size - 20);
    const y = rng.float(4, size - 4);
    const length = rng.float(5, 22);
    ctx.strokeStyle = rng.chance(0.5) ? rgb(185, 194, 206, rng.float(0.1, 0.25)) : rgb(12, 14, 18, rng.float(0.2, 0.4));
    ctx.lineWidth = rng.float(0.5, 1.2);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + length, y + rng.float(-3, 3));
    ctx.stroke();
  }

  // Rust blooms.
  for (let i = 0; i < 8; i += 1) {
    const x = rng.float(0, size);
    const y = rng.float(0, size);
    const radius = rng.float(5, 18);
    const grad = ctx.createRadialGradient(x, y, 0, x, y, radius);
    grad.addColorStop(0, rgb(126, 76, 42, rng.float(0.25, 0.45)));
    grad.addColorStop(1, rgb(96, 58, 34, 0));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, TAU);
    ctx.fill();
  }

  addNoise(ctx, size, size, rng, 9);
  return canvas;
}

function drawCloth() {
  const rng = new RNG('texture:cloth');
  const size = 128;
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = rgb(88, 34, 31);
  ctx.fillRect(0, 0, size, size);

  // Woven threads.
  for (let x = 0; x < size; x += 4) {
    ctx.fillStyle = rgb(30, 12, 12, 0.22);
    ctx.fillRect(x, 0, 1, size);
    ctx.fillStyle = rgb(220, 150, 130, 0.06);
    ctx.fillRect(x + 1, 0, 1, size);
  }
  for (let y = 0; y < size; y += 4) {
    ctx.fillStyle = rgb(20, 10, 10, 0.18);
    ctx.fillRect(0, y, size, 1);
    ctx.fillStyle = rgb(240, 170, 140, 0.05);
    ctx.fillRect(0, y + 1, size, 1);
  }

  // Faded emblem-like band and stains.
  ctx.fillStyle = rgb(168, 128, 72, 0.28);
  ctx.fillRect(0, 52, size, 6);
  ctx.fillRect(0, 70, size, 3);
  ctx.fillStyle = rgb(18, 10, 10, 0.22);
  ctx.beginPath();
  ctx.ellipse(28, 104, 30, 18, 0.2, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(98, 26, 24, 14, -0.3, 0, TAU);
  ctx.fill();

  // Frayed specks.
  for (let i = 0; i < 90; i += 1) {
    ctx.fillStyle = rgb(24, 12, 12, rng.float(0.1, 0.3));
    ctx.fillRect(rng.float(0, size), rng.float(0, size), rng.float(1, 3), 1);
  }

  addNoise(ctx, size, size, rng, 7);
  return canvas;
}

function drawCloakCloth() {
  const rng = new RNG('texture:cloak-cloth');
  const size = 64;
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = rgb(48, 59, 52);
  ctx.fillRect(0, 0, size, size);

  for (let x = 0; x < size; x += 3) {
    ctx.fillStyle = rgb(22, 30, 26, 0.32);
    ctx.fillRect(x, 0, 1, size);
    ctx.fillStyle = rgb(128, 146, 126, 0.09);
    ctx.fillRect(x + 1, 0, 1, size);
  }
  for (let y = 0; y < size; y += 3) {
    ctx.fillStyle = rgb(16, 22, 20, 0.25);
    ctx.fillRect(0, y, size, 1);
    ctx.fillStyle = rgb(142, 160, 138, 0.06);
    ctx.fillRect(0, y + 1, size, 1);
  }

  // Worn lighter folds and damp dark patches.
  for (let i = 0; i < 5; i += 1) {
    const x = rng.float(4, size - 4);
    const y = rng.float(6, size - 10);
    ctx.strokeStyle = rgb(120, 138, 118, rng.float(0.1, 0.22));
    ctx.lineWidth = rng.float(1, 2.4);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + rng.float(-4, 4), y + rng.float(8, 20));
    ctx.stroke();
  }
  for (let i = 0; i < 4; i += 1) {
    const x = rng.float(0, size);
    const y = rng.float(0, size);
    const radius = rng.float(5, 14);
    const grad = ctx.createRadialGradient(x, y, 0, x, y, radius);
    grad.addColorStop(0, rgb(18, 26, 22, 0.35));
    grad.addColorStop(1, rgb(18, 26, 22, 0));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, TAU);
    ctx.fill();
  }

  addNoise(ctx, size, size, rng, 5);
  return canvas;
}

/** Painted plaster above a wooden skirting, two metres to a side. */
function drawOfficeWall() {
  const size = 128;
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = rgb(150, 156, 146);
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = rgb(112, 122, 118);
  for (const y of [0, 64]) ctx.fillRect(0, y + 44, size, 20);
  ctx.fillStyle = rgb(84, 92, 90);
  for (const y of [0, 64]) ctx.fillRect(0, y + 42, size, 2);
  addNoise(ctx, size, size, new RNG('texture:office-wall'), 7);
  return canvas;
}

/** Carpet tiles, a metre to a side, laid with the pile turned on every other one. */
function drawCarpet() {
  const rng = new RNG('texture:carpet');
  const size = 256;
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const tile = size / 4;
  for (let row = 0; row < 4; row += 1) {
    for (let column = 0; column < 4; column += 1) {
      const [r, g, b] = vary(rng, (row + column) % 2 ? [66, 82, 92] : [58, 73, 84], 4);
      ctx.fillStyle = rgb(r, g, b);
      ctx.fillRect(column * tile, row * tile, tile, tile);
      ctx.fillStyle = rgb(0, 0, 0, 0.16);
      ctx.fillRect(column * tile, row * tile, tile, 1);
      ctx.fillRect(column * tile, row * tile, 1, tile);
    }
  }
  for (let i = 0; i < 260; i += 1) {
    ctx.fillStyle = rng.chance(0.5) ? rgb(150, 160, 150, 0.22) : rgb(20, 28, 36, 0.3);
    ctx.fillRect(rng.int(0, size - 3), rng.int(0, size - 3), 2, 2);
  }
  addNoise(ctx, size, size, rng, 9);
  return canvas;
}

/** The hard floor of the corridors: pale squares, half a metre to a side, and scuffed. */
function drawLinoleum() {
  const rng = new RNG('texture:linoleum');
  const size = 256;
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const tile = size / 8;
  for (let row = 0; row < 8; row += 1) {
    for (let column = 0; column < 8; column += 1) {
      const [r, g, b] = vary(rng, (row + column) % 2 ? [122, 124, 112] : [98, 104, 98], 5);
      ctx.fillStyle = rgb(r, g, b);
      ctx.fillRect(column * tile, row * tile, tile, tile);
    }
  }
  ctx.strokeStyle = rgb(40, 44, 42, 0.2);
  for (let i = 0; i < 14; i += 1) {
    const x = rng.int(0, size);
    const y = rng.int(0, size);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + rng.int(-26, 26), y + rng.int(-10, 10));
    ctx.stroke();
  }
  addNoise(ctx, size, size, rng, 7);
  return canvas;
}

function drawPuddle() {
  const rng = new RNG('texture:puddle');
  const size = 128;
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = rgb(14, 22, 34);
  ctx.fillRect(0, 0, size, size);

  const grad = ctx.createRadialGradient(size * 0.45, size * 0.42, 4, size * 0.5, size * 0.5, size * 0.62);
  grad.addColorStop(0, rgb(42, 62, 88, 0.95));
  grad.addColorStop(0.6, rgb(24, 38, 58, 0.95));
  grad.addColorStop(1, rgb(10, 16, 28, 0.95));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Ripple arcs, kept soft so specular light does the real reflection work.
  for (let i = 0; i < 9; i += 1) {
    const x = rng.float(16, size - 16);
    const y = rng.float(16, size - 16);
    const radius = rng.float(6, 26);
    ctx.strokeStyle = rgb(150, 184, 222, rng.float(0.08, 0.2));
    ctx.lineWidth = rng.float(0.8, 1.6);
    ctx.beginPath();
    ctx.ellipse(x, y, radius, radius * 0.42, rng.float(-0.3, 0.3), 0, TAU);
    ctx.stroke();
  }

  addNoise(ctx, size, size, rng, 4);
  return canvas;
}

function drawNoise() {
  const rng = new RNG('texture:noise');
  const size = 64;
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(size, size);
  for (let i = 0; i < image.data.length; i += 4) {
    const value = Math.floor(rng.float(40, 216));
    image.data[i] = value;
    image.data[i + 1] = value;
    image.data[i + 2] = value;
    image.data[i + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

function drawFlame() {
  const size = 64;
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  const outer = ctx.createLinearGradient(0, 4, 0, 62);
  outer.addColorStop(0, rgb(255, 142, 42, 0.75));
  outer.addColorStop(0.45, rgb(255, 170, 60, 0.95));
  outer.addColorStop(1, rgb(190, 66, 18, 0.15));
  ctx.fillStyle = outer;
  ctx.beginPath();
  ctx.moveTo(32, 2);
  ctx.bezierCurveTo(41, 18, 54, 32, 48, 46);
  ctx.bezierCurveTo(44, 58, 20, 58, 16, 46);
  ctx.bezierCurveTo(10, 32, 26, 22, 32, 2);
  ctx.fill();

  const middle = ctx.createLinearGradient(0, 16, 0, 58);
  middle.addColorStop(0, rgb(255, 236, 160, 0.95));
  middle.addColorStop(0.6, rgb(255, 190, 78, 0.9));
  middle.addColorStop(1, rgb(240, 112, 30, 0.2));
  ctx.fillStyle = middle;
  ctx.beginPath();
  ctx.moveTo(32, 16);
  ctx.bezierCurveTo(38, 27, 46, 38, 41, 47);
  ctx.bezierCurveTo(37, 55, 25, 55, 22, 47);
  ctx.bezierCurveTo(18, 38, 27, 29, 32, 16);
  ctx.fill();

  ctx.fillStyle = rgb(255, 248, 214, 0.92);
  ctx.beginPath();
  ctx.ellipse(32, 43, 6.5, 10, 0, 0, TAU);
  ctx.fill();

  return canvas;
}

function drawGlint() {
  const size = 64;
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const center = size / 2;
  const grad = ctx.createRadialGradient(center, center, 0, center, center, center);
  grad.addColorStop(0, rgb(255, 245, 214, 0.95));
  grad.addColorStop(0.18, rgb(255, 210, 140, 0.62));
  grad.addColorStop(0.5, rgb(255, 160, 80, 0.16));
  grad.addColorStop(1, rgb(255, 140, 60, 0));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = rgb(255, 238, 196, 0.55);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(center, 6);
  ctx.lineTo(center, size - 6);
  ctx.moveTo(6, center);
  ctx.lineTo(size - 6, center);
  ctx.stroke();
  return canvas;
}

function drawEmber() {
  const size = 16;
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(8, 8, 0, 8, 8, 8);
  grad.addColorStop(0, rgb(255, 246, 200, 1));
  grad.addColorStop(0.3, rgb(255, 170, 70, 0.9));
  grad.addColorStop(0.7, rgb(255, 90, 24, 0.35));
  grad.addColorStop(1, rgb(255, 70, 10, 0));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return canvas;
}

function drawCobweb() {
  const rng = new RNG('texture:cobweb');
  const size = 128;
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  const origin = { x: 2, y: 2 };
  const rays = 7;
  const angles = [];
  for (let i = 0; i < rays; i += 1) {
    const angle = (i / (rays - 1)) * (Math.PI / 2) + rng.float(-0.06, 0.06);
    angles.push(angle);
    ctx.strokeStyle = rgb(196, 206, 220, 0.52);
    ctx.lineWidth = rng.float(0.7, 1.2);
    ctx.beginPath();
    ctx.moveTo(origin.x, origin.y);
    ctx.lineTo(origin.x + Math.cos(angle) * 150, origin.y + Math.sin(angle) * 150);
    ctx.stroke();
  }

  for (let ring = 1; ring <= 6; ring += 1) {
    const radius = ring * 19 + rng.float(-2, 2);
    ctx.strokeStyle = rgb(184, 196, 212, 0.4);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    for (let i = 0; i < angles.length; i += 1) {
      const a = angles[i];
      const r = radius + rng.float(-3, 3);
      const x = origin.x + Math.cos(a) * r;
      const y = origin.y + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  return canvas;
}

function drawRuneSigil() {
  const rng = new RNG('texture:rune-sigil');
  const size = 128;
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const c = size / 2;
  ctx.clearRect(0, 0, size, size);

  const glow = ctx.createRadialGradient(c, c, 4, c, c, size * 0.5);
  glow.addColorStop(0, rgb(92, 154, 255, 0.42));
  glow.addColorStop(0.55, rgb(58, 112, 236, 0.16));
  glow.addColorStop(1, rgb(40, 80, 200, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.translate(c, c);
  ctx.strokeStyle = rgb(164, 208, 255, 0.95);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (const [radius, width, alpha] of [[52, 2.2, 0.9], [43, 1.2, 0.7], [25, 1.6, 0.85]]) {
    ctx.globalAlpha = alpha;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, TAU);
    ctx.stroke();
  }

  ctx.globalAlpha = 0.85;
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * TAU;
    const inner = 25;
    const outer = i % 2 === 0 ? 43 : 34;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner);
    ctx.lineTo(Math.cos(angle) * outer, Math.sin(angle) * outer);
    ctx.stroke();
  }

  // Central angular sigil.
  ctx.globalAlpha = 0.95;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  for (let i = 0; i < 6; i += 1) {
    const angle = (i / 6) * TAU - Math.PI / 2;
    const x = Math.cos(angle) * 23;
    const y = Math.sin(angle) * 23;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -23);
  ctx.lineTo(0, 23);
  ctx.moveTo(-20, 11.5);
  ctx.lineTo(20, 11.5);
  ctx.stroke();

  // Short rune ticks between the rings.
  ctx.lineWidth = 1.3;
  for (let i = 0; i < 18; i += 1) {
    const angle = (i / 18) * TAU + rng.float(-0.03, 0.03);
    const r1 = 45.5;
    const r2 = rng.chance(0.5) ? 50 : 48.5;
    ctx.globalAlpha = rng.float(0.45, 0.85);
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * r1, Math.sin(angle) * r1);
    ctx.lineTo(Math.cos(angle) * r2, Math.sin(angle) * r2);
    ctx.stroke();
  }
  ctx.restore();
  return canvas;
}

/**
 * The four textures a contestant and what they carry are made of, for a renderer that draws nothing
 * else. All the others belong to the floors, and to draw those takes long enough to be felt.
 */
export function createKitTextures() {
  const [wood, iron] = [drawWood(), drawIron()];
  const textures = {
    wood: toTexture(wood, 'wood'),
    woodBump: toTexture(deriveBumpCanvas(wood, 'bump:wood', { grain: 8, contrast: 1.1 }), 'woodBump', { srgb: false }),
    iron: toTexture(iron, 'iron'),
    ironBump: toTexture(deriveBumpCanvas(iron, 'bump:iron', { grain: 7, contrast: 1.1 }), 'ironBump', { srgb: false }),
  };
  return {
    textures,
    dispose() {
      for (const texture of Object.values(textures)) texture.dispose();
    },
  };
}

function toTexture(canvas, name, { srgb = true, repeat = true, anisotropy = 2 } = {}) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.name = name;
  texture.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.wrapS = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  texture.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = anisotropy;
  texture.needsUpdate = true;
  return texture;
}

/** What draws each texture, by the name its material asks for. */
const PICTURES = {
  stoneWall: drawStoneWall,
  flagstone: drawFlagstone,
  wood: drawWood,
  iron: drawIron,
  cloth: drawCloth,
  cloakCloth: drawCloakCloth,
  puddle: drawPuddle,
  officeWall: drawOfficeWall,
  carpet: drawCarpet,
  linoleum: drawLinoleum,
  ...drawFloorSurfaces(),
  stoneWallBump: () => deriveBumpCanvas(canvasOf('stoneWall'), 'bump:stone-wall'),
  flagstoneBump: () => deriveBumpCanvas(canvasOf('flagstone'), 'bump:flagstone', { grain: 10 }),
  woodBump: () => deriveBumpCanvas(canvasOf('wood'), 'bump:wood', { grain: 8, contrast: 1.1 }),
  ironBump: () => deriveBumpCanvas(canvasOf('iron'), 'bump:iron', { grain: 7, contrast: 1.1 }),
  clothBump: () => deriveBumpCanvas(canvasOf('cloth'), 'bump:cloth', { grain: 5, contrast: 0.9 }),
  cloakClothBump: () => deriveBumpCanvas(canvasOf('cloakCloth'), 'bump:cloak-cloth', { grain: 4, contrast: 0.9 }),
  noise: drawNoise,
  flame: drawFlame,
  glint: drawGlint,
  ember: drawEmber,
  cobweb: drawCobweb,
  runeSigil: drawRuneSigil,
};
/** Read as numbers and not as colours. */
const isPlain = (name) => name === 'noise' || name.endsWith('Bump');
/** One picture, and not a pattern. */
const SINGLE = new Set(['flame', 'glint', 'ember', 'cobweb', 'runeSigil']);

const BETWEEN_MS = 16;

const drawn = new Map(); // name -> its canvas, kept for the page: the screens, the floor and every portrait share it
function canvasOf(name) {
  if (!drawn.has(name)) drawn.set(name, PICTURES[name]());
  return drawn.get(name);
}

/**
 * Draw what nobody has asked for yet, one picture at a time and the page free in between: the
 * next floor asks for many at once.
 */
export function drawTheRest() {
  const name = Object.keys(PICTURES).find((each) => !drawn.has(each));
  if (name === undefined) return;
  canvasOf(name);
  setTimeout(drawTheRest, BETWEEN_MS);
}

/**
 * Every procedural texture by name. Each is made when it is first asked for, as most of them
 * belong to other floors. Must run in a browser (uses canvas 2D).
 */
export function createTextureLibrary({ anisotropy = 2 } = {}) {
  const made = new Map();
  const textures = {};
  for (const name of Object.keys(PICTURES)) {
    const single = SINGLE.has(name);
    Object.defineProperty(textures, name, {
      enumerable: true,
      get() {
        if (!made.has(name)) {
          made.set(name, toTexture(canvasOf(name), name, {
            srgb: !isPlain(name), repeat: !single, anisotropy: single ? 1 : anisotropy,
          }));
        }
        return made.get(name);
      },
    });
  }
  return {
    textures,
    dispose() {
      for (const texture of made.values()) texture.dispose();
    },
  };
}
