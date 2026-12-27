// The card at the foot of the stairs: what the floor came to and what is next, and after
// the last floor Clause's verdict. It is drawn from state; the stairs themselves are the
// interact key, which its button presses.

import { deskCalls } from '../game/careers.js';
import { FLOORS } from '../world/floors/index.js';
import { cookSays } from './cookLines.js';
import { oneOf, resultsLines } from '../render/hud/cards.js';
import { button, el } from './dom.js';
import { finishOf } from './finish.js';
import { clockOf } from './termClock.js';
import { HELD_SLOTS, readAddendum } from '../game/content/live/addenda.js';
import { SPONSORS } from '../game/content/live/sponsors.js';
import { LIVE_MONSTERS } from '../game/content/live/monsters.js';
import { ROYALTIES, WARES, whyNotBuy } from '../game/seasonFile.js';
import { RETAINERS } from '../game/content/live/retainers.js';
import { cardLine } from './fileLines.js';
import { ARROWS, arrowsMoveIn } from './moveFocus.js';
import { classOf, classWords, crestIcon, keyFor } from './panels/kit.js';

/** What Clause makes of a run of The Season that was not finished, by the kind of room it ended in, where it remembers nothing worth saying. */
const LOST = Object.freeze({
  fight: 'The run ends where {name} does. Section one, first line. There is always another run.',
  keeper: 'The Performance Review is complete. {name} may appeal, by doing it again.',
  boss: 'So close to the door that Clause had started on the paperwork. It keeps.',
});
/** The dearest Retainer that a file has the Royalties for, by name, or null. */
const inReach = (file) => Object.values(RETAINERS).filter(({ id }) => whyNotBuy(file, WARES[id].id) === null).sort((a, b) => b.price - a.price)[0]?.name ?? null;
const signedFor = ({ name, sponsor, kind }) => el('li', {}, crestIcon(SPONSORS[sponsor]), el('strong', {}, name), el('span', {}, kind));
const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

const number = (value) => Math.round(value).toLocaleString('en-US');

/** Clause's finding, by how many were still watching. The last that fits is the one given. */
const VERDICTS = Object.freeze([
  [0, 'Clause finds {name} in substantial compliance. Few saw it, which simplifies the paperwork.'],
  [100, 'Clause finds {name} in substantial compliance. The audience finds {name} a good deal more than that.'],
  [1000, 'The terms did not provide for this. Clause has read them twice. {name} walks, and {name} is renewed.'],
]);
export function verdict(name, subscribers) {
  return VERDICTS.findLast(([from]) => subscribers >= from)[1].replaceAll('{name}', name);
}

/** Whoever has the last word on a floor, if anybody has: what is seen, and what they say. */
function lastWord({ floorNumber, record }) {
  const last = cookSays({ floorNumber, record });
  return last && el('p', { className: 'last-word' }, last.scene, el('q', {}, last.says));
}

/**
 * `toReel` goes to the Highlight Reel, or is null. `toWorlds` goes back to the list from a saved world,
 * which is not run again once it is finished; null in any other game.
 * Of The Season alone: `downedBy()` names whoever ended the run, or gives null, and `command` gives the contestant's Intent one.
 */
