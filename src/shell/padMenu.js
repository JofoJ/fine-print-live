// A controller in the menus: the stick or the D-pad moves, A chooses, B goes back, and Start
// is the pause card. Each is turned into the key or the click it stands for, so a menu needs
// to know nothing of controllers. In play the pad is read by InputController instead.

import { PAD, readPad } from '../input/gamepad.js';
import { isSlider } from './focusMoves.js';

/** Seconds a direction is held before it moves again, and then between two moves. */
const REPEAT = Object.freeze({ first: 0.36, next: 0.13 });
const PUSHED = 0.55; // how far the stick has to be over to count

function wayOf({ axes, pressed }) {
  const [x, y] = axes;
  if (pressed(PAD.up) || (y < -PUSHED && Math.abs(y) >= Math.abs(x))) return 'ArrowUp';
  if (pressed(PAD.down) || (y > PUSHED && Math.abs(y) >= Math.abs(x))) return 'ArrowDown';
  if (pressed(PAD.left) || x < -PUSHED) return 'ArrowLeft';
  if (pressed(PAD.right) || x > PUSHED) return 'ArrowRight';
  return null;
}

const press = (code) => (document.activeElement ?? document.body)
  .dispatchEvent(Object.assign(new KeyboardEvent('keydown', { code, bubbles: true, cancelable: true }), { fromPad: true }));

function slide(input, code) {
  if (code === 'ArrowRight') input.stepUp();
  else input.stepDown();
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

/**
 * `openMenu()` gives the element that is up, or null. `onBack(root)` is B, where Escape is not what
 * shuts it. `canPause()` is whether Start or Select means anything with no menu up. `whileOpen()`
 * runs each time the pad is looked at with a menu up. Returns the way to stop.
 */
export function createPadMenu({ openMenu, onBack = null, canPause = () => false, whileOpen = () => {}, navigatorTarget = navigator }) {
  let before = new Set([PAD.a, PAD.b, PAD.start, PAD.select]); // What is down at first was pressed for something else.
  let way = null;
  let again = 0; // when the held direction moves next
  let stopped = false;

  function look(now) {
    if (stopped) return;
    requestAnimationFrame(look);
    const pad = readPad(navigatorTarget);
    const root = openMenu();
    if (root) whileOpen();
    if (!pad) {
      before = new Set();
      return;
    }
    const down = new Set([PAD.a, PAD.b, PAD.start, PAD.select].filter(pad.pressed));
    const fresh = (button) => down.has(button) && !before.has(button);
    const [a, b, start, select] = [PAD.a, PAD.b, PAD.start, PAD.select].map(fresh);
    before = down;
    if (!root) {
      way = wayOf(pad); // Held as a menu opens, it does not move in it.
      again = now + REPEAT.first * 1000;
      if (start && canPause()) press('Escape');
      else if (select && canPause()) press('Tab');
      return;
    }
    const next = wayOf(pad);
    if (next && (next !== way || now >= again)) {
      again = now + (next === way ? REPEAT.next : REPEAT.first) * 1000;
      const { activeElement } = document;
      if (isSlider(activeElement) && (next === 'ArrowLeft' || next === 'ArrowRight')) slide(activeElement, next);
      else press(next);
    }
    way = next;
    if (a && root.contains(document.activeElement)) document.activeElement.click();
    else if (a) press('ArrowDown'); // Nothing has the focus yet: this finds the first.
    else if (b || start) {
      if (onBack) onBack(root);
      else press('Escape');
    }
  }
  requestAnimationFrame(look);
  return () => { stopped = true; };
}
