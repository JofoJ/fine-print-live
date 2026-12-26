// The surfaces of Backstage, drawn with the same few tools as floorTextures.js has, which hands
// them over. The walls are the backs of other walls. What glows is painted cloth with a light
// in front of it: it is drawn twice, once as it looks, and once in black but for its light.

const TIMBER = [150, 112, 70];
const CANVAS = [196, 180, 146];
const INK = [66, 54, 48];

/** Canvas on a timber frame, two metres of it: the back of some floor's wall, with whatever the painter wrote there. */
function backOfFlats({ canvasOf, css, shade, speckle, RNG }, name, { canvas: cloth, timber, foot }, extra = null) {
  const rng = new RNG(`texture:${name}`);
  const size = 128;
  const [canvas, ctx] = canvasOf(size);
  ctx.fillStyle = css(cloth);
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 16; i += 1) {
    ctx.fillStyle = css(shade(cloth, rng.float(-12, 8)), 0.45);
    ctx.fillRect(rng.int(0, size), 0, rng.int(3, 12), size);
  }
  extra?.(ctx);
  const beam = (x, y, wide, tall) => {
    ctx.fillStyle = css(shade(timber, -34));
    ctx.fillRect(x + 1, y + 2, wide, tall);
    ctx.fillStyle = css(shade(timber, rng.float(-6, 8)));
    ctx.fillRect(x, y, wide, tall);
  };
  for (const x of [0, 64]) beam(x, 0, 6, size);
  beam(0, 74, size, 6);
  beam(0, 0, size, 4);
  // The brace across each, and the foot, which has been kicked.
  for (const [x, way] of [[6, 1], [122, -1]]) {
    ctx.strokeStyle = css(shade(timber, -10));
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x, 122);
    ctx.lineTo(x + way * 54, 82);
    ctx.stroke();
  }
  ctx.fillStyle = css(foot, 0.75);
  ctx.fillRect(0, 118, size, 10);
  speckle(ctx, size, rng, 6);
  return canvas;
}

/** A number and two marks in stencil, the same on no two walls. */
function stencilled({ css, RNG }) {
  return (ctx, x, y) => {
    const rng = new RNG(`texture:stencil:${x}`);
    ctx.fillStyle = css(INK, 0.8);
    ctx.fillRect(x - 14, y - 36, 4, 20);
    ctx.fillRect(x - 14, y - 36, 12, 4);
    ctx.fillRect(x - 14, y - 28, 9, 4);
    for (let i = 0; i < 3; i += 1) if (rng.chance(0.75)) ctx.fillRect(x + 4 + (i % 2) * 8, y - 36 + i * 8, 7, 4);
    ctx.fillRect(x + 4, y - 36, 3, 20);
    ctx.fillRect(x - 14, y - 8, rng.int(16, 30), 2);
  };
}

/** A painted sky with a lamp behind it, seen from behind. With `on`, only what comes through. */
function clothGlow(on) {
  return (ctx, x, y, { css }) => {
    const bands = [[34, 40, 78], [92, 52, 92], [176, 82, 74], [226, 134, 74], [244, 188, 104]];
    bands.forEach((color, i) => {
      ctx.fillStyle = css(color.map((part) => part * (on ? 0.5 : 0.62)));
      ctx.fillRect(x - 26, y - 38 + i * 9, 52, 9.5);
    });
    const glow = ctx.createRadialGradient(x + 6, y - 2, 1, x + 6, y - 2, 22);
    glow.addColorStop(0, css([255, 226, 160], on ? 0.8 : 0.6));
    glow.addColorStop(1, css([255, 190, 110], 0));
    ctx.fillStyle = glow;
    ctx.fillRect(x - 26, y - 38, 52, 45);
    // Hills, and the seams of the cloth.
    ctx.fillStyle = css(on ? [16, 8, 10] : [54, 30, 38]);
    ctx.beginPath();
    ctx.moveTo(x - 26, y + 7);
    ctx.quadraticCurveTo(x - 12, y - 12, x + 2, y + 1);
    ctx.quadraticCurveTo(x + 14, y - 8, x + 26, y + 7);
    ctx.fill();
    ctx.fillStyle = css([20, 12, 12], 0.5);
    for (const dx of [-9, 9]) ctx.fillRect(x + dx, y - 38, 1.5, 45);
  };
}

