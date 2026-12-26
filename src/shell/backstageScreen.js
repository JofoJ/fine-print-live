// Backstage: where a run of The Season begins, with a class and then a sponsor for its first room. It is a page of its own at
// ?season=1, so the browser's Back works by itself, and leaving a run comes back here.

import { CLASSES, SKILLS } from '../game/content/index.js';
import { ADDENDUM_SPONSORS } from '../game/content/live/addenda.js';
import { SPONSORS } from '../game/content/live/sponsors.js';
import { derive } from '../game/derive.js';
import { fullLook } from '../game/looks.js';
import { SEASON_CLASSES, seasonContestant } from '../game/season.js';
import { sheetAtLevel } from '../game/sheet.js';
import { TERM_SECONDS } from '../game/term.js';
import { keyNames } from '../input/keyNames.js';
import { ADDENDA } from '../game/content/live/addenda.js';
import { RETAINERS } from '../game/content/live/retainers.js';
import { pickRerun, startOf } from '../game/seasonFile.js';
import { button, el, heading, pressOnly } from './dom.js';
import { drawFile } from './fileScreen.js';
import { createSeasonFileStore } from './seasonFileStore.js';
import { createModelPreview } from './modelPreview.js';
import { cssColor } from '../render/crests.js';
import { crestIcon, itemIcon, key, nameOf, skillIcon } from './panels/kit.js';

const MODEL = Object.freeze({ width: 270, height: 370 });
/** Who goes on when this browser remembers nobody. */
const STAND_IN = Object.freeze({ name: 'The Understudy', race: 'human', look: { body: 0, color: 0 } });

const KEY = 'fine-print-live.season';

/** The class, the sponsor and the Term of the last run begun in this browser. What it holds may be old, damaged or out of reach. */
function lastPicks(storage) {
  try {
    const { cls, sponsor, term } = JSON.parse(storage.getItem(KEY));
    return { cls: Object.hasOwn(SEASON_CLASSES, cls) ? cls : null, sponsor: ADDENDUM_SPONSORS.includes(sponsor) ? sponsor : null, term: term === true };
  } catch {
    return { cls: null, sponsor: null, term: false };
  }
}
function keepPicks(storage, picks) {
  try {
    storage.setItem(KEY, JSON.stringify(picks));
  } catch {
    // Full, or blocked: the run begins all the same.
  }
}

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

/**
 * Settles once, on a sponsor: { seed, contestant, sponsor, term, season, keepFile }. `last` is the last walk-on, or null.
 * The class is the one that had the focus last, so choosing one only moves on to the sponsors.
 */
