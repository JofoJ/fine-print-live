// The shop: what this floor sells and what it pays for what you no longer want.

import { GEAR, ITEMS, SKILLS, hasId } from '../../game/content/index.js';
import { countOf } from '../../game/pack.js';
import { priceFor, sellPrice, shopStock } from '../../game/shop.js';
import { GEAR_SLOTS, addGear } from '../../game/sheet.js';
import { TURF_TUNING } from '../../game/content/live/gangs.js';
import { stallOff } from '../../game/turf.js';
import { el } from '../dom.js';
import { gearBlock, gold, itemIcon, nameOf, panelHead } from './kit.js';
import { itemDoes } from './words.js';

const TABS = Object.freeze([['buy', 'Buy'], ['sell', 'Sell']]);
const slotFor = (id, equipped) => {
  const fits = GEAR_SLOTS.filter((slot) => slot.startsWith(GEAR[id].kind));
  return fits.find((slot) => !equipped[slot]) ?? fits[0];
};
const spareOf = ({ gear, equipped }, id) => countOf(gear, id) - Object.values(equipped).filter((worn) => worn === id).length;

export function shopPanel({ me, game, send, close, refresh, play, station = null }) {
  // A stall in a block is glad of whoever holds the block.
  const off = stallOff(game.turf, station);
  const name = off ? 'The stall' : 'The shop';
  const line = off ? `Under new ownership: yours. ${Math.round(TURF_TUNING.off * 100)}% off, while it lasts.` : 'All sales are final. So, statistically, are the customers.';
  let tab = 'buy';
  const show = (next) => () => {
    tab = next;
    play('press');
    refresh();
  };
  const itemWords = (id, count) => [itemIcon(id), el('span', { className: 'words' },
    el('strong', {}, nameOf(id), ...(count ? [el('em', {}, ` ×${count}`)] : [])), el('span', { className: 'does' }, itemDoes(id)))];

  function buying({ sheet, stock, prices, known }) {
    const line = (id, words, command, own) => el('button', {
      type: 'button', className: `row priced ${prices[id] > sheet.gold ? 'dear' : ''}`, disabled: own === 'known', data: { buy: id, key: `buy-${id}` },
      onclick: () => {
        send({ type: 'buy', ...command });
        play('coins');
      },
    }, ...words, el('span', { className: 'price' }, own === 'known' ? 'Known' : gold(prices[id]), ...(Number(own) > 0 ? [el('small', {}, `You have ${own}`)] : [])));
    return [
      ...(stock.gear.length === 0 ? [] : [el('h3', {}, 'To wear'), el('div', { className: 'choices two' }, ...stock.gear.map((id) => (
        line(id, gearBlock(id, { sheet: addGear(sheet, id), slot: slotFor(id, sheet.equipped) }), { gearId: id }, countOf(sheet.gear, id)))))]),
      el('h3', {}, 'To use'),
      el('div', { className: 'choices two' }, ...stock.items.map((id) => (
        line(id, itemWords(id), { itemId: id }, ITEMS[id].teaches && known.includes(ITEMS[id].teaches) ? 'known' : countOf(sheet.items, id))))),
    ];
  }

  function selling({ sheet }) {
    const line = (kind, id, words) => el('button', {
      type: 'button', className: 'row priced', data: { sell: id, key: `sell-${id}` },
      onclick: () => {
        send({ type: 'sell', kind, id });
        play('coins');
      },
    }, ...words, el('span', { className: 'price' }, el('span', {}, '+', gold(sellPrice((kind === 'gear' ? GEAR : ITEMS)[id].price)))));
    const wanted = (table) => (id) => hasId(table, id) && Number.isFinite(table[id].price);
    const gear = Object.keys(sheet.gear).filter(wanted(GEAR)).filter((id) => spareOf(sheet, id) > 0);
    const items = Object.keys(sheet.items).filter(wanted(ITEMS));
    if (gear.length + items.length === 0) return [el('p', { className: 'empty' }, 'You have nothing that anybody here would admit to wanting.')];
    return [
      ...(gear.length ? [el('h3', {}, 'Gear you are not wearing'), el('div', { className: 'choices two' }, ...gear.map((id) => line('gear', id, gearBlock(id))))] : []),
      ...(items.length ? [el('h3', {}, 'From your pack'), el('div', { className: 'choices two' }, ...items.map((id) => line('item', id, itemWords(id, sheet.items[id]))))] : []),
    ];
  }

  return {
    title: name,
    first: '[data-buy]:enabled',
    data() {
      const contestant = me();
      const { sheet, derived } = contestant;
      const stock = shopStock(game.floorNumber, { runSeed: game.runSeed, contestant, season: game.season });
      const prices = Object.fromEntries([...stock.items.map((id) => [id, ITEMS[id]]), ...stock.gear.map((id) => [id, GEAR[id]])]
        .map(([id, record]) => [id, priceFor(contestant, record, off)]));
      return { tab, sheet, stock, prices, known: [...derived.known, ...Object.keys(sheet.skills).filter((id) => hasId(SKILLS, id))] };
    },
    draw: (data) => [
      panelHead({
        title: name, line, close, out: 'Leave',
        aside: [el('p', { className: 'wallet' }, 'You carry ', gold(data.sheet.gold, { data: { ui: 'carried' } }))],
      }),
      el('div', { className: 'tabs', role: 'tablist' }, ...TABS.map(([id, text]) => el('button', {
        type: 'button', role: 'tab', 'aria-selected': String(id === tab), data: { tab: id, key: `tab-${id}` }, onclick: show(id),
      }, text))),
      el('div', { className: 'list', data: { scroll: tab } }, ...(tab === 'buy' ? buying(data) : selling(data))),
    ],
  };
}
