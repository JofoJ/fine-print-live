// The show's own touches, in the colour of a class: for the Career Fair and for the finish.

import { el } from '../dom.js';

const CONFETTI = 70;

/** Ink that reads on a colour: dark on the pale ones. */
function inkOn(color) {
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16) / 255);
  return 0.3 * r + 0.59 * g + 0.11 * b > 0.62 ? '#17120d' : '#fff';
}
/** The class's colour, for everything under this node. */
export function paint(node, { color = '#d6a060' }) {
  node.style.setProperty('--class', color);
  node.style.setProperty('--on-class', inkOn(color));
}

/** Bits of paper in the class's colour, thrown from both wings. */
export const confetti = (color) => Array.from({ length: CONFETTI }, (_, i) => {
  const bit = el('i', { className: 'bit' });
  const share = Math.random; // only a picture: nothing is decided by where paper lands
  bit.style.cssText = `--x:${(share() * 90 + 5).toFixed(1)}vw;--from:${i % 2 ? '-4vw' : '104vw'};--up:${(share() * 58 + 10).toFixed(1)}vh;`
    + `--turn:${Math.round(share() * 1400 - 700)}deg;--wait:${(share() * 0.35).toFixed(2)}s;background:${[color, '#ffe0a8', '#f1ead8', '#7fd4ff'][i % 4]}`;
  return bit;
});
