// What a sheet has in hand, in the band along the bottom (hudBand.js): the level and the XP
// over the bars, above those what is waiting to be opened or spent and who is paying, and the
// Encore and the belt right of the skills. It reads the sheet and draws only what has changed.

import { HELD_SLOTS, ENDORSEMENT, readAddendum } from '../game/content/live/addenda.js';
import { SPONSORS } from '../game/content/live/sponsors.js';
import { xpToNext } from '../game/sheet.js';
import { favorNeeded } from '../game/sponsors.js';
import { waitingFor } from '../render/hud/stationSigns.js';
import { el } from './dom.js';
import { classNodes, cornerKey, crestIcon, itemIcon, nameOf, parcelIcon } from './panels/kit.js';

const BELT = Object.freeze(['restorative', 'gadget']);
const REFUSED_SECONDS = 0.7;
const BROKEN_SECONDS = 1.4;
const PLEASED_SECONDS = 0.6;
/** What a place on the belt says when it cannot be used. */
const REFUSALS = Object.freeze({
  empty: 'Empty', needs: 'Stat too low', busy: 'Hands full', full: 'Already full', no_refunds: 'No refunds', nobody: 'No target', not_live: 'Not live', no_escape: 'No way out',
});

const countOf = (sheet, id) => sheet.items?.[id] ?? 0;

/** The best Parcel held, which is the one whose picture is shown. */
const TIERS = ['crumpled', 'standard', 'priority', 'express', 'certified', 'notarized'];
const bestOf = (parcels) => parcels.reduce((best, { tier }) => (TIERS.indexOf(tier) > TIERS.indexOf(best) ? tier : best), 'crumpled');

