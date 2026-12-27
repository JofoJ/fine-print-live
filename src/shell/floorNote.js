// What is on the screen while a floor is made and its shaders are built. The line under the
// words is moved by the browser alone, so it goes on while the page is busy.

import { el } from './dom.js';

/** `root` is what the screens are shown in. It hides the floor, and is hidden again when that is ready. */
export function showFloorNote(root) {
  root.replaceChildren(el('p', { className: 'screen-note floor-note', role: 'status' }, 'Setting the floor. You agreed to wait.'));
  root.hidden = false;
}
