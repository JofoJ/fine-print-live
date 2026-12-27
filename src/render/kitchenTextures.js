// The surfaces of the Giant's Kitchen, drawn with the same few tools as floorTextures.js has, which hands them
// over. They are close up: a board is wider than anybody is tall, and one can see the weave of a cloth. What is
// underfoot is pale, and has nothing on it that is strong, so that whoever stands there is what one sees.
// materials.js tints them for each room, and the rest is borrowed from other floors.

/** Four metres of it: two boards, and their grain. It meets itself at every edge. */
function scrubbed({ canvasOf, css, shade, speckle, RNG }) {
  const rng = new RNG('texture:kitchen-boards');
  const size = 256;
  const [canvas, ctx] = canvasOf(size);
  const wood = [204, 178, 140];
  for (const [at, by] of [[0, 3], [128, -5]]) {
    ctx.fillStyle = css(shade(wood, by));
    ctx.fillRect(0, at, size, 128);
    for (let i = 0; i < 26; i += 1) {
      const y = at + 5 + i * 4.6 + rng.float(-1.4, 1.4);
      const [sway, turn] = [rng.float(0.6, 2.6), rng.float(0, 6.28)];
      ctx.strokeStyle = css(rng.chance(0.5) ? [168, 136, 96] : [222, 200, 166], rng.float(0.12, 0.32));
      ctx.lineWidth = rng.float(0.8, 2);
      ctx.beginPath();
      for (let x = 0; x <= size; x += 8) ctx.lineTo(x, y + Math.sin((x / size) * Math.PI * 2 + turn) * sway);
      ctx.stroke();
    }
    ctx.fillStyle = css([112, 84, 54], 0.5);
    ctx.fillRect(0, at, size, 2);
    ctx.fillStyle = css([236, 218, 188], 0.35);
    ctx.fillRect(0, at + 2, size, 1);
  }
  for (let i = 0; i < 14; i += 1) {
    ctx.fillStyle = css([150, 118, 80], 0.18);
    ctx.fillRect(rng.int(0, 200), rng.int(6, 250), rng.int(14, 52), 1);
  }
  speckle(ctx, size, rng, 4);
  return canvas;
}

/** Linen, near enough to count. */
function linen({ canvasOf, css, speckle, RNG }) {
  const rng = new RNG('texture:kitchen-linen');
  const size = 256;
  const [canvas, ctx] = canvasOf(size);
  ctx.fillStyle = css([222, 217, 204]);
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < size; i += 4) {
    ctx.fillStyle = css([190, 184, 170], rng.float(0.1, 0.32));
    ctx.fillRect(i, 0, 1, size);
    ctx.fillStyle = css([240, 236, 226], rng.float(0.1, 0.36));
    ctx.fillRect(0, i, size, 1);
  }
  speckle(ctx, size, rng, 4);
  return canvas;
}

