// Backstage: where a run of The Season begins, with a class. It is a page of its own at
// ?season=1, so the browser's Back works by itself, and leaving a run comes back here.

import { CLASSES, SKILLS } from '../game/content/index.js';
import { derive } from '../game/derive.js';
import { fullLook } from '../game/looks.js';
import { SEASON_CLASSES, seasonContestant } from '../game/season.js';
import { sheetAtLevel } from '../game/sheet.js';
import { keyNames } from '../input/keyNames.js';
import { button, el, heading, pressOnly } from './dom.js';
import { createModelPreview } from './modelPreview.js';
import { itemIcon, key, nameOf, skillIcon } from './panels/kit.js';

const MODEL = Object.freeze({ width: 270, height: 370 });
/** Who goes on when this browser remembers nobody. */
const STAND_IN = Object.freeze({ name: 'The Understudy', race: 'human', look: { body: 0, color: 0 } });

/** A portrait is only a picture: without one the card has its words. */
function portraits(contestants) {
  let preview = null;
  try {
    preview = createModelPreview(MODEL);
    return contestants.map((contestant) => {
      const sheet = sheetAtLevel({ level: 1, ...contestant });
      return preview.portrait({ ...contestant, wearing: { sheet, derived: derive(sheet) } });
    });
  } catch (error) {
    console.error(error);
    return contestants.map(() => null);
  } finally {
    preview?.dispose();
  }
}

/** Settles once, on a class: { seed, contestant, season }. `last` is the last walk-on, or null. */
export function runBackstage({ root, last = null, seed = null, onBack }) {
  return new Promise((resolve) => {
    const names = keyNames({ season: true });
    const { name, race, look } = last ?? STAND_IN;
    const cast = Object.keys(SEASON_CLASSES).map((cls) => seasonContestant({ name, race, look: fullLook(look), cls }));
    const pictures = portraits(cast);

    const cards = cast.map((contestant, i) => {
      const { cls, gear: [weapon] } = contestant;
      const { name: title, plays, color, skills } = CLASSES[cls];
      const keyed = (code, icon, what) => el('span', { className: 'keyed' }, key(code), icon, el('span', {}, what));
      const card = el('button', { type: 'button', className: 'role', 'aria-pressed': 'false', data: { ui: `play-${cls}` } },
        pictures[i] ? el('img', { src: pictures[i], alt: '' }) : null,
        el('strong', {}, title), el('small', {}, plays),
        keyed('J', itemIcon(weapon), nameOf(weapon)),
        ...skills.slice(0, 2).map((id, slot) => keyed(names.skills[slot], skillIcon(id), SKILLS[id].name)));
      card.style.setProperty('--on-air', color);
      card.addEventListener('focus', () => pressOnly(cards, card));
      card.addEventListener('click', () => resolve({ seed, contestant, season: true }));
      return card;
    });

    const back = button('back', 'Back', { onclick: onBack });
    root.replaceChildren(el('section', { className: 'backstage', data: { screen: 'backstage' } },
      heading('BACKSTAGE'),
      el('p', { className: 'tagline' }, `Eight rooms, one take, no cot. Who is ${name} tonight?`),
      el('div', { className: 'roles', role: 'group', 'aria-label': 'Class' }, ...cards),
      el('p', { className: 'fine-print how' }, 'Arrows and ', key('E'), ', or a controller’s stick and ', key('A'), '. No mouse is needed from here on.'),
      back));
    cards[0].focus();
  });
}
