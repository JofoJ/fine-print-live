// A gamepad outside the fight: it moves about whatever card, panel or screen is up, and opens
// the map, the sheet and the pause card. What it does to the contestant is in src/input/input.js.
// It presses the player's own keys, so everything it reaches has a key as well.

import { codeFor, usePad } from '../input/keys.js';
import { PAD_ARROWS, PAD_BUTTONS, buttonsDown, padNames, readPad, stick } from '../input/pad.js';
import { moveFocus } from './moveFocus.js';
import { relabelKeys } from './panels/kit.js';

const TILT = 0.6; // how far a stick goes before it counts as a press
const REPEAT_AFTER = 380; // milliseconds, of a direction that is held
const REPEAT_EVERY = 110;
const WAYS = Object.freeze({ up: [0, -1, 'ArrowUp'], down: [0, 1, 'ArrowDown'], left: [-1, 0, 'ArrowLeft'], right: [1, 0, 'ArrowRight'] });

/** Whatever has the pad to itself while it is up, the topmost first. */
const MENUS = Object.freeze([
  '#world-lost[open]', '#settings[open]', '#pause:not([hidden])', '#duo:not([hidden]):has(button:not([hidden]))', '.panel-frame:not(:has(.lobbing))',
  '#results:not([hidden])', '.tree-over', '#screens:not([hidden])',
]);
/** Those that hear every key by themselves, wherever the focus is. */
const HEARS_KEYS = '#settings, .panel-frame';

/** What a button does in a panel, as well as on the bar or the belt it stands for. */
const IN_PANEL = Object.freeze({ interact: () => codeFor('interact'), restorative: () => 'KeyT', ...Object.fromEntries(
  ['prep', 'swap', 'skill1', 'skill2', 'skill3', 'skill4'].map((action) => [action, () => codeFor(action)])) });

const press = (code) => (document.activeElement ?? document.body)
  .dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true, cancelable: true }));

/** Made once, for the whole page. */
export function createPadMenu({ nav = navigator } = {}) {
  let down = null; // the buttons of the last look, or null before the first
  let held = null; // { way, next }: the direction that is held, and when it counts again
  let flick = null; // the right stick is over: whether that still may be a flick
  let using = null; // the names of the pad that was used last
  let whileOpen = () => {};
  let renamed = () => {};

  function show(names) {
    if (names === using) return;
    using = names;
    usePad(names);
    document.documentElement.classList.toggle('by-pad', Boolean(names));
    relabelKeys();
    renamed();
  }

  /** The way that is pressed at this look, once for each press and then again and again. */
  function wayNow(pad, now) {
    const { x, y } = stick(pad, 0);
    const tilted = Math.max(Math.abs(x), Math.abs(y)) < TILT ? null
      : Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : (y > 0 ? 'down' : 'up');
    const way = Object.keys(PAD_ARROWS).find((each) => down.has(PAD_ARROWS[each])) ?? tilted;
    if (!way) {
      held = null;
      return null;
    }
    if (held?.way === way && now < held.next) return null;
    held = { way, next: now + (held?.way === way ? REPEAT_EVERY : REPEAT_AFTER) };
    return way;
  }

  function inMenu(menu, fresh, way) {
    const hears = menu.matches(HEARS_KEYS);
    if (way) {
      if (hears) press(WAYS[way][2]);
      else moveFocus(menu, WAYS[way]);
    }
    if (fresh('attack')) {
      const at = document.activeElement;
      if (at?.matches('button') && menu.contains(at)) at.click();
      else if (hears) press('Enter');
    }
    if (fresh('dodge')) {
      if (hears || menu.id === 'pause') press('Escape');
      else menu.querySelector('[data-ui="close-tree"], [data-ui="back"]')?.click();
    }
    if (fresh('pause') && menu.id === 'pause') press('Escape');
    if (menu.matches('.panel-frame')) for (const [action, code] of Object.entries(IN_PANEL)) if (fresh(action)) press(code());
  }

  /** A push of the right stick, let go again. A press of it tilts it too, and is not one. */
  function flicked(pad) {
    const { x, y } = stick(pad, 1);
    const over = Math.hypot(x, y) > TILT;
    if (over) flick = (flick ?? true) && !down.has(PAD_BUTTONS.swap);
    else if (flick !== null) {
      const was = flick;
      flick = null;
      return was;
    }
    return false;
  }

  function look(now) {
    const pad = readPad(nav);
    if (!pad) {
      down = null;
      show(null);
      return;
    }
    // A browser shows a pad only once something on it is pressed, and that press was meant for nothing.
    const before = down ?? buttonsDown(pad);
    down = buttonsDown(pad);
    const fresh = (action) => down.has(PAD_BUTTONS[action]) && !before.has(PAD_BUTTONS[action]);
    const { x, y } = stick(pad, 0);
    if ([...down].some((button) => !before.has(button)) || Math.hypot(x, y) > TILT) show(padNames(pad));
    const way = wayNow(pad, now);
    const isFlick = flicked(pad);
    const menu = MENUS.map((each) => document.querySelector(each)).find(Boolean);
    if (menu) {
      whileOpen();
      inMenu(menu, fresh, way);
      return;
    }
    if (fresh('pause')) press('Escape');
    else if (fresh('prep')) press(codeFor('prep'));
    else if (isFlick) press(codeFor('map'));
  }

  const frame = (now) => {
    look(now);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  for (const type of ['keydown', 'pointerdown']) {
    window.addEventListener(type, ({ isTrusted }) => { if (isTrusted) show(null); }, true);
  }

  return {
    /** `fn` is called every frame that a menu has the pad. */
    onMenu(fn) { whileOpen = fn; },
    /** `fn` is called when what is written on the keys changes: to a pad's buttons, or back. */
    onNames(fn) { renamed = fn; },
  };
}