/** Ropes down a wall of black-painted brick, tied off at the rail. */
function ropes({ css, RNG }) {
  return (ctx, x, y) => {
    const rng = new RNG(`texture:ropes:${x}`);
    for (let i = 0; i < 6; i += 1) {
      const at = x - 24 + i * 9;
      ctx.fillStyle = css([188, 154, 106]);
      ctx.fillRect(at, y - 74, 2, 74 + rng.int(-8, 0));
      ctx.fillStyle = css([140, 108, 70]);
      for (let k = 0; k < 9; k += 1) ctx.fillRect(at, y - 72 + k * 8, 2, 2);
    }
    ctx.fillStyle = css([120, 86, 52]);
    ctx.fillRect(x - 30, y - 8, 60, 5);
  };
}

/** Black boards worn pale down the middle, with tape for where things go. */
function stageBoards({ canvasOf, css, shade, speckle, RNG }, name, base, { tape = [], cuts = false } = {}) {
  const rng = new RNG(`texture:${name}`);
  const size = 256;
  const [canvas, ctx] = canvasOf(size);
  for (let y = 0; y < size; y += 16) {
    ctx.fillStyle = css(shade(base, rng.float(-7, 9)));
    ctx.fillRect(0, y, size, 16);
    ctx.fillStyle = css(shade(base, -22));
    ctx.fillRect(0, y + 15, size, 1);
    const joint = rng.int(0, size);
    ctx.fillRect(joint, y, 1, 16);
    for (const dx of [-4, 5]) { ctx.fillStyle = css(shade(base, 26)); ctx.fillRect(joint + dx, y + 7, 2, 2); }
  }
  for (let i = 0; i < 26; i += 1) {
    ctx.strokeStyle = css(shade(base, rng.float(14, 34)), 0.35);
    ctx.beginPath();
    const [x, y, way] = [rng.float(0, size), rng.float(0, size), rng.float(-0.5, 0.5)];
    ctx.moveTo(x, y);
    ctx.lineTo(x + rng.float(14, 60), y + way * 30);
    ctx.stroke();
  }
  tape.forEach((color, i) => {
    const [x, y] = [40 + ((i * 97) % 180), 34 + ((i * 71) % 190)];
    ctx.fillStyle = css(color, 0.8);
    if (i % 2) { ctx.fillRect(x, y, 22, 4); ctx.fillRect(x, y, 4, 22); } else { ctx.fillRect(x, y + 9, 22, 4); ctx.fillRect(x + 9, y, 4, 22); }
  });
  if (cuts) {
    ctx.strokeStyle = css(shade(base, -34));
    ctx.lineWidth = 3;
    ctx.strokeRect(34, 34, 60, 60);
    ctx.strokeRect(162, 162, 60, 60);
    ctx.fillStyle = css([150, 128, 96]);
    for (const [x, y] of [[58, 42], [58, 82], [186, 170], [186, 210]]) ctx.fillRect(x, y, 12, 4);
  }
  speckle(ctx, size, rng, 6);
  return canvas;
}

