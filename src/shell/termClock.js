// The Term, along the top of the screen: what is left of the run, for whoever asked for a clock.

import { el } from './dom.js';

const SHORT = 60;

/** 'M:SS' for so many seconds, a part of one counting as a whole. */
export const clockOf = (seconds) => `${Math.floor(Math.ceil(seconds) / 60)}:${String(Math.ceil(seconds) % 60).padStart(2, '0')}`;

export function createTermClock(parent) {
  const digits = el('b');
  const root = el('div', { id: 'term', hidden: true, data: { ui: 'term' } }, el('small', {}, 'The Term'), digits);
  parent.append(root);
  return {
    /** `term` is the season's, or null without one, and `stopped` whether it stands still in this room. */
    sync(term, stopped) {
      root.hidden = !term;
      if (!term) return;
      const says = term.left > 0 ? clockOf(term.left) : 'LAPSED';
      if (digits.textContent !== says) digits.textContent = says;
      root.classList.toggle('short', term.left <= SHORT);
      root.classList.toggle('stopped', stopped);
      root.title = stopped ? 'Breaks are off the clock' : '';
    },
  };
}
