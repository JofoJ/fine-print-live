// Paused: the floor stands still, and the keys are written down. While a friend is on the floor
// it does not stand still, and the card says so.

import { copyLink } from './copyLink.js';
import { button, el } from './dom.js';
import { key } from './panels/kit.js';

const KEYS = Object.freeze([
  [['W', 'A', 'S', 'D'], 'Move'], [['Click', 'J'], 'Attack the way you face'], [['Space'], 'Dodge: nothing touches you'],
  [['1', '2', '3', '4'], 'Skills'], [['R'], 'Swap to your other four skills'], [['Q'], 'Drink or eat from the belt'], [['5'], 'Use the gadget'],
  [['E'], 'Open, talk, use'], [['Tab'], 'Skills, gear and belt'], [['M'], 'The map, large'],
]);

/** What leaving a saved world in the middle of a fight costs. `apart` is for one of two: the other plays on, and nothing is done again. */
const UNDONE = Object.freeze({
  room: 'Leave now and this room is done again.',
  segment: 'Leave now and this Segment is undone.',
  apart: 'Leave now and what you did since the last save is lost.',
});

/** Two sliders and a switch. `sound` keeps the choice, and can be changed by the N key too. */
function soundRow(sound) {
  const slider = (name, label) => {
    const input = el('input', { type: 'range', min: '0', max: '100', step: '5', 'aria-label': label, data: { ui: `volume-${name}` } });
    input.addEventListener('input', () => sound.set({ [name]: Number(input.value) / 100, muted: false }));
    return { name, input, row: el('label', {}, el('span', {}, label), input) };
  };
  const sliders = [slider('sound', 'Sound'), slider('music', 'Music')];
  const word = el('span', {});
  const mute = button('mute', '');
  mute.append(key('N'), word);
  mute.addEventListener('click', () => sound.set({ muted: !sound.now.muted }));
  sound.onChange((now) => {
    for (const { name, input } of sliders) input.value = String(Math.round(now[name] * 100));
    word.textContent = now.muted ? 'Unmute' : 'Mute';
    mute.setAttribute('aria-pressed', String(now.muted));
  });
  return el('div', { className: 'sound' }, ...sliders.map(({ row }) => row), mute);
}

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
 * `two` is a game for two, and `together()` whether both are still in it: then it goes on behind the card.
 * `world` is the saved world this is, or null:
 * { code, link, onLeave, undoes }, where `onLeave` files it and goes back to the list, and `undoes()` says what
 * leaving now would undo: one of UNDONE, or null.
 * `two.goodbye()` tells the friend that this page goes, and gives when they can have heard it.
 */
export function createPauseCard({ parent, sound, two = false, together = () => false, world = null }) {
  const resume = button('resume', 'Back to the show', { className: 'primary' });
  const leave = button('leave', 'Leave the run');
  const invite = world && worldRow(world);
  const undone = world && el('p', { id: 'leave-undoes', className: 'undone', hidden: true, data: { ui: 'leave-undoes' } });
  const heading = el('h2', {});
  const clause = el('p', { className: 'clause' });
  const root = el('div', { id: 'pause', hidden: true, role: 'dialog', data: { ui: 'pause' } },
    el('section', {},
      heading,
      clause,
      el('ul', { className: 'keys' }, ...KEYS.map(([keys, what]) => el('li', {}, el('span', {}, ...keys.map(key)), what))),
      soundRow(sound),
      invite?.row,
      el('div', { className: 'actions' }, resume, undone, leave)));
  parent.append(root);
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
    } else {
      window.location.reload();
    }
  });
  // The browser kept the page for its Back button: whoever comes back plays on alone.
  window.addEventListener('pageshow', ({ persisted }) => { if (persisted) leaving = false; });
  return {
    get shown() { return shown; },
    get paused() { return leaving || (shown && !together()); },
    /** The friend may leave while it is up, and a room go live or be cleared. */
    sync,
    toggle: () => set(!shown),
    set,
  };
}
