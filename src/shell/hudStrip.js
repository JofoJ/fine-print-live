// What stands round the skill bar in HTML: the level and the XP over it, the belt to its
// right, and what is waiting to be opened to its left. It reads the sheet and draws only
// what has changed.

import { xpToNext } from '../game/sheet.js';
import { el } from './dom.js';
import { classOf, itemIcon, key, nameOf, parcelIcon } from './panels/kit.js';

const BELT = Object.freeze([['restorative', 'Q'], ['gadget', '5']]);
const REFUSED_SECONDS = 0.7;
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
  parent.append(xp, held, belt);
  const shown = { xp: '', belt: '', held: '' };
  let refused = null; // { slot, text, until }

  game.events.on('itemFailed', ({ id, slot, reason }) => {
    if (id === game.localId && REFUSALS[reason]) refused = { slot, text: REFUSALS[reason], until: game.time + REFUSED_SECONDS };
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
      for (const part of [xp, belt, held]) part.hidden = !visible;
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
      const { parcels = [] } = sheet;
      when('held', [parcels.length, bestOf(parcels)], ([count, tier]) => {
        held.replaceChildren(...(count > 0
          ? [el('span', { className: 'sealed-held', title: 'Sealed Parcels. A mail slot opens them.' }, parcelIcon(tier), el('b', {}, `x${count}`))] : []));
      });
    },
    getInfo: () => ({
      level: level.textContent, className: name.textContent, xp: left.textContent,
      belt: [...belt.children].map((place) => place.innerText.replace(/\s+/g, ' ').trim()), parcels: held.innerText.trim(),
    }),
  };
}
