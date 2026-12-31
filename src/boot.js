// The page's entry: the screens first, then the floor. A guest goes straight to the floor.

import { forTwo } from './net/firstOfAll.js';
import { fullLook } from './game/looks.js';
import { createApi } from './shell/api.js';
import { boot } from './shell/bootOptions.js';
import { el } from './shell/dom.js';
import { goBackstage } from './shell/goBackstage.js';
import { runFriendScreens } from './shell/friendScreens.js';
import { listenForMenuKeys } from './shell/menuKeys.js';
import { createPadMenu } from './shell/padMenu.js';
import { practiceContestant } from './shell/practiceContestant.js';
import { runReel } from './shell/reelScreen.js';
import { runScreens } from './shell/screens.js';
import { pageStorage } from './shell/storage.js';
import { createWalkOn } from './shell/walkOn.js';

const params = new URLSearchParams(window.location.search);
const practice = params.get('fixture') === 'test-room';
const guest = params.get('guest') === '1' || practice;
const reel = params.get('reel') === '1';
const season = params.get('season') === '1';
const root = document.getElementById('screens');
/** This page again, with another address: `''` is the first screen. */
const goTo = (query) => window.location.assign(`${window.location.pathname}${query}`);

/** A guest, who in the practice room is whatever the address asks for. */
function asGuest() {
  const contestant = { name: 'Contestant', race: null, look: fullLook({ body: 0, color: 0 }) };
  if (!practice) return { seed: null, contestant };
  const { monsters, foes, ...asked } = practiceContestant(params);
  return { seed: null, contestant: { ...contestant, ...asked }, monsters, foes };
}

// The Show's type is in the page as data, but a face is only read once it is asked for. The first
// screen waits for all of it, a moment at most, so its words do not move when it arrives.
const TYPE = ['500 1em "FP Garamond"', '700 1em "FP Garamond"', 'italic 400 1em "FP Garamond"', '400 1em "FP Mono"', '600 1em "FP Mono"', '600 1em "FP Broadcast"'];
function typeReady() {
  if (!document.fonts?.load) return Promise.resolve();
  const loaded = Promise.all(TYPE.map((font) => document.fonts.load(font))).catch(() => {});
  return Promise.race([loaded, new Promise((done) => { setTimeout(done, 1500); })]);
}

async function choose() {
  if (guest) return asGuest();
  if (season) return goBackstage({ storage: pageStorage(), last: createWalkOn(pageStorage()).last(), seed: params.get('seed') });
  // Asked for once: a reload starts at the first screen again.
  if (params.has('sign')) window.history.replaceState(null, '', window.location.pathname);
  await typeReady();
  root.hidden = false;
  if (reel) return runReel({ root, onBack: () => goTo('') });
  if (forTwo) {
    const { seed, ...two } = await runFriendScreens({
      root, code: params.get('join'), seed: params.get('seed'), location: window.location,
    });
    return { seed, two };
  }
  return runScreens({
    root,
    api: createApi({ fetch: window.fetch.bind(window), storage: pageStorage() }),
    initialSeed: params.get('seed') ?? '',
    storage: pageStorage(),
    startNew: params.get('sign') === 'new',
    onSeason: () => goTo('?season=1'),
    onReel: () => goTo('?reel=1'),
    onFriend: boot.friends ? () => goTo('?play=friend') : null,
  });
}

/** The screens can be worked with the arrows, or with a controller, until the floor is up. */
function hearMenus() {
  const openMenu = () => (root.hidden ? null : root);
  const goBack = () => root.querySelector('[data-ui=back]')?.click();
  const stops = [
    listenForMenuKeys(openMenu),
    createPadMenu({ openMenu, onBack: goBack }),
  ];
  return () => { for (const stop of stops) stop(); };
}

async function start() {
  const stopMenus = hearMenus();
  try {
    Object.assign(boot, await choose());
    stopMenus();
    if (reel) boot.again = { text: 'Another highlight', go: () => goTo('?reel=1') };
    else if (season) boot.again = { text: 'Backstage', go: () => goTo('?season=1') };
    else if (boot.two) boot.again = { text: 'Leave the table', go: () => goTo('') };
    else if (!guest) boot.again = { text: 'Send somebody else', go: () => goTo('?sign=new') };
    if (!reel && !season && !boot.two && !practice) boot.toReel = () => goTo('?reel=1');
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
