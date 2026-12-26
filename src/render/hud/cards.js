// The cards over the middle of the screen: the death card, and the words of the results
// card, which `src/shell/resultsCard.js` draws.

import { FLOORS } from '../../world/floors/index.js';
import { audienceResults } from '../audienceHud.js';
import { drawPixelText, pixelTextWidth } from '../pixelFont.js';

const WAKES = 'YOU WAKE ON THE COT';
const LAST_FLOOR = Math.max(...Object.keys(FLOORS).map(Number));

/** What the results card says, top to bottom. */
export function resultsLines(state) {
  const next = FLOORS[state.nextFloor];
  const last = !next && !state.season && state.floorNumber === LAST_FLOOR;
  return [
    state.season ? (state.season.over?.won === false ? 'RUN OVER' : 'RUN FINISHED') : last ? 'YOU GOT OUT' : 'FLOOR CLEARED',
    `GOLD ${state.gold}`,
    `SLAIN ${state.slain}`,
    ...audienceResults(state),
    ...(next ? [`FLOOR ${next.number}: ${next.name.toUpperCase()}`, 'PRESS E TO TAKE THE STAIRS DOWN'] : []),
    ...(last ? ['CLAUSE FINDS YOU IN SUBSTANTIAL COMPLIANCE.', 'FLOOR 4 IS WITH LEGAL.'] : []),
    ...(next ? [] : ['PRESS E TO RUN IT AGAIN']),
  ];
}

/** Floor 1 says what to do about it, the first few times. */
const LESSON = Object.freeze(['RED ON THE FLOOR IS ABOUT TO HURT.', 'SPACE DODGES.']);
const LESSONS = 3;
/** "the Suggestion Box" has its own article; an intern is one of many. */
export const oneOf = (name) => (/^the /i.test(name) ? `the ${name.slice(4)}` : `${/^[aeiou]/i.test(name) ? 'an' : 'a'} ${name}`);
const byWhom = (name) => `BY ${oneOf(name).toUpperCase()}`;

/** What the death card says, top to bottom. `by` names whoever did it. A room that was fought in is as it was before. */
export function deathLines({ deathCard: { slain, goldLost, roomId }, floorNumber, deaths, season = null }, by = null) {
  if (season) {
    return [
      'YOU HAVE BEEN DOWNED', ...(by ? [byWhom(by)] : []),
      `FLOOR ${floorNumber}, ROOM ${season.place} OF ${season.places}`, `SLAIN ${slain}`,
    ];
  }
  return [
    'YOU HAVE BEEN DOWNED',
    ...(by ? [byWhom(by)] : []),
    goldLost > 0 ? `GOLD LOST ${goldLost}` : 'NO GOLD LOST',
    `SLAIN ${slain}`,
    ...(roomId === null ? [] : ['THE ROOM HAS RESET']),
    WAKES,
    ...(floorNumber === 1 && deaths <= LESSONS ? LESSON : []),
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
export function drawDeathCard(ctx, state, layout, by = null) {
  const { width, scale } = layout;
  if (state.gameState === 'deathCard' && state.deathCard) {
    const card = state.deathCard;
    const elapsed = Math.max(0, (card.total ?? 4) - (card.timeLeft ?? 0));
    const cardAlpha = Math.max(0, Math.min(1, elapsed / 0.16, (card.timeLeft ?? 0) / 0.35));
    const [title, ...facts] = deathLines(state, by);
    const panelW = Math.min(640, width - 48);
    // As big as the title fits.
    let titleScale = layout.deathScale;
    while (titleScale > 1 && pixelTextWidth(title, titleScale) > panelW - 40) titleScale -= 1;
    const titleH = titleScale * 7;
    const step = layout.lineHeight + 4;
    const panelY = drawCardPanel(ctx, layout, panelW, titleH + facts.length * step + 72, cardAlpha);
    const line = (text, y, size, color) => drawPixelText(ctx, text, Math.round(width / 2), y, { scale: size, align: 'center', color, alpha: cardAlpha });
    line(title, panelY + 28, titleScale, '#f0d6b4');
    facts.forEach((text, i) => {
      const color = LESSON.includes(text) ? '#ffc23a' : text === WAKES ? '#8fe6b0' : text.startsWith('GOLD LOST') ? '#ff8f7a' : '#e8e2d4';
      line(text, panelY + 28 + titleH + 24 + i * step, scale, color);
    });
  }
}
