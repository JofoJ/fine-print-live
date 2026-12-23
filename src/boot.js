// The page's entry: the screens first, then the floor. A guest goes straight to the floor.

import { fullLook } from './game/looks.js';
import { createApi } from './shell/api.js';
import { boot } from './shell/bootOptions.js';
import { el } from './shell/dom.js';
import { runScreens } from './shell/screens.js';

const params = new URLSearchParams(window.location.search);
const guest = params.get('guest') === '1' || params.get('fixture') === 'test-room';
const root = document.getElementById('screens');

/** With storage blocked, even naming it throws. The client then keeps the sign-in to itself. */
function pageStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

async function choose() {
  if (guest) return { seed: null, contestant: { name: 'Contestant', race: null, look: fullLook({ body: 0, color: 0 }) } };
  root.hidden = false;
  return runScreens({
    root,
    api: createApi({ fetch: window.fetch.bind(window), storage: pageStorage() }),
    initialSeed: params.get('seed') ?? '',
  });
}

async function start() {
  try {
    Object.assign(boot, await choose());
    root.hidden = true;
    // `main.js` starts the floor as it loads, so it is not loaded before now.
    await import('./main.js');
  } catch (error) {
    console.error(error);
    root.replaceChildren(el('p', { className: 'screen-note', role: 'alert' },
      'The floor failed to open. Reload the page to try again. The Show accepts no liability for the floor.'));
    root.hidden = false;
  }
}

start();
