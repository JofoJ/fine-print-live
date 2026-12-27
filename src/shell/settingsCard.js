// Settings: one card, reached from the screens before a floor and from the pause card. It lies over
// everything, and while it is open no key reaches what is under it.

import { DEFAULT_KEYS, canBind, nameOfKey, rebind } from '../input/keys.js';
import { button, el, pressOnly } from './dom.js';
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

const COMFORTS = Object.freeze([
  ['shake', 'Screen shake', { full: 'Full', half: 'Half', off: 'Off' }],
  ['flashes', 'Flashes', { full: 'Full', reduced: 'Reduced' }],
  ['text', 'Text', { normal: 'Normal', large: 'Large' }],
]);

/** A row of buttons for each, of which one is pressed. */
function comfortRows(settings) {
  return el('div', { className: 'comfort' }, ...COMFORTS.map(([name, label, choices]) => {
    const buttons = Object.entries(choices).map(([value, text]) => button(`${name}-${value}`, text, { onclick: () => settings.set({ [name]: value }) }));
    settings.onChange((now) => pressOnly(buttons, buttons[Object.keys(choices).indexOf(now[name])]));
    return el('div', { role: 'group', 'aria-label': label }, el('span', {}, label), ...buttons);
  }));
}

/** What each action is called, in the order they are read. */
const ACTIONS = Object.freeze({
  up: 'Walk up', down: 'Walk down', left: 'Walk left', right: 'Walk right', attack: 'Attack', dodge: 'Dodge',
  skill1: 'Skill 1', skill2: 'Skill 2', skill3: 'Skill 3', skill4: 'Skill 4', swap: 'Other four skills', interact: 'Open, talk, use',
  restorative: 'Eat or drink', gadget: 'Gadget', prep: 'Skills, gear, belt', map: 'Large map', mute: 'Sound off and on',
});
const HOW = 'Press one to change it. A key that is taken swaps with it.';

/** A button for every key there is. Once one is pressed, the next key goes there: `hear(event)` has it, and says whether it was wanted. */
function keyRows(settings) {
  const says = el('p', { className: 'says', role: 'status', data: { ui: 'keys-say' } }, HOW);
  let waiting = null; // { action, place, node }: the button that waits for its key

  function wait(next) {
    waiting?.node.classList.remove('waiting');
    waiting = next;
    waiting?.node.classList.add('waiting');
  }
  const buttons = Object.entries(DEFAULT_KEYS).flatMap(([action, codes]) => codes.map((_, place) => {
    const node = el('button', {
      type: 'button', data: { bind: `${action}-${place}` },
      onclick: () => {
        node.focus(); // Safari gives none to a button that is clicked.
        wait({ action, place, node });
        says.textContent = `${ACTIONS[action]}: press its new key. Esc leaves it as it is.`;
      },
      onblur: () => {
        if (waiting?.node !== node) return;
        wait(null);
        says.textContent = HOW;
      },
    });
    return { action, place, node };
  }));
  settings.onChange(({ keys }) => {
    for (const { action, place, node } of buttons) {
      const name = nameOfKey(keys[action][place]);
      node.textContent = name;
      node.setAttribute('aria-label', `${ACTIONS[action]}: ${name}`);
    }
  });

  function hear({ code, repeat }) {
    if (!waiting) return false;
    if (repeat) return true; // Still down since it pressed the button.
    const { action, place } = waiting;
    if (code === 'Escape') {
      wait(null);
      says.textContent = HOW;
    } else if (!canBind(code)) {
      says.textContent = 'That key is spoken for by the browser or the menus. Try another, or Esc.';
    } else {
      const { keys } = settings.now;
      const had = Object.keys(keys).find((name) => keys[name].includes(code));
      settings.set({ keys: rebind(keys, action, place, code) });
      wait(null);
      says.textContent = `${ACTIONS[action]} is on ${nameOfKey(code)}.${had && had !== action ? ` ${ACTIONS[had]} has ${nameOfKey(keys[action][place])}.` : ''}`;
    }
    return true;
  }

  return {
    hear,
    says,
    list: el('ul', { className: 'binds' }, ...Object.entries(ACTIONS).map(([action, name]) => el('li', {},
      el('span', {}, name), ...buttons.filter((each) => each.action === action).map(({ node }) => node)))),
    reset() {
      settings.set({ keys: DEFAULT_KEYS });
      says.textContent = 'Every key is back where the Show left it.';
    },
  };
}

/**
 * Made before anything else that listens for keys. `sound` is how loud the player wants it, from
 * src/audio/settings.js, and `settings` the rest, from settings.js.
 */
export function createSettingsCard({ sound, settings }) {
  const keys = keyRows(settings);
  const done = button('settings-done', 'Done', { className: 'primary' });
  const root = el('dialog', { id: 'settings', 'aria-labelledby': 'settings-title' },
    el('section', {},
      el('header', {}, el('h2', { id: 'settings-title' }, 'Settings'),
        el('p', { className: 'clause' }, 'Adjust the show to suit you. The dungeon will not be adjusting back.')),
      el('h3', {}, 'Sound'), soundRows(sound),
      el('h3', {}, 'Easier on the eyes'), comfortRows(settings),
      el('header', {}, el('h3', {}, 'Keys'), keys.says), keys.list,
      el('div', { className: 'actions' }, button('keys-back', 'Put all the keys back', { onclick: keys.reset }), done)));
  document.body.append(root);

  const close = () => root.close();
  done.addEventListener('click', close);
  /** The last word on a saved world may come up over this. */
  const hasKeys = () => root.open && !document.querySelector('#world-lost[open]');
  let taken = null; // the key that was last given to an action, until it is let go

  window.addEventListener('keydown', (event) => {
    if (!hasKeys()) return;
    event.stopImmediatePropagation();
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (keys.hear(event)) {
      event.preventDefault();
      taken = event.code;
    } else if (event.code === 'Escape') {
      event.preventDefault();
      close();
    } else if (ARROWS[event.code]) {
      event.preventDefault();
      moveFocus(root, ARROWS[event.code]);
    }
  }, true);
  window.addEventListener('keyup', (event) => {
    if (!hasKeys()) return;
    // Any other key let go of must still reach the game. These two press a button, unless one was just given away.
    if (event.code === 'Space' || event.code === 'Enter') event.stopImmediatePropagation();
    if (event.code === taken) event.preventDefault();
    taken = null;
  }, true);

  return {
    open() {
      if (!root.open) root.showModal();
      done.focus({ preventScroll: true });
    },
    close,
  };
}
