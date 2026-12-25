// The menus on the keyboard: the arrows move, E or Enter chooses. The panels hold their own
// keys, in panels/host.js; this is for the screens, the pause card and the results card.

import { ARROWS, isSlider, isTyping, moveFocus } from './focusMoves.js';

/** `openMenu()` gives the element that is up, or null. Returns the way to stop listening. */
export function listenForMenuKeys(openMenu) {
  function onKeyDown(event) {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const root = openMenu();
    if (!root) return;
    const { code, target } = event;
    const direction = ARROWS[code];
    const sideways = direction?.[0] !== 0;
    if (direction && !(sideways && (isSlider(target) || isTyping(target)))) {
      event.preventDefault();
      event.stopPropagation();
      moveFocus(root, direction);
    } else if (code === 'KeyE' && !isTyping(target)) {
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