/** The best cloth: a check in it that has been washed until it is hardly there, with a sprig in every other square. */
function damask(kit) {
  const canvas = linen(kit);
  const ctx = canvas.getContext('2d');
  const { css } = kit;
  for (const at of [0, 128]) {
    ctx.fillStyle = css([92, 122, 168], 0.2);
    ctx.fillRect(at + 52, 0, 24, 256);
    ctx.fillRect(0, at + 52, 256, 24);
    ctx.fillStyle = css([92, 122, 168], 0.3);
    for (const line of [46, 80]) {
      ctx.fillRect(at + line, 0, 2, 256);
      ctx.fillRect(0, at + line, 256, 2);
    }
  }
  ctx.fillStyle = css([84, 112, 156], 0.42);
  for (const [x, y] of [[0, 0], [128, 128]]) {
    for (let i = 0; i < 6; i += 1) {
      const turn = i * Math.PI / 3;
      // Over the edge and in again on the other side.
      for (const [dx, dy] of [[0, 0], [256, 0], [0, 256], [256, 256]]) {
        ctx.beginPath();
        ctx.ellipse(x + dx + Math.cos(turn) * 10, y + dy + Math.sin(turn) * 10, 7, 3, turn, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  return canvas;
}

/** A page of the book, as far as one can see of it at a time. The ink is old and brown. */
function recipe({ canvasOf, css, speckle, RNG }) {
  const rng = new RNG('texture:kitchen-recipe');
  const size = 256;
  const [canvas, ctx] = canvasOf(size);
  ctx.fillStyle = css([222, 210, 180]);
  ctx.fillRect(0, 0, size, size);
  for (let row = 0; row < 4; row += 1) {
    let x = 10 + (row % 3) * 14;
    while (x < 236) {
      const long = rng.int(14, 46);
      ctx.strokeStyle = css([124, 98, 74], 0.42);
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i <= long; i += 3) ctx.lineTo(Math.min(246, x + i), 34 + row * 64 + Math.sin(i * 0.9 + x) * 6 - (rng.chance(0.12) ? 13 : 0));
      ctx.stroke();
      x += long + 14;
    }
  }
  for (const [x, y, r] of [[60, 190, 26], [196, 70, 18]]) {
    ctx.strokeStyle = css([170, 130, 84], 0.22);
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  speckle(ctx, size, rng, 5);
  return canvas;
}

/** Glazed: white, with the finest of cracks in it. */
function glaze({ canvasOf, css, speckle, RNG }) {
  const rng = new RNG('texture:kitchen-glaze');
  const size = 256;
  const [canvas, ctx] = canvasOf(size);
  ctx.fillStyle = css([214, 216, 212]);
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 34; i += 1) {
    ctx.strokeStyle = css([150, 160, 168], rng.float(0.14, 0.34));
    ctx.lineWidth = 1;
    ctx.beginPath();
    let [x, y, turn] = [rng.float(0, size), rng.float(0, size), rng.float(0, 6.28)];
    ctx.moveTo(x, y);
    for (let step = 0; step < 6; step += 1) {
      turn += rng.float(-0.7, 0.7);
      [x, y] = [x + Math.cos(turn) * 14, y + Math.sin(turn) * 14];
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  speckle(ctx, size, rng, 3);
  return canvas;
}

/** The draining board: grooves, all the one way, for the water to go down. */
function grooves({ canvasOf, css, speckle, RNG }) {
  const rng = new RNG('texture:kitchen-grooves');
  const size = 256;
  const [canvas, ctx] = canvasOf(size);
  ctx.fillStyle = css([196, 204, 204]);
  ctx.fillRect(0, 0, size, size);
  for (let x = 0; x < size; x += 64) {
    ctx.fillStyle = css([140, 152, 156], 0.5);
    ctx.fillRect(x + 22, 0, 9, size);
    ctx.fillStyle = css([226, 232, 230], 0.7);
    ctx.fillRect(x + 31, 0, 3, size);
  }
  speckle(ctx, size, rng, 4);
  return canvas;
}

/** The walls are 2 m across to a picture, and the lowest two fifths always stand. `pattern` is the blue of the china. */
function china({ canvasOf, css, shade, speckle, RNG }, name, ground, line, pattern) {
  const rng = new RNG(`texture:kitchen-${name}`);
  const size = 128;
  const [canvas, ctx] = canvasOf(size);
  ctx.fillStyle = css(ground);
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = css(shade(ground, 10), 0.6);
  ctx.fillRect(0, 0, size, 6);
  ctx.fillStyle = css(line);
  for (const [y, tall] of [[8, 5], [17, 2], [82, 3], [118, 4]]) ctx.fillRect(0, y, size, tall);
  pattern(ctx, css, line);
  speckle(ctx, size, rng, 4);
  return canvas;
}
/** Blue leaves along the wall, and a bird that is on every plate there has ever been. */
const willow = (ctx, css, line) => {
  for (let i = 0; i < 4; i += 1) {
    const x = 16 + i * 32;
    for (const [dx, dy, wide, tall] of [[0, 0, 9, 4], [-6, -8, 4, 8], [6, -8, 4, 8], [0, -14, 4, 7]]) {
      ctx.fillStyle = css(line, 0.75);
      ctx.beginPath();
      ctx.ellipse(x + dx, 54 + (i % 2) * 8 + dy, wide, tall, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = css(line, 0.85);
    ctx.beginPath();
    ctx.arc(x, 101, 6, 0, Math.PI * 2);
    ctx.fill();
  }
};
const lattice = (ctx, css, line) => {
  ctx.strokeStyle = css(line, 0.8);
  ctx.lineWidth = 2;
  for (let x = -64; x < 160; x += 32) {
    for (const way of [1, -1]) {
      ctx.beginPath();
      ctx.moveTo(way > 0 ? x : x + 64, 20);
      ctx.lineTo(way > 0 ? x + 60 : x + 4, 80);
      ctx.stroke();
    }
  }
};
const plain = () => {};

/** Spines, shoulder to shoulder. */
function spines({ canvasOf, css, shade, speckle, RNG }) {
  const rng = new RNG('texture:kitchen-spines');
  const size = 128;
  const [canvas, ctx] = canvasOf(size);
  const cloths = [[122, 44, 52], [47, 74, 106], [74, 106, 72], [168, 124, 52], [106, 74, 112]];
  cloths.forEach((cloth, i) => {
    const [x, wide] = [Math.round(i * 25.6), 26];
    ctx.fillStyle = css(cloth);
    ctx.fillRect(x, 0, wide, size);
    ctx.fillStyle = css(shade(cloth, 26), 0.6);
    ctx.fillRect(x + 5, 0, 5, size);
    ctx.fillStyle = css([18, 14, 14], 0.6);
    ctx.fillRect(x, 0, 2, size);
    ctx.fillStyle = css([216, 176, 80], 0.9);
    for (const y of [14, 20, 72, 108]) ctx.fillRect(x + 3, y, wide - 5, 2);
    ctx.fillStyle = css([232, 220, 190], 0.85);
    ctx.fillRect(x + 7, 32, wide - 13, 28);
  });
  speckle(ctx, size, rng, 6);
  return canvas;
}

/** Fourteen metres down and a good way off: the tiles of the floor, red and cream. */
function quarry({ canvasOf, css, shade, speckle, RNG }) {
  const rng = new RNG('texture:kitchen-quarry');
  const size = 256;
  const [canvas, ctx] = canvasOf(size);
  for (let row = 0; row < 4; row += 1) {
    for (let column = 0; column < 4; column += 1) {
      ctx.fillStyle = css(shade((row + column) % 2 ? [122, 66, 44] : [150, 128, 98], rng.float(-6, 6)));
      ctx.fillRect(column * 64, row * 64, 64, 64);
      ctx.fillStyle = css([60, 40, 32], 0.6);
      ctx.fillRect(column * 64, row * 64, 64, 2);
      ctx.fillRect(column * 64, row * 64, 2, 64);
    }
  }
  speckle(ctx, size, rng, 5);
  return canvas;
}

/** The sun through four panes of the window, aslant, as it falls on whatever is there. */
function sunPatch({ canvasOf, css }) {
  const size = 128;
  const [canvas, ctx] = canvasOf(size);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, size, size);
  ctx.filter = 'blur(3px)';
  for (const [column, row] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    const [x, y] = [30 + column * 36 + row * 14, 24 + row * 42 + column * 6];
    ctx.fillStyle = css([255, 214, 150], 0.9);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 31, y + 5);
    ctx.lineTo(x + 43, y + 41);
    ctx.lineTo(x + 12, y + 36);
    ctx.fill();
  }
  return canvas;
}

export function drawKitchenSurfaces(kit) {
  return {
    kitchenBoards: () => scrubbed(kit),
    kitchenLinen: () => linen(kit),
    kitchenDamask: () => damask(kit),
    kitchenRecipe: () => recipe(kit),
    kitchenGlaze: () => glaze(kit),
    kitchenGrooves: () => grooves(kit),
    kitchenWillow: () => china(kit, 'willow', [232, 230, 222], [58, 98, 168], willow),
    kitchenEnamel: () => china(kit, 'enamel', [230, 222, 202], [78, 116, 160], plain),
    kitchenTin: () => china(kit, 'tin', [142, 52, 46], [222, 178, 88], lattice),
    kitchenSpines: () => spines(kit),
    kitchenQuarry: () => quarry(kit),
    kitchenSun: () => sunPatch(kit),
  };
}