export function runBackstage({ root, storage = null, last = null, seed = null, onBack }) {
  return new Promise((resolve) => {
    const names = keyNames({ season: true });
    const { name, race, look } = last ?? STAND_IN;
    const files = createSeasonFileStore(storage);
    let file = files.read();
    const change = (next) => {
      file = next;
      files.keep(file);
    };
    const picks = lastPicks(storage);
    let { cls: chosenClass, term } = picks;

    /** The page itself, drawn again after each look at the file: that may have changed what a class goes in with. */
    function draw(focus = null) {
      const cast = Object.keys(SEASON_CLASSES).map((cls) => seasonContestant({ name, race, look: fullLook(look), cls, file }));
      const pictures = portraits(cast);
      let chosen = cast.find(({ cls }) => cls === chosenClass) ?? cast[0];

      const cards = cast.map((contestant, i) => {
        const { cls, gear: [weapon] } = contestant;
        const { name: title, plays, color } = CLASSES[cls];
        const keyed = (code, icon, what) => el('span', { className: 'keyed' }, key(code), icon, el('span', {}, what));
        const card = el('button', { type: 'button', className: 'role', 'aria-pressed': String(contestant === chosen), data: { ui: `play-${cls}` } },
          pictures[i] ? el('img', { src: pictures[i], alt: '' }) : null,
          el('strong', {}, title), el('small', {}, plays),
          keyed('J', itemIcon(weapon), nameOf(weapon)),
          ...startOf(file, cls).skills.map((id, slot) => keyed(names.skills[slot], skillIcon(id), SKILLS[id].name)));
        card.style.setProperty('--on-air', color);
        card.addEventListener('focus', () => {
          chosen = contestant;
          chosenClass = cls;
          pressOnly(cards, card);
        });
        card.addEventListener('click', () => (backers.find(({ dataset }) => dataset.ui === `sign-${picks.sponsor}`) ?? backers[0]).focus());
        return card;
      });

      const dealsSay = el('p', { className: 'tagline deals', 'aria-live': 'polite' }, 'And who pays for the first room? Four more sign up on the way.');
      const backers = ADDENDUM_SPONSORS.map((id) => {
        const { short, theme, deals, colors } = SPONSORS[id];
        const backer = el('button', { type: 'button', className: 'backer', data: { ui: `sign-${id}` } },
          crestIcon(SPONSORS[id]), el('strong', {}, short), el('small', {}, theme));
        backer.addEventListener('focus', () => { dealsSay.replaceChildren(el('b', {}, short), ` ${deals}`); });
        backer.style.setProperty('--on-air', cssColor(colors.accent));
        backer.addEventListener('click', () => {
          keepPicks(storage, { cls: chosen.cls, sponsor: id, term });
          resolve({ seed, contestant: { ...chosen, file }, sponsor: id, term, season: true, keepFile: files.keep });
        });
        return backer;
      });

      // What the last run left: the Addendum that is on offer again, which each press changes, and the way to the rest.
      const rerunSays = el('b');
      const rerun = file.lost.length === 0 ? null : el('button', { type: 'button', className: 'extra', data: { ui: 'rerun' } }, el('strong', {}, 'Rerun: '), rerunSays,
        el('small', {}, file.lost.length > 1 ? 'On offer again in the first room. Press for another you held.' : 'On offer again in the first room.'));
      const showRerun = () => { rerunSays.textContent = ADDENDA[file.rerun].name; };
      if (rerun) {
        rerun.addEventListener('click', () => {
          change(pickRerun(file, file.lost[(file.lost.indexOf(file.rerun) + 1) % file.lost.length]));
          showRerun();
        });
        showRerun();
      }
      const folder = el('button', { type: 'button', className: 'extra', data: { ui: 'your-file' } }, el('strong', {}, 'Your File: '), el('b', {}, `${file.royalties} Royalties`),
        el('small', {}, file.retainer ? `${RETAINERS[file.retainer].name} comes along.` : 'Retainers, other ways to start, and how it has gone.'));
      folder.addEventListener('click', () => drawFile({ root, file, change, onBack: () => draw('your-file') }));

      // Pressing it keeps the focus on it: the run starts at a sponsor, up from here.
      const termSays = el('b');
      const clock = el('button', { type: 'button', className: 'extra', data: { ui: 'term-switch' } }, el('strong', {}, 'The Term: '), termSays,
        el('small', {}, `${TERM_SECONDS / 60} minutes for the run. Then the floor collects Health by the second. Breaks are off the clock.`));
      const showTerm = () => {
        termSays.textContent = term ? 'on' : 'off';
        clock.setAttribute('aria-pressed', String(term));
      };
      clock.addEventListener('click', () => { term = !term; showTerm(); });
      showTerm();

      const toClasses = () => cards[cast.indexOf(chosen)].focus();
      // A controller's B presses this with the focus still on a sponsor or anything under them: that goes back to the classes, not off the page.
      const back = button('back', 'Back', { onclick: () => ([...backers, clock, rerun, folder].includes(document.activeElement) ? toClasses() : onBack()) });
      root.replaceChildren(el('section', { className: 'backstage', data: { screen: 'backstage' } },
        heading('BACKSTAGE'),
        el('p', { className: 'tagline' }, `Three floors, one take. Who is ${name} tonight?`),
        el('div', { className: 'roles', role: 'group', 'aria-label': 'Class' }, ...cards),
        dealsSay,
        el('div', { className: 'backers', role: 'group', 'aria-label': 'Sponsor' }, ...backers),
        el('p', { className: 'fine-print how' }, 'Arrows and ', key('E'), ', or a controller’s stick and ', key('A'), '. No mouse is needed from here on.'),
        el('div', { className: 'foot' }, rerun, folder, clock, back)));
      if (focus) root.querySelector(`[data-ui="${focus}"]`).focus();
      else toClasses();
    }
    draw();
  });
}
