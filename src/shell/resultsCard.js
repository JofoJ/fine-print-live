// The card at the foot of the stairs: what the floor came to and what is next, and after
// the last floor Clause's verdict. It is drawn from state; the stairs themselves are the
// interact key, which its button presses.

import { deskCalls } from '../game/careers.js';
import { FLOORS } from '../world/floors/index.js';
import { cookSays } from './cookLines.js';
import { resultsLines } from '../render/hud/cards.js';
import { button, el } from './dom.js';
import { finishOf } from './finish.js';
import { ARROWS, arrowsMoveIn } from './moveFocus.js';
import { classWords, keyFor } from './panels/kit.js';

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
 */
export function createResultsCard({ parent, game, press, again, toReel = null, toWorlds = null }) {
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

  function draw(state) {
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
    sync(state) {
      const up = state.gameState === 'results' ? `${state.floorNumber}` : null;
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
