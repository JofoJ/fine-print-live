// The HUD's broadcast look: every readout sits on a plate, the way a show's graphics
// sit on the picture. A plate fills the same rectangle the plain panel did, strip and
// all, so nothing on the HUD moves. Square edges on whole pixels, to suit the pixel font.

export const PLATE = Object.freeze({
  fill: 'rgba(9,10,15,0.8)',
  edge: 'rgba(255,236,200,0.09)', // the lit top edge
  accent: Object.freeze({
    live: '#e0412f',
    gold: '#d6a060',
    quiet: '#5d5a52',
  }),
});

/** A plate with a coloured strip down its left side, all inside its rectangle. `unit` is one HUD pixel. */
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
  if (accent) {
    ctx.fillStyle = accent;
    ctx.fillRect(left, top, unit * 2, h);
  }
  ctx.restore();
}
