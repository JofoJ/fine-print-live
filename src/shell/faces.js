// The pictures of contestants on the screens. Each is drawn once a page, and they are drawn one
// after another once the screen is up, so that no press waits for ten of them.

import { fullLook } from '../game/looks.js';
import { kitKey } from '../render/contestantRig.js';
import { el } from './dom.js';

const drawn = new Map(); // all that a picture depends on -> its address
const waiting = [];
let asked = false;

/** What `portrait` gives while it is getting ready: the picture keeps its turn and is asked for again a frame later. */
export const NOT_YET = Symbol('not yet');

const keyOf = ({ look, race, wearing }) => JSON.stringify([fullLook(look), race, wearing ? kitKey(wearing) : null, window.devicePixelRatio]);

/** One picture, after the next frame is on the screen and not in it. */
function ask() {
  if (asked || waiting.length === 0) return;
  asked = true;
  requestAnimationFrame(() => setTimeout(() => {
    asked = false;
    let next = waiting.shift();
    while (next && !next.image.isConnected) next = waiting.shift(); // Its screen has gone, and the next one to show it asks again.
    if (next) take(next);
    ask();
  }));
}

function take({ image, who, portrait }) {
  const key = keyOf(who);
  const address = drawn.get(key) ?? portrait(who);
  if (address === NOT_YET) {
    waiting.unshift({ image, who, portrait });
    return;
  }
  if (address === null) {
    image.remove(); // It cannot be drawn: the words beside it stand alone.
  } else if (address !== '') { // '' is for not now.
    drawn.set(key, address);
    image.src = address;
  }
}

/**
 * An image of `who`, { look, race, wearing }, filled at once if it has been drawn before. The
 * stylesheet gives it its size, so nothing moves when it is filled. `portrait(who)` draws it:
 * an address, NOT_YET, '' while it cannot, or null if it never will.
 */
export function faceOf(who, portrait, props = {}) {
  const image = el('img', { alt: '', ...props });
  const address = drawn.get(keyOf(who));
  if (address) {
    image.src = address;
  } else {
    waiting.push({ image, who, portrait });
    ask();
  }
  return image;
}