/** Iron plate with a raised pattern, for standing on over something that goes round. */
function treadPlate({ canvasOf, css, shade, speckle, RNG }, name, base) {
  const rng = new RNG(`texture:${name}`);
  const size = 256;
  const [canvas, ctx] = canvasOf(size);
  ctx.fillStyle = css(base);
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < 16; y += 1) {
    for (let x = 0; x < 16; x += 1) {
      ctx.fillStyle = css(shade(base, 18));
      if ((x + y) % 2) ctx.fillRect(x * 16 + 3, y * 16 + 7, 10, 2);
      else ctx.fillRect(x * 16 + 7, y * 16 + 3, 2, 10);
    }
  }
  ctx.fillStyle = css(shade(base, -26));
  for (const at of [0, 128]) { ctx.fillRect(at, 0, 2, size); ctx.fillRect(0, at, size, 2); }
  for (let i = 0; i < 8; i += 1) {
    ctx.fillStyle = css([112, 66, 40], rng.float(0.1, 0.28));
    ctx.beginPath();
    ctx.ellipse(rng.float(0, size), rng.float(0, size), rng.float(10, 34), rng.float(6, 22), rng.float(0, 3), 0, Math.PI * 2);
    ctx.fill();
  }
  speckle(ctx, size, rng, 7);
  return canvas;
}

export function drawBackstageSurfaces(kit) {
  const { panel, scatter, checks, curtain, lit, twice } = kit;
  const RAW = { canvas: CANVAS, timber: TIMBER, foot: [70, 58, 50] };
  const DIM = { canvas: [128, 114, 98], timber: [112, 82, 54], foot: [48, 40, 38] };
  const glow = twice((ctx, x, y) => clothGlow(false)(ctx, x, y, kit));
  return {
    flatsWall: () => backOfFlats(kit, 'flats-wall', RAW),
    flatsNumbered: () => backOfFlats(kit, 'flats-wall', RAW, twice(stencilled(kit))),
    clothWall: () => backOfFlats(kit, 'flats-wall', RAW, glow),
    clothWallLit: () => lit((ctx, x, y) => clothGlow(true)(ctx, x, y, kit)),
    dimFlats: () => backOfFlats(kit, 'dim-flats', DIM),
    dimCloth: () => backOfFlats(kit, 'dim-flats', DIM, glow),
    ropeWall: () => panel('rope-wall', { upper: [74, 66, 70], lower: [52, 46, 52], rail: [150, 112, 70], extra: twice(ropes(kit)) }),
    blackBrick: () => panel('black-brick', { upper: [74, 66, 70], lower: [52, 46, 52], rail: [150, 112, 70] }),
    ironWall: () => panel('iron-wall', { upper: [104, 92, 90], lower: [66, 58, 60], rail: [214, 150, 58] }),
    houseDrape: () => curtain('house-drape', [122, 32, 44]),
    wardrobeWall: () => panel('wardrobe-wall', { upper: [176, 138, 142], lower: [98, 62, 74], rail: [214, 176, 104] }),
    greenWall: () => panel('green-wall', { upper: [138, 162, 128], lower: [74, 98, 78], rail: [226, 208, 160] }),
    stageBoards: () => stageBoards(kit, 'stage-boards', [82, 70, 66]),
    trapBoards: () => stageBoards(kit, 'trap-boards', [92, 72, 58], { cuts: true }),
    rehearsalBoards: () => stageBoards(kit, 'rehearsal-boards', [138, 104, 74], { tape: [[226, 70, 70], [70, 130, 200]] }),
    paintFloor: () => scatter('paint-floor', [104, 92, 84], [[[190, 80, 72], 4, 4], [[84, 146, 158], 6, 3], [[214, 172, 84], 3, 5], [[120, 104, 94], 7, 7]], 120, 7),
    treadPlate: () => treadPlate(kit, 'tread-plate', [92, 86, 88]),
    wardrobeRug: () => scatter('wardrobe-rug', [112, 60, 72], [[[136, 78, 88], 5, 5], [[214, 176, 124], 2, 2], [[92, 46, 60], 6, 6]], 170, 6),
    greenCarpet: () => checks('green-carpet', [92, 118, 92], [84, 110, 86], 4, { grout: 0.1, strength: 6 }),
    underStage: () => treadPlate(kit, 'under-stage', [24, 20, 24]),
  };
}
