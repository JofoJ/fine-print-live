// A swing from above, for the panels: what the three of a kind cover, drawn over a dotted
// outline of what the one in hand does, so that two weapons can be told apart at a glance.
// Whoever swings is the dot, facing up.

import { swingsFor } from '../game/swings.js';

export const PICTURE_SIZE = 64;
const METRE = 12;
const HAND = Object.freeze({ x: 32, y: 42 });
/** How far a line goes that goes on past the edge, in metres. */
const EDGE = 3.2;

const shapesOf = (kind) => swingsFor({ kind, type: 'blunt', stat: 'brawn', power: 1 });
const UP = -Math.PI / 2;

/** The outline of an arc, or of a full circle without the line to its middle. */
function arc(ctx, { range, arcHalf }) {
  ctx.beginPath();
  if (arcHalf < Math.PI) ctx.moveTo(HAND.x, HAND.y);
  ctx.arc(HAND.x, HAND.y, range * METRE, UP - arcHalf, UP + arcHalf);
  ctx.closePath();
}

function line(ctx, angle, range) {
  const far = Math.min(range, EDGE) * METRE;
  const tip = { x: HAND.x + Math.sin(angle) * far, y: HAND.y - Math.cos(angle) * far };
  ctx.beginPath();
  ctx.moveTo(HAND.x, HAND.y);
  ctx.lineTo(tip.x, tip.y);
  if (range > EDGE) for (const side of [-1, 1]) { // It goes on.
    ctx.moveTo(tip.x + side * 5, tip.y + 6);
    ctx.lineTo(tip.x, tip.y);
  }
  ctx.stroke();
}

function shot(ctx, { range, count = 1, fan = 0, returns = false }) {
  if (returns) {
    ctx.beginPath();
    ctx.ellipse(HAND.x, HAND.y - (EDGE / 2) * METRE, 9, (EDGE / 2) * METRE, 0, 0, Math.PI * 2);
    ctx.stroke();
    return;
  }
  for (let i = 0; i < count; i += 1) line(ctx, count > 1 ? fan * (i / (count - 1) - 0.5) : 0, range);
}

/** Draw a `kind` of swing, over that of the kind `held` if there is one. */
export function drawSwings(ctx, kind, held = null) {
  ctx.fillStyle = '#12151d';
  ctx.fillRect(0, 0, PICTURE_SIZE, PICTURE_SIZE);
  const [first, , third] = shapesOf(kind);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#ffc23a';
  if (first.shape.kind === 'arc') {
    for (const [{ shape }, fill] of [[third, 'rgba(255,194,58,0.28)'], [first, 'rgba(255,194,58,0.55)']]) {
      arc(ctx, shape);
      ctx.fillStyle = fill;
      ctx.fill();
    }
  } else shot(ctx, third.shape);
  if (third.quake) {
    ctx.beginPath();
    ctx.arc(HAND.x, HAND.y - METRE, 2.2 * METRE, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (held && held !== kind) {
    ctx.setLineDash([3, 3]);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#cfe2ff';
    const { shape } = shapesOf(held)[0];
    if (shape.kind === 'arc') {
      arc(ctx, shape);
      ctx.stroke();
    } else shot(ctx, shape);
    ctx.setLineDash([]);
  }
  ctx.beginPath();
  ctx.arc(HAND.x, HAND.y, 3.5, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
}
