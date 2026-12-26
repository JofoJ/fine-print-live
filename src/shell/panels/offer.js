// The desk in a cleared room of The Season: who is behind it, what they have to say, and three things to
// choose one of, each with its slot, its rarity, what it does and what it would replace.

import { ADDENDUM_SPONSORS, RARITIES, addendumById, arePartners, readAddendum } from '../../game/content/live/addenda.js';
import { RETAINERS } from '../../game/content/live/retainers.js';
import { SPONSORS } from '../../game/content/live/sponsors.js';
import { cssColor } from '../../render/crests.js';
import { changeWords, deskOf, notesFor, numbersApart, skillWords } from '../deskWords.js';
import { el } from '../dom.js';
import { greetingOf, heldOf } from '../sponsorLines.js';
import { crestIcon, key, portraitIcon, skillIcon } from './kit.js';

/** A text with its numbers and what they count set apart: they are what one is chosen by. */
const marked = (text) => numbersApart(text).map((part, i) => (i % 2 ? el('b', {}, part) : part));
const TAGS = Object.freeze({ new: 'New', raise: 'Rarer', swap: 'Swap' });

export function offerPanel({ sim, game, me, send, close, input }) {
  const desk = () => sim.floor.interactables.deskInReach(me().body);
  /** The line stays as it is while the same one is behind the desk. */
  let greeted = null; // { from, line }
  function greeting(from, offers) {
    if (greeted?.from !== from) {
      const { body, sheet } = me();
      const joint = offers.some(({ addendum }) => addendum && addendumById(addendum.id).sponsors);
      greeted = { from, line: greetingOf(from, { addenda: sheet.addenda, health: body.hp / body.maxHp, joint, turn: game.season.run + game.season.stop }) };
    }
    return greeted.line;
  }

  const slotKey = (slot) => {
    const names = input.keyNames();
    return { Attack: names.attack ?? 'J', Encore: names.encore }[slot] ?? null;
  };
  const pips = (rarity) => el('span', { className: 'pips', 'aria-hidden': 'true' }, ...RARITIES.map((_, i) => el('i', { className: i <= rarity ? 'on' : '' })));
  const card = ({ id, rerun }, className, parts) => el('button', {
    type: 'button', className: `offer-card ${className}`, data: { ui: `take-${id}`, key: id, offer: id }, onclick: () => send({ type: 'takeOffer', offerId: id }),
  }, ...parts, rerun ? el('span', { className: 'rerun' }, 'Rerun') : null);

  function addendumCard(offer, held, showWhose) {
    const { addendum } = offer;
    const { name, sponsors, slot, rarity, does, aside } = readAddendum(addendum);
    const pressed = slotKey(slot);
    const change = changeWords(addendum, held);
    return card(offer, `is-${rarity}`, [
      el('span', { className: 'slot' }, el('b', {}, slot), pressed ? key(pressed) : null,
        rarity === 'joint' || showWhose ? el('span', { className: 'whose' }, ...sponsors.map((id) => crestIcon(SPONSORS[id]))) : null),
      el('span', { className: 'words' },
        el('span', { className: 'title' }, el('strong', { data: { rarity } }, name), el('em', { data: { rarity } }, rarity === 'joint' ? sponsors.map((id) => SPONSORS[id].short).join(' and ') : rarity),
          rarity === 'joint' ? null : pips(addendum.rarity)),
        el('span', { className: 'does' }, ...marked(does)),
        el('span', { className: `change ${change.tag}` }, el('b', {}, TAGS[change.tag]), ' ', change.text),
        el('em', { className: 'aside' }, aside)),
    ]);
  }

  function skillCard(offer) {
    const { name, does, price } = skillWords(offer.skillId);
    return card(offer, 'is-skill', [
      skillIcon(offer.skillId),
      el('span', { className: 'words' }, el('span', { className: 'title' }, el('strong', {}, name), el('em', {}, price)), el('span', { className: 'does' }, does)),
    ]);
  }

  /** Who this one gets on with among the run's backers: whoever holds an Addendum of each may be offered a Joint Venture. */
  function partners(sponsor, held) {
    const friends = ADDENDUM_SPONSORS.filter((id) => game.season.backers.includes(id) && arePartners(id, sponsor.id));
    if (held.venture || friends.length === 0) return null;
    return el('div', { className: 'friends' }, el('small', {}, 'Joint Ventures with'),
      ...friends.map((id) => el('span', { className: heldOf(id, held).length > 0 ? 'held' : '', title: SPONSORS[id].name }, crestIcon(SPONSORS[id]), SPONSORS[id].short)));
  }

  function behindTheDesk({ sponsor, name, theme }, held) {
    const theirs = sponsor ? heldOf(sponsor.id, held) : [];
    return el('aside', { className: 'who' },
      sponsor ? portraitIcon(sponsor) : null,
      el('h2', {}, name),
      el('p', { className: 'theme' }, theme),
      sponsor ? el('p', { className: 'deals' }, sponsor.deals) : null,
      sponsor && theirs.length > 0 ? el('p', { className: 'theirs' }, el('small', {}, 'You hold '), theirs.map((one) => one.name).join(', ')) : null,
      sponsor ? partners(sponsor, held) : null);
  }

  return {
    title: 'On the desk',
    first: '.offer-card',
    holds: true,
    data: () => ({ offers: desk().map(({ id, from, addendum, skillId, redraw, rerun }) => ({ id, from, addendum, skillId, redraw, rerun })), held: me().sheet.addenda ?? {}, pad: input.keyNames().interact }),
    draw({ offers, held }) {
      if (offers.length === 0) return [];
      const whose = deskOf(offers);
      const { sponsor } = whose;
      const cards = offers.filter(({ redraw }) => !redraw);
      const swap = offers.find(({ redraw }) => redraw);
      const accent = sponsor ? cssColor(sponsor.colors.accent) : cards[0].skillId ? '#c79bff' : '#74b6ff';
      const notes = notesFor(cards.filter(({ addendum }) => addendum).map(({ addendum }) => readAddendum(addendum).does));
      const page = el('div', { className: `desk ${sponsor ? '' : 'nobodys'}`, data: { sponsor: sponsor?.id ?? '' } },
        behindTheDesk(whose, held),
        el('div', { className: 'choice' },
          el('p', { className: sponsor ? 'greeting' : 'greeting clause' }, sponsor ? `\u201c${greeting(sponsor.id, offers)}\u201d` : whose.line),
          el('h3', {}, cards.length > 1 ? `Choose one of ${cards.length}` : 'Yours if you want it'),
          el('div', { className: 'offer-cards' }, ...cards.map((offer) => (offer.addendum ? addendumCard(offer, held, !sponsor) : skillCard(offer)))),
          notes.length > 0 ? el('ul', { className: 'notes' }, ...notes.map(([word, means]) => el('li', {}, el('b', {}, word), ` ${means}`))) : null,
          el('footer', {},
            swap ? el('button', { type: 'button', data: { ui: 'redraw', key: 'redraw' }, onclick: () => send({ type: 'takeOffer', offerId: swap.id }) },
              crestIcon(SPONSORS[swap.redraw.sponsor]), el('span', {}, el('strong', {}, RETAINERS.second_reading.name), ` Send these back, for three from ${SPONSORS[swap.redraw.sponsor].short}. Once a run.`)) : null,
            el('span', { className: 'hint' }, key(input.keyNames().interact === 'E' ? 'E' : 'A'), ' take it'),
            el('button', { type: 'button', className: 'shut', data: { ui: 'close', key: 'close' }, onclick: () => close() }, key(input.keyNames().interact === 'E' ? 'Esc' : 'B'), ' Think it over'))));
      page.style.setProperty('--accent', accent);
      return [page];
    },
    /** It is over once something is taken, or it is out of reach. */
    step() { if (desk().length === 0) close(); },
  };
}
