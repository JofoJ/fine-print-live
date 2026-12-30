// Paused: the floor stands still, and the keys are written down. With a friend on the floor
// it does not stand still, and the card says so.

import { button, el } from './dom.js';
import { key } from './panels/kit.js';

/** The keys of whatever is being played with. `input` knows which, and what they are called in this mode. */
function keysOf(input, season) {
  const { skills, restorative, gadget, interact, encore } = input.keyNames();
  const pad = input.device === 'pad';
  return [
    [pad ? ['Stick'] : ['W', 'A', 'S', 'D'], 'Move'], [pad ? ['A'] : season ? ['J', 'F'] : ['Click', 'J'], 'Attack the way you face'],
    [pad ? ['B'] : ['Space'], 'Dodge: nothing touches you'],
    [skills, 'Skills'], [[restorative], 'Drink or eat from the belt'], [[gadget], 'Use the gadget'],
    ...(season ? [[[encore], pad ? 'Encore, once it is full, in a fight' : 'Encore, once it is full']] : []),
    [[interact], 'Open, talk, use'], [[pad ? 'Select' : 'Tab'], 'Skills, gear and belt'],
    ...(season || pad ? [] : [[['M'], 'The map, large']]),
  ];
}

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

/** `two` is a game for two, which goes on behind the card. */
export function createPauseCard({ parent, sound, input, season = false, two = false, isBackstage = () => false }) {
  const keys = el('ul', { className: 'keys' });
  const resume = button('resume', 'Back to the show', { className: 'primary' });
  const leave = button('leave', 'Leave the run');
  const root = el('div', { id: 'pause', hidden: true, role: 'dialog', 'aria-label': two ? 'Keys' : 'Paused', data: { ui: 'pause' } },
    el('section', {},
      el('h2', {}, two ? 'Not paused' : 'Paused'),
      el('p', { className: 'clause' }, two
        ? 'There are two of you, so there is no recess. The dungeon is still working.'
        : 'A recess has been granted. The dungeon was not consulted.'),
      keys,
      soundRow(sound),
      el('div', { className: 'actions' }, resume, leave)));
  parent.append(root);
  let shown = false;
  function set(next) {
    shown = next;
    root.hidden = !next;
    leave.textContent = isBackstage() ? 'Leave the building' : 'Leave the run';
    if (next) keys.replaceChildren(...keysOf(input, season).map(([names, what]) => el('li', {}, el('span', {}, ...names.map(key)), what)));
    if (next) resume.focus();
    else document.activeElement?.blur?.();
  }
  resume.addEventListener('click', () => set(false));
  leave.addEventListener('click', () => {
    // A friend's link leads to a game that is over once one has left it. A run of The Season is left for Backstage, and Backstage for the first screen.
    if (two || isBackstage()) window.location.assign(window.location.pathname);
    else window.location.reload();
  });
  return {
    root,
    get shown() { return shown; },
    get paused() { return shown && !two; },
    toggle: () => set(!shown),
    set,
  };
}
