// The card at the foot of the stairs: what the floor came to and what is next, and after
// the last floor Clause's verdict. It is drawn from state; the stairs themselves are the
// interact key, which its button presses.

import { FLOORS } from '../world/floors/index.js';
import { resultsLines } from '../render/hud/cards.js';
import { button, el } from './dom.js';
import { classOf, key } from './panels/kit.js';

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

export function createResultsCard({ parent, game, press, again }) {
  const root = el('div', { id: 'results', hidden: true, role: 'dialog', 'aria-label': 'Results', data: { ui: 'results' } });
  parent.append(root);
  let drawnFor = null;

  function draw(state) {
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
    root.replaceChildren(el('section', {},
      el('p', { className: 'stamp-mark' }, won ? 'Released' : 'Cleared'),
      el('small', {}, `Floor ${state.floorNumber}: ${FLOORS[state.floorNumber]?.name ?? 'Unlisted'}`),
      el('h2', {}, won ? 'You got out' : 'Floor cleared'),
      el('p', { className: 'who' }, `${name}, level ${sheet.level}${classOf(sheet) ? ` ${classOf(sheet).name}` : ', unsigned'}`),
      el('dl', {}, ...facts.map(([what, value]) => el('div', {}, el('dt', {}, what), el('dd', {}, value)))),
      won ? el('p', { className: 'verdict' }, el('b', {}, 'Clause'), ` ${verdict(name, audience.subscribers)}`) : null,
      won ? el('p', { className: 'legal' }, 'Floor 4 is with Legal.') : null,
      next ? el('p', { className: 'next' }, 'Next: ', el('strong', {}, `Floor ${next.number}, ${next.name}`)) : null,
      next && !sheet.cls ? el('p', { className: 'next' }, 'The Career Fair is at the foot of the stairs. ', el('strong', {}, 'Have a pen ready.')) : null,
      el('div', { className: 'actions' }, on, other)));
    root.hidden = false;
    on.focus({ preventScroll: true });
  }

  return {
    sync(state) {
      const up = state.gameState === 'results' ? `${state.floorNumber}` : null;
      if (up === drawnFor) return;
      drawnFor = up;
      if (up) draw(state);
      else {
        root.hidden = true;
        document.activeElement?.blur?.();
      }
    },
    get shown() { return drawnFor !== null; },
  };
}
