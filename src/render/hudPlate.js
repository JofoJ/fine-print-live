// The HUD's broadcast look: every readout sits on a plate, the way a show's graphics
// sit on the picture, and the cards are paper, as the screens before the floor are.
// Square edges on whole pixels, so the plates keep to the pixel font beside them.

export const PLATE = Object.freeze({
  fill: 'rgba(9,10,15,0.8)',
  edge: 'rgba(255,236,200,0.09)', // the lit top edge
  shade: 'rgba(0,0,0,0.45)', // the edge underneath
  accent: Object.freeze({
    live: '#e0412f',
    gold: '#d6a060',
    quiet: '#5d5a52',
  }),
});

/** A plate with a coloured strip down its left side. `unit` is one HUD pixel. */
export function drawPlate(ctx, x, y, width, height, { accent = PLATE.accent.quiet, unit = 2, alpha = 1 } = {}) {
  const left = Math.round(x);
  const top = Math.round(y);
  const w = Math.round(width);
  const h = Math.round(height);
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = PLATE.fill;
  ctx.fillRect(left, top, w, h);
  ctx.fillStyle = PLATE.edge;
  ctx.fillRect(left, top, w, Math.max(1, Math.floor(unit / 2)));
  ctx.fillStyle = PLATE.shade;
  ctx.fillRect(left, top + h, w, unit);
  if (accent) {
    ctx.fillStyle = accent;
    ctx.fillRect(left, top, unit * 2, h);
  }
  ctx.restore();
}

/** The red light of a live broadcast: lit for half of each 1.6 s, as the studio's is. */
export function drawOnAirLight(ctx, x, y, unit, time) {
  const lit = Math.floor(time / 0.8) % 2 === 0;
  ctx.fillStyle = lit ? PLATE.accent.live : 'rgba(224,65,47,0.28)';
  // A pixel disc, three units across.
  ctx.fillRect(x + unit, y, unit, unit * 3);
  ctx.fillRect(x, y + unit, unit * 3, unit);
}

/** A paper card, as Clause's documents are: double-ruled, with a red stamp's border. */
export function drawPaperCard(ctx, x, y, width, height, { unit = 2, alpha = 1 } = {}) {
  const left = Math.round(x);
  const top = Math.round(y);
  const w = Math.round(width);
  const h = Math.round(height);
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(left + unit * 3, top + unit * 4, w, h);
  ctx.fillStyle = '#e9e0cc';
  ctx.fillRect(left, top, w, h);
  ctx.fillStyle = '#ddd1b8';
  ctx.fillRect(left, top + Math.round(h * 0.55), w, h - Math.round(h * 0.55));
  const inset = unit * 4;
  ctx.strokeStyle = 'rgba(34,29,23,0.55)';
  ctx.lineWidth = 1;
  ctx.strokeRect(left + inset + 0.5, top + inset + 0.5, w - inset * 2 - 1, h - inset * 2 - 1);
  ctx.strokeRect(left + inset + unit * 1.5 + 0.5, top + inset + unit * 1.5 + 0.5, w - inset * 2 - unit * 3 - 1, h - inset * 2 - unit * 3 - 1);
  ctx.restore();
}

/** Ink on that paper. */
export const PAPER_INK = Object.freeze({ title: '#8a261d', text: '#221d17', soft: '#5d5446' });
