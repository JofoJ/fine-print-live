// The mail slot: sealed Parcels, opened one at a time with the best thing last, and the
// sponsors: the three contracts on offer and the ones signed.

import { PARCELS } from '../../game/content/index.js';
import { SPONSORS } from '../../game/content/live/sponsors.js';
import { SLOTS_AT, favorNeeded, sponsorSlots } from '../../game/sponsors.js';
import { button, el } from '../dom.js';
import { bar, crestIcon, gearBlock, itemIcon, key, nameOf, panelHead, parcelIcon } from './kit.js';
import { itemDoes, plural } from './words.js';

/** After the lid is off: before the first thing, between things, and before the last, in milliseconds. */
const REVEAL = Object.freeze({ lid: 380, each: 330, last: 750 });
const GIVERS = Object.freeze({ mini_boss: 'For beating a mini-boss', boss: 'For beating a boss', rated: 'For good television', segment: 'For taking part', contract: 'As signed for' });
const TIERS = Object.keys(PARCELS);

const giver = (from) => (Object.hasOwn(SPONSORS, from) ? `From ${SPONSORS[from].name}` : GIVERS[from] ?? 'From the Show');

/** What came out, as a card. */
function prize(entry, className) {
  const inside = entry.kind === 'gold'
    ? [el('span', { className: 'icon coins' }, String(entry.amount)), el('span', { className: 'words' }, el('strong', {}, `${entry.amount} gold`), el('span', { className: 'does' }, 'It spends.'))]
    : entry.kind === 'gear' ? gearBlock(entry.gearId)
      : [itemIcon(entry.itemId), el('span', { className: 'words' }, el('strong', {}, nameOf(entry.itemId), ...(entry.to === 'locker' ? [el('em', {}, ' to your locker')] : [])),
        el('span', { className: 'does' }, itemDoes(entry.itemId)))];
  return el('div', { className: `prize ${entry.kind} ${className}`, data: { rarity: entry.rarity ?? 'none' } }, ...inside);
}

