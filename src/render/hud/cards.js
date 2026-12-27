// The cards over the middle of the screen: the death card, and the words of the results
// card, which `src/shell/resultsCard.js` draws.

import { nameFor } from '../../input/keys.js';
import { FLOORS } from '../../world/floors/index.js';
import { audienceResults } from '../audienceHud.js';
import { drawPixelText, pixelTextHeight, pixelTextWidth } from '../pixelFont.js';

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
    ...(next ? [`FLOOR ${next.number}: ${next.name.toUpperCase()}`, `PRESS ${nameFor('interact').toUpperCase()} TO TAKE THE STAIRS DOWN`] : []),
    ...(last ? ['CLAUSE FINDS YOU IN SUBSTANTIAL COMPLIANCE.', 'FLOOR 4 IS WITH LEGAL.'] : []),
    ...(next ? [] : [`PRESS ${nameFor('interact').toUpperCase()} TO RUN IT AGAIN`]),
  ];
}

/** Floor 1 says what to do about it, the first few times. */
const lesson = () => ['RED ON THE FLOOR IS ABOUT TO HURT.', `${nameFor('dodge').toUpperCase()} DODGES.`];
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
    ...(floorNumber === 1 && deaths <= LESSONS ? lesson() : []),
  ];
}

/** Dim the screen and draw a card's panel in the middle; returns its top edge. */
function drawCardPanel(ctx, { width, height }, panelW, panelH, alpha = 1, panelY = Math.round((height - panelH) / 2)) {
  const panelX = Math.round((width - panelW) / 2);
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

// Clause's strip, of three lines at most, and the skill bar, below the card. In a window too short for both, ui.css hides the strip.
const BELOW = 200;
const EDGE = 8;
/** The largest whole size, up to `most`, at which every line is no wider than `room`. */
function fitting(lines, most, room) {
  let size = most;
  while (size > 1 && lines.some((text) => pixelTextWidth(text, size) > room)) size -= 1;
  return size;
}

/** Where the card stands and how large its words are: inside its edges, and clear of Clause below it. */
export function deathCardLayout([title, ...facts], { width, height, scale, deathScale }) {
  const panelW = Math.min(Math.max(640, 214 * scale), width - 48);
  const room = panelW - 40;
  const titleScale = fitting([title], deathScale, room);
  const lessons = lesson();
  const factScale = fitting(facts.filter((text) => !lessons.includes(text)), scale, room);
  const lessonScale = fitting(lessons, factScale, room);
  const titleH = titleScale * 7;
  const step = pixelTextHeight(factScale) + 2 * factScale + 4;
  const panelH = titleH + facts.length * step + 72;
  const panelY = Math.max(EDGE, Math.min(Math.round((height - panelH) / 2), height - BELOW - panelH));
  return { panelW, panelH, panelY, titleScale, titleH, step, sizes: facts.map((text) => (lessons.includes(text) ? lessonScale : factScale)) };
}

/** Draw it while it is up. */
export function drawDeathCard(ctx, state, layout, by = null) {
  const { width } = layout;
  if (state.gameState === 'deathCard' && state.deathCard) {
    const card = state.deathCard;
    const elapsed = Math.max(0, (card.total ?? 4) - (card.timeLeft ?? 0));
    const cardAlpha = Math.max(0, Math.min(1, elapsed / 0.16, (card.timeLeft ?? 0) / 0.35));
    const lines = deathLines(state, by);
    const [title, ...facts] = lines;
    const { panelW, panelH, panelY, titleScale, titleH, step, sizes } = deathCardLayout(lines, layout);
    drawCardPanel(ctx, layout, panelW, panelH, cardAlpha, panelY);
    const line = (text, y, size, color) => drawPixelText(ctx, text, Math.round(width / 2), y, { scale: size, align: 'center', color, alpha: cardAlpha });
    line(title, panelY + 28, titleScale, '#f0d6b4');
    facts.forEach((text, i) => {
      const color = lesson().includes(text) ? '#ffc23a' : text === WAKES ? '#8fe6b0' : text.startsWith('GOLD LOST') ? '#ff8f7a' : '#e8e2d4';
      line(text, panelY + 28 + titleH + 24 + i * step, sizes[i], color);
    });
  }
}
