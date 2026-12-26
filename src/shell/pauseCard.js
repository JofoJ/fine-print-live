// Paused: the floor stands still, and the keys are written down. With a friend on the floor
// it does not stand still, and the card says so.

import { copyLink } from './copyLink.js';
import { button, el } from './dom.js';
import { arrowsMoveIn } from './moveFocus.js';
import { keysFor } from './panels/kit.js';

const KEYS = Object.freeze([
  ['moves', 'Move'], ['attacks', 'Attack the way you face'], ['dodge', 'Dodge: nothing touches you'],
  ['skills', 'Skills'], ['swap', 'Swap to your other four skills'], ['restorative', 'Drink or eat from the belt'], ['gadget', 'Use the gadget'],
  ['interact', 'Open, talk, use'], ['prep', 'Skills, gear and belt'], ['map', 'The map, large'], ['mute', 'Sound off, and on again'],
]);

/** What leaving a saved world in the middle of a fight costs. */
const UNDONE = Object.freeze({
  room: 'Leave now and this room is done again.',
  segment: 'Leave now and this Segment is undone.',
});

/** The code of a saved world, and a button for the link to it. `reset()` takes back what the last press did. */
function worldRow({ code, link }) {
  const copy = button('copy-world', 'Copy link');
  const address = el('input', { name: 'link', value: link, readOnly: true, 'aria-label': 'Link to this world' });
  address.addEventListener('focus', () => address.select());
  copy.addEventListener('click', async () => {
    copy.textContent = await copyLink(link);
    if (copy.textContent === 'Copied') return;
    row.append(address);
    address.focus();
  });
  const row = el('div', { className: 'world' },
    el('div', {}, el('p', {}, 'World code ', el('strong', {}, code)), el('small', {}, 'One of you at a time, for now.')), copy);
  return {
    row,
    reset() {
      copy.textContent = 'Copy link';
      address.remove();
    },
  };
}

/**
 * `onSettings` opens the settings over it. `two` is a game for two, which goes on behind the card. `world` is the saved world this is, or null:
 * { code, link, onLeave, undoes }, where `onLeave` files it and goes back to the list, and `undoes()` says what
 * leaving now would undo: one of UNDONE, or null.
 */
export function createPauseCard({ parent, onSettings, two = false, world = null }) {
  const resume = button('resume', 'Back to the show', { className: 'primary' });
  const settings = button('settings', 'Settings', { onclick: onSettings });
  const leave = button('leave', 'Leave the run');
  const invite = world && worldRow(world);
  const undone = world && el('p', { id: 'leave-undoes', className: 'undone', hidden: true, data: { ui: 'leave-undoes' } });
  const root = el('div', { id: 'pause', hidden: true, role: 'dialog', 'aria-label': two ? 'Keys' : 'Paused', data: { ui: 'pause' } },
    el('section', {},
      el('h2', {}, two ? 'Not paused' : 'Paused'),
      el('p', { className: 'clause' }, two
        ? 'There are two of you, so there is no recess. The dungeon is still working.'
        : 'A recess has been granted. The dungeon was not consulted.'),
      el('ul', { className: 'keys' }, ...KEYS.map(([does, what]) => el('li', {}, el('span', {}, keysFor(does)), what))),
      invite?.row,
      el('div', { className: 'actions' }, resume, settings, undone, leave)));
  parent.append(root);
  arrowsMoveIn(root);
  let shown = false;
  /** `what` is one of UNDONE, or null. A screen reader reads out a description that is hidden, so the button has none then. */
  function showUndone(what) {
    undone.hidden = !what;
    undone.textContent = UNDONE[what] ?? '';
    if (what) leave.setAttribute('aria-describedby', undone.id);
    else leave.removeAttribute('aria-describedby');
  }
  function set(next) {
    shown = next;
    invite?.reset();
    if (world) showUndone(next ? world.undoes() : null);
    root.hidden = !next;
    document.body.classList.toggle('recess', next && !two); // guide.css
    if (next) resume.focus();
    else document.activeElement?.blur?.();
  }
  resume.addEventListener('click', () => set(false));
  leave.addEventListener('click', () => {
    if (world) world.onLeave();
    // A friend's link leads to a game that is over once one has left it.
    else if (two) window.location.assign(window.location.pathname);
    else window.location.reload();
  });
  return {
    get shown() { return shown; },
    get paused() { return shown && !two; },
    toggle: () => set(!shown),
    set,
  };
}
