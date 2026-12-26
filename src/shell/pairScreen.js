// Two contracts: the page at ?pair=1 where any two classes are put on one contestant and tried.
// The arrows move, Enter presses, and Start has the focus to begin with.

import { CLASSES, SKILLS } from '../game/content/index.js';
import { COUNTERSIGNS, GLOW_SECONDS } from '../game/content/live/countersigns.js';
import { SECOND_FLOOR, sheetAtLevel } from '../game/sheet.js';
import { classColor } from '../render/classColors.js';
import { button, el, heading, pressOnly } from './dom.js';
import { ARROWS, moveFocus } from './moveFocus.js';
import { PAIR_CLASSES, PAIR_LEVELS, PAIR_PLACES, pairStart } from './pairBuilds.js';
import { keyFor } from './panels/kit.js';

const LAST = 'fine-print-pair'; // The pair tried last, for as long as the tab is open.

function lastPair() {
  try {
    const last = JSON.parse(window.sessionStorage.getItem(LAST));
    const signed = (cls) => cls === null || PAIR_CLASSES.includes(cls);
    const known = signed(last.cls) && signed(last.second) && (last.cls !== last.second || last.cls === null) && !(last.cls === null && last.second !== null)
      && PAIR_LEVELS.includes(last.level) && PAIR_PLACES.some(({ id }) => id === last.place);
    return known ? last : null;
  } catch {
    return null;
  }
}

/** A row of choices, of which one is pressed: { row, press }. `onPick` is told of a choice made by hand. */
function choices(label, options, onPick) {
  const buttons = options.map(({ text, value, color }) => {
    const each = el('button', { type: 'button', 'aria-pressed': 'false', data: { [label.key]: value ?? 'none' } }, text);
    if (color) each.style.setProperty('--on-air', color);
    each.addEventListener('click', () => onPick(value));
    return each;
  });
  const row = el('div', { role: 'group', className: `pair-choices ${label.key}`, 'aria-label': label.text }, el('h2', {}, label.text), el('div', {}, ...buttons));
  return { row, press: (value) => pressOnly(buttons, buttons[options.findIndex((each) => each.value === value)]) };
}

/** The arrows stay in the row or the grid they are in as long as there is something that way, and then leave it. */
function arrows(event) {
  const direction = ARROWS[event.code];
  if (!direction || event.metaKey || event.ctrlKey || event.altKey) return;
  event.preventDefault();
  const from = document.activeElement;
  const group = from.closest('.pair-choices');
  if (group) moveFocus(group, direction);
  if (document.activeElement === from) moveFocus(event.currentTarget, direction);
}

/** Settles once, on Start, with what the floor begins with. */
export function runPair({ root }) {
  return new Promise((resolve) => {
    const now = lastPair() ?? { cls: 'lifeguard', second: 'electrician', level: 51, place: 'dummies' };
    const classes = PAIR_CLASSES.map((id) => ({ value: id, text: CLASSES[id].name, color: classColor(id) }));
    const words = el('div', { className: 'panel pair-words', 'aria-live': 'polite', data: { ui: 'pair-words' } });

    const first = choices({ key: 'first', text: 'First contract' }, [...classes, { value: null, text: 'Sign for both' }], (cls) => {
      if (cls === null) now.second = null;
      else if (cls === now.second) now.second = now.cls; // The two change places.
      now.cls = cls;
      paint();
    });
    const second = choices({ key: 'second', text: 'Second contract' }, [...classes, { value: null, text: 'Sign at the desk' }], (cls) => {
      if (cls === now.cls) now.cls = now.second ?? PAIR_CLASSES.find((id) => id !== cls);
      now.cls ??= PAIR_CLASSES.find((id) => id !== cls); // A second contract wants a first.
      now.second = cls;
      paint();
    });
    const level = choices({ key: 'level', text: 'Level' }, PAIR_LEVELS.map((value) => ({ value, text: String(value) })), (value) => { now.level = value; paint(); });
    const place = choices({ key: 'place', text: 'Where' }, PAIR_PLACES.map(({ id, kind, name }) => ({ value: id, text: `${kind}: ${name}` })), (value) => { now.place = value; paint(); });

    const nameOf = (cls) => {
      const name = el('strong', {}, CLASSES[cls].name);
      name.style.color = classColor(cls);
      return name;
    };

    function paint() {
      first.press(now.cls);
      second.press(now.second);
      level.press(now.level);
      place.press(now.place);
      if (now.second === null) {
        words.replaceChildren(
          el('p', {}, ...(now.cls ? [nameOf(now.cls), ' is signed for. '] : ['Nothing is signed. ']), `The desk opens by itself a moment after you start.${now.place === 'four' ? ' The four monsters are sent home: there is reading to do.' : ''}`),
          el('p', { className: 'try' }, `The table is as it will be on Floor ${SECOND_FLOOR}, which is not built yet. What you sign here is not kept.`));
        return;
      }
      const { loadout, spare } = sheetAtLevel(now);
      const bar = (ids) => ids.filter(Boolean).map((id) => SKILLS[id].name).join(' \u00b7 ');
      words.replaceChildren(
        el('p', {}, nameOf(now.cls), ` signs: ${COUNTERSIGNS[now.cls].does}`),
        el('p', { className: 'keys' }, bar(loadout)),
        el('p', {}, nameOf(now.second), ` signs: ${COUNTERSIGNS[now.second].does}`),
        el('p', { className: 'keys' }, keyFor('swap'), ' ', bar(spare)),
        el('p', { className: 'try' }, `Use a skill of one, swap, and use a skill of the other within ${GLOW_SECONDS} seconds. While your hands glow, the keys in that colour are Countersigned.`));
    }

    const start = button('start-pair', 'Start', { className: 'primary' });
    start.addEventListener('click', () => {
      try {
        window.sessionStorage.setItem(LAST, JSON.stringify(now));
      } catch { /* It is only a convenience. */ }
      resolve(pairStart(now, PAIR_PLACES.find(({ id }) => id === now.place)));
    });

    const screen = el('section', { className: 'pair', data: { screen: 'pair' } },
      el('header', {}, heading('TWO CONTRACTS'), el('p', { className: 'tagline' }, 'A rehearsal. Neither contract has been told about the other.')),
      el('div', { className: 'pair-body' }, first.row, second.row),
      el('div', { className: 'pair-foot' }, el('div', { className: 'pair-row' }, level.row, place.row, start), words));
    screen.addEventListener('keydown', arrows);
    root.replaceChildren(screen);
    paint();
    start.focus();
  });
}
