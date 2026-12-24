// Paused: the floor stands still, and the keys are written down. With a friend on the floor
// it does not stand still, and the card says so.

import { button, el } from './dom.js';
import { key } from './panels/kit.js';

const KEYS = Object.freeze([
  [['W', 'A', 'S', 'D'], 'Move'], [['Click', 'J'], 'Attack toward the pointer'], [['Space'], 'Dodge: nothing touches you'],
  [['1', '2', '3', '4'], 'Skills'], [['Q'], 'Drink or eat from the belt'], [['5'], 'Use the gadget'],
  [['E'], 'Open, talk, use'], [['Tab'], 'Skills, gear and belt'], [['M'], 'The map, large'],
]);

/** `two` is a game for two, which goes on behind the card. */
export function createPauseCard({ parent, two = false }) {
  const resume = button('resume', 'Back to the show', { className: 'primary' });
  const leave = button('leave', 'Leave the run');
  const root = el('div', { id: 'pause', hidden: true, role: 'dialog', 'aria-label': two ? 'Keys' : 'Paused', data: { ui: 'pause' } },
    el('section', {},
      el('h2', {}, two ? 'Not paused' : 'Paused'),
      el('p', { className: 'clause' }, two
        ? 'There are two of you, so there is no recess. The dungeon is still working.'
        : 'A recess has been granted. The dungeon was not consulted.'),
      el('ul', { className: 'keys' }, ...KEYS.map(([keys, what]) => el('li', {}, el('span', {}, ...keys.map(key)), what))),
      el('div', { className: 'actions' }, resume, leave)));
  parent.append(root);
  let shown = false;
  function set(next) {
    shown = next;
    root.hidden = !next;
    if (next) resume.focus();
    else document.activeElement?.blur?.();
  }
  resume.addEventListener('click', () => set(false));
  leave.addEventListener('click', () => {
    // A friend's link leads to a game that is over once one has left it.
    if (two) window.location.assign(window.location.pathname);
    else window.location.reload();
  });
  return {
    get shown() { return shown; },
    get paused() { return shown && !two; },
    toggle: () => set(!shown),
    set,
  };
}