/** `lastOpened()` gives the last `parcelOpened` event. */
export function mailPanel({ me, game, send, close, refresh, play, lastOpened }) {
  const start = me().sheet;
  let tab = start.parcels.length === 0 && start.offers.length + start.sponsors.length > 0 ? 'sponsors' : 'parcels';
  let opening = null; // the id of the Parcel that is asked for
  let opened = null; // { tier, contents, shown }
  let leaving = null; // the sponsor about to be let go
  let timer = 0;

  const show = (next) => () => {
    tab = next;
    leaving = null;
    play('press');
    refresh();
  };

  // ---- Parcels -----------------------------------------------------------------
  function open(parcelId) {
    clearTimeout(timer);
    opened = null;
    opening = parcelId;
    send({ type: 'openParcel', parcelId });
    play('parcel');
    refresh();
  }
  /** One more thing out of the box, and then the next, with a breath before the best. */
  function reveal() {
    if (!opened || opened.shown >= opened.contents.length) return;
    opened.shown += 1;
    const last = opened.shown === opened.contents.length;
    play(last ? 'jackpot' : 'prize');
    refresh();
    if (!last) timer = setTimeout(reveal, opened.shown === opened.contents.length - 1 ? REVEAL.last : REVEAL.each);
  }
  function revealAll() {
    clearTimeout(timer);
    opened.shown = opened.contents.length;
    play('jackpot');
    refresh();
  }

  function parcelsTab({ parcels }) {
    const pile = [...parcels].sort((a, b) => TIERS.indexOf(b.tier) - TIERS.indexOf(a.tier));
    const next = pile.find(({ id }) => id === opening) ?? pile[0];
    const done = opened && opened.shown === opened.contents.length;
    const revealing = opened && !done;
    const tier = opened?.tier ?? next?.tier;
    // One button does it all, so the same key goes on opening.
    const act = revealing ? ['Show me everything', revealAll]
      : opened ? (next ? [`Open the next one: ${PARCELS[next.tier].name}`, () => open(next.id)] : ['That was the last of them', () => close()])
        : [`Open the ${next ? PARCELS[next.tier].name : 'Parcel'}`, () => open(next.id)];
    return el('div', { className: 'post' },
      el('div', { className: 'pile-of', data: { scroll: 'pile' } },
        el('h3', {}, plural(parcels.length, 'sealed Parcel')),
        ...pile.map(({ id, tier: each, from }) => el('button', {
          type: 'button', className: 'row', disabled: Boolean(revealing), data: { parcel: id, key: `parcel-${id}` }, onclick: () => open(id),
        }, parcelIcon(each), el('span', { className: 'words' }, el('strong', {}, PARCELS[each].name), el('span', { className: 'does' }, giver(from)))))),
      tier
        ? el('div', { className: `bench ${opened ? 'is-open' : opening ? 'shaking' : ''}` },
          el('div', { className: 'box' }, parcelIcon(tier, { open: Boolean(opened) })),
          el('div', { className: `prizes ${opened?.contents.length > 3 ? 'many' : ''}`, 'aria-live': 'polite' }, ...(opened
            ? opened.contents.slice(0, opened.shown).map((entry, i) => prize(entry, i === opened.shown - 1 ? (i === opened.contents.length - 1 ? 'fresh best' : 'fresh') : ''))
            : [el('p', { className: 'sealed' }, PARCELS[tier].name), el('p', { className: 'does' }, next ? giver(next.from) : '')])),
          button('open-parcel', act[0], { className: 'primary', data: { ui: 'open-parcel', key: 'open-parcel' }, onclick: act[1] }))
        : el('p', { className: 'empty' }, game.season ? 'No Parcels. Some doors pay in them.' : 'No Parcels. Bosses drop them, sponsors send them, and good television earns them.'));
  }

  // ---- Sponsors ------------------------------------------------------------------
  const sends = ({ shelf }) => el('span', { className: 'sends' }, ...[...new Set(shelf.flat().filter(({ kind }) => kind !== 'gold').map(({ itemId, gearId }) => itemId ?? gearId))]
    .slice(0, 4).map((id) => el('span', { title: nameOf(id) }, itemIcon(id), nameOf(id))));
  const facts = (sponsor) => [
    el('p', { className: 'who' }, sponsor.who),
    el('p', {}, el('b', {}, 'Likes '), sponsor.likes),
  ];

  function sponsorsTab({ sponsors, offers, slots, subscribers }) {
    const nextAt = SLOTS_AT.find((at) => at > subscribers);
    const signed = sponsors.map((entry) => {
      const sponsor = SPONSORS[entry.id];
      const needed = favorNeeded(entry);
      return el('div', { className: 'signed-one', data: { sponsor: entry.id } },
        crestIcon(sponsor),
        el('div', {}, el('strong', {}, sponsor.name), el('p', {}, el('b', {}, 'Likes '), sponsor.likes),
          bar('favor', entry.favor, needed, `Favor ${Math.floor(entry.favor)} of ${needed}. Then a Parcel.`)),
        leaving === entry.id
          ? button('let-go', 'Yes, tear it up', { data: { ui: 'let-go', key: `go-${entry.id}` }, onclick: () => { send({ type: 'dropSponsor', sponsorId: entry.id }); leaving = null; } })
          : button('leave', 'Let go', { data: { ui: 'leave', key: `go-${entry.id}` }, onclick: () => { leaving = entry.id; refresh(); } }));
    });
    const room = slots > sponsors.length;
    return el('div', { className: 'list', data: { scroll: 'sponsors' } },
      el('h3', {}, 'Signed', el('small', {}, `${sponsors.length} of ${plural(slots, 'place')}${nextAt ? `. Another at ${nextAt.toLocaleString('en-US')} Subscribers` : ''}`)),
      ...(signed.length ? signed : [el('p', { className: 'empty' }, slots ? 'Nobody yet. Sign one below, and please them for Parcels.' : `Sponsors call once ${SLOTS_AT[0]} people Subscribe.`)]),
      ...(offers.length === 0 ? [] : [
        el('h3', {}, 'On offer', el('small', {}, room ? 'Do what they like and Parcels come' : 'Every place is taken')),
        el('div', { className: 'offers' }, ...offers.map(({ id, liked }) => {
          const sponsor = SPONSORS[id];
          const card = el('article', { className: 'offer', data: { offer: id } },
            el('div', { className: 'offer-top' }, crestIcon(sponsor), el('strong', {}, sponsor.name)),
            ...(liked ? [el('p', { className: 'keen' }, 'Has been watching you')] : []),
            ...facts(sponsor), el('b', { className: 'sends-title' }, 'Sends'), sends(sponsor),
            button('sign-sponsor', 'Sign', { className: 'primary', disabled: !room, data: { sign: id, key: `sign-${id}` }, onclick: () => send({ type: 'signSponsor', sponsorId: id }) }));
          return card;
        })),
      ]));
  }

  return {
    title: 'The mail slot',
    first: '[data-ui="open-parcel"], [data-sign]:enabled',
    data() {
      const { parcels, offers, sponsors, subscribers } = me().sheet;
      return { tab, parcels, offers, sponsors, subscribers, slots: sponsorSlots(subscribers), opening, opened, leaving };
    },
    draw: (data) => [
      panelHead({ title: 'The mail slot', line: 'Everything here was addressed to you. Some of it on purpose.', close, out: 'Leave' }),
      el('div', { className: 'tabs', role: 'tablist' }, ...[['parcels', `Parcels ${data.parcels.length}`], ...(game.season ? [] : [['sponsors', `Sponsors ${data.sponsors.length}`]])].map(([id, text]) => el('button', {
        type: 'button', role: 'tab', 'aria-selected': String(id === tab), data: { tab: id, key: `tab-${id}` }, onclick: show(id),
      }, text, ...(id === 'sponsors' && data.offers.length && data.slots > data.sponsors.length ? [el('i', { className: 'dot' })] : [])))),
      tab === 'parcels' ? parcelsTab(data) : sponsorsTab(data),
    ],
    onDone({ type }) {
      if (type === 'openParcel') {
        const { tier, contents } = lastOpened();
        opening = null;
        opened = { tier, contents, shown: 0 };
        timer = setTimeout(reveal, REVEAL.lid);
      } else {
        play('stamp');
      }
    },
    onRefused() {
      opening = null;
      return null;
    },
    close: () => clearTimeout(timer),
  };
}
