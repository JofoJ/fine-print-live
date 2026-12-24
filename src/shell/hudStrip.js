// What stands round the skill bar in HTML: the level and the XP over it, the belt to its
// right, and to its left what is waiting to be opened and who is paying. It reads the sheet and draws only
// what has changed.

import { SPONSORS } from '../game/content/live/sponsors.js';
import { xpToNext } from '../game/sheet.js';
import { favorNeeded } from '../game/sponsors.js';
import { el } from './dom.js';
import { classOf, crestIcon, itemIcon, key, nameOf, parcelIcon } from './panels/kit.js';

const BELT = Object.freeze([['restorative', 'Q'], ['gadget', '5']]);
const REFUSED_SECONDS = 0.7;
const PLEASED_SECONDS = 0.6;
/** What a place on the belt says when it cannot be used. */
const REFUSALS = Object.freeze({
  empty: 'Empty', needs: 'Not needed', busy: 'Hands full', full: 'Already full', nobody: 'No target', not_live: 'Not live', no_escape: 'No way out',
});

const countOf = (sheet, id) => sheet.items?.[id] ?? 0;

/** The best Parcel held, which is the one whose picture is shown. */
const TIERS = ['crumpled', 'standard', 'priority', 'express', 'certified', 'notarized'];
const bestOf = (parcels) => parcels.reduce((best, { tier }) => (TIERS.indexOf(tier) > TIERS.indexOf(best) ? tier : best), 'crumpled');

export function createHudStrip({ parent, game }) {
  const name = el('b', {});
  const level = el('span', { className: 'level' });
  const fill = el('i', {});
  const left = el('span', { className: 'xp-left' });
  const xp = el('div', { id: 'xp', data: { ui: 'xp' } }, level, name, el('span', { className: 'track' }, fill), left);
  const belt = el('div', { id: 'belt', data: { ui: 'belt' } });
  const held = el('div', { id: 'held', data: { ui: 'held' } });
  const sponsors = el('div', { id: 'crests', data: { ui: 'crests' } });
  parent.append(xp, el('div', { id: 'left-of-bar' }, sponsors, held), belt);
  const shown = { xp: '', belt: '', held: '', sponsors: '' };
  let refused = null; // { slot, text, until }

  game.events.on('itemFailed', ({ id, slot, reason }) => {
    if (id === game.localId && REFUSALS[reason]) refused = { slot, text: REFUSALS[reason], until: game.time + REFUSED_SECONDS };
  });

  const pleased = new Map(); // sponsor id -> when its crest stops beating
  game.events.on('sponsorPleased', ({ id, sponsorId }) => {
    if (id === game.localId) pleased.set(sponsorId, game.time + PLEASED_SECONDS);
  });

  /** Draw a part again only when what it says is different. */
  function when(part, says, draw) {
    const now = JSON.stringify(says);
    if (now === shown[part]) return;
    shown[part] = now;
    draw(says);
  }

  return {
    /** `sides` are the left and right edges of the skill bar, in pixels. */
    sync({ sides, visible }) {
      for (const part of [xp, belt, held, sponsors]) part.hidden = !visible;
      if (!visible) return;
      const { sheet } = game.local();
      parent.style.setProperty('--bar-left', `${sides[0]}px`);
      parent.style.setProperty('--bar-right', `${sides[1]}px`);
      const need = xpToNext(sheet.level);
      when('xp', [sheet.level, sheet.xp, sheet.cls, sheet.unspent], () => {
        level.textContent = `Level ${sheet.level}`;
        name.textContent = classOf(sheet)?.name ?? 'Unsigned';
        fill.style.width = `${Math.min(100, (sheet.xp / need) * 100).toFixed(1)}%`;
        left.textContent = `${sheet.xp}/${need} XP`;
      });
      if (refused && game.time >= refused.until) refused = null;
      const places = BELT.map(([slot, code]) => {
        const id = sheet.belt?.[slot] ?? null;
        return { slot, code, id, count: id ? countOf(sheet, id) : 0, refused: refused?.slot === slot ? refused.text : null };
      });
      when('belt', places, () => {
        belt.replaceChildren(...places.map(({ slot, code, id, count, refused: why }) => el('span', {
          className: `place ${id && count > 0 ? '' : 'out'} ${why ? 'refused' : ''}`, title: id ? nameOf(id) : `${slot}: nothing on the belt`, data: { belt: slot },
        }, itemIcon(id), key(code), id ? el('b', { className: 'count' }, String(count)) : null, why ? el('em', {}, why) : null)));
      });
      when('sponsors', sheet.sponsors.map((entry) => ({ id: entry.id, favor: entry.favor, needed: favorNeeded(entry) })), (all) => {
        sponsors.replaceChildren(...all.map(({ id, favor, needed }) => {
          const fill = el('i', {});
          fill.style.width = `${Math.min(100, (favor / needed) * 100)}%`;
          return el('span', { className: 'crest', title: `${SPONSORS[id].name}. Likes: ${SPONSORS[id].likes}`, data: { crest: id } }, crestIcon(SPONSORS[id]), el('span', { className: 'track' }, fill));
        }));
      });
      for (const crest of sponsors.children) crest.classList.toggle('pleased', (pleased.get(crest.dataset.crest) ?? 0) > game.time);
      const { parcels } = sheet;
      when('held', [parcels.length, bestOf(parcels)], ([count, tier]) => {
        held.replaceChildren(...(count > 0
          ? [el('span', { className: 'sealed-held', title: 'Sealed Parcels. A mail slot opens them.' }, parcelIcon(tier), el('b', {}, `x${count}`))] : []));
      });
    },
    getInfo: () => ({
      level: level.textContent, className: name.textContent, xp: left.textContent,
      belt: [...belt.children].map((place) => place.innerText.replace(/\s+/g, ' ').trim()), parcels: held.innerText.trim(), sponsors: [...sponsors.children].map(({ dataset }) => dataset.crest),
    }),
  };
}
