// Paused: the floor stands still, and the keys are written down. While a friend is on the floor
// it does not stand still, and the card says so.

import { copyLink } from './copyLink.js';
import { button, el } from './dom.js';
import { arrowsMoveIn } from './moveFocus.js';
import { keysFor } from './panels/kit.js';

const KEYS = Object.freeze([
  ['moves', 'Move'], ['attacks', 'Attack the way you face'], ['dodge', 'Dodge: nothing touches you'],
  ['skills', 'Skills'], ['swap', 'Swap to your other four skills'], ['restorative', 'Drink or eat from the belt'], ['gadget', 'Use the gadget'],
  ['encore', 'Encore, once it is full'], ['interact', 'Open, talk, use'], ['prep', 'Skills, gear and belt'], ['map', 'The map, large'], ['mute', 'Sound off, and on again'],
]);
/** What only one of the two has: there is one bar in The Season, and no map, and no Encore on the show's own floors. */
const ONLY = Object.freeze({ show: ['swap', 'map'], season: ['encore'] });

/** What leaving a saved world in the middle of a fight costs. `apart` is for one of two: the other plays on, and nothing is done again. */
const UNDONE = Object.freeze({
  room: 'Leave now and this room is done again.',
  segment: 'Leave now and this Segment is undone.',
  apart: 'Leave now and what you did since the last save is lost.',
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
    el('div', {}, el('p', {}, 'World code ', el('strong', {}, code)), el('small', {}, 'Two of you can go in together.')), copy);
  return {
    row,
    reset() {
      copy.textContent = 'Copy link';
      address.remove();
    },
  };
}

/**
 * `season` is whether it is The Season, and `isBackstage()` whether no run of it has begun.
 * `onSettings` opens the settings over it. `two` is a game for two, and `together()` whether both are still in it: then it goes on behind the card.
 * `world` is the saved world this is, or null:
 * { code, link, onLeave, undoes }, where `onLeave` files it and goes back to the list, and `undoes()` says what
 * leaving now would undo: one of UNDONE, or null.
 * `two.goodbye()` tells the friend that this page goes, and gives when they can have heard it.
 */
export function createPauseCard({ parent, onSettings, season = false, two = false, together = () => false, world = null, isBackstage = () => false }) {
  const resume = button('resume', 'Back to the show', { className: 'primary' });
  const settings = button('settings', 'Settings', { onclick: onSettings });
  const leave = button('leave', 'Leave the run');
  const invite = world && worldRow(world);
  const undone = world && el('p', { id: 'leave-undoes', className: 'undone', hidden: true, data: { ui: 'leave-undoes' } });
  const heading = el('h2', {});
  const clause = el('p', { className: 'clause' });
  const root = el('div', { id: 'pause', hidden: true, role: 'dialog', data: { ui: 'pause' } },
    el('section', {},
      heading,
      clause,
      el('ul', { className: 'keys' }, ...KEYS.filter(([does]) => !ONLY[season ? 'show' : 'season'].includes(does)).map(([does, what]) => el('li', {}, el('span', {}, keysFor(does)), what))),
      invite?.row,
      el('div', { className: 'actions' }, resume, settings, undone, leave)));
  parent.append(root);
  arrowsMoveIn(root);
  let shown = false;
  let undoes = null; // what the line over the Leave button says
  let forTwo = null; // whether the words on it are those for two
  let leaving = false; // the friend is being told, and the page goes next
  function sync() {
    if (world && shown) showUndone(world.undoes()); // For two the floor goes on behind it.
    if (together() === forTwo) return;
    forTwo = together();
    root.setAttribute('aria-label', forTwo ? 'Keys' : 'Paused');
    heading.textContent = forTwo ? 'Not paused' : 'Paused';
    clause.textContent = forTwo
      ? 'There are two of you, so there is no recess. The dungeon is still working.'
      : 'A recess has been granted. The dungeon was not consulted.';
  }
  sync();
  /** `what` is one of UNDONE, or null. A screen reader reads out a description that is hidden, so the button has none then. */
  function showUndone(what) {
    if (what === undoes) return;
    undoes = what;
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
    if (isBackstage()) leave.textContent = 'Leave the building';
    else if (season) leave.textContent = 'Leave the run';
    document.body.classList.toggle('recess', next && !two); // guide.css
    if (next) resume.focus();
    else document.activeElement?.blur?.();
  }
  resume.addEventListener('click', () => set(false));
  leave.addEventListener('click', () => {
    if (world) {
      world.onLeave();
    } else if (two) {
      leaving = true;
      // A friend's link leads to a game that is over once one has left it.
      two.goodbye().then(() => window.location.assign(window.location.pathname));
    } else if (isBackstage()) {
      window.location.assign(window.location.pathname); // A run of The Season is left for Backstage, and Backstage for the first screen.
    } else {
      window.location.reload();
    }
  });
  // The browser kept the page for its Back button: whoever comes back plays on alone.
  window.addEventListener('pageshow', ({ persisted }) => { if (persisted) leaving = false; });
  return {
    root,
    get shown() { return shown; },
    get paused() { return leaving || (shown && !together()); },
    /** The friend may leave while it is up, and a room go live or be cleared. */
    sync,
    toggle: () => set(!shown),
    set,
  };
}
