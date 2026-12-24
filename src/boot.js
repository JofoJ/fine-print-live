// The page's entry: the screens first, then the floor. A guest goes straight to the floor.

import { fullLook } from './game/looks.js';
import { createApi } from './shell/api.js';
import { boot } from './shell/bootOptions.js';
import { el } from './shell/dom.js';
import { practiceContestant } from './shell/practiceContestant.js';
import { runScreens } from './shell/screens.js';

const params = new URLSearchParams(window.location.search);
const practice = params.get('fixture') === 'test-room';
const guest = params.get('guest') === '1' || practice;
const root = document.getElementById('screens');

/** With storage blocked, even naming it throws. The client then keeps the sign-in to itself. */
function pageStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** A guest, who in the practice room is whatever the address asks for. */
function asGuest() {
  const contestant = { name: 'Contestant', race: null, look: fullLook({ body: 0, color: 0 }) };
  if (!practice) return { seed: null, contestant };
  const { monsters, ...asked } = practiceContestant(params);
  return { seed: null, contestant: { ...contestant, ...asked }, monsters };
}

async function choose() {
  if (guest) return asGuest();
  // Asked for once: a reload starts at the first screen again.
  if (params.has('sign')) window.history.replaceState(null, '', window.location.pathname);
  root.hidden = false;
  return runScreens({
    root,
    api: createApi({ fetch: window.fetch.bind(window), storage: pageStorage() }),
    initialSeed: params.get('seed') ?? '',
    storage: pageStorage(),
    startNew: params.get('sign') === 'new',
    onFriend: boot.friends ? () => window.location.assign(`${window.location.pathname}?play=friend`) : null,
  });
}

async function start() {
  try {
    Object.assign(boot, await choose());
    if (!guest) boot.again = () => window.location.assign(`${window.location.pathname}?sign=new`);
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
