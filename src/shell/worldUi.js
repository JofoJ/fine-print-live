// A saved world on the floor: hands each save to the keeper, says how the filing goes, stops the
// game once the world is another page's, and ends the visit when the player leaves. Nobody loses
// what they did without being told. Two who play together share the visit, and whoever plays on when
// they part claims it.

import { saveOf } from '../game/worldSave.js';
import { linkToWorld } from './copyLink.js';
import { button, el } from './dom.js';
import { LOSES } from './worldKeeper.js';

const FILED_MS = 1500;
/** How long the last save has before the player is told it was not filed. */
const LEAVE_MS = 2000;
/**
 * How long the last word takes no press: one that was on its way as it came up was not meant for it. Each press
 * in that time starts it again, so whoever was hammering their attack has to stop before the card hears them.
 */
const DEAF_MS = 500;

const FAILING = 'Not filed. Trying again.';
const SIGNED_OUT = 'Not filed. Sign in again in another tab.';
const LEAVING = 'Filing';
const UNSAVED = 'Not saved';
const TAKEN = ['This world was opened somewhere else.', 'Nothing more is saved here.'];
const FRIEND_HAS_IT = ['Your friend carried on in this world.', 'Nothing more is saved here.'];
const NOT_FILED = ['The last of this run could not be filed.', 'Everything before it is safe.'];

/** The failures that go away once the player signs in again. */
const NEEDS_SIGN_IN = ['bad_token', 'other_account'];
/** Whether there is nothing to tell: 'old' says the server has this save or a later one. */
const isSettled = (answer) => answer.ok || answer.error === 'old';

/**
 * `keeper` is the visit's, from worldKeeper.js, whose changes go to `show`. `input` takes the player's word that
 * they leave to the Intent. `corner` is the left end of the HUD's band. `goodbye()` tells the friend that this page
 * has done with the game, and gives when they can have heard it. Made before anything else that listens for keys:
 * the last word lets none of them through.
 */
