// A saved world on the floor: hands each save to the keeper, says how the filing goes, stops the
// game once the world is another page's, and ends the visit when the player leaves.

import { saveOf } from '../game/worldSave.js';
import { linkToWorld } from './copyLink.js';
import { button, el } from './dom.js';

const FILED_MS = 1500;
/** Nobody waits longer than this to leave. */
const LEAVE_MS = 2000;

const FAILING = 'Not filed. Trying again.';

/**
 * `keeper` is the visit's, from worldKeeper.js, whose changes go to `show`. `lower` is what stands over the
 * skill bar. Made before anything else that listens for keys: the lost card lets none of them through.
 */
export function createWorldUi({ parent, lower, sim, keeper, code }) {
  const note = el('div', { id: 'filing', role: 'status', data: { ui: 'filing' } });
  lower.prepend(note);
  const back = button('world-lost-back', 'Back to your worlds', { autofocus: true });
  // Modal, so it stands over whatever else is up, and nothing else can be clicked or have the focus.
  const lost = el('dialog', { id: 'world-lost', role: 'alertdialog', 'aria-labelledby': 'world-lost-text', data: { ui: 'world-lost' } },
    el('section', {},
      el('p', { id: 'world-lost-text' },
        el('span', {}, 'This world was opened somewhere else.'), ' ', el('span', {}, 'Nothing more is saved here.')),
      back));
  parent.append(lost);

  let clearing = null;
  let isNews = true; // the next "Filed" is the first, or the first after a failure
  let leaving = null;

  const toWorlds = () => window.location.assign(window.location.pathname);

  /** A screen reader is told only what is `news`: there may be a save every five seconds. */
  function say(words, { news = false } = {}) {
    clearTimeout(clearing);
    note.setAttribute('aria-live', news ? 'polite' : 'off');
    note.classList.toggle('failing', words === FAILING);
    if (note.textContent !== words) note.textContent = words;
  }

  /** Ends the visit, with a last save if there may be one, and goes to the list. */
  function leave() {
    leaving ??= Promise.race([
      keeper.close(sim.closingSave()),
      new Promise((resolve) => { setTimeout(resolve, LEAVE_MS); }),
    ]).then(toWorlds);
  }

  back.addEventListener('click', toWorlds);
  lost.addEventListener('cancel', (event) => event.preventDefault());
  window.addEventListener('keydown', (event) => {
    if (!lost.open) return;
    event.stopImmediatePropagation();
    // Escape would shut the card. Space is under the thumb of whoever was dodging, and a held key was not meant for it.
    if (event.code === 'Escape' || event.code === 'Space' || event.repeat) event.preventDefault();
  }, true);

  sim.game.events.on('checkpoint', () => keeper.save(saveOf(sim)));
  window.addEventListener('pagehide', () => keeper.close(sim.closingSave()));
  // The browser kept the page for its Back button, but the visit ended with `pagehide`.
  window.addEventListener('pageshow', ({ persisted }) => { if (persisted) window.location.reload(); });

  return {
    code,
    link: linkToWorld(code),
    leave,
    /** Whether the game stands still for good: the world is somebody else's, or the player is on the way out. */
    get stopped() { return lost.open || leaving !== null; },
    /** What the keeper's `onChange` is told. While a save is out, what was said last stands. */
    show(state) {
      if (state === 'failing') {
        say(FAILING, { news: true });
        isNews = true;
      } else if (state === 'filed') {
        say('Filed', { news: isNews });
        isNews = false;
        clearing = setTimeout(() => say(''), FILED_MS);
      } else if (state === 'lost') {
        say('');
        lost.showModal();
      }
    },
  };
}
