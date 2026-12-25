// The card at the foot of the stairs: what the floor came to and what is next, and after
// the last floor Clause's verdict. It is drawn from state; the stairs themselves are the
// interact key, which its button presses.

import { FLOORS } from '../world/floors/index.js';
import { oneOf, resultsLines } from '../render/hud/cards.js';
import { button, el } from './dom.js';
import { finishOf } from './finish.js';
import { clockOf } from './termClock.js';
import { HELD_SLOTS, readAddendum } from '../game/content/live/addenda.js';
import { SPONSORS } from '../game/content/live/sponsors.js';
import { classOf, crestIcon, key } from './panels/kit.js';

/** What Clause makes of a finished run of The Season. */
const SEASON_VERDICT = '{name} has finished the run. Clause has checked, and is not required to look pleased.';
/** And of one that was not finished, by the kind of room it ended in. */
const LOST = Object.freeze({
  fight: 'The run ends where {name} does. Section one, first line. There is always another run.',
  keeper: 'The Performance Review is complete. {name} may appeal, by doing it again.',
  boss: 'So close to the door that Clause had started on the paperwork. It keeps.',
});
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

/** `beaten` has the bosses beaten this run, by floor number. `downedBy()` names whoever ended it, or gives null. `toReel` goes to the Highlight Reel, or is null. */
export function createResultsCard({ parent, game, press, again, toReel = null, beaten = new Map(), downedBy = () => null }) {
  const root = el('div', { id: 'results', hidden: true, role: 'dialog', 'aria-label': 'Results', data: { ui: 'results' } });
  parent.append(root);
  let drawnFor = null;
  let finish = null; // the finish on show, which holds a model

  /** The end of a run of The Season, won or lost: how far it went, with what, and what ended it. */
  function drawRun({ season, slain, gold }) {
    const { sheet, name: who } = game.local();
    const name = who ?? 'the contestant';
    const { won, seconds } = season.over;
    const by = won ? null : downedBy() ?? (season.term?.left === 0 ? 'The Term' : null);
    const on = button('results-on', 'Go again', { className: 'primary' });
    on.append(' ', key('E'));
    on.addEventListener('click', press);
    const other = again ? button('results-new', again.text) : null;
    other?.addEventListener('click', again.go);
    const facts = [
      ['Room reached', `${season.stop} of ${season.stops}`], ['Slain', number(slain)],
      ['Gold carried', number(gold)], ['Time', clock(seconds)],
      ...(season.term ? [['The Term', season.term.left > 0 ? `${clockOf(season.term.left)} left` : 'Lapsed']] : []),
    ];
    const signed = Object.keys(HELD_SLOTS).map((slot) => sheet.addenda[slot]).filter(Boolean);
    root.classList.toggle('won', won);
    root.replaceChildren(el('section', {},
      el('p', { className: 'stamp-mark' }, won ? 'Finished' : 'Downed'),
      el('small', {}, `The Season, run ${season.run}`),
      el('h2', {}, won ? 'The run is yours' : 'The run is over'),
      el('p', { className: 'who' }, `${name}, level ${sheet.level} ${classOf(sheet).name}`, by ? `. Downed by ${oneOf(by)}.` : null),
      el('dl', {}, ...facts.map(([what, value]) => el('div', {}, el('dt', {}, what), el('dd', {}, value)))),
      signed.length > 0 ? el('ul', { className: 'signed' }, ...signed.map((addendum) => signedFor(readAddendum(addendum)))) : null,
      el('p', { className: 'verdict' }, el('b', {}, 'Clause'), ` ${(won ? SEASON_VERDICT : LOST[season.kind]).replace('{name}', name)}`),
      el('div', { className: 'actions' }, on, other)));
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
      ['Subscribers', number(audience.subscribers)], ['Most watched', number(audience.peak)],
    ];
    const on = button('results-on', next ? 'Take the stairs down' : won ? `Go again as ${name}` : 'Run it again', { className: 'primary' });
    on.append(' ', key('E'));
    on.addEventListener('click', press);
    const other = again && !next ? button('results-new', again.text) : null;
    other?.addEventListener('click', again.go);
    root.classList.toggle('won', won);
    if (won) {
      const reel = toReel ? button('results-reel', 'The Highlight Reel') : null;
      reel?.addEventListener('click', toReel);
      finish = finishOf({
        me, name, beaten, verdict: verdict(name, audience.subscribers), actions: [on, reel, other].filter(Boolean),
        facts: [...facts, ['Times down', number(state.deaths)]],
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
      el('p', { className: 'who' }, `${name}, level ${sheet.level}${classOf(sheet) ? ` ${classOf(sheet).name}` : ', unsigned'}`),
      el('dl', {}, ...facts.map(([what, value]) => el('div', {}, el('dt', {}, what), el('dd', {}, value)))),
      next ? el('p', { className: 'next' }, 'Next: ', el('strong', {}, `Floor ${next.number}, ${next.name}`)) : null,
      next && !sheet.cls ? el('p', { className: 'next' }, 'The Career Fair is downstairs. ', el('strong', {}, 'Have a pen ready.')) : null,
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