export function createWorldUi({ parent, corner, sim, input, keeper, code, goodbye = async () => {} }) {
  const note = el('div', { id: 'filing', role: 'status', data: { ui: 'filing' } });
  corner.prepend(note);
  const back = button('world-lost-back', 'Back to your worlds', { autofocus: true });
  const playOn = button('play-on-unsaved', 'Play on unsaved', { className: 'quiet' });
  // Modal, so it stands over whatever else is up, and nothing else can be clicked or have the focus.
  const lastWord = el('p', { id: 'world-lost-text' });
  const lost = el('dialog', { id: 'world-lost', role: 'alertdialog', 'aria-labelledby': 'world-lost-text', data: { ui: 'world-lost' } },
    el('section', {}, lastWord, back, playOn));
  parent.append(lost);

  let clearing = null;
  let isNews = true; // the next "Filed" is the first, or the first after a failure
  let closing = null; // the answer to the end of the visit, once it is asked for
  let leaving = false;
  let stopped = false; // the last word is up
  let hearsFrom = 0; // when it begins to take a press
  let spaceUp = false; // Space has been let go since then
  let unsaved = false; // the player plays on in a world that a friend has

  const toWorlds = () => window.location.assign(window.location.pathname);

  /** A screen reader is told only what is `news`: there may be a save every five seconds. */
  function say(words, { news = false } = {}) {
    clearTimeout(clearing);
    note.setAttribute('aria-live', news ? 'polite' : 'off');
    note.classList.toggle('failing', [FAILING, SIGNED_OUT, UNSAVED].includes(words));
    if (note.textContent !== words) note.textContent = words;
  }

  /** The game stops, and the player is told why. It is for good, unless they `mayPlayOn` and do. */
  function stopWith([first, second], { mayPlayOn = false } = {}) {
    say('');
    playOn.hidden = !mayPlayOn;
    lastWord.replaceChildren(el('span', {}, first), ' ', el('span', {}, second));
    stopped = true;
    if (lost.open) return;
    hearsFrom = performance.now() + DEAF_MS;
    lost.showModal();
  }

  /** The world is another page's: the friend's, if it was lost while two had it or as they parted. */
  const lostWords = () => (keeper.shared ? FRIEND_HAS_IT : TAKEN);

  /**
   * Ends the visit, with a last save if there may be one. While two play there may not: made off the shared
   * tick, its number could be that of another record on the other page.
   */
  function close() {
    closing ??= keeper.close(sim.game.contestants.length > 1 ? null : sim.closingSave());
    return closing;
  }

  /** The last word on the way out, which the list need not say again. */
  function stopTold(words) {
    keeper.told();
    stopWith(words);
    close().then(goodbye); // Not before the visit has ended: the friend claims it as they hear.
  }

  /**
   * Until the shared step has been played that saves and says that this player leaves, or there is nobody to share it
   * with. Gives whether their sheet is on file as it stands, which it may not be while a room is live.
   */
  function saidToBoth() {
    const { events, localId } = sim.game;
    return new Promise((resolve) => {
      events.on('contestantLeaving', ({ id, filed }) => { if (id === localId) resolve(filed); });
      events.on('contestantLeft', () => resolve(true));
      input.askToLeave();
    });
  }

  /** Files the last of it and goes to the list, or where `goOn` goes, or says that it was not filed. */
  async function leave(goOn = toWorlds) {
    // Unsaved, there is nothing to file. After a failure the browser asks first, and whoever stays plays on,
    // with the keeper still trying. `pagehide` closes for the rest.
    if (unsaved || keeper.problem !== null) {
      goOn();
      return;
    }
    if (leaving) return;
    leaving = true;
    // For good: from here the page is left, or the last word comes up.
    for (const each of parent.querySelectorAll('#pause button, #results button')) each.disabled = true;
    say(LEAVING, { news: true });
    const late = setTimeout(() => {
      close(); // The friend's line may have stalled, and the step not have come.
      stopTold(stopped ? lostWords() : NOT_FILED); // Stopped already, the world was lost meanwhile.
    }, LEAVE_MS);
    let isFiled = true;
    // Two games that have come apart save nothing.
    if (sim.game.contestants.length > 1 && keeper.state !== 'held') {
      isFiled = await saidToBoth();
      if (closing) return; // Too late: the player has been told.
    }
    const answer = await close(); // With that step's save, if it is not on file yet.
    clearTimeout(late);
    if (!isSettled(answer)) stopTold(LOSES.includes(answer.error) ? lostWords() : NOT_FILED);
    else if (isFiled) goodbye().then(goOn); // Even when it comes late, with the card up.
    else stopTold(NOT_FILED);
  }

  /** Not `disabled` meanwhile, which would take the focus from the button. */
  const onPress = (pressed, act) => pressed.addEventListener('click', () => {
    if (performance.now() >= hearsFrom) act();
    else hearsFrom = performance.now() + DEAF_MS;
  });
  onPress(back, toWorlds);
  onPress(playOn, () => {
    unsaved = true;
    stopped = false;
    lost.close();
    say(UNSAVED, { news: true }); // It stays: the keeper says no more once the world is lost.
  });
  lost.addEventListener('cancel', (event) => event.preventDefault());
  // A browser may shut it all the same, as Android's Back does the second time.
  lost.addEventListener('close', () => { if (stopped) lost.showModal(); });
  window.addEventListener('keydown', (event) => {
    if (!stopped) return;
    event.stopImmediatePropagation();
    // Escape would shut the card. Space is under the thumb of whoever was dodging, and a held key was not meant for it.
    if (event.code === 'Escape' || (event.code === 'Space' && !spaceUp) || event.repeat) event.preventDefault();
  }, true);
  window.addEventListener('keyup', (event) => {
    // The game hears of any other key let go, or whoever plays on would still be walking.
    if (!stopped || event.code !== 'Space') return;
    event.stopImmediatePropagation(); // The game takes Space for itself as it is let go, too.
    if (spaceUp) return;
    spaceUp = true;
    event.preventDefault(); // A button is pressed as Space is let go.
  }, true);

  // However they parted. It comes before that step's checkpoint, so nothing without the other goes under the shared key.
  sim.game.events.on('contestantLeft', () => keeper.claim());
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
    /** Whether the game stands still: the last word is up, or the player is on the way out. */
    get stopped() { return stopped || leaving; },
    /** Whether the player plays on in a world that a friend has. */
    get unsaved() { return unsaved; },
    /** What the keeper's `onChange` is told. While a save is out, what was said last stands. */
    show(state) {
      if (state === 'failing') {
        say(NEEDS_SIGN_IN.includes(keeper.problem) ? SIGNED_OUT : FAILING, { news: true });
        isNews = true;
      } else if (state === 'filed') {
        say('Filed', { news: isNews });
        isNews = false;
        clearing = setTimeout(() => say(''), FILED_MS);
      } else if (state === 'held') {
        say(''); // The banner over the floor says it.
        isNews = true;
      } else if (state === 'idle') {
        say(''); // Nothing was sent. An old "Not filed" is over all the same.
      } else if (state === 'lost') {
        // Whoever is on the way out has done with the floor, which stands still behind the card.
        stopWith(lostWords(), { mayPlayOn: keeper.shared && !leaving });
        goodbye(); // Whoever plays on from here does so alone.
      }
    },
  };
}
