// The page's entry: the screens first, then the floor. A guest goes straight to the floor.

import { forTwo } from './net/firstOfAll.js';
import { createSoundSettings } from './audio/settings.js';
import { useKeys, useSeason } from './input/keys.js';
import { needExactMath } from './net/exactMath.js';
import { wakeAudio } from './audio/wake.js';
import { fullLook } from './game/looks.js';
import { useComfort } from './render/comfort.js';
import { createApi } from './shell/api.js';
import { boot } from './shell/bootOptions.js';
import { el } from './shell/dom.js';
import { showFloorNote } from './shell/floorNote.js';
import { runFriendScreens, runWorldTable } from './shell/friendScreens.js';
import { goBackstage } from './shell/goBackstage.js';
import { listenForMenuKeys } from './shell/menuKeys.js';
import { createPadMenu } from './shell/padMenu.js';
import { relabelKeys } from './shell/panels/kit.js';
import { practiceContestant } from './shell/practiceContestant.js';
import { runPair } from './shell/pairScreen.js';
import { runReel } from './shell/reelScreen.js';
import { runScreens } from './shell/screens.js';
import { createSettings } from './shell/settings.js';
import { createSettingsCard } from './shell/settingsCard.js';
import { pageStorage } from './shell/storage.js';
import { createWalkOn } from './shell/walkOn.js';

const params = new URLSearchParams(window.location.search);
const practice = params.get('fixture') === 'test-room';
const guest = params.get('guest') === '1' || practice;
const reel = params.get('reel') === '1';
const season = params.get('season') === '1';
const pair = params.get('pair') === '1';
useSeason(season);
const root = document.getElementById('screens');
boot.sound = createSoundSettings({ storage: pageStorage() });
boot.settings = createSettings({
  storage: pageStorage(), calm: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
});
boot.settings.onChange((now) => {
  useKeys(now.keys);
  relabelKeys();
  useComfort(now);
  document.documentElement.classList.toggle('large-text', now.text === 'large');
  document.documentElement.classList.toggle('few-flashes', now.flashes === 'reduced');
});
boot.padMenu = createPadMenu();
boot.settingsCard = createSettingsCard({ sound: boot.sound, settings: boot.settings });
/** This page again, with another address: `''` is the first screen. */
const goTo = (query) => window.location.assign(`${window.location.pathname}${query}`);

/** A guest, who in the practice room is whatever the address asks for. */
function asGuest() {
  const contestant = { name: 'Contestant', race: null, look: fullLook({ body: 0, color: 0 }) };
  if (!practice) return { seed: null, contestant };
  const { monsters, foes, ...asked } = practiceContestant(params);
  return { seed: null, contestant: { ...contestant, ...asked }, monsters, foes };
}

/** The code of a friend's world in the address, or null. It is read once: from here on the page keeps it. */
function takeWorldCode() {
  if (!params.has('world')) return null;
  const address = new URL(window.location.href);
  address.searchParams.delete('world');
  window.history.replaceState(window.history.state, '', address);
  return params.get('world').trim() || null;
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
  if (pair) return runPair({ root });
  const storage = pageStorage();
  const api = createApi({ fetch: window.fetch.bind(window), storage });
  if (params.has('table')) {
    const { seed, world, ...two } = await runWorldTable({ root, api, code: params.get('table').trim(), location: window.location });
    // The two are gone from the table by the time of a reload, which is to lead to the list.
    window.history.replaceState(null, '', window.location.pathname);
    return { seed, two, world, api };
  }
  if (forTwo) {
    const { seed, ...two } = await runFriendScreens({
      root, code: params.get('join'), seed: params.get('seed'), location: window.location,
    });
    return { seed, two };
  }
  const chosen = await runScreens({
    root,
    api,
    initialSeed: params.get('seed') ?? '',
    storage,
    startNew: params.get('sign') === 'new',
    onSeason: () => goTo('?season=1'),
    worldCode: takeWorldCode(),
    onReel: () => goTo('?reel=1'),
    onSettings: boot.settingsCard.open,
    onFriend: boot.friends ? () => goTo('?play=friend') : null,
    onTable: (code) => goTo(`?table=${code}`),
  });
  return { ...chosen, api };
}

/** The screens can be worked with the arrows until the floor is up: a controller has padMenu.js. */
function hearMenus() {
  const openMenu = () => (root.hidden ? null : root);
  return listenForMenuKeys(openMenu);
}
/**
 * The relay opens a visit before either page has built its floor. Whoever has none to stand on leaves the friend
 * and the world, or both would be kept out until the visit lapsed.
 */
function letGoOfFloor() {
  try {
    boot.two?.table.leave();
    if (!boot.world) return;
    const { code, key } = boot.world;
    // A keeper that is up goes on renewing the visit until it is closed, and has nothing more to end as the page goes.
    if (boot.closeVisit) boot.closeVisit();
    else boot.api.endVisit({ code, key, save: null });
  } catch (error) {
    console.error(error);
  }
}

/** Once what is on the page can be seen, or soon after in a tab that is hidden, which paints nothing. */
const painted = () => new Promise((resolve) => {
  requestAnimationFrame(() => setTimeout(resolve));
  setTimeout(resolve, 100);
});

async function start() {
  const stopMenus = pair ? () => {} : hearMenus(); // The Pair's screen has the arrows to itself.
  try {
    Object.assign(boot, await choose());
    stopMenus();
    if (boot.two) needExactMath();
    if (reel) boot.again = { text: 'Another highlight', go: () => goTo('?reel=1') };
    else if (season) boot.again = { text: 'Backstage', go: () => goTo('?season=1') };
    else if (pair) boot.again = { text: 'Another pair', go: () => goTo('?pair=1') };
    else if (boot.two && !boot.world) boot.again = { text: 'Leave the table', go: () => goTo('') };
    else if (!guest && !boot.world) boot.again = { text: 'Send somebody else', go: () => goTo('?sign=new') };
    if (!reel && !season && !pair && !boot.two && !practice) boot.toReel = () => goTo('?reel=1');
    showFloorNote(root);
    await painted();
    // `main.js` makes the floor as it loads, so it is not loaded before now.
    const { opened } = await import('./main.js');
    await opened;
    root.hidden = true;
  } catch (error) {
    console.error(error);
    root.replaceChildren(el('p', { className: 'screen-note', role: 'alert' },
      'The floor failed to open. Reload the page to try again. The Show accepts no liability for the floor.'));
    root.hidden = false;
    letGoOfFloor();
  }
}

// Back is the one way here on which a browser may show the page it kept without asking whether there is a newer
// build: as it was left, or from its cache. The page is loaded afresh then. After a reload the type is `reload`.
window.addEventListener('pageshow', ({ persisted }) => { if (persisted) window.location.reload(); });
if (performance.getEntriesByType('navigation')[0]?.type === 'back_forward') window.location.reload();
else {
  start();
  wakeAudio();
}