export function createResultsCard({ parent, game, press, again, toReel = null, toWorlds = null, downedBy = () => null, command = () => {} }) {
  const root = el('div', { id: 'results', hidden: true, role: 'dialog', 'aria-label': 'Results', data: { ui: 'results' } });
  parent.append(root);
  // What does not fit is under the buttons: up and down go to it where there is no button that way.
  let from = null;
  root.addEventListener('keydown', () => { from = document.activeElement; }, true);
  arrowsMoveIn(root);
  root.addEventListener('keydown', ({ code }) => {
    const page = root.querySelector('section');
    if (from === document.activeElement && ARROWS[code]?.[1]) page?.scrollBy({ top: ARROWS[code][1] * page.clientHeight * 0.4 });
  });
  let drawnFor = null;
  let finish = null; // the finish on show, which holds a model

  /** The end of a run of The Season, won or lost: how far it went, with what, and what ended it. */
  function drawRun({ season, slain, gold, floorNumber }) {
    const { id, sheet, name: who, file } = game.local();
    const name = who ?? 'the contestant';
    const { won, seconds, earned: { [id]: earned } } = season.over;
    const by = won ? null : downedBy() ?? (season.term?.left === 0 ? 'The Term' : null);
    // Each Addendum that may come back is a way on, so that picking one is the press that goes again.
    const back = Object.values(sheet.addenda).filter((addendum) => file.lost.includes(addendum.id))
      .sort((a, b) => file.lost.indexOf(a.id) - file.lost.indexOf(b.id)).map((addendum) => {
        const { name: title, sponsor, kind } = readAddendum(addendum);
        const pick = el('button', { type: 'button', data: { ui: `rerun-${addendum.id}` } }, crestIcon(SPONSORS[sponsor]), el('strong', {}, title, ' ', keyFor('choose')), el('span', {}, kind));
        pick.addEventListener('click', () => command({ type: 'rerun', addendum: addendum.id }));
        return pick;
      });
    const on = back[0] ?? button('results-on', 'Go again', { className: 'primary' });
    if (back.length === 0) {
      on.append(' ', keyFor('choose'));
      on.addEventListener('click', press);
    }
    const other = again ? button('results-new', again.text) : null;
    other?.addEventListener('click', again.go);
    const affords = inReach(file);
    if (other && affords) other.append(el('small', {}, `You can afford ${affords}`));
    const facts = [
      ['Royalties', `+${earned.royalties} (${number(file.royalties)})`],
      ['Reached', `Floor ${floorNumber}, room ${season.place}`], ['Slain', number(slain)],
      ['Gold carried', number(gold)], ['Time', clock(seconds)],
      ...(season.term ? [['The Term', season.term.left > 0 ? `${clockOf(season.term.left)} left` : 'Lapsed']] : []),
    ];
    const signed = Object.keys(HELD_SLOTS).map((slot) => sheet.addenda[slot]).filter((addendum) => addendum && !file.lost.includes(addendum.id));
    root.classList.toggle('won', won);
    root.replaceChildren(el('section', { className: 'run' },
      el('p', { className: 'stamp-mark' }, won ? 'Finished' : 'Downed'),
      el('small', {}, `The Season, run ${season.run}`),
      el('h2', {}, won ? 'The run is yours' : 'The run is over'),
      el('p', { className: 'who' }, `${name}, level ${sheet.level} ${classOf(sheet).name}`, by ? `. Downed by ${oneOf(by)}.` : null),
      el('dl', {}, ...facts.map(([what, value]) => el('div', {}, el('dt', {}, what), el('dd', {}, value)))),
      back.length > 0 ? el('p', { className: 'next' }, 'Pick one to have on offer again, and go:') : null,
      back.length > 0 ? el('div', { className: 'reruns', role: 'group', 'aria-label': 'Rerun' }, ...back) : null,
      signed.length > 0 ? el('ul', { className: 'signed' }, ...signed.map((addendum) => signedFor(readAddendum(addendum)))) : null,
      el('p', { className: 'verdict' }, el('b', {}, 'Clause'), ` ${cardLine(file, { name, won, kind: season.kind, best: earned.best }) ?? LOST[season.kind].replace('{name}', name)}`),
      file.rematch ? el('p', { className: 'next' }, 'Rematch open: ', el('strong', {}, LIVE_MONSTERS[file.rematch].name), `. ${ROYALTIES.rematch} Royalties if you win it.`) : null,
      el('div', { className: 'actions' }, back.length === 0 ? on : null, other)));
    root.hidden = false;
    on.focus({ preventScroll: true });
  }

  function draw(state) {
    if (state.season) {
      drawRun(state);
      return;
    }
    const me = game.local();
    const { sheet } = me;
    const name = me.name ?? 'the contestant';
    const next = FLOORS[state.nextFloor];
    const won = resultsLines(state)[0] === 'YOU GOT OUT';
    const audience = state.contestants.find(({ id }) => id === state.localId)?.audience ?? { subscribers: 0, peak: 0 };
    const facts = [
      ['Slain', number(state.slain)], ['Gold carried', number(state.gold)],
      ['Subscribers', number(audience.subscribers)],
      // A saved world does not keep it, so there it would be the most of this visit alone.
      ...(toWorlds ? [] : [['Most watched', number(audience.peak)]]),
    ];
    const goOn = next ? 'Take the stairs down' : toWorlds ? 'Back to your worlds' : won ? `Go again as ${name}` : 'Run it again';
    const on = button('results-on', goOn, { className: 'primary' });
    on.append(' ', keyFor('interact'));
    on.addEventListener('click', toWorlds && !next ? toWorlds : press);
    const other = again && !next ? button('results-new', again.text) : null;
    other?.addEventListener('click', again.go);
    root.classList.toggle('won', won);
    if (won) {
      const reel = toReel ? button('results-reel', 'The Highlight Reel') : null;
      reel?.addEventListener('click', toReel);
      const beaten = new Map(game.beaten.map((each) => [each.floor, each.name]));
      finish = finishOf({
        me, name, beaten, verdict: verdict(name, audience.subscribers), actions: [on, reel, other].filter(Boolean),
        facts: [...facts, ['Times down', number(state.deaths)]], lastWord: lastWord(game),
      });
      root.replaceChildren(finish.node);
      root.hidden = false;
      on.focus({ preventScroll: true });
      return;
    }
    root.replaceChildren(el('section', {},
      el('p', { className: 'stamp-mark' }, 'Cleared'),
      el('small', {}, `Floor ${state.floorNumber}: ${FLOORS[state.floorNumber]?.name ?? 'Unlisted'}`),
      el('h2', {}, 'Floor cleared'),
      el('p', { className: 'who' }, `${name}, level ${sheet.level}${classWords(sheet) ? ` ${classWords(sheet)}` : ', unsigned'}`),
      el('dl', {}, ...facts.map(([what, value]) => el('div', {}, el('dt', {}, what), el('dd', {}, value)))),
      next ? el('p', { className: 'next' }, 'Next: ', el('strong', {}, `Floor ${next.number}, ${next.name}`)) : null,
      next && deskCalls(sheet, next.number, next) ? el('p', { className: 'next' }, 'The Career Fair is downstairs. ',
        el('strong', {}, sheet.cls ? 'It would like a second signature.' : 'Have a pen ready.')) : null,
      lastWord(game),
      el('div', { className: 'actions' }, on, other)));
    root.hidden = false;
    on.focus({ preventScroll: true });
  }

  return {
    root,
    sync(state) {
      const up = state.gameState === 'results' ? `${state.season?.run ?? ''} ${state.floorNumber}` : null;
      if (up === drawnFor) return;
      drawnFor = up;
      finish?.dispose();
      finish = null;
      if (up) draw(state);
      else {
        root.hidden = true;
        root.replaceChildren();
        document.activeElement?.blur?.();
      }
    },
    get shown() { return drawnFor !== null; },
  };
}
