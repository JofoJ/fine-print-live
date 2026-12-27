// How long until the tide turns, on a floor that has one: a brass dial with the water in it, and the
// seconds. It reads `game.tide` and changes nothing.

import { comfort } from '../comfort.js';
import { drawPixelText, pixelTextHeight, pixelTextWidth } from '../pixelFont.js';

/** The dial in dots of the pixel font, row by row: how wide its rim is, and how wide the glass inside. */
const RIM = Object.freeze([5, 7, 9, 9, 9, 9, 9, 7, 5]);
const GLASS = Object.freeze([0, 3, 5, 7, 7, 7, 5, 3, 0]);
const ROWS = 7; // of glass
const NARROW = 260; // dots across, under which the audience would be in its way
const SOON = 5; // seconds of low water left when it says so in another colour

const BRASS = '#c79a4c';
const LIT = '#fff0b8';
const DARK = '#0c1a1c';
const WATER = Object.freeze({ low: '#3d8f8a', rising: '#5ad8c0', high: '#4ab4d8', falling: '#3d8f8a' });
const TEXT = Object.freeze({ calm: '#a8e4d6', high: '#7fd4ff', soon: '#ffc06a' });
const SAYS = Object.freeze({ low: 'HIGH TIDE IN', rising: 'TIDE COMING IN', high: 'LOW TIDE IN', falling: 'TIDE GOING OUT' });
const SHORT = Object.freeze({ low: 'HIGH IN', rising: 'RISING', high: 'LOW IN', falling: 'FALLING' });

/** What the dial says in a window this wide with dots this large, or null on a floor with no tide. */
export function tideText(tide, width, scale) {
  if (!tide) return null;
  return `${(width < NARROW * scale ? SHORT : SAYS)[tide.phase]} ${Math.max(0, Math.ceil(tide.clock - 1e-6))}`;
}

/** How many rows of the glass are under water. */
function depthOf({ phase, clock }) {
  if (phase === 'low') return 1;
  if (phase === 'high') return ROWS - 1;
  const left = Math.min(1, clock / (phase === 'rising' ? 4 : 2));
  return Math.round(1 + (ROWS - 2) * (phase === 'rising' ? 1 - left : left));
}

/** Draw it with its panel's top left corner here. Returns the bottom of the panel. */
export function drawTideDial(ctx, tide, { left, top, width, scale, pad, time }) {
  const text = tideText(tide, width, scale);
  const size = RIM.length * scale;
  const inset = scale;
  ctx.fillStyle = 'rgba(8,10,16,0.52)';
  ctx.fillRect(left, top, pad + size + 3 * scale + pixelTextWidth(text, scale) + pad, size + inset * 2);
  const [x, y] = [left + pad, top + inset];
  const isRising = tide.phase === 'rising';
  // With fewer flashes the rim is lit and stays so.
  const isLit = isRising && (comfort.flash < 1 || Math.floor(time * 5) % 2 === 0);
  const surface = 1 + ROWS - depthOf(tide);
  RIM.forEach((wide, row) => {
    const glass = GLASS[row];
    ctx.fillStyle = isLit ? LIT : BRASS;
    ctx.fillRect(x + ((9 - wide) / 2) * scale, y + row * scale, wide * scale, scale);
    if (glass === 0) return;
    ctx.fillStyle = row >= surface ? WATER[tide.phase] : DARK;
    ctx.fillRect(x + ((9 - glass) / 2) * scale, y + row * scale, glass * scale, scale);
  });
  const isSoon = isRising || (tide.phase === 'low' && tide.clock <= SOON);
  drawPixelText(ctx, text, x + size + 3 * scale, y + Math.floor((size - pixelTextHeight(scale)) / 2), {
    scale, color: isSoon ? TEXT.soon : tide.phase === 'high' ? TEXT.high : TEXT.calm,
  });
  return top + size + inset * 2;
}