/** `band` has the places these parts go: `corner`, `vitals` and `rightOfBar`. */
export function createHudStrip({ band, game }) {
  const name = el('b', {});
  const level = el('b', {});
  const diamond = el('div', { id: 'level', data: { ui: 'level' } }, level);
  const fill = el('i', {});
  const left = el('span', { className: 'xp-left' });
  const owed = el('span', {});
  const owedMark = el('div', { id: 'owed', hidden: true, data: { ui: 'owed' } }, el('b', { 'aria-hidden': 'true' }, '!'), owed);
  const xp = el('div', { id: 'xp', data: { ui: 'xp' } }, name, left, el('span', { className: 'track' }, fill));
  const belt = el('div', { id: 'belt', data: { ui: 'belt' } });
  const held = el('div', { id: 'held', data: { ui: 'held' } });
  const sponsors = el('div', { id: 'crests', data: { ui: 'crests' } });
  const charge = el('i', {});
  const encorePicture = el('span', { className: 'picture' });
  const encoreKey = cornerKey('encore');
  const encoreWhy = el('em', { hidden: true });
  const encore = el('div', { id: 'encore', data: { ui: 'encore' } }, el('small', {}, 'Encore'), el('span', { className: 'well' }, charge, encorePicture), encoreKey, encoreWhy);
  band.vitals.before(el('div', { id: 'left-of-bar' }, owedMark, sponsors, held));
  band.vitals.prepend(diamond, xp);
  band.rightOfBar.append(encore, belt);
  const shown = { xp: '', belt: '', held: '', sponsors: '', encore: '' };
  let encoreRefused = null; // { text, until }
  let refused = null; // { slot, text, until }

  game.events.on('itemFailed', ({ id, slot, reason }) => {
    if (refused?.broken && game.time < refused.until) return; // Pressed again at once: why it stopped is the news.
    if (id === game.localId && REFUSALS[reason]) refused = { slot, text: REFUSALS[reason], until: game.time + REFUSED_SECONDS };
  });

  // A hit stops whoever is eating, and the food is kept.
  game.events.on('itemCancelled', ({ id, slot, phase }) => {
    if (id === game.localId && phase === 'windup') refused = { slot, text: 'Hit! Try again', until: game.time + BROKEN_SECONDS, broken: true };
  });

  game.events.on('encoreRefused', ({ id, reason }) => {
    if (id === game.localId) encoreRefused = { text: reason === 'not_ready' ? 'Not full yet' : 'Not live', until: game.time + REFUSED_SECONDS };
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

  function syncEncore({ sheet: { addenda = {} }, encore: { charge: full, act } }) {
    charge.style.height = `${Math.round(full * 100)}%`;
    encore.classList.toggle('ready', full >= 1);
    encore.classList.toggle('playing', act !== null);
    if (encoreRefused && game.time >= encoreRefused.until) encoreRefused = null;
    encore.classList.toggle('refused', encoreRefused !== null);
    encoreWhy.hidden = encoreRefused === null;
    encoreWhy.textContent = encoreRefused?.text ?? '';
    when('encore', addenda.encore ?? null, (held) => {
      const read = held && readAddendum(held);
      encorePicture.replaceChildren(read ? crestIcon(SPONSORS[read.sponsor]) : el('b', {}, '\u2605'));
      encore.title = read ? `${read.name} (Encore, ${read.rarity}). ${read.does}` : 'Encore: a shock wave, until you sign for a better one. Kills, combos and close calls fill it.';
    });
  }

  return {
    sync({ visible }) {
      if (!visible) encore.hidden = true;
      for (const part of [diamond, xp, belt, held, sponsors, owedMark]) part.hidden = !visible;
      if (!visible) return;
      const { sheet } = game.local();
      encore.hidden = !game.season;
      if (game.season) syncEncore(game.local());
      const need = xpToNext(sheet.level);
      const { cot } = game.season ? { cot: [] } : waitingFor(sheet); // A season has no cot to spend anything at.
      when('xp', [sheet.level, sheet.xp, sheet.cls, sheet.second, ...cot], () => {
        level.textContent = String(sheet.level);
        diamond.title = `Level ${sheet.level}`;
        name.replaceChildren(...(sheet.cls ? classNodes(sheet) : ['Unsigned']));
        xp.classList.toggle('two', Boolean(sheet.second));
        fill.style.width = `${Math.min(100, (sheet.xp / need) * 100).toFixed(1)}%`;
        left.textContent = `${sheet.xp}/${need} XP`;
        xp.title = `${sheet.xp} of ${need} XP to level ${sheet.level + 1}`;
        owed.textContent = cot[0] ?? '';
        owedMark.title = cot.length > 0 ? `At any cot: ${cot.join(' and ')}` : '';
      });
      owedMark.hidden = owed.textContent === '';
      if (refused && game.time >= refused.until) refused = null;
      const places = BELT.map((slot) => {
        const id = sheet.belt?.[slot] ?? null;
        return { slot, id, count: id ? countOf(sheet, id) : 0, refused: refused?.slot === slot ? refused.text : null };
      });
      when('belt', places, () => {
        belt.replaceChildren(...places.map(({ slot, id, count, refused: why }) => el('span', {
          className: `place ${id && count > 0 ? '' : 'out'} ${why ? 'refused' : ''}`, title: id ? nameOf(id) : `${slot}: nothing on the belt`, data: { belt: slot },
        }, itemIcon(id), cornerKey(slot), id ? el('b', { className: 'count' }, String(count)) : null, why ? el('em', {}, why) : null)));
      });
      if (!sheet.addenda) when('sponsors', sheet.sponsors.map((entry) => ({ id: entry.id, favor: entry.favor, needed: favorNeeded(entry) })), (all) => {
        sponsors.replaceChildren(...all.map(({ id, favor, needed }) => {
          const fill = el('i', {});
          fill.style.width = `${Math.min(100, (favor / needed) * 100)}%`;
          return el('span', { className: 'crest', title: `${SPONSORS[id].name}. Likes: ${SPONSORS[id].likes}`, data: { crest: id } }, crestIcon(SPONSORS[id]), el('span', { className: 'track' }, fill));
        }));
      });
      // A season has no sponsors at the mail slot, and what has been signed for stands there.
      if (sheet.addenda) {
        when('sponsors', sheet.addenda, (held) => {
          const picture = (slot, says) => {
            const { name: called, sponsor, rarity, kind, does } = readAddendum(held[slot]);
            return el('span', { className: says ? 'addendum' : 'endorsement', title: `${called} (${kind}). ${does}`, data: { addendum: held[slot].id, rarity } }, crestIcon(SPONSORS[sponsor]), says ? el('small', {}, says) : null);
          };
          const taken = Object.keys(HELD_SLOTS).filter((slot) => held[slot] && slot !== 'encore');
          const endorsements = taken.filter((slot) => HELD_SLOTS[slot] === ENDORSEMENT);
          sponsors.replaceChildren(
            ...taken.filter((slot) => !endorsements.includes(slot)).map((slot) => picture(slot, slot === 'venture' ? 'Joint' : HELD_SLOTS[slot])),
            // Endorsements have no slot to stand in, so they stand over the rest, small.
            ...(endorsements.length > 0 ? [el('span', { className: 'endorsements' }, ...endorsements.map((slot) => picture(slot, null)))] : []));
        });
      }
      for (const crest of sponsors.children) crest.classList.toggle('pleased', (pleased.get(crest.dataset.crest) ?? 0) > game.time);
      const { parcels } = sheet;
      when('held', [parcels.length, bestOf(parcels), sheet.offers.length], ([count, tier, offers]) => {
        held.replaceChildren(...(offers > 0
          ? [el('span', { className: 'sealed-held contracts', title: 'Sponsors who want you. Their contracts are at a mail slot.' }, el('span', { className: 'icon' }, '\u00a7'), el('b', {}, `x${offers}`))] : []), ...(count > 0
          ? [el('span', { className: 'sealed-held', title: 'Sealed Parcels. A mail slot opens them.' }, parcelIcon(tier), el('b', {}, `x${count}`))] : []));
      });
    },
    getInfo: () => ({
      encore: encore.hidden ? null : { full: charge.style.height, ready: encore.classList.contains('ready'), says: encoreWhy.textContent },
      level: diamond.title, className: name.textContent, xp: left.textContent, owed: owed.textContent,
      belt: [...belt.children].map((place) => place.innerText.replace(/\s+/g, ' ').trim()), parcels: held.innerText.trim(), sponsors: [...sponsors.querySelectorAll('[data-crest], [data-addendum]')].map(({ dataset }) => dataset.crest ?? dataset.addendum),
    }),
  };
}
