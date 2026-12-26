// The floor for two: drives the game through the lockstep, and says so when it waits, when
// the other has left and when the two games have come apart.

import { Ahead, carryOn } from '../net/ahead.js';
import { firstDifference } from '../net/digest.js';
import { Lockstep } from '../net/lockstep.js';
import { button, el } from './dom.js';

const SAY_WAITING_AFTER = 0.35; // seconds: shorter is a hiccup, and words would only flicker
const NOTE_MS = 6000;

/** `table` is the connection the lobby made, and `seat` this page's place in it. `readLocal(dt)` reads the keys. */
export function createDuo({ sim, table, seat, readLocal }) {
  const { game } = sim;
  const { name } = game.contestants[1 - seat];
  let report = null;
  let theirTrace = null;
  let note = '';
  let noteUntil = 0;

  const text = el('p', { role: 'status', 'aria-live': 'polite' });
  const alone = button('carry-on-alone', 'Carry on alone');
  const banner = el('div', { id: 'duo', data: { ui: 'duo' }, hidden: true }, text, alone);
  document.body.append(banner);

  const lockstep = new Lockstep({
    sim,
    seat,
    readLocal,
    send: table.send,
    roundTrip: table.roundTrip(),
    onDesync(found) {
      report = found;
      table.trace(found.trace);
      explain();
    },
  });

  const ahead = new Ahead(game.contestants[seat], (body, seconds) => carryOn(sim, body, seconds));
  game.events.on('tick', () => ahead.note(game.tick));

  alone.addEventListener('click', () => {
    table.leave();
    report = null;
    lockstep.otherLeft(lockstep.theirsLast + 1);
  });

  /** Once both traces are in: where the two games first differ, for whoever has to find out why. */
  function explain() {
    if (!report || !theirTrace) return;
    const difference = firstDifference(report.trace, theirTrace);
    // The state is left on the page, so that it can be saved from both and compared.
    window.__desync = { ...report, theirTrace, difference };
    console.error(`The two games came apart by tick ${report.tick}. First difference: ${
      difference ? `tick ${difference.tick}, in ${difference.parts.join(' and ')}` : 'not in the last second'
    }. See window.__desync, on both pages.`);
  }

  table.play({
    have: () => lockstep.theirsLast,
    framesAfter: (tick) => lockstep.framesAfter(tick),
    hear(message) {
      if (typeof message === 'string') {
        lockstep.receive(message);
        // A page in the background gets no frames and slow timers, but its messages come on time.
        if (document.hidden) lockstep.keepUp();
        return;
      }
      if (message.t === 'left') lockstep.otherLeft(message.tick ?? lockstep.theirsLast + 1);
      if (message.t === 'trace') {
        theirTrace = message.data;
        explain();
      }
    },
  });

  function say(words, ms = NOTE_MS) {
    note = words;
    noteUntil = performance.now() + ms;
  }
  game.events.on('contestantLeft', () => say(`${name} has left the show. Their contract has not.`));
  game.events.on('stairsWaiting', () => say('The stairs take both of you, or neither.', 2500));
  // A game that must run here only as fast as there cannot be run on by hand.
  game.registerAction('advance', () => { throw new Error('A game for two keeps its own time'); });
  game.registerAction('testDropConnection', () => table.drop());
  window.addEventListener('pagehide', () => table.leave());

  /** [the words, whether carrying on alone is offered], or null. */
  function message() {
    if (lockstep.alone) return performance.now() < noteUntil ? [note, false] : null;
    if (lockstep.apart) {
      return ['The two broadcasts no longer agree on what happened. Legal cannot say which is true.', true];
    }
    if (table.isLost()) return ['Your signal has dropped. Reconnecting…', true];
    if (lockstep.waited > SAY_WAITING_AFTER) return [`Waiting for ${name}…`, lockstep.waited > 5];
    return performance.now() < noteUntil ? [note, false] : null;
  }

  let shown = '';
  function showMessage() {
    const [words = '', offer = false] = message() ?? [];
    const key = `${words}${offer}`;
    if (key === shown) return;
    shown = key;
    banner.hidden = words === '';
    text.textContent = words;
    alone.hidden = !offer;
  }

  return {
    advance(seconds) {
      const ran = lockstep.advance(seconds);
      showMessage();
      return ran;
    },
    /** Where and how to draw this page's own contestant, or null for as it was played: see net/ahead.js. */
    look(seconds) {
      if (game.gameState === 'playing') return ahead.look(lockstep.coming(), game.tick, seconds);
      ahead.reset();
      return null;
    },
    /** This page's own contestant has been put somewhere at once. */
    moved: () => ahead.reset(),
    getInfo: () => lockstep.getInfo(),
  };
}
