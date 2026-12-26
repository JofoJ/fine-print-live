// The screens on the keyboard: the arrows move, and the interact key or Enter chooses. The panels hold
// their own keys, in panels/host.js, and a card over the floor moves by the arrows itself.

import { actionOf } from '../input/keys.js';
import { ARROWS, moveFocus } from './moveFocus.js';

const isTyping = (node) => (node instanceof HTMLInputElement && node.type !== 'range') || node instanceof HTMLTextAreaElement;

/** `openMenu()` gives the element that is up, or null. Returns the way to stop listening. */
export function listenForMenuKeys(openMenu, { arrows = true } = {}) {
  function onKeyDown(event) {
    if (event.metaKey || event.ctrlKey || event.altKey || event.target === window) return; // To the window goes what a button has pressed.
    const root = openMenu();
    if (!root) return;
    const { code, target } = event;
    const direction = arrows ? ARROWS[code] : null;
    if (direction && !(direction[0] !== 0 && isTyping(target))) {
      event.preventDefault();
      event.stopPropagation();
      moveFocus(root, direction);
    } else if (actionOf(code) === 'interact' && !isTyping(target)) {
      const chosen = document.activeElement;
      if (!root.contains(chosen) || chosen.tagName !== 'BUTTON') return;
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) chosen.click();
    }
  }
  window.addEventListener('keydown', onKeyDown, true);
  return () => window.removeEventListener('keydown', onKeyDown, true);
}
