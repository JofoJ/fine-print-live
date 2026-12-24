// The cards over the middle of the screen: the death card and the results card.

import { FLOORS } from '../../world/floors/index.js';
import { audienceResults } from '../audienceHud.js';
import { drawPixelText, pixelTextHeight, pixelTextWidth } from '../pixelFont.js';

const LAST_FLOOR = Math.max(...Object.keys(FLOORS).map(Number));

/** What the results card says, top to bottom. */
export function resultsLines(state) {
  const next = FLOORS[state.nextFloor];
  const last = !next && state.floorNumber === LAST_FLOOR;
  return [
    last ? 'YOU GOT OUT' : 'FLOOR CLEARED',
    `GOLD ${state.gold}`,
    `SLAIN ${state.slain}`,
    ...audienceResults(state),
    ...(next ? [`FLOOR ${next.number}: ${next.name.toUpperCase()}`, 'PRESS E TO TAKE THE STAIRS DOWN'] : []),
    ...(last ? ['CLAUSE FINDS YOU IN SUBSTANTIAL COMPLIANCE.', 'FLOOR 4 IS WITH LEGAL.'] : []),
    ...(next ? [] : ['PRESS E TO RUN IT AGAIN']),
  ];
}

/** Dim the screen and draw a card's panel in the middle; returns its top edge. */
function drawCardPanel(ctx, { width, height }, panelW, panelH, alpha = 1) {
  const panelX = Math.round((width - panelW) / 2);
  const panelY = Math.round((height - panelH) / 2);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(4,5,9,0.72)';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = 'rgba(15,13,18,0.92)';
  ctx.fillRect(panelX, panelY, panelW, panelH);
  ctx.strokeStyle = 'rgba(214,160,96,0.55)';
  ctx.lineWidth = 2;
  ctx.strokeRect(panelX + 1, panelY + 1, panelW - 2, panelH - 2);
  ctx.restore();
  return panelY;
}

/** Draw it while it is up. */
export function drawDeathCard(ctx, state, layout) {
  const { width, scale } = layout;
  if (state.gameState === 'deathCard' && state.deathCard) {
    const card = state.deathCard;
    const elapsed = Math.max(0, (card.total ?? 4) - (card.timeLeft ?? 0));
    const cardAlpha = Math.max(0, Math.min(1, elapsed / 0.16, (card.timeLeft ?? 0) / 0.35));
    const panelY = drawCardPanel(ctx, layout, Math.min(460, width - 48), 210, cardAlpha);
    const dScale = layout.deathScale;
    drawPixelText(ctx, 'YOU DIED', Math.round(width / 2), panelY + 28, {
      scale: dScale,
      align: 'center',
      color: '#f0d6b4',
      alpha: cardAlpha,
    });
    drawPixelText(ctx, `SLAIN ${card.slain}`, Math.round(width / 2), panelY + 122, {
      scale,
      align: 'center',
      color: '#e8e2d4',
      alpha: cardAlpha,
    });
  }
}

/** Draw it while it is up. */
export function drawResultsCard(ctx, state, layout) {
  const { width, scale } = layout;
  if (state.gameState === 'results') {
    const [title, ...lines] = resultsLines(state);
    const dScale = layout.deathScale;
    const widest = Math.max(pixelTextWidth(title, dScale), ...lines.map((line) => pixelTextWidth(line, scale)));
    const lineStep = pixelTextHeight(scale) + 14;
    const linesTop = 28 + pixelTextHeight(dScale) + 28;
    const panelW = Math.min(Math.max(460, widest + 56), width - 48);
    const panelY = drawCardPanel(ctx, layout, panelW, linesTop + lines.length * lineStep + 14);
    const centerX = Math.round(width / 2);
    drawPixelText(ctx, title, centerX, panelY + 28, { scale: dScale, align: 'center', color: '#f0d6b4' });
    lines.forEach((line, i) => {
      drawPixelText(ctx, line, centerX, panelY + linesTop + i * lineStep, { scale, align: 'center', color: '#e8e2d4' });
    });
  }
}
