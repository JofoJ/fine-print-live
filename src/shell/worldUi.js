// A saved world on the floor: hands each save to the keeper, says how the filing goes, stops the
// game once the world is another page's, and ends the visit when the player leaves. Nobody loses
// what they did without being told.

import { saveOf } from '../game/worldSave.js';
import { linkToWorld } from './copyLink.js';
import { button, el } from './dom.js';
import { LOSES } from './worldKeeper.js';

const FILED_MS = 1500;
/** How long the last save has before the player is told it was not filed. */
const LEAVE_MS = 2000;

const FAILING = 'Not filed. Trying again.';
const SIGNED_OUT = 'Not filed. Sign in again in another tab.';
const LEAVING = 'Filing';
const TAKEN = ['This world was opened somewhere else.', 'Nothing more is saved here.'];
const NOT_FILED = ['The last of this run could not be filed.', 'Everything before it is safe.'];

/** The failures that go away once the player signs in again. */
const NEEDS_SIGN_IN = ['bad_token', 'other_account'];
/** Whether there is nothing to tell: 'old' says the server has this save or a later one. */
const isSettled = (answer) => answer.ok || answer.error === 'old';

/**
 * `keeper` is the visit's, from worldKeeper.js, whose changes go to `show`. `lower` is what stands over the
 * skill bar. Made before anything else that listens for keys: the last word lets none of them through.
 */
export function createWorldUi({ parent, lower, sim, keeper, code }) {
  const note = el('div', { id: 'filing', role: 'status', data: { ui: 'filing' } });
  lower.prepend(note);
  const back = button('world-lost-back', 'Back to your worlds', { autofocus: true });
  // Modal, so it stands over whatever else is up, and nothing else can be clicked or have the focus.
  const lastWord = el('p', { id: 'world-lost-text' });
  const lost = el('dialog', { id: 'world-lost', role: 'alertdialog', 'aria-labelledby': 'world-lost-text', data: { ui: 'world-lost' } },
    el('section', {}, lastWord, back));
  parent.append(lost);

  let clearing = null;
  let isNews = true; // the next "Filed" is the first, or the first after a failure
  let closing = null; // the answer to the end of the visit, once it is asked for
  let leaving = false;
  let stopped = false; // the last word is up
  let spaceUp = false; // Space has been let go since then

  const toWorlds = () => window.location.assign(window.location.pathname);

  /** A screen reader is told only what is `news`: there may be a save every five seconds. */
  function say(words, { news = false } = {}) {
    clearTimeout(clearing);
    note.setAttribute('aria-live', news ? 'polite' : 'off');
    note.classList.toggle('failing', words === FAILING || words === SIGNED_OUT);
    if (note.textContent !== words) note.textContent = words;
  }

  /** The game stops for good, and the player is told why. */
  function stopWith([first, second]) {
    say('');
    lastWord.replaceChildren(el('span', {}, first), ' ', el('span', {}, second));
    stopped = true;
    if (!lost.open) lost.showModal();
  }

  /** Ends the visit, with a last save if there may be one. */
  function close() {
    closing ??= keeper.close(sim.closingSave());
    return closing;
  }

  /** The last word on the way out, which the list need not say again. */
  function stopTold(words) {
    keeper.told();
    stopWith(words);
  }

  /** Files the last of it and goes to the list, or where `goOn` goes, or says that it was not filed. */
  async function leave(goOn = toWorlds) {
    // The browser asks first, and whoever stays plays on, with the keeper still trying. `pagehide` closes for the rest.
    if (keeper.problem !== null) {
      goOn();
      return;
    }
    if (leaving) return;
    leaving = true;
    // For good: from here the page is left, or the last word comes up.
    for (const each of parent.querySelectorAll('#pause button, #results button')) each.disabled = true;
    say(LEAVING, { news: true });
    const late = setTimeout(() => stopTold(NOT_FILED), LEAVE_MS);
    const answer = await close();
    clearTimeout(late);
    if (isSettled(answer)) goOn(); // Even when it comes late, with the card up.
    else stopTold(LOSES.includes(answer.error) ? TAKEN : NOT_FILED);
  }

  back.addEventListener('click', toWorlds);
  lost.addEventListener('cancel', (event) => event.preventDefault());
  // A browser may shut it all the same, as Android's Back does the second time.
  lost.addEventListener('close', () => lost.showModal());
  window.addEventListener('keydown', (event) => {
    if (!stopped) return;
    event.stopImmediatePropagation();
    // Escape would shut the card. Space is under the thumb of whoever was dodging, and a held key was not meant for it.
    if (event.code === 'Escape' || (event.code === 'Space' && !spaceUp) || event.repeat) event.preventDefault();
  }, true);
  window.addEventListener('keyup', (event) => {
    if (!stopped) return;
    event.stopImmediatePropagation(); // The game takes Space for itself as it is let go, too.
    if (event.code !== 'Space' || spaceUp) return;
    spaceUp = true;
    event.preventDefault(); // A button is pressed as Space is let go.
  }, true);

  sim.game.events.on('checkpoint', () => keeper.save(saveOf(sim)));
  window.addEventListener('beforeunload', (event) => {
    if (!keeper.behind || closing) return;
    event.preventDefault();
    event.returnValue = true; // What older browsers go by.
  });
  window.addEventListener('pagehide', close);
  // The browser kept the page for its Back button, but the visit ended with `pagehide`.
  window.addEventListener('pageshow', ({ persisted }) => { if (persisted) window.location.reload(); });

  return {
    code,
    link: linkToWorld(code),
    leave,
    /** Whether the game stands still for good: the world is somebody else's, or the player is on the way out. */
    get stopped() { return stopped || leaving; },
    /** What the keeper's `onChange` is told. While a save is out, what was said last stands. */
    show(state) {
      if (state === 'failing') {
        say(NEEDS_SIGN_IN.includes(keeper.problem) ? SIGNED_OUT : FAILING, { news: true });
        isNews = true;
      } else if (state === 'filed') {
        say('Filed', { news: isNews });
        isNews = false;
        clearing = setTimeout(() => say(''), FILED_MS);
      } else if (state === 'lost') {
        stopWith(TAKEN);
      }
    },
  };
}
