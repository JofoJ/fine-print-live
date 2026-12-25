// Settings: one card, reached from the screens before a floor and from the pause card. It lies over
// everything, and while it is open no key reaches what is under it.

import { button, el } from './dom.js';
import { ARROWS, moveFocus } from './moveFocus.js';

/** Two sliders and a switch. `sound` keeps the choice, and is changed by a key on the floor too. */
function soundRows(sound) {
  const slider = (name, label) => {
    const input = el('input', { type: 'range', min: '0', max: '100', step: '5', 'aria-label': label, data: { ui: `volume-${name}` } });
    input.addEventListener('input', () => sound.set({ [name]: Number(input.value) / 100, muted: false }));
    return { name, input, row: el('label', {}, el('span', {}, label), input) };
  };
  const sliders = [slider('sound', 'Sound'), slider('music', 'Music')];
  const mute = button('mute', '');
  mute.addEventListener('click', () => sound.set({ muted: !sound.now.muted }));
  sound.onChange((now) => {
    for (const { name, input } of sliders) input.value = String(Math.round(now[name] * 100));
    mute.textContent = now.muted ? 'Unmute' : 'Mute';
    mute.setAttribute('aria-pressed', String(now.muted));
  });
  return el('div', { className: 'sound' }, ...sliders.map(({ row }) => row), mute);
}

/** Made before anything else that listens for keys. `sound` is how loud the player wants it, from settings.js. */
export function createSettingsCard({ sound }) {
  const done = button('settings-done', 'Done', { className: 'primary' });
  const root = el('dialog', { id: 'settings', 'aria-labelledby': 'settings-title' },
    el('section', {},
      el('h2', { id: 'settings-title' }, 'Settings'),
      el('p', { className: 'clause' }, 'Adjust the show to suit you. The dungeon will not be adjusting back.'),
      el('h3', {}, 'Sound'), soundRows(sound),
      el('div', { className: 'actions' }, done)));
  document.body.append(root);

  const close = () => root.close();
  done.addEventListener('click', close);
  /** The last word on a saved world may come up over this. */
  const hasKeys = () => root.open && !document.querySelector('#world-lost[open]');

  window.addEventListener('keydown', (event) => {
    if (!hasKeys()) return;
    event.stopImmediatePropagation();
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.code === 'Escape') {
      event.preventDefault();
      close();
    } else if (ARROWS[event.code]) {
      event.preventDefault();
      moveFocus(root, ARROWS[event.code]);
    }
  }, true);
  window.addEventListener('keyup', (event) => {
    // Any other key let go of must still reach the game. These two press a button.
    if (hasKeys() && (event.code === 'Space' || event.code === 'Enter')) event.stopImmediatePropagation();
  }, true);

  return {
    open() {
      if (!root.open) root.showModal();
      done.focus({ preventScroll: true });
    },
    close,
  };
}
